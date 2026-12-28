---
domain: "<domain-slug>"
target_pillar: "<orchestration-context | routing-economics | eval-trace-qa | ui-ux-taste | scraping-infra>"
candidate_target: "5-12"
priority_sources:
  - "<Tier 1 blog, spec, postmortem, or repo>"
  - "<Tier 2 issue tracker / practitioner thread>"
---

# Scout Brief: <Domain Name>

## Goal
Find high-leverage practitioner vocabulary for **<domain>** that compresses vague complaints/bugs into one-shot precise implementation instructions or QA checks.

## Common Vague Symptoms to Anchor Research
- "<How a human complains when something feels off in this domain>"
- "<Another real bug / trade-off phrase>"

## Specific Areas To Cover
- <Subtopic 1>
- <Subtopic 2>
- <Subtopic 3>

## Out of Scope / Already Covered
Check `dist/llms/index.tsv` and `research/rejected.md` before searching.
- Already covered: `<id-1>, <id-2>`
- Skip: generic textbook definitions, vendor marketing names without underlying mechanisms.

## Deliverable
Write ONE report to `research/reports/YYYY-MM-DD-<domain>.md` using `research/reports/_template.md`.
