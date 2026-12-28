## [spring-motion] Spring Motion & Follow-Through (ui-ux-taste | perceptual)
- CHECK FIRST: Rule out layout thrash (width/top/left) or frame drops first.
- MUST: Transform/opacity only; spring k=320, c=28, m=1; reduced-motion fallback. (Increase damping to cut overshoot.)
- MUST NOT: Bounce frequent utility UI (menus/filters) or block mid-motion interrupt.
- VERIFY: Confirm transform-only 60fps, interruptible reverse, reduced-motion mode.
