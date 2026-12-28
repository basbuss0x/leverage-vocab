---
id: cost-per-successful-task
pillar: routing-economics
status: draft
verify_type: deterministic
general_vocab:
  - unit-economics
  - quality-adjusted-cost
technical_vocab:
  - cost-per-successful-task
  - degraded-fallback
  - per-token-routing
context_nouns: [model, router, fallback, cheap, expensive, price, retry, budget, api, token, cost, billing, provider]
symptom_en: "Cheaper model/provider silently fails more often and costs more after retries"
symptom_aliases:
  - "model murah malah mahal"
  - "fallback diam-diam rusak"
  - "boros retry"
  - "biaya token bengkak"
  - "provider murah sering gagal"
  - "routing salah model"
disprove_first: "Rule out broken prompt/schema or 429s failing on all tiers."
contrast_with:
  - pass-power-k-gate
related:
  - pass-power-k-gate
params:
  max_retries_before_escalate: { default: 2, range: "1-3" }
params_note: "Excludes human QA time."
agent_must: "Rank by cost/success = attempts*cost/pass_rate; escalate after {{params.max_retries_before_escalate}} same-class fails; log fallbacks."
agent_must_not: "Pick solely on $/1M tokens, retry schema errors, or fall back silently."
agent_verify: "Report pass rate, avg attempts, fallback count, $/success (note QA excluded)."
visual: none
evidence:
  - source: "@advenavena stack"
    verified: "2026-12"
    note: "Per-token routing + fallback only pays off when silent degradation is surfaced."
---

# Cost Per Successful Task

Mengukur ekonomi model/provider berdasarkan **biaya efektif untuk satu tugas yang benar-benar selesai**, bukan harga mentah per 1 juta token.

## Normal vs Failure Mode
- **Failure:** Router memakai provider 5× lebih murah yang sering gagal diam-diam (*degraded fallback*) atau memicu retry berulang—akhirnya total biaya token dan waktu review manusia lebih mahal daripada model utama.
- **Normal:** Setiap fallback dicatat terang-terangan, retry dibatasi `max_retries_before_escalate` sebelum eskalasi ke tier lebih kuat, dan evaluasi menampilkan biaya efektif per sukses.

## When Not To Use
- Prototipe satu kali pakai atau beban kerja latensi ekstrem di mana kualitas tidak diukur berulang (cukup satu batas timeout dan log sederhana).

## Verify
- Bandingkan metrik 2 provider pada set tugas yang sama: `biaya_per_call * rata_rata_attempt / rasio_sukses`, plus catatan jumlah eskalasi dan waktu QA manusia.

## Prompt Koreksi
"Repro/trace: [TRACE/REPRO: paste provider retry count, fallback log, and $/call]. Route tasks by cost-per-successful-task instead of raw token price. Log every degraded fallback explicitly and escalate to a stronger tier after max_retries_before_escalate={{params.max_retries_before_escalate}} failures of the same class. Note that token math excludes human QA time."
