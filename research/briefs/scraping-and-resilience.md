---
domain: "scraping-and-resilience"
target_pillar: "scraping-infra"
candidate_target: "6-10"
priority_sources:
  - "Cloudflare / Stripe / AWS architecture blog posts on retries, backoff+jitter, circuit breakers, rate limits"
  - "Practitioner scraping & browser-automation postmortems (anti-bot fingerprints, TLS/JA3, residential vs static proxies, sandbox isolation)"
  - "Queue/worker reliability guides (leases, visibility timeout, poison pills, DLQ)"
---

# Scout Brief: Scraping, Queues & Infra Resilience

## Goal
Expand our thinnest pillar (`scraping-infra`, currently 1 card: `idempotent-retry`) with durable practitioner terms that govern scraping reliability, failure isolation, and network resilience.

## Common Vague Symptoms to Anchor Research
- "Bot tiba-tiba kena blokir IP atau challenge padahal rate request rendah"
- "Satu task nyangkut / rusak bikin seluruh queue berhenti"
- "Semua worker retry barengan pas upstream down dan malah bikin server makin mati"
- "Scraper jalan di laptop tapi gagal / bocor state di server"

## Specific Areas To Cover
- Backoff + jitter / thundering herd / retry storms
- Circuit breaker / bulkhead / blast-radius isolation
- Static datacenter vs ISP vs rotating residential proxies & session stickiness
- Poison-pill messages, visibility timeout, lease expiry on workers
- Sandbox VM isolation / ephemeral browser contexts / clean teardown

## Out of Scope / Already Covered
- Already covered: `idempotent-retry` (atomic idempotency key, dedup TTL, basic DLQ). Do NOT duplicate; extend via `contrast_with` if related.
- Skip: CAPTCHA-bypass/anti-control evasion techniques; focus on resilient, lawful engineering architecture, rate discipline, and clean failure handling.

## Deliverable
Write ONE report to `research/reports/YYYY-MM-DD-scraping-and-resilience.md` using `research/reports/_template.md`.
