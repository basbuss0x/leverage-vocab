---
id: idempotent-retry
pillar: scraping-infra
status: proven
verify_type: deterministic
general_vocab:
  - safe-failure
  - blast-radius-containment
technical_vocab:
  - idempotency-key
  - dedup-window
  - exponential-backoff
  - dead-letter-queue
context_nouns: [retry, duplicate, notif, webhook, queue, job, worker, email, payment, post, timeout, dobel, ganda]
symptom_en: "Duplicate notifications, writes, or charges when a failed task retries"
symptom_aliases:
  - "notif dobel"
  - "eksekusi ganda"
  - "pesan kekirim dua kali"
  - "webhook duplikat"
  - "retry bikin dobel"
  - "write ganda pas timeout"
  - "job jalan dua kali"
disprove_first: "Rule out double UI submit or duplicate worker/cron first."
contrast_with:
  - cost-per-successful-task
related:
  - pass-power-k-gate
params:
  max_attempts: { default: 3, range: "2-5" }
  dedup_ttl_hours: { default: 24, range: "1-72" }
params_note: "TTL >= upstream max retry window."
agent_must: "Atomic idempotency key (TTL={{params.dedup_ttl_hours}}h), backoff max={{params.max_attempts}}, DLQ."
agent_must_not: "Blind-retry non-idempotent POST or terminal 4xx (except 408/429)."
agent_verify: "Prove duplicate key => 1 side-effect; terminal 4xx => DLQ."
visual: none
evidence:
  - source: "nglif.com"
    verified: "2026-12"
    note: "Action / Record / Retry with idempotency prevents double side-effects in notification queues."
---

# Idempotent Retry & Dedup Window

Menjamin bahwa pengulangan tugas akibat timeout jaringan atau crash worker hanya menghasilkan **tepat satu efek samping** (*Action / Record / Retry*).

## Normal vs Failure Mode
- **Failure:** Request pertama sebenarnya berhasil tetapi respons putus di tengah jalan; worker melakukan retry buta sehingga notifikasi, email, atau mutasi database terjadi dua kali.
- **Normal:** Setiap aksi membawa `idempotency_key` unik yang dicatat secara atomik selama `dedup_ttl_hours`, retry dibatasi `max_attempts` dengan *exponential backoff*, dan error permanen (4xx kecuali 408/429) langsung masuk *dead-letter queue*.

## When Not To Use
- Operasi baca murni (`GET`, SELECT tanpa mutasi) yang sudah aman diulang secara alami—jangan menambah tabel kunci dedup tanpa efek samping.

## Verify
- Kirim dua request identik dengan `idempotency_key` sama secara paralel/berurutan: tepat 1 side-effect tercatat.
- Simulasikan error 400 permanen: tidak di-retry dan langsung diarahkan ke DLQ.

## Prompt Koreksi
"Repro/trace: [TRACE/REPRO: confirm not duplicate UI click/cron; paste job/webhook ID and retry log]. Guard retried side-effects with an atomic idempotency key stored for dedup_ttl_hours={{params.dedup_ttl_hours}}h, bounded exponential backoff (max_attempts={{params.max_attempts}}), and a dead-letter queue. Never blindly retry non-idempotent POSTs or terminal 4xx errors."
