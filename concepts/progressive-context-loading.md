---
id: progressive-context-loading
pillar: orchestration-context
status: proven
verify_type: trace
general_vocab:
  - progressive-disclosure
  - minimal-context
technical_vocab:
  - progressive-context-loading
  - two-stage-index-routing
  - llms-txt-index
context_nouns: [docs, repo, knowledge, llms, agents, skills, index, read, load, token, bloat, context]
symptom_en: "Agent reads entire repo or bloated docs before finding one relevant rule"
symptom_aliases:
  - "agent baca semua file"
  - "startup boros token"
  - "agents md kepanjangan"
  - "baca repo kebanyakan"
  - "index terlalu gendut"
  - "context kebanjiran"
disprove_first: "Rule out poor filenames or missing TOC forcing brute scans."
contrast_with:
  - tool-compaction
related:
  - tool-compaction
params:
  index_max_tokens: { default: 800, range: "400-1000" }
  max_leaf_reads: { default: 3, range: "1-5" }
params_note: "Split flat index past ~35-40 cards."
agent_must: "Read EN index (<={{params.index_max_tokens}} tok), then <= {{params.max_leaf_reads}} compiled leaf stubs."
agent_must_not: "Load all docs upfront or dump bilingual aliases into llms.txt."
agent_verify: "Confirm read trace: 1 index + <= {{params.max_leaf_reads}} leaf reads under budget."
visual: none
evidence:
  - source: "leverage-vocab v1.2 review"
    verified: "2026-12"
    note: "Two-stage routing keeps context bounded under ~1,500 tokens even at 500 entries."
---

# Progressive Context Loading

Memecah basis pengetahuan menjadi lapisan indeks super ramping → file daun spesifik, sehingga agent hanya menarik informasi yang dibutuhkan untuk tugas saat ini.

## Normal vs Failure Mode
- **Failure:** `AGENTS.md` membengkak jadi ribuan baris atau agent membaca puluhan file sekaligus hanya untuk menjawab satu bug UI.
- **Normal:** Agent membaca `llms.txt` (≤`index_max_tokens`, English-only), lalu membuka paling banyak `max_leaf_reads` stub terkompilasi yang relevan.

## When Not To Use
- Jika seluruh basis aturan proyek hanya 2–3 file kecil (<500 token total): lapisan indeks justru menambah satu round-trip tool call tanpa penghematan nyata.

## Verify
- Beri agent tugas spesifik dan periksa log pembacaan file: pastikan hanya indeks + 1–`max_leaf_reads` file target yang dibaca.

## Prompt Koreksi
"Repro/trace: [TRACE/REPRO: list files agent loaded unnecessarily + token count]. Introduce a compact English-only index capped at index_max_tokens={{params.index_max_tokens}} tokens pointing to self-contained leaf files, and instruct the agent to load at most max_leaf_reads={{params.max_leaf_reads}} leaf files per task. Skip indirection if total docs <500 tokens."
