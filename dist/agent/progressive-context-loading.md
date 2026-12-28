## [progressive-context-loading] Progressive Context Loading (orchestration-context | trace)
- CHECK FIRST: Rule out poor filenames or missing TOC forcing brute scans.
- MUST: Read EN index (<=800 tok), then <= 3 compiled leaf stubs. (Split flat index past ~35-40 cards.)
- MUST NOT: Load all docs upfront or dump bilingual aliases into llms.txt.
- VERIFY: Confirm read trace: 1 index + <= 3 leaf reads under budget.
