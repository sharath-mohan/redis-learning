# Redis Learning

A hands-on, week-by-week guide to learning Redis by building one project: a flash-sale backend that replays real shopping events through Redis. Postgres is the source of truth for products and orders, and Redis handles speed, contention and events.

Every week ends with a measured result, recorded in [RESULTS.md](RESULTS.md).

## Contents

- [Progress](#progress)
- [Project structure](#project-structure)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Dataset](#dataset)
- [Loading the data](#loading-the-data)
- [Further reading](#further-reading)

## Progress

| Week | Topic | Status |
| --- | --- | --- |
| 1 | Data modelling and memory | In progress (product page pending) |
| 2 | Caching that survives load | Not started |
| 3 | Atomicity and contention | Not started |
| 4 | Streams and event processing | Not started |
| 5 | Live analytics and search | Not started |
| 6 | Durability and failover | Not started |
| 7 | Cluster and sharding | Not started |
| 8 | Operations and defence | Not started |

## Project structure

```text
.
├── backend/
│   ├── data_loader/
│   │   ├── extract.js      # reads events.csv and builds unique products
│   │   └── load_data.js    # loads products and times each insert method
│   └── dataset/            # put events.csv here (not committed)
├── basics/README.md        # notes on Redis data types and commands
├── docker-compose.yml      # Postgres, Redis and Redis Insight
└── RESULTS.md              # measurements for each week
```

## Tech stack

**In use**

- Redis Open Source 8.12.2, pinned so benchmarks stay comparable. Search, JSON, time series and probabilistic types are built in.
- Postgres 18.7
- Redis Insight, for inspecting data
- Node.js with [`node-redis`](https://github.com/redis/node-redis) and [`pg`](https://node-postgres.com/)

**Planned**

- TypeScript for the backend
- React with Vite, plus a WebSocket connection for the dashboard
- k6 for load tests

## Getting started

You need Docker with Docker Compose, and Node.js 20 or later.

1. Start the services from the project root:

   ```bash
   docker compose up -d
   docker compose ps
   ```

   | Service | Address |
   | --- | --- |
   | Redis | `127.0.0.1:6379` |
   | Postgres | `127.0.0.1:5432` (user, password and database are all `flashsale`) |
   | Redis Insight | <http://localhost:5540> |

   In Redis Insight, connect with host `redis` and port `6379`, because it runs inside the Docker network.

2. Install the backend dependencies:

   ```bash
   cd backend
   npm install
   ```

3. [Download the dataset](#dataset), then [load it](#loading-the-data).

## Dataset

This project uses the **REES46 eCommerce behavior dataset**, which describes itself as 285 million user events:

<https://www.kaggle.com/datasets/mkechinov/ecommerce-behavior-data-from-multi-category-store>

You need only one month, `2019-Oct.csv`: about 42.4 million rows and 5.3 GB. Kaggle may ask you to sign in to download it.

From the folder containing the download, take the header and the first 2 million rows, then move the result into the project:

```bash
head -n 2000001 2019-Oct.csv > events.csv
mv events.csv /path/to/redis-learning/backend/dataset/
```

Each row has these columns:

| Column | Description |
| --- | --- |
| `event_time` | When the event happened |
| `event_type` | `view`, `cart` or `purchase` |
| `product_id` | Product ID |
| `category_id` | Category ID |
| `category_code` | Category name, such as `electronics.smartphone` (can be blank) |
| `brand` | Brand name (can be blank) |
| `price` | Product price |
| `user_id` | User ID |
| `user_session` | Session ID |

- **Take consecutive rows, not a random sample.** Random sampling breaks up sessions and ruins the replay.
- **Some values are generated.** The dataset has no stock levels or product names, so `extract.js` creates them.
- **Don't commit the CSV.** Check the licence on Kaggle before publishing any of the data.

## Loading the data

From `backend/`:

```bash
npm run data:load
```

This extracts the unique products (81,476 from the first 2 million rows), inserts them and prints how long each method took. The non-pipelined inserts are slow on purpose, so a run takes over a minute.

Choose which inserts run by commenting or uncommenting the calls in `loadData()` in `data_loader/load_data.js`. The Postgres, hash pipeline and RedisJSON pipeline inserts are currently commented out, so **uncomment them for a first load**. The Postgres insert fails if the products are already in the table.

| Key pattern | Layout |
| --- | --- |
| `hash:product:<id>` | Hash |
| `string:product:<id>` | JSON string |
| `json:product:<id>` | RedisJSON |
| `non-pipeline:<layout>:product:<id>` | Copies written by the non-pipelined benchmark |

Check that it worked, from the project root:

```bash
docker compose exec redis redis-cli HGETALL hash:product:1002398
docker compose exec postgres psql -U flashsale -d flashsale -c "SELECT count(*) FROM product"
```

## Further reading

- [Redis basics](basics/README.md): notes from this project
- [Redis University](https://redis.io/tutorials/university/): free courses
- [Redis data types](https://redis.io/docs/latest/develop/data-types/)
