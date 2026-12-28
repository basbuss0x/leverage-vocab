## [state-completeness] State Completeness (ui-ux-taste | deterministic)
- CHECK FIRST: Rule out API 200-empty masking failure or swallowed rejection first.
- MUST: Handle loading (delay=150ms), empty (+next action), error (+retry), stale, populated. (Skip spinner on fast cached hits.)
- MUST NOT: Show empty while fetching, freeze on error, or leak stack traces.
- VERIFY: Report checks for [], >1s load, HTTP 500 retry, populated.
