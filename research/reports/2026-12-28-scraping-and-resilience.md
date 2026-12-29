---
domain: "scraping-and-resilience"
target_pillar: "scraping-infra"
date: "2026-12-28"
scout_agent: "Role A — Domain Scout (isolated session)"
status: "pending-review"
sources_checked: 24
candidates_count: 10
---

# Scout Report: Scraping, Queues & Infra Resilience (2026-12-28)

> Compact handoff for **Main Editor Agent**. NO raw HTML or scraped dumps here. Max 5–12 candidates. Zero CAPTCHA-bypass or control-evasion tactics; scoped strictly to lawful resilience, rate discipline, failure isolation, diagnostics, and clean teardown.

## Executive Summary (3–5 lines)
- `scraping-infra` currently holds only 1 card (`idempotent-retry`) in `dist/llms/index.tsv`; it lacks vocabulary for retry timing/amplification, blast-radius isolation, rate-limit semantics, queue poison-pill/lease lifecycles, network/transport diagnostics, and browser sandbox teardown.
- Highest-leverage 3 candidates to promote first: `jittered-exponential-backoff` (stops thundering-herd retries), `poison-pill-quarantine` (stops one malformed job from stalling queues/batches), and `ephemeral-browser-isolation` (eliminates cross-task state leaks, Chromium `/dev/shm` crashes, and PID 1 zombie leaks).
- Cross-link existing cards via `contrast_with`: extend `idempotent-retry` with `jittered-exponential-backoff`, `retry-budget`, `poison-pill-quarantine`, and `visibility-lease-heartbeat`; cross-link `cost-per-successful-task` from `egress-asn-and-session-coherence` when comparing proxy tiers by effective cost per successful fetch rather than price per GB.

---

## Candidate Concepts

### 1. `jittered-exponential-backoff` — Jittered Exponential Backoff
- **Action:** `contrast-with:idempotent-retry`
- **Layer Bridge:**
  - General vocab (taste/mental model): `thundering herd, retry wave, calm-down spread`
  - Technical vocab (mechanism/protocol): `capped exponential backoff, full jitter, decorrelated jitter, retryable vs non-retryable status`
- **Verify type:** `deterministic`
- **Symptom (EN, 1 line):** All workers retry in synchronized waves after an outage and knock a recovering upstream back down.
- **Symptom aliases (ID/EN):** `["semua worker retry barengan pas upstream down", "retry bikin server makin mati", "clients retry in lockstep", "thundering herd after outage", "spiky retry waves despite backoff"]`
- **Disprove first (simpler lookalike bugs):** Confirm the failure is transient (`429`, `502`/`503`/`504`, timeout) and NOT a permanent client/auth error (`400`, `401`, `403`, `404`), and confirm a single-instance caller isn't simply running zero sleep or an unbounded retry loop.
- **Normal vs Failure:**
  - Failure: Fixed-delay or un-jittered exponential backoff keeps failing clients clustered into periodic retry spikes and delays upstream recovery.
  - Normal: Capped exponential delay randomized per attempt (`sleep = rand(0, min(cap, base * 2^attempt))`, i.e. full jitter) flattens arrival rate into a steady stream with a hard attempt cap.
- **When NOT to use:** Non-retryable `4xx` errors (`403` AccessDenied, malformed payload), or synchronous user-facing calls whose end-to-end SLA budget is shorter than the first backoff window; also avoid pure random jitter on scheduled cron jobs where deterministic per-host jitter makes overload debugging reproducible.
- **Verify check:** Under simulated `N=50+` concurrent transient failures, log inter-attempt retry timestamps and assert delays grow up to `cap`, stay uniformly dispersed across `[0, ceiling]` (no periodic spike clusters), and halt on `403`/`400`.
- **Suggested params (optional):** `base_ms: { default: 500, range: "100-2000" }`, `cap_ms: { default: 30000, range: "5000-120000" }`, `max_attempts: { default: 5, range: "2-8" }` — Note: Cap total elapsed retry time below caller deadline and queue lease timeout.
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Classify status (429/5xx/timeout vs permanent 400/401/403/404) and confirm attempt cap exists.
- MUST: Use capped exponential backoff with full jitter (`rand(0, min(cap, base * 2^attempt))`) under caller deadline.
- MUST NOT: Retry non-retryable 4xx errors or use un-jittered sleeps across workers.
- VERIFY: Under burst failures, retry timestamps spread evenly with zero spike clusters and halt at `max_attempts`.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/` — `"The no-jitter exponential backoff approach is the clear loser."` / `"In the case with 100 contending clients, we've reduced our call count by more than half."`
  - `https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/` — `"When failures are caused by overload or contention, backing off often doesn't help as much as it seems like it should. This is because of correlation."`
  - `https://aws.amazon.com/blogs/architecture/testing-application-resilience-with-amazon-sqs-and-aws-fault-injection-service/` — `"a 403 is non-retryable, so this experiment validates that your code recognizes it and stops, not your backoff path."`

### 2. `retry-budget` — Per-Client Retry Budget & Single-Layer Retries
- **Action:** `contrast-with:idempotent-retry`
- **Layer Bridge:**
  - General vocab (taste/mental model): `retry storm, multiplicative amplification, retry quota`
  - Technical vocab (mechanism/protocol): `per-client retry ratio cap, single-layer retry, retry amplification factor, adaptive retry throttling`
- **Verify type:** `trace`
- **Symptom (EN, 1 line):** Upstream outage or slowdown multiplies total request volume across client layers until healthy replicas collapse.
- **Symptom aliases (ID/EN):** `["traffic naik berkali-kali lipat pas error", "retry di tiap layer bikin DB mati", "retry storm", "retry amplification across services", "healthy upstream dies under retries"]`
- **Disprove first (simpler lookalike bugs):** Rule out an accidental infinite loop or missing `max_attempts` on a single request, and rule out a genuine external traffic spike by comparing `total_requests` against `unique_initial_requests` in gateway logs.
- **Normal vs Failure:**
  - Failure: Each service/SDK/queue layer retries independently (e.g., `3` tries × `5` layers = `243x` load), and every failing request consumes retries even when 90% of the cluster is down.
  - Normal: Retries fire at a single chosen layer (usually immediately above the failing hop) and draw from a client-side token bucket or ratio budget (e.g., ≤10% extra retry traffic), failing fast once exhausted.
- **When NOT to use:** Very low-volume scripts (e.g., <10 requests/min) where a single transient failure would immediately hit a 10% ratio floor unless a minimum baseline floor (`min_retry_concurrency`) is configured.
- **Verify check:** Inspect distributed trace spans and HTTP counters under an injected 50% upstream failure rate: confirm only one layer emits retry spans per logical task and `retries / total_requests` stays within the configured budget ceiling.
- **Suggested params (optional):** `retry_ratio_pct: { default: 10, range: "5-20" }`, `min_active_retries: { default: 3, range: "1-10" }` — Note: Envoy/Google SRE defaults sit around 10%–20%; always pair with a minimum floor for sparse traffic.
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Compare unique tasks vs total outbound attempts across SDK, HTTP, and queue layers.
- MUST: Retry at one stack layer only and enforce a client retry budget (ratio cap + small floor).
- MUST NOT: Stack SDK retries inside wrapper loops inside queue redeliveries.
- VERIFY: Under 50% upstream errors, traces show single-layer retries bounded by `retry_ratio_pct`.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/` — `"If each layer retries independently, the load on the database will increase 243x, making it unlikely to ever recover."`
  - `https://sre.google/sre-book/handling-overload/` — `"However, layering on the per-client retry budget (a 10% retry ratio) reduces the growth to just 1.1x in the general case—a significant improvement."` / `"If multiple layers retried, we'd have a combinatorial explosion."`
  - `https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/circuit_breaking` — `"In general we recommend using retry budgets; however, if static circuit breaking is preferred it should aggressively circuit break retries."`

### 3. `circuit-breaker` — Fail-Fast Circuit Breaker (Half-Open Probe)
- **Action:** `new`
- **Layer Bridge:**
  - General vocab (taste/mental model): `safety fuse, stop calling a dead host, cool-down probe`
  - Technical vocab (mechanism/protocol): `closed/open/half-open state machine, error-rate threshold, fail-fast, breaker-inside-retry ordering`
- **Verify type:** `deterministic`
- **Symptom (EN, 1 line):** Workers stall waiting on full request timeouts against an unreachable host long after it started failing continuously.
- **Symptom aliases (ID/EN):** `["worker hang nunggu timeout target yang jelas mati", "satu target down bikin semua worker stuck", "fail fast when upstream is down", "circuit breaker stays open forever", "no half-open recovery probe"]`
- **Disprove first (simpler lookalike bugs):** Confirm per-call connect and read timeouts are actually configured (missing timeouts hang forever even with a breaker) and confirm failures are host/dependency outages rather than isolated bad payloads (`400`/`404`) that shouldn't trip the breaker.
- **Normal vs Failure:**
  - Failure: Every queued task burns a full timeout window (plus retries) against a dead origin, tying up workers and hammering the recovering service.
  - Normal: After crossing a failure-rate/count threshold, the breaker opens and fails fast locally (or pauses that domain queue), then emits a limited half-open probe after `cooldown_s` to auto-close on recovery — placed *inside* the retry loop for per-host visibility.
- **When NOT to use:** Do not wrap local in-memory logic, normal business/validation errors, or single-message poison pills (`4xx` schema errors); per AWS, breakers introduce modal state that is hard to test, so prefer simple backoff/retry budgets when retries alone handle sporadic blips, and always define explicit open-state action (defer/buffer/shed — never silent data drop).
- **Verify check:** Inject continuous timeouts/5xx for a single target host; assert breaker transitions `closed → open` within threshold, emits state-change logs, stops outbound sockets while open, probes once after `cooldown_s`, and resets to `closed` on probe success.
- **Suggested params (optional):** `failure_threshold: { default: 5, range: "3-20" }`, `cooldown_s: { default: 30, range: "10-300" }` — Note: Tune breaker error threshold higher if placed *inside* retries (sees per-attempt failures) vs lower if *outside* retries (sees exhausted tasks).
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Verify connect/request timeouts exist; exclude 400/404 payload errors from counters.
- MUST: Track per-host state (`closed`/`open`/`half-open`), log transitions, and handle open state explicitly.
- MUST NOT: Trip breakers on malformed payloads or silently drop queued tasks while open.
- VERIFY: Sustained errors open the breaker, halt calls for `cooldown_s`, probe once, and close on recovery.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://martinfowler.com/bliki/CircuitBreaker.html` — `"Once the failures reach a certain threshold, the circuit breaker trips, and all further calls to the circuit breaker return with an error, without the protected call being made at all."`
  - `https://engineering.grab.com/designing-resilient-systems-part-2` — `"On the other hand, when we have a circuit breaker inside a retry mechanism, then when the retry mechanism sees a failure, this means either the circuit is open, or we have failed an individual request."`
  - `https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/` — `"Unfortunately, circuit breakers introduce modal behavior into systems that can be difficult to test, and can introduce significant addition [sic] time to recovery."`

### 4. `bulkhead-isolation` — Bulkhead Pool Isolation
- **Action:** `new`
- **Layer Bridge:**
  - General vocab (taste/mental model): `watertight compartments, blast-radius cap, stop one slow target from starving others`
  - Technical vocab (mechanism/protocol): `connection/thread/worker pool partitioning, per-domain concurrency semaphore, queue isolation, cell-based isolation`
- **Verify type:** `deterministic`
- **Symptom (EN, 1 line):** One slow or stalled target exhausts the shared worker pool, connection pool, or memory budget so unrelated healthy targets stop making progress.
- **Symptom aliases (ID/EN):** `["satu website lambat bikin scraper domain lain ikut berhenti", "shared pool kehabisan koneksi", "noisy neighbor starves workers", "blast radius isolation", "healthy domains blocked by slow domain"]`
- **Disprove first (simpler lookalike bugs):** Check whether global host CPU, RAM, disk I/O, or DB write lock is saturated first — partitioning pools inside a single starved box won't fix a box-level resource bottleneck.
- **Normal vs Failure:**
  - Failure: All domains/tenants share one unbounded FIFO queue and one global HTTP/browser pool; a 30s tarpit on Domain A occupies 100% of worker slots and halts Domain B.
  - Normal: Dedicated concurrency caps, connection pools, or separate queues isolate per-dependency/per-tenant resources (e.g., max `k` in-flight tasks per domain, separate browser vs lightweight HTTP pools) so Domain A saturates only its own slot budget.
- **When NOT to use:** Tiny single-target pipelines where dedicated pools waste idle capacity and add config complexity without multiple failure domains to separate.
- **Verify check:** Stall 1 target domain with synthetic 30s latency while running normal traffic to a healthy domain; assert healthy domain p95 latency and throughput remain within baseline and stalled domain caps at its allocated pool limit.
- **Suggested params (optional):** `max_inflight_per_domain: { default: 4, range: "1-20" }`, `pool_queue_limit: { default: 100, range: "20-1000" }` — Note: Leave total sum bounded by container RAM/FD limits; over-partitioning wastes idle capacity.
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Rule out host-wide CPU/RAM/FD/DB saturation before blaming shared pools.
- MUST: Partition concurrency semaphores, connection pools, or queues by domain/priority.
- MUST NOT: Mix slow/fast targets or HTTP/browser jobs in one uncapped shared pool.
- VERIFY: A 30s delay on target A caps A at `max_inflight_per_domain` while B stays at baseline.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead` — `"If the hull of a ship is compromised, only the damaged section fills with water, which prevents the ship from sinking."` / `"When the consumer sends a request to a misconfigured or unresponsive service, the resources that the client's request uses might remain unavailable for an extended period."`
  - `https://sre.google/sre-book/addressing-cascading-failures/` — `"A cascading failure is a failure that grows over time as a result of positive feedback."`
  - `https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/circuit_breaking` — `"Each circuit breaking limit is configurable and tracked on a per upstream cluster and per priority basis."`

### 5. `rate-limit-discipline` — Rate-Limit Signaling & Per-Domain Backpressure (`429` / `Retry-After`)
- **Action:** `new`
- **Layer Bridge:**
  - General vocab (taste/mental model): `polite pacing, respect wait signal, don't burn sessions on 429`
  - Technical vocab (mechanism/protocol): `HTTP 429 Too Many Requests, Retry-After header, token bucket, per-domain throttling, structured error contract`
- **Verify type:** `deterministic`
- **Symptom (EN, 1 line):** Client treats HTTP `429` as a dead session/proxy, rotates immediately without slowing down, and escalates throttling into hard bans.
- **Symptom aliases (ID/EN):** `["kena 429 malah langsung ganti proxy dan retry terus", "header Retry-After diabaikan", "ignoring 429 Retry-After", "burning proxy pool on rate limits", "confusing 429 throttle with 403 block"]`
- **Disprove first (simpler lookalike bugs):** Inspect the exact HTTP status and structured response body/headers — verify it is a rate limit (`429` / Cloudflare `1015`) and NOT an intentional access ban (`403` / `1005`) or origin overload (`503`), and check whether `robots.txt` `Crawl-delay` or documented API quota already caps the target lower than your worker concurrency.
- **Normal vs Failure:**
  - Failure: Client discards/rotates sessions on `429` and keeps hammering the same domain at full concurrency, burning healthy IPs/sessions and converting temporary throttles into hard blocks.
  - Normal: Client pauses *that domain's* token bucket for `Retry-After` (delta-seconds or HTTP-date, with jittered backoff fallback when absent), leaves healthy sessions intact, and stops immediately on explicit permanent `403` blocks.
- **When NOT to use:** Do not conflate with a downstream server returning `403` policy denial (stop and reassess/escalate, do not wait-and-hammer) or `500` app bug.
- **Verify check:** Mock a `429` response with `Retry-After: 5` on domain A alongside `200` on domain B: assert next request to A waits ≥5s, domain A's session/identity is retained (not retired), domain B runs unthrottled, and `403` stops without retry.
- **Suggested params (optional):** `max_retry_after_s: { default: 300, range: "30-3600" }`, `default_tokens_per_min: { default: 30, range: "5-300" }` — Note: If `Retry-After` exceeds worker lease or task SLA, re-enqueue with delay rather than sleeping inside the worker slot.
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Separate `429` (throttle) from `403` (ban/auth) and `503`; read `Retry-After`.
- MUST: Pause only that domain for `Retry-After` (or jittered backoff), keep session, re-enqueue long waits.
- MUST NOT: Retire sessions on `429` or sleep inside an active worker lease.
- VERIFY: Mocked `429` + `Retry-After: 5` pauses only that domain >=5s; session stays usable.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://datatracker.ietf.org/doc/html/rfc6585` — `"The response representations SHOULD include details explaining the condition, and MAY include a Retry-After header indicating how long to wait before making a new request."`
  - `https://crawlee.dev/js/docs/guides/session-management` — `"Retiring a session on HTTP 429 burns proxies without slowing anything down — the site is asking you to wait, not telling you the session is unwelcome."`
  - `https://blog.cloudflare.com/instant-purge-for-all/` — `"the refill rate represents the consistent rate of requests a user can send in a given period while the bucket size represents the maximum burst of requests available."`
  - `https://blog.cloudflare.com/rfc-9457-agent-error-pages/` — `"Instead of just \"Access denied,\" the agent will be instructed: \"This block is intentional: do not retry, contact the site owner.\""`

### 6. `poison-pill-quarantine` — Poison-Pill Quarantine & Partial Batch Failure
- **Action:** `contrast-with:idempotent-retry`
- **Layer Bridge:**
  - General vocab (taste/mental model): `one bad job blocks the line, dead-letter quarantine, skip bad item in batch`
  - Technical vocab (mechanism/protocol): `poison-pill message, maxReceiveCount redrive policy, partial batch response (reportBatchItemFailures), DLQ retention clock`
- **Verify type:** `deterministic`
- **Symptom (EN, 1 line):** A single malformed or crashing job loops indefinitely in the queue or forces valid sibling messages in the same batch to re-run over and over.
- **Symptom aliases (ID/EN):** `["satu task nyangkut bikin seluruh queue berhenti", "satu pesan rusak bikin satu batch retry terus", "poison pill stalls queue", "oldest message age alert stuck", "DLQ messages disappeared before triage"]`
- **Disprove first (simpler lookalike bugs):** Confirm consumer workers aren't simply down, throttled, or lacking IAM/DB permissions (`ReceiveMessage` denied won't increment receive count or populate the DLQ), and verify the failure is message-specific rather than a broken deploy failing 100% of messages.
- **Normal vs Failure:**
  - Failure: Without a redrive cap, a crashing payload repeats forever, consumes worker CPU, and distorts `oldest_message_age` alarms; in batch consumers, one bad item rejects the whole batch (valid siblings redeliver and eventually land in DLQ too).
  - Normal: Source queue attaches a DLQ with explicit `maxReceiveCount`, batch consumers return per-item failures (`partial batch response`), DLQ retention exceeds source retention (accounting for standard-queue enqueue-time clocks), and DLQ redrive runs in controlled throttled batches.
- **When NOT to use:** Do not use DLQ as a producer overflow buffer (producers failing to enqueue never hit a consumer DLQ), and do not auto-redrive the entire DLQ blindly at once after recovery without fixing the root cause.
- **Verify check:** Enqueue 1 deterministically malformed message inside a batch of 10 valid messages: assert the 9 valid messages succeed once and are deleted, while only the 1 poison item increments attempts up to `maxReceiveCount`, moves to DLQ, and triggers the DLQ depth alarm.
- **Suggested params (optional):** `max_receive_count: { default: 5, range: "3-5" }`, `dlq_retention_days: { default: 14, range: "4-14" }` — Note: Lower `max_receive_count` risks pushing healthy messages into DLQ during transient backlog spikes; standard SQS retention starts at original enqueue time, not DLQ arrival.
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Confirm failure is message-specific, not outage/auth/bad deploy blocking receives.
- MUST: Attach DLQ with `maxReceiveCount`, emit partial batch failures, lengthen DLQ retention, alert depth > 0.
- MUST NOT: Loop malformed items forever, fail full batches for 1 bad item, or bulk-redrive blindly.
- VERIFY: 1 bad item in a 10-item batch acks 9 once and quarantines only the poison item.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/capturing-problematic-messages.html` — `"Including a poison pill message in a queue can distort the ApproximateAgeOfOldestMessage CloudWatch metric by giving an incorrect age of the poison pill message."`
  - `https://docs.aws.amazon.com/prescriptive-guidance/latest/lambda-event-filtering-partial-batch-responses-for-sqs/benefits-partial-batch-responses.html` — `"a single failed (poison-pill) message can cause a Lambda function to retry a message batch multiple times. These message batch retries can decrease an application's performance—even if your function code is idempotent and capable of handling messages multiple times."`
  - `https://aws.amazon.com/blogs/architecture/testing-application-resilience-with-amazon-sqs-and-aws-fault-injection-service/` — `"Configure a DLQ for every queue. It's a consumer-side safety net for poison messages, not a producer overflow buffer. Set maxReceiveCount to the number of processing attempts that make sense for your workload (typically 3 to 5)."`

### 7. `visibility-lease-heartbeat` — Visibility Timeout, Heartbeat Extension & Fencing
- **Action:** `contrast-with:idempotent-retry`
- **Layer Bridge:**
  - General vocab (taste/mental model): `task handed out twice while still running, zombie worker overwrite, proof-of-life renewal`
  - Technical vocab (mechanism/protocol): `visibility timeout, worker lease heartbeat, ChangeMessageVisibility, monotonic fencing token, phase-split timeout`
- **Verify type:** `deterministic`
- **Symptom (EN, 1 line):** Slow jobs get redelivered to a second worker mid-flight (causing overlap or false DLQ redrive), or a paused worker wakes up and overwrites fresher state.
- **Symptom aliases (ID/EN):** `["job masih jalan tapi diambil worker lain", "task duplikat padahal worker belum crash", "visibility timeout expired mid-job", "stale worker overwrote new result", "GC pause broke distributed lock"]`
- **Disprove first (simpler lookalike bugs):** Confirm the first worker isn't genuinely deadlocked/OOM-killed or missing an explicit ack/delete call after success, and check whether navigation timeout and handler timeout are silently summed or mis-accounted.
- **Normal vs Failure:**
  - Failure: Static visibility timeout shorter than p99 task runtime causes premature redelivery and overlapping writes; blindly cranking it to hours delays dead-worker crash recovery. Without monotonic fencing tokens, a GC-paused/stalled worker can commit stale writes after lease expiry.
  - Normal: Start with a short initial lease sized for fast crash detection, renew via periodic heartbeat while making real forward progress (bounding max lifetime — e.g., SQS 12h cap), release lease (`timeout = 0`) on deliberate abort, split navigation vs handler timeouts, and reject stale commits via monotonic fencing tokens where correctness matters.
- **When NOT to use:** Short sub-second handlers where a simple fixed lease ≥ `6×` p99 runtime is simpler and heartbeats add unnecessary API calls; also never send heartbeats from an unconditional background timer disconnected from actual task progress (hides deadlocks).
- **Verify check:** Run a task sleeping `2.5×` initial `lease_s` with heartbeat active and verify receive count stays `1` with zero duplicate start; then `SIGSTOP`/kill worker without heartbeat and verify task reappears after `~lease_s`; for shared writes, verify an older fencing token is rejected after a newer token commits.
- **Suggested params (optional):** `initial_lease_s: { default: 120, range: "30-300" }`, `heartbeat_interval_s: { default: 40, range: "10-100" }` — Note: Heartbeat every `~1/3` of lease window; account for platform hard caps (e.g., 12h max visibility timeout in SQS).
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Rule out hung/OOM workers, missing ack/delete, or summed nav+handler timeouts.
- MUST: Use short initial lease, progress-linked heartbeat renewal, timeout=0 abort, and fencing tokens on writes.
- MUST NOT: Set multi-hour static leases, run blind heartbeats, or trust TTL alone for write safety.
- VERIFY: 2.5x-lease job has receive count 1; killed worker releases at `lease_s`; stale token rejected.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html` — `"Implement a heartbeat mechanism to periodically extend the visibility timeout, ensuring the message remains invisible until processing is complete."` / `"Keep in mind that the visibility timeout has a maximum limit of 12 hours from when the message is first received. Extending the timeout doesn't reset this 12-hour limit."`
  - `https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html` — `"However, if the GC pause lasts longer than the lease expiry period, and the client doesn't realise that it has expired, it may go ahead and make some unsafe change."` / `"the storage server remembers that it has already processed a write with a higher token number (34), and so it rejects the request with token 33."`
  - `https://crawlee.dev/blog/crawlee-v4` — `"In v3, navigation ran inside the request handler's time window and the two limits were added up, plus a ten-second buffer."`

### 8. `egress-asn-and-session-coherence` — Egress ASN Classification & Identity-Bound Sticky Sessions
- **Action:** `contrast-with:cost-per-successful-task`
- **Layer Bridge:**
  - General vocab (taste/mental model): `blocked at low rate, wrong IP neighborhood, identity mismatch mid-session`
  - Technical vocab (mechanism/protocol): `ASN classification (hosting vs ISP), Error 1005 ASN block, session-bound proxy affinity, atomic session retirement`
- **Verify type:** `trace`
- **Symptom (EN, 1 line):** Requests fail with `403`/challenges immediately at very low request rates, or multi-step authenticated flows lose session state mid-workflow.
- **Symptom aliases (ID/EN):** `["bot tiba-tiba kena blokir IP padahal rate request rendah", "request pertama dari cloud langsung 403", "session logout sendiri pas ganti proxy", "ASN hosting blocked before rate limit", "datacenter vs ISP vs residential mismatch", "cookie reused across rotated IPs"]`
- **Disprove first (simpler lookalike bugs):** Check HTTP status/error code (`1005` ASN ban vs `1015`/`429` rate limit vs `401` expired auth), verify whether the site intentionally prohibits automated access (respect robots/ToS or request an official API/allowlist first), and rule out a cookie-jar bug before changing proxy tiers.
- **Normal vs Failure:**
  - Failure: Traffic egresses from a hosting-classified cloud ASN flagged before the first rate threshold, OR per-request IP rotation breaks session-cookie/IP affinity causing repeated re-auth/CSRF failures, OR a blocked session drops only its cookie while reusing the flagged IP (or vice versa).
  - Normal: For authorized/lawful access, classify the egress path (cloud/datacenter vs static ISP vs approved egress) and measure *cost per successful request* (not $/GB); bind cookie jar, auth tokens, and egress IP into one session object with sticky affinity for stateful flows, and retire the entire bundle atomically on confirmed blocks.
- **When NOT to use:** Never use residential proxy rotation to circumvent explicit site prohibitions, ToS, authentication walls, or security controls; for partner APIs and public data portals without ASN blocks, prefer static dedicated egress with allowlisting.
- **Verify check:** Log response status, provider error code (e.g., `1005`), egress ASN + `as.type`, and `session_id` per request: assert stateful flows reuse one `(session_id, proxy_ip, cookie_jar)` tuple until completion or explicit `retire()`, and compare total cost per 200 OK across authorized egress options.
- **Suggested params (optional):** `max_error_score: { default: 3, range: "2-5" }`, `sticky_ttl_min: { default: 15, range: "5-60" }` — Note: Align sticky window with target session cookie TTL; use `markBad` for transient 5xx/timeouts and terminal `retire` only for confirmed identity blocks.
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Read error code (`1005` ASN vs `429` rate vs `401` auth), check API/ToS, rule out cookie bugs.
- MUST: Bind cookies, auth, and egress IP into one sticky session; retire atomically on confirmed blocks.
- MUST NOT: Rotate IPs mid-session, reuse burnt cookies/IPs, or bypass explicit site denials.
- VERIFY: Traces keep one `(session_id, egress_ip, cookie_jar)` per flow; `markBad` vs `retire` stay distinct.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1005/` — `"Errors 1005 Access Denied: Autonomous System Number (ASN) banned. This error indicates that access to the website is denied due to the banning of the Autonomous System Number (ASN)."`
  - `https://ipinfo.io/blog/detect-datacenter-proxies` — `"A hosting classification tells you the network belongs to a cloud or hosting operator; an isp classification on the same lookup is what distinguishes a datacenter address from a residential one."` / `"Across the services we currently track, about 88% of the addresses sold as datacenter proxies do sit on hosting-classified networks. The other 12% are announced by consumer ISPs."`
  - `https://crawlee.dev/js/docs/guides/session-management` — `"When a session gets blocked, the whole bundle is thrown away at once and a fresh identity takes over, rather than reusing a burnt IP with new cookies (or vice versa)."`
  - `https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html` — `"Web applications should require reauthentication after high-risk events such as: Changes to critical user information (e.g., password, email address) Login attempts from new or suspicious IP addresses or devices."`

### 9. `transport-fingerprint-mismatch` — Transport / TLS Fingerprint Drift (Diagnostic)
- **Action:** `contrast-with:egress-asn-and-session-coherence`
- **Layer Bridge:**
  - General vocab (taste/mental model): `client looks different at the wire level, sudden block after runtime update`
  - Technical vocab (mechanism/protocol): `TLS ClientHello, JA3/JA4 fingerprint, ALPN negotiation, HTTP/2 vs HTTP/1.1 mismatch, JA4 Signals`
- **Verify type:** `trace`
- **Symptom (EN, 1 line):** Legitimate low-rate HTTP clients or newly upgraded runtimes get flagged/blocked at the edge even from clean IPs and normal request rates.
- **Symptom aliases (ID/EN):** `["curl jalan atau gagal padahal rate rendah dan IP bersih", "habis upgrade browser/library tiba-tiba kena challenge", "TLS fingerprint mismatch", "JA3 JA4 block after Chrome update", "HTTP client blocked while browser works on same IP"]`
- **Disprove first (simpler lookalike bugs):** Rule out IP/ASN bans (`1005`), rate limits (`429`/`1015`), missing/expired cookies, wrong SNI/`Host` header (`1013`), and outdated TLS CA bundles or ciphers *before* blaming JA3/JA4 fingerprinting.
- **Normal vs Failure:**
  - Failure: Operators misdiagnose edge blocks by only tweaking `User-Agent` headers or buying more IPs, ignoring that TLS ClientHello (cipher suites, extensions, ALPN `h2` vs `http/1.1`) or browser-upgrade JA3/JA4 drift contradicts the declared client identity — or conversely, defenders hard-block a raw JA3 hash and accidentally drop legitimate upgraded browsers.
  - Normal: Diagnose across layers (ASN + TLS handshake + ALPN + `Accept`/UA consistency). On the client side, use honest bot identification or an official API / standard browser engine when JS/browser semantics are required; on the defender side, pair JA4 with inter-request signals rather than hard-blocking static JA3 hashes.
- **When NOT to use:** Out-of-scope for spoofing fingerprints to bypass security controls against a target's authorization policy; apply strictly for root-cause diagnosis, browser-upgrade regressions, and defender-side bot-management tuning.
- **Verify check:** Compare TLS ClientHello / negotiated ALPN (`h2` vs `http/1.1`) and edge error/ray-ID logs between the failing client and a baseline client on the *exact same egress IP* to isolate transport-layer classification from IP/rate-limit rules.
- **Suggested params (optional):** `none` — Note: Diagnostic concept; no universal numeric threshold (signals vary across edge providers and browser versions).
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Rule out ASN/IP bans (`1005`), `429`, Host/SNI mismatch (`1013`), cookies, and stale TLS CA.
- MUST: Diff TLS/ALPN (`h2`/`http/1.1`) and UA on the same IP; defenders pair JA4 with inter-request signals.
- MUST NOT: Rotate `User-Agent` or add IPs for TLS mismatches, or spoof fingerprints to evade blocks.
- VERIFY: Edge Ray ID or ClientHello diff isolates TLS/ALPN vs IP/ASN or rate-limit rejection.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://blog.cloudflare.com/ja4-signals/` — `"In early 2023, Google implemented a change in Chromium-based browsers to shuffle the order of TLS extensions – a strategy aimed at disrupting the detection capabilities of JA3 and enhancing the robustness of the TLS ecosystem."` / `"When JA3 was released, we saw some scenarios where customers were surprised by traffic from a new JA3 fingerprint and blocked it, only to find the fingerprint was a new browser release, or an OS update had caused a change in the fingerprint used by their mobile device."`
  - `https://ipinfo.io/blog/detect-datacenter-proxies` — `"Group 2: Device and TLS fingerprints, browser timezone and language settings, and request behavior over time all describe the client making the request."`
  - `https://crawlee.dev/blog/crawlee-v4` — `"The default HTTP client has changed, so compare block rates on your target site."`

### 10. `ephemeral-browser-isolation` — Ephemeral Browser Context & Container Process Reaping
- **Action:** `new`
- **Layer Bridge:**
  - General vocab (taste/mental model): `clean slate per job, works on laptop crashes in Docker, leaking browser tabs/zombies`
  - Technical vocab (mechanism/protocol): `ephemeral BrowserContext, /dev/shm (--ipc=host), PID 1 init (tini / --init), zombie process reaping, non-root seccomp sandbox, idle timeout`
- **Verify type:** `deterministic`
- **Symptom (EN, 1 line):** Automation works locally on a laptop but leaks cookies/state across jobs, crashes randomly with `Target closed`/OOM, or accumulates `<defunct>` zombie Chrome processes in Linux containers.
- **Symptom aliases (ID/EN):** `["scraper jalan di laptop tapi gagal atau bocor state di server", "browser crash di Docker", "cookie/session kebawa ke job berikutnya", "zombie Chrome defunct numpuk di container", "Target closed OOM /dev/shm Chromium"]`
- **Disprove first (simpler lookalike bugs):** Rule out missing OS fonts/shared libraries (`--with-deps`), architecture/musl mismatch (Alpine lacks official Playwright Firefox/WebKit builds), wrong executable version mismatch, or normal page-level selector timeouts before tuning container flags.
- **Normal vs Failure:**
  - Failure: Reusing a single browser context (trying to manually clear cookies) leaks storage/visited state between tasks; launching Chromium as root without `seccomp` drops the browser sandbox; default 64MB `/dev/shm` crashes renderer tabs; running Node/Python directly as PID 1 leaves orphaned Chrome/crashpad children `<defunct>`; abandoned sessions keep browsers alive indefinitely.
  - Normal: Spawn one fresh ephemeral `BrowserContext` per task and close it in `finally`; run untrusted pages as a non-root user with `seccomp` sandbox enabled; configure `--init`/`tini` as PID 1 to reap orphaned subprocesses; provide adequate shared memory (`--ipc=host` or sized `shm_size`); enforce an `--idle-timeout` to reap abandoned sessions.
- **When NOT to use:** Do not use `--ipc=host` in untrusted multi-tenant hosts where sharing the host IPC namespace violates isolation boundaries (prefer an explicit container `shm_size` instead); do not skip `seccomp`/non-root isolation when visiting untrusted external pages.
- **Verify check:** Run `N=20` sequential/concurrent jobs (including forced exceptions and dropped clients) inside the production container image: assert zero cookie/localStorage bleed between job `i` and `i+1`, zero `Target closed` / `/dev/shm` OOM crashes, `ps -eo pid,ppid,stat,cmd | grep defunct` stays `0`, and `id` inside container is non-root for untrusted scraping.
- **Suggested params (optional):** `shm_size_mb: { default: 512, range: "256-2048" }`, `idle_timeout_ms: { default: 600000, range: "60000-1800000" }` — Note: Prefer explicit `shm_size` over `--ipc=host` in multi-tenant environments; pair `--init`/`tini` with explicit `finally` teardown.
- **Draft agent stub (<=120 tok):**
  ```markdown
- CHECK FIRST: Rule out missing OS deps, Alpine/musl builds, image version skew, and selector timeouts.
- MUST: Use fresh `BrowserContext` per job closed in `finally`, `tini`/`--init`, sized `/dev/shm`, non-root `seccomp`, `idle_timeout`.
- MUST NOT: Reuse contexts, run Node as PID 1, run root unsandboxed on untrusted sites, or leak idle browsers.
- VERIFY: After 20 jobs with throws/disconnects: 0 state bleed, 0 `<defunct>` PIDs, RAM returns to baseline.
```
- **Evidence (verified primary source, NOT dictionary):**
  - `https://playwright.dev/docs/browser-contexts` — `"The problem with cleaning up in between tests is that it can be easy to forget to clean up and some things are impossible to clean up such as \"visited links\"."`
  - `https://playwright.dev/docs/docker` — `"Using --init Docker flag is recommended to avoid special treatment for processes with PID=1. This is a common reason for zombie processes. Using --ipc=host is recommended when using Chromium. Without it, Chromium can run out of memory and crash."` / `"For web scraping or crawling, we recommend to create a separate user inside the Docker container and use the seccomp profile."`
  - `https://github.com/microsoft/playwright-mcp/issues/1769` — `"The zombies are Chrome's own children (chrome_crashpad_handler, zygote processes). When a browser closes they get orphaned and reparented to PID 1. Node only reaps processes it spawned itself, so they stay <defunct>."`

---

## Rejected Fluff (Do Not Promote)
Terms encountered during research that were **excluded** (and why), so future scouts skip them:
- `captcha-bypass` / `anti-detect-stealth` — Explicitly out of scope per brief; brittle evasion arms race rather than durable, lawful resilience architecture.
- `proxy-pool-size` — Marketing vanity metric; raw claimed IP counts often double-count shared/resold pools and hide ASN misclassification. Covered structurally by `egress-asn-and-session-coherence` + `cost-per-successful-task`.
- `user-agent-rotation` — Cargo-cult folklore; cycling `User-Agent` strings without coherent cookies, IP/ASN, and TLS/ALPN state increases anomaly signals instead of diagnosing root cause.
- `naive-retry-loop` / `exponential-sleep` — Anti-pattern (the bug itself), not a leverage principle; un-jittered fixed/exponential sleeps cause synchronized retry waves.
- `just-increase-timeout` — Cargo-cult bandage that ties up sockets/memory on hung origins and delays crash redelivery; replaced by `visibility-lease-heartbeat` and `circuit-breaker`.
- `redis-redlock-for-correctness` — Tool-specific buzzword; non-monotonic TTL locks fail under GC pauses/packet delays without fencing tokens (per Kleppmann).
- `headless-mode` — Browser runtime flag, not a failure-mode-compressing concept; conflates rendering mode with isolation and process teardown.
- `high-availability` / `fault-tolerance` — Non-falsifiable umbrella fluff (same class as `clean-code` in `research/rejected.md`).

## Unresolved Questions / Needs Human Taste Call
- **Split #10 into two cards?** `ephemeral-browser-isolation` currently pairs *state isolation* (`BrowserContext` clean slate, non-root `seccomp` sandbox) with *container lifecycle* (`--init`/`tini` PID 1 zombie reaping, `/dev/shm` sizing, `idle_timeout`). Main Editor should decide whether 1 tight card keeps `dist/llms.txt` leaner or whether splitting `browser-process-reaping` helps deterministic container debugging.
- **Admission bar for #9 (`transport-fingerprint-mismatch`):** Strictly diagnostic and backed by Cloudflare's JA4 write-up, but adjacent to anti-bot topics. Main Editor should confirm the wording keeps it clearly on the diagnostic/defender/upgrade-regression side with zero evasion prescriptions.
- **Exact `cost-per-successful-task` cross-link vs separate proxy card:** `egress-asn-and-session-coherence` deliberately avoids re-stating effective-cost math (`cost-per-successful-task` already owns that in `routing-economics`), and uses `contrast-with:cost-per-successful-task`. Confirm if Editor prefers `new` + explicit `contrast_with` field instead of `Action: contrast-with:...`.
