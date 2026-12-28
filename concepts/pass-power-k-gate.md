---
id: pass-power-k-gate
pillar: eval-trace-qa
status: proven
verify_type: deterministic
general_vocab:
  - reliability-vs-peak-capability
  - release-discipline
technical_vocab:
  - pass-at-k
  - pass-power-k
  - deterministic-eval-gate
context_nouns: [eval, test, flaky, demo, benchmark, agent, retry, reliability, trace, cot, gate, regression]
symptom_en: "Agent succeeds in a demo run but fails unpredictably in repeated real use"
symptom_aliases:
  - "berhasil di demo gagal acak"
  - "agent flaky"
  - "kadang bisa kadang error"
  - "demo bagus produksi rusak"
  - "hasil ga konsisten"
  - "pass k"
  - "pass^k"
disprove_first: "Rule out flaky fixtures (clock/net/seed/state) before model variance."
contrast_with:
  - cost-per-successful-task
related:
  - cost-per-successful-task
params:
  eval_trials_k: { default: 5, range: "3-10" }
  min_pass_power_k: { default: 0.8, range: "0.7-0.95" }
params_note: "pass@k for exploration; pass^k for unattended."
agent_must: "Run {{params.eval_trials_k}} repeated trials; gate unattended flows on pass^k >= {{params.min_pass_power_k}}."
agent_must_not: "Ship on 1 green run, loosen assertions, or confuse pass@k with pass^k."
agent_verify: "Report k-trial pass^k rate plus exact failing trial traces."
visual: lab-pass-k
evidence:
  - source: "eval-engineering-best-practice"
    verified: "2026-12"
    note: "p=0.85 gives pass@3=99.7% in demos yet p^10=19.7% over a 10-step chain."
---

# pass@k vs pass^k Gate

Membedakan **kapabilitas puncak** (`pass@k`: berhasil minimal 1× dari `k` percobaan) dari **keandalan nyata** (`pass^k`: berhasil *semua* `k` percobaan beruntun atau tiap langkah berantai).

## Normal vs Failure Mode
- **Failure:** Perubahan prompt/tool diluluskan hanya karena 1 run demo hijau (`pass@3` tinggi), lalu meledak acak di alur produksi 10 langkah (`p^10` jatuh tajam).
- **Normal:** Evaluasi otomatis menjalankan `eval_trials_k` percobaan identik, menuntut ambang `min_pass_power_k` untuk alur otonom, dan menempelkan trace dari trial yang gagal.

## When Not To Use
- Sesi eksplorasi/riset kreatif di mana manusia langsung memilih 1 kandidat terbaik dari `k` hasil (di sana `pass@k` memang metrik yang tepat).

## Verify
- Jalankan suite eval sebanyak `eval_trials_k` kali tanpa mengubah seed/fixture dan laporkan rasio semua-hijau (`pass^k`) beserta trace kegagalan.

## Prompt Koreksi
"Repro/trace: [TRACE/REPRO: paste failing vs passing trial logs and trial count]. Do not approve this prompt/tool change on a single green run. Evaluate across eval_trials_k={{params.eval_trials_k}} repeated runs against deterministic fixtures, targeting pass^k >= {{params.min_pass_power_k}} for unattended steps. Report both pass rate and exact failure traces; reserve pass@k for best-of-k human-picked exploration."
