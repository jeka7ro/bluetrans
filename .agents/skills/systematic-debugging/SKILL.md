---
name: systematic-debugging
description: 4-phase root-cause debugging discipline with the 3-Fix Stop Rule before guessing patches or refactoring (from obra/superpowers).
---

# Systematic Debugging (`obra/superpowers`)

Never apply blind trial-and-error edits to fix a failing test, UI glitch, or API error.

## The 4 Phases

1. **Root Cause Investigation:** Read the exact failing error, stack trace, or DOM snapshot. Inspect the actual lines of code and data flow involved before touching any file.
2. **Isolate & Reproduce:** Replicate the failure reliably in an isolated command or targeted Puppeteer script (never weaken or relax a test assertion to force green).
3. **Minimal Surgical Fix & Verify:** Apply the smallest targeted fix addressing the root cause, then re-run the exact reproduction check plus `npm run build` / `audit-gatekeeper`.
4. **Defense in Depth:** Confirm the invariant stays enforced structurally (e.g., via `audit-gatekeeper` check or E2E assertion).

## The 3-Fix Stop Rule

- If **3 fix attempts fail** on the same bug, **STOP immediately**.
- Do not attempt a 4th speculative edit; re-examine architectural assumptions and explain clearly to the user what failed and what options remain.
