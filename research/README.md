# Domain Vocabulary Research Pipeline

One isolated **Scout session** = one domain. Scout agents never edit `concepts/` directly — they report structured candidates to `research/reports/` for the **Main Editor Agent** to gate, deduplicate, and promote.

## Source Signal Hierarchy (Best → Worst)
1. **Tier 1 — Primary Practitioner Artifacts (highest leverage):** Postmortems, engineering blogs, colophons (`nglif.com/colophon`, Stripe, Cloudflare, Linear, Vercel), RFCs/ADRs, game-feel/HCI write-ups.
2. **Tier 2 — Real Friction Logs:** GitHub issue threads, PR review critiques, HN/X debugging threads explaining *"why this broke / why this felt off"*.
3. **Tier 3 — Specs, Standards & Pattern Catalogs:** WAI-ARIA, Web Vitals, OWASP, Jepsen/Raft terminology, Nielsen Norman heuristics, Martin Fowler patterns.
4. **Tier 4 — Your Own Traces & `inbox.md`:** Repeated bugs from real agent sessions (highest personal fit).
5. **Avoid (Noise):** Generic dictionaries, SEO "50 terms every dev must know" listicles, buzzword slides without failure modes.

## Quality Bar (What Makes a Word "Leverage Vocabulary"?)
A candidate MUST pass:
- **Compression:** One term replaces a 3-sentence vague complaint.
- **Concrete failure mode:** Observable symptom when missing/wrong.
- **Falsifiable `disprove_first`:** At least 1 simpler lookalike bug to rule out first.
- **Durable principle:** Survives tool/vendor churn (tools go in `evidence`, not `id`).

## Workflow: 1 Session = 1 Domain
1. Copy `research/briefs/_template.md` → `research/briefs/<domain>.md` and define scope + target pillar + seed sources.
2. Launch a fresh Scout session with this starter prompt:
   > "Act as **Role A — Domain Scout Agent** per `AGENTS.md`. Read `research/README.md`, `research/briefs/<domain>.md`, `research/rejected.md`, and `dist/llms/index.tsv`. Research real practitioner sources for this domain and write ONE report to `research/reports/YYYY-MM-DD-<domain>.md` following `research/reports/_template.md`. Target 5–12 strongest candidates + 3–8 rejected fluff terms. Do NOT edit `concepts/` or `dist/`."
3. Back in the **Main Editor** session, prompt:
   > "Review pending reports in `research/reports/` against the 5 admission gates in `AGENTS.md`. Promote worthy cards as `status: draft`, log rejections to `research/rejected.md`, mark reports `reviewed`, and run `node build.mjs`."

## Note on Parallel Scouts
- Run multiple domains in parallel using separate sessions or subagents **with web/search capability** (do not assign live scraping to an offline read-only sandbox).
- Never feed `research/raw/` dumps verbatim to the Main Editor — only the compact report in `research/reports/`.
