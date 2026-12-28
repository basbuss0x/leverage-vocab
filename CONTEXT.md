# CONTEXT.md — Leverage Vocabulary Workbench

> Living project snapshot for any fresh session (Main Editor or human contributor). Keep concise — update only when architecture, pillars, or inventory change meaningfully.

## 1. Thesis & Inspiration
- **Goal:** Shorten the distance between *"something feels off"* and *"one-shot precise fix / QA check"* for both humans and token-constrained AI coding agents.
- **Not:** A passive encyclopedia or glossary to memorize.
- **Core references:**
  - `@poteto` (*"learn more words"*): naming physicality/feel (*suspension travel*, *lean*, *rebound*) unlocks sharper steering.
  - `@advenavena` workflow: orchestration, tool compaction, per-token routing, trace/CoT inspection, cloud E2E, isolated sandboxes.
  - `nglif.com` aesthetic: Editorial Technical Instrument — single 720px column, hairline borders, monochrome + 2 muted semantic colors (*Normal vs Fail*), zero icon libraries.

## 2. Architecture Decisions (Locked in v1.2)
1. **Single Authoring Source → Split Compiled Outputs:**
   - Human edits `concepts/*.md` (bilingual ID/EN).
   - `build.mjs` compiles EN-only `dist/llms.txt`, `dist/llms/<pillar>.txt`, `dist/llms/index.tsv`, stripped `dist/agent/<id>.md` stubs (~108 tok avg, 84% smaller than raw), `dist/index.json`, and self-contained `dist/index.html`.
2. **Zero-Framework MVP Stack:**
   - Pure Node.js v22 `build.mjs` + Vanilla HTML/CSS/JS + inline SVG + `localStorage` + `?pack=` (`replaceState`).
   - Defer Astro/Vite/MiniSearch npm until cards > ~35–40 or Feel Labs > 4–5.
3. **Anti-Misdiagnosis Built Into Schema:**
   - `disprove_first` renders above the fix AND compiles into every agent stub as `CHECK FIRST:`.
   - `Prompt Koreksi` keeps an explicit `[TRACE/REPRO: ...]` slot.
   - `severity` is intentionally forbidden in concept YAML.
4. **Isolated Multi-Session Research Pipeline:**
   - 1 Scout session = 1 domain -> outputs `research/reports/YYYY-MM-DD-<domain>.md`.
   - Main Editor session reviews reports against 5 admission gates before touching `concepts/`.

## 3. Five Active Pillars & Current Inventory (8 Cards)
| Pillar ID | Scope | Cards (`status`) |
| :--- | :--- | :--- |
| `orchestration-context` | Context rot, tool compaction, progressive index loading | `tool-compaction` (proven), `progressive-context-loading` (proven) |
| `routing-economics` | Model routing, silent fallback degradation, effective cost | `cost-per-successful-task` (draft) |
| `eval-trace-qa` | `pass@k` vs `pass^k`, deterministic fixtures, trace inspection | `pass-power-k-gate` (proven) |
| `ui-ux-taste` | Hover corridors, spring motion, state completeness | `hover-corridor` (proven), `state-completeness` (proven), `spring-motion` (draft) |
| `scraping-infra` | Idempotency, dedup windows, DLQ, sandboxes, proxies | `idempotent-retry` (proven) |

## 4. Known Gaps & Next Domain Targets
- **Thin pillars needing Scout sessions first:**
  - `scraping-infra` (only 1 card — e.g., proxy rotation/fingerprinting, isolated sandbox VM, rate-limit jitter/backoff, circuit breaker)
  - `routing-economics` (only 1 card — e.g., prompt caching hits, speculative/cascade routing, TTFT vs throughput, degraded fallback detection)
  - `eval-trace-qa` (only 1 card — e.g., trace/CoT inspection, golden dataset drift, assertion brittleness, cloud E2E flake taxonomy)
- **External backlog:**
  - GitHub repo live (public): `https://github.com/basbuss0x/leverage-vocab`.
  - One encrypted Excalidraw link from v1.1 parked until exported as PNG/JSON.
  - Visual browser QA screenshot check still pending.
