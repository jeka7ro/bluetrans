---
name: apple-hig
description: Apple Human Interface Guidelines & macOS Tahoe / iOS Liquid Glass web standards for SFERLE TMS PRO (Light/Dark parity, single #007AFF accent, neutral segmented controls, monochrome KPI typography, and zero visual noise).
---

# Apple HIG & Liquid Glass Web Standard (`SFERLE TMS PRO`)

Compact, web-adapted counterpart to `dickwu/apple-design-skill`, aligned with the existing Blue Trans Tahoe design system.

## Mandatory Visual & Interaction Rules

1. **Single Accent & Monochrome Data Hierarchy:**
   - Reserve solid Apple System Blue (`#007AFF` / `#0A84FF`) strictly for primary CTAs and active selection highlights.
   - Forbidden: violet/indigo accents (`bg-indigo-*`, `text-indigo-*`, `#7c3aed`, `#8b5cf6`) and multi-color KPI text (`Control Center` / `TodayView` KPI values remain monochrome `#0f172a` in Light / `#ffffff` in Dark).
2. **Dark & Light Mode Parity:**
   - Every `[data-theme="light"]` surface must use crisp dark ink (`#0f172a` / `#475569`) over light cards/popovers — zero `text-white` leaks on pale backgrounds.
   - Keep segmented controls (`[role="tablist"]`, `.tps-segmented-control`) neutral translucent gray tracks with an elevated crisp active pill.
3. **Clean Dialogs & Chrome:**
   - One top-right circular close button (`X` / `.tps-modal-close`) per modal (no duplicate footer close buttons alongside `X`), supporting `Escape` key and backdrop click.
   - Zero native `alert()`, `confirm()`, `prompt()`.
   - Replace raw emoji country flags or clunky ASCII/Unicode glyphs (`✓`, `✕`, `▲▼`, `⇄`) with clean ISO codes (`RO`, `DE`, `NL`) and `lucide-react` / `BlueTransIcons.tsx` vectors (`1.72px` stroke).
4. **Driver Privacy (Zero Prices):**
   - Never display commercial `€` / `EUR` client rates in `TripPdfModal` (Foaie Trip fără prețuri) or Driver Portal cargo/order operational sections.
5. **Action Buttons — Icon-Only vs. Domain Labels:**
   - Basic self-explanatory actions (**Print**, **Export / Download**, **Edit**, **Delete**, **View**, **Copy**, **Close**) must be circular `rounded-full` **icon-only** buttons with accessible `title` + `aria-label` (no redundant text alongside `<Printer />`, `<Download />`, `<Edit3 />`, `<Pencil />`, `<Trash2 />`, `<Eye />`, `<Copy />`, `<X />`, and no `⋮` three-dot menus).
   - Keep short explicit text strictly for domain/ambiguous actions where an icon alone would not identify the target (**`CMR`**, **`Factură`**, **`Aplică tarif`**, **`Salvează cursa`**, **`Verifică CUI`**, **`Mută`**).
