---
name: web-design-guidelines
description: Audit and enforce web interface & iOS Safari ergonomics guidelines (Vercel web-interface-guidelines) across HTML, CSS, and React TSX components in SFERLE TMS PRO.
---

# Web Design & iOS Safari Guidelines (`vercel-labs/web-interface-guidelines`)

Use whenever building, modifying, or auditing UI screens, forms, tables, modals, or responsive layouts.

## Core Checklist (Mandatory)

1. **Mobile Inputs & Anti-Zoom (iOS Safari):**
   - `<input>` (text, search, number, email, password, date), `<select>`, and `<textarea>` must compute to **`font-size >= 16px`** on mobile (`max-width: 639px`), without gating solely on `@supports (-webkit-touch-callout: none)`.
   - Use `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />` in `index.html`.
   - Set proper `inputMode`, `type`, `autoComplete`, and visible labels/placeholders.

2. **Touch Ergonomics & Hit Targets (`>= 44x44px`):**
   - Primary mobile controls, selects, checkboxes labels, and CTAs should have `min-h-[44px]` (`>= 44x44px` hit box).
   - Compact header icon buttons at `320px–480px` must provide expanded pseudo-element hit zones (`::after { inset: -7px }`) while keeping visual circles crisp without horizontal wrap.
   - Apply `touch-action: manipulation` and `-webkit-tap-highlight-color: transparent` across buttons, tabs, links, selects, and inputs.

3. **Flex/Grid Text Wrapping & Multi-Language Overflow:**
   - Every text-bearing flex or grid child must carry `min-w-0` alongside `truncate` or wrapping so translated strings (`RO`, `EN`, `FR`, `DE`) never push parents past `100%` width.
   - Tabular figures (`tabular-nums`) must be applied on prices, KPI counters, dates, clocks, and LDM/tonnage metrics so columns never jitter on live updates.

4. **Modals, Drawers & Scroll Containment:**
   - Both backdrop (`.modal-backdrop-lock`) and dialog container (`[role="dialog"]`, `dialog:modal`) must enforce `overscroll-behavior: contain` and lock background body scroll while open.
   - Use `max-h-[92dvh]` / `100dvh` instead of static `100vh` to respect iOS Safari dynamic address bars.
   - Never apply `role="dialog"` or `aria-modal="true"` to an un-opened native `<dialog>`.

5. **Accessibility & Focus:**
   - Preserve crisp `:focus-visible` outlines (`#0A84FF`), semantic `<button type="button|submit">`, `aria-label` on icon-only buttons, and `Escape` dismissal for modals/menus.
