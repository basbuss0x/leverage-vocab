# Leverage Vocabulary Workbench (v1.2)

Dual-interface knowledge & review workbench for humans and token-frugal AI agents.

## Project Structure

```text
leverage-vocab/
├── AGENTS.md           # Role contract: Domain Scout (Role A) vs Main Editor (Role B) + 5 admission gates
├── CONTEXT.md          # Living snapshot: thesis, v1.2 decisions, 5 pillars, inventory & gaps
├── build.mjs           # Zero-dependency Node v22 compiler & linter
├── inbox.md            # Append-only 1-line human capture log
├── bin/lv.mjs          # CLI: stats, search, pack, inbox, reports
├── concepts/*.md       # Single authoring source (ONLY Main Editor edits after review)
├── src/template.html   # Editorial monochrome UI shell
├── research/
│   ├── README.md       # Source-signal hierarchy (Tier 1–4) & 1-session-1-domain workflow
│   ├── rejected.md     # Append-only log of excluded fluff (stops re-discovery)
│   ├── briefs/         # One brief per domain (_template.md + active briefs)
│   ├── reports/        # Scout handoff reports (_template.md + pending/reviewed reports)
│   └── raw/            # Scratch dumps (gitignored; never fed verbatim to Main Editor)
└── dist/               # Generated: llms.txt, llms/*.txt, llms/index.tsv, agent/*.md, index.json, index.html
```

## Commands

```bash
node build.mjs                               # Compile + lint (schema, dead params, {{...}}, token caps)
node bin/lv.mjs stats                        # Card counts, token averages, pending scout reports
node bin/lv.mjs reports                      # List scout reports and their review status
node bin/lv.mjs search "tooltip kabur"       # Quick bilingual reverse-lookup
node bin/lv.mjs pack hover-corridor idempotent-retry --evidence "settings popover flicker"
node bin/lv.mjs inbox "sheet scroll leaked into background" mobile-web
```

## Adding Vocabulary for a New Domain (1 Session = 1 Domain)
See [`AGENTS.md`](AGENTS.md) and [`research/README.md`](research/README.md):
1. Copy `research/briefs/_template.md` → `research/briefs/<domain>.md`.
2. Run an isolated **Scout session** (`Role A`) to write `research/reports/YYYY-MM-DD-<domain>.md`.
3. Back in the **Main Editor session** (`Role B`), run `node bin/lv.mjs reports`, review against the 5 admission gates, promote worthy items to `concepts/` as `status: draft`, log rejections in `research/rejected.md`, and run `node build.mjs`.
