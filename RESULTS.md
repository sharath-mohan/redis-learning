## week 1: data modelling and memory

Dataset: 81,476 unique products. Redis 8.12.2 in Docker.

Each product is stored in three layouts:

| Layout | Command | Key |
| --- | --- | --- |
| Hash | `HSET` | `hash:product:<id>` |
| JSON string | `SET` with `JSON.stringify(product)` | `string:product:<id>` |
| RedisJSON | `JSON.SET` | `json:product:<id>` |

### memory usage per product

`MEMORY USAGE` over the same 1,000 randomly chosen products for each layout:

| Layout | Average | Min | Max |
| --- | --- | --- | --- |
| Hash | 143 bytes | 121 | 187 |
| JSON string | 171 bytes | 153 | 233 |
| RedisJSON | 172 bytes | 164 | 188 |

- Hashes use about 17% less memory on average than either JSON layout.
- All 1,000 sampled hashes are encoded as `listpack`, a compact encoding for small hashes, which helps explain why.
- JSON string and RedisJSON are about equal on average, but strings vary more with the product.

A single product can be misleading:

```bash
> MEMORY USAGE hash:product:1002398
(integer) 157

> MEMORY USAGE json:product:1002398
(integer) 168

> MEMORY USAGE string:product:1002398
(integer) 201
```

### load time with and without pipelining

Pipelined inserts use batches of 1,000, each wrapped in `MULTI`/`EXEC`.

| Layout | Pipeline | Non-pipeline | Speedup |
| --- | --- | --- | --- |
| Hash | 428.591ms | 25.912s | ~60x |
| JSON string | 420.509ms | 25.634s | ~61x |
| RedisJSON | 493.676ms | 25.712s | ~52x |

One run each. The JSON string times come from a later run than the other two, so small differences between layouts are not meaningful. The pipelining speedup is.
