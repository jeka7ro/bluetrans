---
name: webapp-testing
description: Headless browser verification toolkit for SFERLE TMS PRO (adapted from anthropics/skills webapp-testing for Node + puppeteer-core + Google Chrome). Verify multi-viewport mobile geometry, modals, i18n, Dark/Light contrast, and API parity before claiming UI/E2E readiness.
---

# Webapp Testing (`anthropics/skills` adapted for Node + Puppeteer)

Always verify UI and full-stack changes against a real running `node server.mjs` using an isolated temporary data directory (`.data/pw_*`) so live data is untouched.

## Required Test Matrix

1. **Multi-Viewport iOS & Desktop Geometry:**
   - Desktop: `1440x900` (`deviceScaleFactor: 2`) across `Dark` and `Light` themes.
   - Mobile phones: **`320x568` (iPhone SE)**, **`375x667` (iPhone Mini)**, **`390x844` (iPhone 16)**, and **`430x932` (Pro Max)**.
   - Include Driver Portal (`/sofer/BH-67-STS`) and Dispatch routes (`Control Center`, `Planificare`, `Operațional`, `Comenzi & curse`, `Facturare`).

2. **DOM Measurements (`getBoundingClientRect()` & `getComputedStyle()`):**
   - `document.documentElement.scrollWidth <= window.innerWidth` (`0px` horizontal overflow on every viewport and active language).
   - Mobile `<input>`, `<select>`, `<textarea>` computed `fontSize >= 16` (`>= 16px` prevents iOS Safari zoom).
   - Dialogs (`[role="dialog"]`): confirm `aria-modal="true"`, `overscrollBehavior === 'contain'`, `dialogOverflowX === 0`, and `Escape` closure.
   - Measure tap targets and confirm key CTAs/inputs meet mobile touch ergonomics.

3. **Zero Silent Failures:**
   - Attach listeners for `console` (`error`), `pageerror`, `dialog` (forbidding native `alert`/`confirm`/`prompt`), and `response` (`status >= 400` excluding intentionally triggered negative security tests).
   - Capture Retina `.png` artifacts and visually inspect key screenshots before finishing.
