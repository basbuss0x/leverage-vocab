## [cost-per-successful-task] Cost Per Successful Task (routing-economics | deterministic)
- CHECK FIRST: Rule out broken prompt/schema or 429s failing on all tiers.
- MUST: Rank by cost/success = attempts*cost/pass_rate; escalate after 2 same-class fails; log fallbacks. (Excludes human QA time.)
- MUST NOT: Pick solely on $/1M tokens, retry schema errors, or fall back silently.
- VERIFY: Report pass rate, avg attempts, fallback count, $/success (note QA excluded).
