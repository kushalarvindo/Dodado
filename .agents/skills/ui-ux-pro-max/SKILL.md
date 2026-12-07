---
name: UI/UX Pro Max (Dodado Edition)
description: Studio-grade dark UI/UX design intelligence distilled from nextlevelbuilder/ui-ux-pro-max-skill, Vercel Web Interface Guidelines, and Material 3 Dark Tonal Surfaces.
---
# Design Dials
- `--variance`: 3 (clean, centered, symmetrical dashboard)
- `--motion`: 4 (subtle, purposeful 80–180ms micro-interactions; full `prefers-reduced-motion` support)
- `--density`: 6 (balanced productivity density on strict 4/8px spacing rhythm)

# Non-Negotiable Rules
1. **WCAG AA Dark Contrast**: Normal body & secondary text >= 4.5:1 (`#f1f3f9` primary, `#a9b1c6` secondary, `#8b93a8` muted metadata on `#090a0f`–`#161922`); icons & boundaries >= 3:1.
2. **4/8px Spacing Rhythm & Optical Elevation**: Use 4/8/12/16/24/32px steps with luminance-stepped surfaces (`#090a0f` -> `#11131a` -> `#161922` -> `#1e222e`) and `inset 0 1px 0 rgba(255,255,255,0.04)` top hairlines instead of muddy shadows.
3. **Stable Interaction States**: Use color, border, and elevation transitions without layout-shifting hover jumps; provide crisp 80–150ms pressed feedback.
4. **Resilient Compact UI**: Zero text wrapping inside pills/tabs/buttons (`white-space: nowrap`), `tabular-nums` on all timers/counters/metrics, `text-wrap: balance` on headings, and `65ch` max prose measure.
5. **Accessibility & Safe Areas**: `:focus-visible` rings on all controls, `scroll-margin-top: 84px` so sticky headers never obscure focused elements, `env(safe-area-inset-*)` PWA clearance, and >= 44px touch targets on mobile.
