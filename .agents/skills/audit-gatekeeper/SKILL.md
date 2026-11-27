---
name: audit-gatekeeper
description: >
  Sistem automat de verificare Pre-Push în 6 faze + 6 Vectori pentru proiectul SFERLE TMS PRO (Blue Trans Spedition),
  extins cu audit complet de securitate Frontend + Backend (`server.mjs`, `authServer.mjs`, `tmsServer.mjs`),
  sintaxă Node + Vite build, invarianții de business TMS, conformitate fiscală (RO31894510),
  Apple HIG (`apple-hig`) și Web/iOS Safari Guidelines (`web-design-guidelines`).
---

# 🛡️ Skill: `audit-gatekeeper` (Pre-Push Gatekeeper în 6 Faze & 6 Vectori)

Protocol obligatoriu înainte de orice `git commit` sau `git push` în **SFERLE TMS PRO — Blue Trans Spedition**.

> **REGULĂ DE AUR (100% READ-ONLY):** Nicio verificare nu alterează baza de date sau fișierele sursă.

```bash
# Audit complet (include backend node --check, npm run build & toți cei 6 vectori)
python3 .agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py

# Audit rapid în dezvoltare (tsc --noEmit în loc de vite bundle)
python3 .agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py --skip-build
```

## Cei 6 Vectori Critici Verificați
1. **V1 — Reziliența Formularelor & Validare Date:** limite `0.4..13.6 LDM`, parsare zecimală virgulă în `importSpreadsheet.ts`, `PostSwapAction`, câmpuri `Exemplu TRIP`.
2. **V2 — Integritatea Datelor, PWA & Multi-Tenant (READ-ONLY):** cele 7 remorci reale, `schedule7Days` complet (`dayIndex: 0..6`), colecții nealocate/grupaje/propuneri/swap/disponibilități, `manifest.webmanifest`, `icon-192/512`, excluderi `sw.js`.
3. **V3 — Invarianți Business, Fiscalitate & Zero EUR Șofer:** `occupiedLdm + freeLdm == 13.6`, parsare per segment Bi-Temp `Z1 + Z2 == occupiedLdm` & `<= 22.0t`, `prop-101` (`550 - 180 = 370`), Soft-Lock (`3.0 / 4.2 -> 1.2`), Swap (4 scenarii + dublă confirmare), Smart Groupage (8 criterii), CUI `RO31894510`, zero tarife comerciale în `TripPdfModal.tsx`, zero `Trans.eu`.
4. **V4 — Dezvoltare, Sintaxă Backend & Compilare:** zero `alert`/`confirm`/`prompt`/`debugger`, `node --check authServer.mjs server.mjs tmsServer.mjs`, `npm run build` (`tsc -b && vite build`).
5. **V5 — Securitate Completă Frontend + Backend:** scanare chei/XSS/RCE (`eval`, `new Function`, `dangerouslySetInnerHTML`) pe `src/` **și** `*.mjs`/`vite.config.ts`, `authorizeActeFlotaRequest` pe `/acte-flota`, headere HTTP, `scrypt` + `timingSafeEqual` + `writeJsonAtomic`, guard-uri `SOFER` `403` & HMAC `driverToken`, protecție `.gitignore` și zero `.env` urmărit în Git.
6. **V6 — Apple HIG & Web/iOS Interface Guidelines:** `viewport-fit=cover`, `touch-action: manipulation`, `overscroll-behavior: contain` pe `.modal-backdrop-lock [role="dialog"]` și `<dialog>`, `font-size: 16px` universal pe `< 640px` fără restricția `@supports (-webkit-touch-callout: none)`, `tabular-nums`, zero `indigo-*`/violet în componente, `role="dialog"` curat pe toate modalele (zero `role="dialog"` static pe `<dialog>` nemontat).
