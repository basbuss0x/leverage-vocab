---
id: hover-corridor
pillar: ui-ux-taste
status: proven
verify_type: perceptual
general_vocab:
  - forgiving-interaction
  - spatial-continuity
technical_vocab:
  - hover-corridor-geometry
  - aim-triangle
  - convex-hull-bridge
  - coyote-grace-window
context_nouns: [dropdown, submenu, popover, tooltip, preview, menu, hover, cursor, pointer]
symptom_en: "Preview or submenu closes on diagonal pointer travel"
symptom_aliases:
  - "preview nutup sendiri"
  - "tooltip kabur"
  - "hover kedip"
  - "diagonal hover bug"
  - "submenu flicker"
  - "dropdown nutup"
  - "menu terlalu sensitif"
disprove_first: "Rule out CSS margin gap, z-index clip, or parent remount first."
contrast_with:
  - instant-micro-tooltip
  - tap-to-toggle-drawer
related:
  - state-completeness
params:
  open_delay_ms: { default: 220, range: "120-260" }
  rest_timeout_ms: { default: 320, range: "200-400" }
  coyote_grace_ms: { default: 180, range: "100-220" }
params_note: "Sparse lists; halve for dense UI."
agent_must: "Aim-triangle bridge; open_delay={{params.open_delay_ms}}ms, rest={{params.rest_timeout_ms}}ms, grace={{params.coyote_grace_ms}}ms."
agent_must_not: "Delay micro-tooltips/icons or use hover-only on touch (tap-to-toggle)."
agent_verify: "Report diagonal drag flicker count, dwell switch, touch behavior."
visual: lab-hover-corridor
evidence:
  - source: "nglif.com/colophon"
    verified: "2026-12"
    note: "Project row previews use convex-hull bridge + directional aim-triangle."
---

# Hover Corridor Geometry

Menjaga panel pratinjau atau submenu tetap terbuka saat kursor bergerak diagonal menuju target memakai koridor segitiga (`aim-triangle` / *convex-hull bridge*) dan toleransi waktu singkat.

## Normal vs Failure Mode
- **Failure:** Panel tertutup seketika saat pointer keluar 1px dari baris pemicu, atau berkedip ke baris tetangga saat melintas diagonal.
- **Normal:** Panel bertahan selama vektor pointer mengarah ke area panel dalam jendela `coyote_grace_ms`, menunggu `open_delay_ms` sebelum membuka dari diam, dan baru berpindah baris setelah kursor berhenti selama `rest_timeout_ms`.

## When Not To Use
- Micro-tooltip teks singkat atau ikon aksi yang butuh umpan balik instan.
- Perangkat layar sentuh (*touch-only*): ganti dengan *tap-to-toggle* atau drawer.

## Verify
- Geser pointer diagonal dari tepi kiri baris ke sudut panel terjauh pada kecepatan sedang: nol event close/reopen.
- Berhenti di baris tetangga >`rest_timeout_ms`: panel berpindah mulus.

## Prompt Koreksi
"Repro/trace: [TRACE/REPRO: confirm no CSS margin gap, z-index clip, or remount; attach selector/clip]. Implement directional aim-triangle hover intent with open_delay_ms={{params.open_delay_ms}}, rest_timeout_ms={{params.rest_timeout_ms}}, and coyote_grace_ms={{params.coyote_grace_ms}} (scale down for dense tables/menus). Keep instant hover for simple micro-tooltips and tap-to-toggle on touch-only inputs."
