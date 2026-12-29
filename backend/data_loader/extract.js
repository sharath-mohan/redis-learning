import fs from "node:fs"
import path from "node:path"
import csv from "csv-parser"
import { fileURLToPath } from 'node:url';
import {pipeline} from "node:stream/promises"
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const parentDir = path.dirname(__dirname);
const FILE_NAME = "events.csv"
const FILE_PATH = path.join(parentDir,"dataset", FILE_NAME)
const buildName = ({ id, brand, category }) =>
  [brand, category?.split(".").at(-1)].filter(Boolean).concat(id).join(" ")
export async function extractProduct() {
  const products = new Map()
  let i = 0
  const ac = new AbortController();
  try {
    await pipeline(fs.createReadStream(FILE_PATH), csv(), async (rows) => {
      for await (const row of rows) {

        const id = row.product_id
        if (!id) continue

        let p = products.get(id)
        if (!p) {
          p = {
            id, brand: null, category: null, price: null,
            stock: 20 + (Number(id) * 7919) % 481
          }
          products.set(id, p)
        }
        p.brand ||= row.brand || null
        p.category ||= row.category_code || null
        if (Number(row.price) > 0) p.price = row.price // latest valid price
        i += 1;
        if (i === 105) {
          ac.abort()
          return;
        }
      }
    },{ signal: ac.signal})
  } catch (err) {
      if (err.name !== 'AbortError') throw err;
  }
  return [...products.values()].map((p) => ({
    ...p,
    name: buildName(p) === p.id ? `Product ${p.id}` : buildName(p),
  }))
}
const data = await extractProduct()

// TODO: batch insettion to be done in postgres
const BATCH_SIZE = 10
let batch = 1;
let index = 0;

while (index < data.length) {
  const subArray = data.slice(index, batch * BATCH_SIZE)
  console.log(batch, subArray)
  index = (batch * BATCH_SIZE)
  batch++;

}
