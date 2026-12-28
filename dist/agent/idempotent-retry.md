## [idempotent-retry] Idempotent Retry & Dedup Window (scraping-infra | deterministic)
- CHECK FIRST: Rule out double UI submit or duplicate worker/cron first.
- MUST: Atomic idempotency key (TTL=24h), backoff max=3, DLQ. (TTL >= upstream max retry window.)
- MUST NOT: Blind-retry non-idempotent POST or terminal 4xx (except 408/429).
- VERIFY: Prove duplicate key => 1 side-effect; terminal 4xx => DLQ.
