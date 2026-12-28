## [tool-compaction] Tool Output Compaction (orchestration-context | trace)
- CHECK FIRST: Rule out vague goal/prompt or wrong model tier before context size.
- MUST: Compact outputs >80 lines: unique errors + last 30 lines; save full dump. (Keep raw output on disk for grep.)
- MUST NOT: Paste multi-MB dumps verbatim or drop error lines when truncating.
- VERIFY: Report before/after line/token count and confirm key error survives.
