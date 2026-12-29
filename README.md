# Redis Learning

This is a guide for learning redis, Has Week by week learning principle

## Dataset
Use the REES46 eCommerce behavior dataset on Kaggle, which describes itself as 285 million user events. You need only one month, 2019-Oct.csv: about 42.4 million rows and 5.3 GB.

Start with the first 2 million rows:
```bash
head -n 2000001 2019-Oct.csv > events.csv
```
-  Take consecutive rows, not a random sample. Random sampling breaks up sessions and ruins the replay.
- Handle gaps. Check for blank brand and category_code values.

## Setup

- Redis Open Source 8 in Docker. Search, JSON, time series and probabilistic types are built in. Version 8.12 is current; pin an exact version so benchmarks stay comparable.
- Node with TypeScript and node-redis. Redis recommends it for new projects. Many existing codebases use ioredis, so learn to read it too.
- Postgres for products and orders.
-  React with Vite, plus a WebSocket connection for the dashboard.
