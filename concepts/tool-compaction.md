---
id: tool-compaction
pillar: orchestration-context
status: proven
verify_type: trace
general_vocab:
  - context-hygiene
  - attention-budgeting
technical_vocab:
  - tool-output-compaction
  - context-rot
  - lost-in-the-middle
context_nouns: [context, token, chat, prompt, memory, transcript, log, tool, truncation, compaction, spotlight, agent]
symptom_en: "Long agent session forgets initial goal or degrades after noisy tool dumps"
symptom_aliases:
  - "agent lupa tujuan awal"
  - "chat makin panjang makin ngelantur"
  - "context penuh"
  - "boros token"
  - "tool output kegedean"
  - "context rot"
  - "agent halu di akhir sesi"
disprove_first: "Rule out vague goal/prompt or wrong model tier before context size."
contrast_with:
  - progressive-context-loading
related:
  - progressive-context-loading
params:
  max_tool_lines: { default: 80, range: "40-150" }
  keep_tail_lines: { default: 30, range: "15-60" }
params_note: "Keep raw output on disk for grep."
agent_must: "Compact outputs >{{params.max_tool_lines}} lines: unique errors + last {{params.keep_tail_lines}} lines; save full dump."
agent_must_not: "Paste multi-MB dumps verbatim or drop error lines when truncating."
agent_verify: "Report before/after line/token count and confirm key error survives."
visual: none
evidence:
  - source: "@advenavena stack"
    verified: "2026-12"
    note: "Tool compaction (e.g., Spotlight) keeps long-horizon runs coherent."
---

# Tool Output Compaction

Menjaga anggaran perhatian (*attention budget*) agent pada sesi panjang dengan memadatkan keluaran tool mentah (HTML, log build, JSON besar) sebelum masuk ke jendela konteks.

## Normal vs Failure Mode
- **Failure:** Satu perintah test atau curl membuang 3.000 baris log ke konteks, menenggelamkan instruksi awal dan menyebabkan *context rot* pada langkah-langkah berikutnya.
- **Normal:** Output di atas `max_tool_lines` diringkas (menyimpan baris error unik + `keep_tail_lines` terakhir), sementara file mentah disimpan di disk agar agent bisa `grep` hanya bagian yang diperlukan.

## When Not To Use
- Saat debugging diff/stack trace pendek yang seluruh isinya sudah di bawah `max_tool_lines`—jangan memotong konteks yang memang sudah ringkas.

## Verify
- Jalankan perintah ber-output besar dan cek jumlah baris/token yang masuk ke prompt serta pastikan pesan error inti tidak ikut terbuang.

## Prompt Koreksi
"Repro/trace: [TRACE/REPRO: paste offending tool call & line/token count]. Compact raw tool outputs exceeding max_tool_lines={{params.max_tool_lines}} by writing the full output to a temp log file and returning unique error lines plus the last keep_tail_lines={{params.keep_tail_lines}} lines. Never drop actual error messages or compact short outputs."
