# Redis Basics

## Contents

- [Overview](#overview)
- [Keys and values](#keys-and-values)
- [Core data types](#core-data-types): [Strings](#strings), [Lists](#lists), [Sets](#sets), [Hashes](#hashes), [Sorted sets](#sorted-sets), [JSON](#json)
- [Specialized data types](#specialized-data-types): [Probabilistic](#probabilistic-data-structures), [Streams](#streams), [Geospatial](#geospatial), [Vector search](#vector-search)
- [Key expiration](#key-expiration)
- [Common Redis use cases](#common-redis-use-cases)

## Overview

Redis is available in three forms:

1. **Redis Open Source** (previously Community Edition)
2. **Redis Cloud**: fully managed
3. **Redis Software**: self-hosted, for enterprises

**Redis Insight** is a GUI tool for visualizing and interacting with your data.

## Keys and values

Redis stores data as key-value pairs. Prefix keys with a namespace, separated by colons, to avoid naming conflicts and make keys easier to understand. This is especially helpful when keys contain opaque IDs such as UUIDs.

```bash
SET btc:config:payment "some-value"
```

## Core data types

| Type | Description | Typical uses |
| --- | --- | --- |
| [String](#strings) | A single binary-safe value | Text, numbers, images |
| [List](#lists) | Ordered group of items | Queues, stacks, recent items |
| [Set](#sets) | Unordered collection of unique items | Tracking and counting unique items |
| [Hash](#hashes) | Collection of field-value pairs | Sessions, records, caching |
| [Sorted set](#sorted-sets) | Unique items ordered by score | Leaderboards, recommendations |
| [JSON](#json) | Nested document | Multi-level objects |

### Strings

Strings are the simplest Redis type. They are binary-safe, so they can hold any data, including text, integers, bits, and images.

```bash
SET color red     # create
GET color         # read
SET color blue    # overwrite
UNLINK color      # delete
```

`UNLINK` returns the number of keys deleted, or `0` if the key doesn't exist.

### Lists

A list is an ordered group of items. You can push and pop items at either end: the **head** is the left side and the **tail** is the right side.

**Use cases**

- Data where order matters, such as recently viewed products
- Message queues, such as background task processing
- Stacks, such as a website's breadcrumb trail

**Add items to the left**

```bash
> LPUSH products:recent:alice BOLOTIE23
(integer) 2

> LPUSH products:recent:alice ASCOT12
(integer) 3
```

**Get the length**

```bash
> LLEN products:recent:alice
(integer) 3
```

**Remove an item from the right**

```bash
> RPOP products:recent:alice
"BOWTIE42"
```

**Get the entire list**

```bash
> LRANGE products:recent:bob 0 -1
1) "ASCOT12"
2) "BOLOTIE52"
3) "BOWTIE13BLU"
4) "BOWTIE23GRN"
5) "BOWTIE42RED"
```

**Get a range of items**

Indexes start at `0`, and both ends of the range are included. Negative indexes count from the tail, so `-1` is the last item.

```bash
> LRANGE products:recent:bob 1 3
1) "BOLOTIE52"
2) "BOWTIE13BLU"
3) "BOWTIE23GRN"

> LRANGE products:recent:bob 1 -1
1) "BOLOTIE52"
2) "BOWTIE13BLU"
3) "BOWTIE23GRN"
4) "BOWTIE42RED"

> LRANGE products:recent:bob 4 -1
1) "BOWTIE42RED"

> LRANGE products:recent:bob -3 -1
1) "BOWTIE13BLU"
2) "BOWTIE23GRN"
3) "BOWTIE42RED"
```

**Get the item at an index**

```bash
> LINDEX products:recent:bob 0
"ASCOT12"
```

### Sets

A set is an unordered collection of unique items.

**Use cases**

- Counting and tracking data
- Collecting unique items

**Add and list members**

`SADD` returns the number of members added. Existing members are ignored, so adding them again returns `0`.

```bash
> SADD product:views:bowtie42 alice bob chuck dave
(integer) 4

> SMEMBERS product:views:bowtie42
1) "alice"
2) "bob"
3) "chuck"
4) "dave"

> SADD product:views:bowtie42 alice bob chuck dave
(integer) 0

> SMEMBERS product:views:bowtie42
1) "alice"
2) "bob"
3) "chuck"
4) "dave"
```

**Count members**

```bash
> SCARD product:views:bowtie42
(integer) 4
```

**Remove a member**

```bash
> SREM product:views:bowtie42 dave
(integer) 1

> SMEMBERS product:views:bowtie42
1) "alice"
2) "bob"
3) "chuck"
```

**Check membership**

```bash
> SISMEMBER product:views:bowtie42 alice
(integer) 1
```

**Combine sets**

| Command | Returns |
| --- | --- |
| `SUNION` | Members in any of the sets |
| `SINTER` | Members in all of the sets |
| `SDIFF` | Members in the first set but not in the others |

### Hashes

A hash is a collection of field-value pairs stored under a single key.

**Use cases**

- Session data, such as a shopping cart
- Records
- Caching

**Set fields**

`HSET` returns the number of *new* fields added. The second command below sets five fields but returns `4` because `name` already exists.

```bash
> HSET product:bowtie42 name "Awesome Bowtie"
(integer) 1

> HSET product:bowtie42 sku BOWTIE42 name "Awesome Bowtie" color red description "This awesome bowtie is the same color of red as the Redis logo." quantity 23
(integer) 4
```

**Get one field**

`HGET` requires a field name.

```bash
> HGET product:bowtie42
"ERR wrong number of arguments for 'hget' command"

> HGET product:bowtie42 name
"Awesome Bowtie"
```

**Get all fields**

```bash
> HGETALL product:bowtie42
1) "name"
2) "Awesome Bowtie"
3) "sku"
4) "BOWTIE42"
5) "color"
6) "red"
7) "description"
8) "This awesome bowtie is the same color of red as the Redis logo."
9) "quantity"
10) "23"
```

### Sorted sets

Each member of a sorted set has a score, which determines its position. Members are ordered from the lowest score to the highest.

Sorted sets also support union and intersection. Scores of matching members are added together by default, but you can keep the minimum or maximum instead with `AGGREGATE MIN` or `AGGREGATE MAX`.

**Use cases**

- Leaderboards
- Recommendation engines

**Add members and check their position**

`ZRANK` returns a zero-based position.

```bash
> ZADD product:rank 4.5 BOWTIE42
(integer) 1

> ZADD product:rank 4.8 BOLOTIE23 3.2 ASCOT12 4.9 BONDTIE007
(integer) 3

> ZSCORE product:rank BOWTIE42
"4.5"

> ZRANK product:rank BOWTIE42
(integer) 1
```

**Update a score**

`ZADD` returns `0` here because it updates an existing member rather than adding a new one.

```bash
> ZADD product:rank 2.0 BOWTIE42
(integer) 0

> ZSCORE product:rank BOWTIE42
"2"

> ZRANK product:rank BOWTIE42
(integer) 0
```

**Get members by position**

```bash
> ZRANGE product:rank 0 -1 WITHSCORES
1) "BOWTIE42"
2) "2"
3) "ASCOT12"
4) "3.2"
5) "BOLOTIE23"
6) "4.8"
7) "BONDTIE007"
8) "4.9"
```

**Get members by score**

```bash
> ZRANGE product:rank 4 5 BYSCORE WITHSCORES
1) "BOLOTIE23"
2) "4.8"
3) "BONDTIE007"
4) "4.9"
```

### JSON

Redis can store, read, and update standard JSON documents. Use JSON when your objects have multiple levels of nesting, which hashes can't represent directly.

In the path syntax, `$` refers to the root of the document.

**Create and read a document**

```bash
> JSON.SET product:bowtie42 $ '{ "sku": "BOWTIE42", "name": "Awesome Bowtie", "colors": [ "red", "green", "blue" ], "description": "This awesome bowtie is awesome.", "quantity": 23, "onsale": false }'
"OK"

> JSON.GET product:bowtie42
"{\"sku\":\"BOWTIE42\",\"name\":\"Awesome Bowtie\",\"colors\":[\"red\",\"green\",\"blue\"],\"description\":\"This awesome bowtie is awesome.\",\"quantity\":23,\"onsale\":false}"
```

**Read specific values**

```bash
> JSON.GET product:bowtie42 $.quantity
"[23]"

> JSON.GET product:bowtie42 $.*
"[\"BOWTIE42\",\"Awesome Bowtie\",[\"red\",\"green\",\"blue\"],\"This awesome bowtie is awesome.\",23,false]"
```

**Update or add fields**

String values need JSON double quotes inside the shell quotes, as in `'"value"'`.

```bash
> JSON.SET product:bowtie42 $.onsale true
"OK"

> JSON.SET product:bowtie42 $.price 9.99
"OK"

> JSON.SET product:bowtie42 $.name '"Stripped Bowtie"'
"OK"

> JSON.GET product:bowtie42
"{\"sku\":\"BOWTIE42\",\"name\":\"Stripped Bowtie\",\"colors\":[\"red\",\"green\",\"blue\"],\"description\":\"This awesome bowtie is awesome.\",\"quantity\":23,\"onsale\":true,\"price\":9.99}"
```

**Delete a field**

```bash
> JSON.DEL product:bowtie42 $.colors
(integer) 1
```

## Specialized data types

### Probabilistic data structures

These structures give up some accuracy in exchange for speed and lower memory use.

- **HyperLogLog**: estimates the number of unique items, such as unique visitors, with a standard error of 0.81%. It can count a practically unlimited number of items.
- **Bloom filter**: checks whether an item is in a set. False positives are possible, but false negatives are not.

### Streams

A stream is a chronological series of events.

### Geospatial

Geospatial indexes store locations as longitude and latitude coordinates.

### Vector search

Vector search finds items that are similar to each other by comparing their vector embeddings.

## Key expiration

Expiration removes keys automatically after a set time, which makes it central to caching. Keys are either:

- **Persistent**: no expiration is set
- **Volatile**: an expiration is set

**Expire after a number of seconds**

`TTL` returns the seconds remaining, `-1` if the key has no expiration, or `-2` if the key doesn't exist.

```bash
> SET bowtie:color red
"OK"

> EXPIRE bowtie:color 10
(integer) 1

> TTL bowtie:color
(integer) 8

> TTL bowtie:color
(integer) 6

> TTL bowtie:color
(integer) 1

> TTL bowtie:color
(integer) -2
```

**Expire at a specific time**

`EXPIREAT` takes a Unix timestamp in seconds. Use a future timestamp when trying this example, because a past one deletes the key immediately.

```bash
> SET bowtie:color red
"OK"

> EXPIREAT bowtie:color 1798745382
(integer) 1

> TTL bowtie:color
(integer) 923

> TTL bowtie:color
(integer) 920

> TTL bowtie:color
(integer) 918
```

## Common Redis use cases

- Caching
- Search
- Session management
- Vector search
