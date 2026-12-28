---
id: state-completeness
pillar: ui-ux-taste
status: proven
verify_type: deterministic
general_vocab:
  - predictable-feedback
  - resilient-ui
technical_vocab:
  - state-completeness
  - empty-loading-error-matrix
  - layout-shift-prevention
context_nouns: [loading, empty, error, blank, spinner, skeleton, screen, flicker, flash, state, retry]
symptom_en: "Blank screen, endless spinner, or broken layout on empty/error data"
symptom_aliases:
  - "layar kosong"
  - "blank screen"
  - "loading muter terus"
  - "error ga jelas"
  - "state hilang"
  - "empty state jelek"
  - "tampilan loncat pas load"
disprove_first: "Rule out API 200-empty masking failure or swallowed rejection first."
contrast_with:
  - optimistic-update
related:
  - hover-corridor
params:
  skeleton_delay_ms: { default: 150, range: "100-250" }
params_note: "Skip spinner on fast cached hits."
agent_must: "Handle loading (delay={{params.skeleton_delay_ms}}ms), empty (+next action), error (+retry), stale, populated."
agent_must_not: "Show empty while fetching, freeze on error, or leak stack traces."
agent_verify: "Report checks for [], >1s load, HTTP 500 retry, populated."
visual: none
evidence:
  - source: "review-checklist"
    verified: "2026-12"
    note: "Most demo-only UIs ship only the happy populated state."
---

# State Completeness

Memastikan setiap layar atau komponen berbasis data memiliki rancangan eksplisit untuk semua kondisi nyata—bukan hanya *happy path* saat data penuh.

## Normal vs Failure Mode
- **Failure:** Layar putih saat array kosong, teks "Tidak ada data" muncul sekejap sebelum fetch selesai, atau spinner berputar selamanya saat API error 500.
- **Normal:** Transisi jelas antara *loading* (tunda indikator selama `skeleton_delay_ms` agar tidak berkedip), *empty* (penjelasan singkat + aksi berikutnya), *error* (pesan manusiawi + tombol coba ulang), dan *populated*.

## When Not To Use
- Elemen teks/navigasi statis yang datanya selalu tersedia secara sinkron tanpa I/O.

## Verify
- Paksa respons kosong `[]`, tunda jaringan >1s, dan simulasikan HTTP 500: tidak ada layar blank, tidak ada layout loncat, dan tombol retry benar-benar memicu request baru.

## Prompt Koreksi
"Repro/trace: [TRACE/REPRO: paste failing screen state, API status, or empty payload]. Implement explicit loading (delay indicator by skeleton_delay_ms={{params.skeleton_delay_ms}}), empty (with next action), error (with retry), and populated states. Never render empty state while fetching or leave spinners stuck on rejection."
