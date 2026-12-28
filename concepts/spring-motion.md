---
id: spring-motion
pillar: ui-ux-taste
status: draft
verify_type: perceptual
general_vocab:
  - physicality
  - weight-and-follow-through
technical_vocab:
  - damped-harmonic-spring
  - stiffness-damping-mass
  - velocity-preservation
context_nouns: [animation, motion, transition, ease, linear, drawer, modal, card, bouncy, stiff, robot, animasi]
symptom_en: "UI or gesture motion feels robotic, abrupt, or disconnected from pointer velocity"
symptom_aliases:
  - "animasi kaku"
  - "gerak kayak robot"
  - "transisi kasar"
  - "terlalu bouncy"
  - "animasi lebay"
  - "motion ga natural"
  - "easing patah"
disprove_first: "Rule out layout thrash (width/top/left) or frame drops first."
contrast_with:
  - reduced-motion-fade
related:
  - hover-corridor
params:
  stiffness: { default: 320, range: "180-450" }
  damping: { default: 28, range: "20-40" }
  mass: { default: 1, range: "0.8-1.4" }
params_note: "Increase damping to cut overshoot."
agent_must: "Transform/opacity only; spring k={{params.stiffness}}, c={{params.damping}}, m={{params.mass}}; reduced-motion fallback."
agent_must_not: "Bounce frequent utility UI (menus/filters) or block mid-motion interrupt."
agent_verify: "Confirm transform-only 60fps, interruptible reverse, reduced-motion mode."
visual: none
evidence:
  - source: "@poteto"
    verified: "2026-12"
    note: "Physicality vocabulary (lean, rebound, travel) yields sharper visual direction."
---

# Spring Motion & Follow-Through

Mengganti easing linier/durasi kaku dengan kurva pegas teredam yang mewarisi momentum pengguna dan dapat dipotong di tengah jalan (*interruptible*).

## Normal vs Failure Mode
- **Failure:** Elemen berpindah dengan `ease-in-out` tetap yang melambat aneh saat dibatalkan di tengah jalan, atau memantul berlebihan pada aksi harian yang sering diulang.
- **Normal:** Animasi hanya menggerakkan `transform`/`opacity` memakai pegas teredam (`stiffness`, `damping`, `mass`), halus saat diinterupsi, dan otomatis tenang bila `prefers-reduced-motion` aktif.

## When Not To Use
- Aksi berfrekuensi tinggi (switch tab rapat, hover row cepat, filter tabel): lebih baik transisi sangat singkat atau instan.
- Pengguna dengan `prefers-reduced-motion: reduce`.

## Verify
- Klik buka/tutup berulang cepat di tengah animasi: elemen berbalik arah mulus tanpa lompatan posisi.
- Pastikan properti teranimasi hanya `transform`/`opacity` dan mode reduced-motion menonaktifkan gerak translasi.

## Prompt Koreksi
"Repro/trace: [TRACE/REPRO: confirm no width/height/top layout thrash; name element]. Replace fixed linear easing with interruptible spring motion (stiffness={{params.stiffness}}, damping={{params.damping}}, mass={{params.mass}}) on transform/opacity only, with prefers-reduced-motion fallback. Keep high-frequency utility toggles crisp with zero overshoot."
