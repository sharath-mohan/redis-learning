import { Pool } from "pg"
import { createClient } from 'redis';
import { extractProduct } from "./extract.js"
import process from "process"

const pool = new Pool({
  host: "127.0.0.1",
  user: "flashsale",
  password: "flashsale",
  database:"flashsale"
})

const client = createClient({
  url: 'redis://root:@127.0.0.1:6379',
  database: 0
});

client.on('error', err => console.log('Redis Client Error', err));

// Promise for the in-progress shutdown, null while running normally
let closing = null;


async function createProductTable() {
  try {

    await pool.query('CREATE TABLE IF NOT EXISTS product (id int primary key, brand TEXT, category text , price float  default 0.00, stock int  default 0, name text not null )')
    console.log("product table created successfully if exists not created")
  } catch (error) {
    console.error("error", error)
  }
}

async function loadData() {
  try {
    await client.connect();
    console.log("Redis connected successfully")
    await createProductTable()
    const data = await extractProduct()
    // // postgres insert
    // console.time('postgres bulk insert')
    // await bulkInsertPostgres(data)
    // console.timeEnd('postgres bulk insert')
    // // redis JSON insert
    //     console.time('redis JSON pipeline insert')
    // await bulkInsertJSON(data)
    //   console.timeEnd('redis JSON pipeline insert')
    //    // redis Hash insert
    // console.time('redis hash pipeline insert')
    // await bulkInsertHash(data)
    //   console.timeEnd('redis hash pipeline insert')
    // redis string (JSON.stringify) insert
    console.time('redis string pipeline insert')
    await bulkInsertString(data)
    console.timeEnd('redis string pipeline insert')
    console.time('redis hash non-pipeline insert')
    await bulkInsertHashNonPipeline(data)
    console.timeEnd('redis hash non-pipeline insert')
    console.time('redis json non-pipeline insert')
    await bulkInsertJSONNonPipeline(data)
    console.timeEnd('redis json non-pipeline insert')
    console.time('redis string non-pipeline insert')
    await bulkInsertStringNonPipeline(data)
    console.timeEnd('redis string non-pipeline insert')

  } catch (error) {
    console.error(error)
    process.exitCode = 1
  }

}
/**
 *
 * @param {{id:number, brand:string, category:string, price:number, stock:number, name:string}[]} records
 * @param {*} chunkSize
 */
async function bulkInsertPostgres(records, chunkSize = 10_000) {
  for (let i = 0; i < records.length; i += chunkSize){
    if (closing) return // shutting down, don't start another batch
    const batch = records.slice(i, i + chunkSize)
    await pool.query(`INSERT INTO product (id, brand, category, price, stock, name)
         SELECT * FROM UNNEST(
           $1::int[],
           $2::text[],
           $3::text[],
           $4::numeric[],
           $5::int[],
           $6::text[]
         )`,
        [
          batch.map((item) => item.id),
          batch.map((item) => item.brand),
          batch.map((item) => item.category),
          batch.map((item) => item.price),
          batch.map((item) => item.stock),
          batch.map((item) => item.name),
      ])
    console.log(`batch ${i / chunkSize + 1} insert successfully`)
  }
  console.log("all data loaded to postgres")
}

/**
 *
 * @param {{id:number, brand:string, category:string, price:number, stock:number, name:string}[]} records
 * @param {*} chunkSize
 */
async function bulkInsertJSON(records, chunkSize = 1_000) {
  for (let i = 0; i < records.length; i += chunkSize){
    if (closing) return // shutting down, don't start another batch
    const batch = records.slice(i, i + chunkSize)
    const pipeline = client.multi()
    for (const product of batch) {
      pipeline.json.set(`json:product:${product.id}`, '$',product)
    }
    const results = await pipeline.exec();
    for (let j = 0; j < results.length; j++) {
          const res = results[j];
          if (res instanceof Error) {
            throw new Error(`Failed inserting doc:${batch[j].id}: ${res.message}`);
          }
        }
  }
  console.log("JSON data inserted succesfully into redis")
}

/**
 *
 * @param {{id:number, brand:string, category:string, price:number, stock:number, name:string}[]} records
 * @param {*} chunkSize
 */
async function bulkInsertHash(records, chunkSize = 1_000) {
  for (let i = 0; i < records.length; i += chunkSize){
    if (closing) return // shutting down, don't start another batch
    const batch = records.slice(i, i + chunkSize)
    const pipeline = client.multi()
    for (const product of batch) {
      const fields = {
              id: String(product.id),
              brand: String(product.brand ?? ''),
              category: String(product.category ?? ''),
              price: String(product.price ?? 0),
              stock: String(product.stock ?? 0),
              name: String(product.name ?? ''),
            };
            pipeline.hSet(`hash:product:${product.id}`, fields);
    }
    const results = await pipeline.exec();
    for (let j = 0; j < results.length; j++) {
          const res = results[j];
          if (res instanceof Error) {
            throw new Error(`Failed inserting doc:${batch[j].id}: ${res.message}`);
          }
        }
  }
  console.log("HASH data inserted succesfully into redis")
}

/**
 *
 * @param {{id:number, brand:string, category:string, price:number, stock:number, name:string}[]} records
 * @param {*} chunkSize
 */
async function bulkInsertString(records, chunkSize = 1_000) {
  for (let i = 0; i < records.length; i += chunkSize){
    if (closing) return // shutting down, don't start another batch
    const batch = records.slice(i, i + chunkSize)
    const pipeline = client.multi()
    for (const product of batch) {
      pipeline.set(`string:product:${product.id}`, JSON.stringify(product))
    }
    const results = await pipeline.exec();
    for (let j = 0; j < results.length; j++) {
      const res = results[j];
      if (res instanceof Error) {
        throw new Error(`Failed inserting doc:${batch[j].id}: ${res.message}`);
      }
    }
  }
  console.log("String data inserted succesfully into redis")
}

/**
 *
 * @param {{id:number, brand:string, category:string, price:number, stock:number, name:string}[]} records
 */
async function bulkInsertJSONNonPipeline(records) {
  for (const product of records){

      await client.json.set(`non-pipeline:json:product:${product.id}`, '$', product);
    }


  console.log("Non-pipeline mode JSON data inserted succesfully into redis")
}

/**
 *
 * @param {{id:number, brand:string, category:string, price:number, stock:number, name:string}[]} records
 */
async function bulkInsertHashNonPipeline(records) {
  for (const product of records){

      const fields = {
              id: String(product.id),
              brand: String(product.brand ?? ''),
              category: String(product.category ?? ''),
              price: String(product.price ?? 0),
              stock: String(product.stock ?? 0),
              name: String(product.name ?? ''),
            };
            await client.hSet(`non-pipeline:hash:product:${product.id}`, fields);
    }


  console.log("Non-pipeline mode HASH data inserted succesfully into redis")
}

/**
 *
 * @param {{id:number, brand:string, category:string, price:number, stock:number, name:string}[]} records
 */
async function bulkInsertStringNonPipeline(records) {
  for (const product of records){
    await client.set(`non-pipeline:string:product:${product.id}`, JSON.stringify(product));
  }
  console.log("Non-pipeline mode string data inserted succesfully into redis")
}




// Runs the cleanup only once, even if a signal arrives while it is already closing
function closeConnections() {
  closing ??= (async () => {
    const results = await Promise.allSettled([
      pool.end(),
      closeRedis(),
    ]);

    for (const r of results) {
      if (r.status === 'rejected') {
        console.error("Error closing connection:", r.reason);
      }
    }
    console.log("database connections closed");
  })();
  return closing;
}

async function closeRedis() {
  if (!client.isOpen) return;
  if (client.isReady) {
    await client.close(); // waits for pending commands to finish
  } else {
    client.destroy(); // still connecting/reconnecting, nothing to wait for
  }
}

async function shutdown(signal, exitCode) {
  console.log(`${signal} received, closing connections...`);
  await closeConnections();
  process.exit(exitCode);
}

process.on('SIGINT', () => shutdown('SIGINT', 130)); // ctrl+c
process.on('SIGTERM', () => shutdown('SIGTERM', 143));


try {
  await loadData();
} finally {
  await closeConnections();
}
