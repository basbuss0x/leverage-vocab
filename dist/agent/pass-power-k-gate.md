## [pass-power-k-gate] pass@k vs pass^k Gate (eval-trace-qa | deterministic)
- CHECK FIRST: Rule out flaky fixtures (clock/net/seed/state) before model variance.
- MUST: Run 5 repeated trials; gate unattended flows on pass^k >= 0.8. (pass@k for exploration; pass^k for unattended.)
- MUST NOT: Ship on 1 green run, loosen assertions, or confuse pass@k with pass^k.
- VERIFY: Report k-trial pass^k rate plus exact failing trial traces.
