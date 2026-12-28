# AGENTS.md — Leverage Vocabulary Workbench (v1.2)

> Read this file first. Keep context minimal: read ONLY files relevant to your assigned role below.

## Project Intent
Dual-interface knowledge & review workbench:
1. **Human path:** symptom-first bilingual lookup (`ID/EN`), anti-misdiagnosis (`Disprove First`), and interactive feel labs.
2. **Agent path:** EN-only compact index (`dist/llms.txt`) → 1–3 stripped, template-resolved stubs (`dist/agent/<id>.md`, ≤160 tok).

## Two Roles (Strict Separation)

### Role A — Domain Scout Agent (1 Session = 1 Domain)
Runs in an **isolated session** to research and extract high-leverage practitioner vocabulary for ONE domain.
- **Read:** `AGENTS.md`, `research/README.md`, `research/briefs/<domain>.md`, `research/rejected.md`, and `dist/llms/index.tsv` (duplicate check only).
- **Write ONLY:** `research/reports/YYYY-MM-DD-<domain>.md` (following `research/reports/_template.md`) and optional raw scratch dumps in `research/raw/<domain>/`.
- **DO NOT:**
  - Edit `concepts/*.md`, `build.mjs`, `src/`, or `dist/`.
  - Scrape generic dictionaries, SEO "top 50 terms" listicles, or textbook glossaries.
  - Dump raw HTML/scraped pages into the report (compact quotes + source URLs only; save raw dumps to `research/raw/`).
  - Invent concepts without citing a verifiable practitioner source, postmortem, spec, or real bug pattern.
- **Output cap:** 5–12 strongest candidate concepts per session + 3–8 *Rejected Fluff* terms so future scouts skip them.

### Role B — Main Editor / Orchestrator Agent (This Workbench's Curator)
Reviews Scout reports, guards schema/token quality, and promotes approved cards into `concepts/`.
- **Read:** `CONTEXT.md`, pending `research/reports/*.md` (exclude `_template.md`), `inbox.md`, and `dist/llms/index.tsv`.
- **Write:** `concepts/*.md`, `research/rejected.md`, status field on reviewed reports, and rebuild via `node build.mjs`.
- **5 Mandatory Admission Gates before creating/updating any `concepts/<id>.md`:**
  1. **Actionability:** Does naming this concept change an implementation decision, prompt, or QA check in one shot?
  2. **Deduplication:** Check `dist/llms/index.tsv`. If it overlaps an existing card, merge aliases or add to `contrast_with` — don't spawn near-duplicates.
  3. **Durable Principle vs Tool Name:** Core ID and rules must survive tool churn; put volatile product names inside `evidence` notes only.
  4. **Anti-False-Confidence:** `disprove_first` MUST name 1–2 simpler root causes to rule out *before* applying the pattern.
  5. **Build & Budget Pass:** `node build.mjs` MUST exit 0 (no `severity` field, zero dead `params`, zero `{{...}}` leftovers, stub ≤160 tok, EN-only `dist/llms.txt` ≤800 tok).
- **Post-Promotion:** Start newly promoted cards at `status: draft` (only human real-world usage promotes to `proven`). Append rejected candidates to `research/rejected.md`. Set report frontmatter `status: reviewed`.

## Locked Schema Rules (`concepts/<id>.md`)
- Filename must match `id` (`kebab-case.md`).
- **Forbidden:** `severity` field (urgency depends on target product, not the concept).
- **Required fields:** `id`, `pillar`, `status` (`draft|proven|deprecated`), `verify_type` (`deterministic|trace|perceptual`), `general_vocab`, `technical_vocab`, `symptom_en`, `symptom_aliases` (ID/EN), `disprove_first`, `agent_must`, `agent_must_not`, `agent_verify`, `params_note`.
- Every `params.*` key must be referenced via `{{params.<key>}}`.
- `dist/llms.txt` and `dist/llms/<pillar>.txt` MUST stay **English-only**.

## Commands
```bash
node build.mjs                  # Compile + run all schema/param/token lints
node bin/lv.mjs stats           # Card counts, token averages, pending scout reports
node bin/lv.mjs search "<q>"    # Quick bilingual lookup
node bin/lv.mjs pack <ids...>   # Build imperative Agent Pack
node bin/lv.mjs inbox "<note>"  # Append 1-line capture to inbox.md
```

## Working Rules for Agents
- Never touch `dist/` manually; always regenerate via `node build.mjs`.
- If a Scout report lacks credible source links or `disprove_first`, mark it `needs-evidence` and send back or discard — do not hallucinate missing evidence.
- Prefer **editing/sharpening 1 existing card** over adding 3 weak cards.
