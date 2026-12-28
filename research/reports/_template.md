---
domain: "<domain-slug>"
target_pillar: "<pillar-id>"
date: "YYYY-MM-DD"
scout_agent: "<model/session-label>"
status: "pending-review" # pending-review | reviewed | needs-evidence | archived
sources_checked: 0
candidates_count: 0
---

# Scout Report: <Domain Name> (YYYY-MM-DD)

> Compact handoff for **Main Editor Agent**. NO raw HTML or scraped dumps here (put scratch files in `research/raw/<domain>/`). Max 5–12 candidates.

## Executive Summary (3–5 lines)
- Key gaps found vs `dist/llms/index.tsv`.
- Highest-leverage 2–3 terms worth promoting first.
- Any existing cards that should be sharpened or cross-linked (`contrast_with`).

---

## Candidate Concepts

### 1. `<proposed-kebab-id>` — <Human Title>
- **Action:** `new` | `merge-into:<existing-id>` | `contrast-with:<existing-id>`
- **Layer Bridge:**
  - General vocab (taste/mental model): `<term-1>, <term-2>`
  - Technical vocab (mechanism/protocol): `<term-1>, <term-2>`
- **Verify type:** `deterministic` | `trace` | `perceptual`
- **Symptom (EN, 1 line):** `<concrete observable failure>`
- **Symptom aliases (ID/EN):** `["<casual ID>", "<casual EN>", ...]`
- **Disprove first (simpler lookalike bugs):** `<rule out X before applying this>`
- **Normal vs Failure:**
  - Failure: `<what breaks>`
  - Normal: `<what works>`
- **When NOT to use:** `<anti-pattern / scope limit>`
- **Verify check:** `<observable assertion, log line, or manual repro>`
- **Suggested params (optional):** `<name>: { default: X, range: "A-B" }` — Note: `<scope caveat>`
- **Draft agent stub (<=120 tok):**
  ```markdown
  - CHECK FIRST: <...>
  - MUST: <...>
  - MUST NOT: <...>
  - VERIFY: <...>
  ```
- **Evidence (verified primary source, NOT dictionary):**
  - `<URL>` — `"<short verbatim quote or concrete observation>"`

*(Repeat for candidates 2..N, max 12)*

---

## Rejected Fluff (Do Not Promote)
Terms encountered during research that were **excluded** (and why), so future scouts skip them:
- `<term>` — `<reason: too generic / duplicate of X / vendor buzzword / no clear failure mode>`

## Unresolved Questions / Needs Human Taste Call
- `<Trade-off or source gap requiring Main Editor / human judgment>`
