---
name: ruflo-sparc
description: >-
  Structured 5-phase SPARC development methodology (Specification, Pseudocode,
  Architecture, Refinement, Completion) with quality gates, adapted from Ruflo.
  Use when designing or building multi-file features, new TMS modules, backend
  plus frontend workflows, or complex refactors. Do NOT use for single-file bug
  fixes, CSS tweaks, or copy changes.
---

# Ruflo SPARC Methodology (`Blue Trans` / Antigravity)

Apply SPARC for non-trivial features before writing production code. Combine every phase with [karpathy-guidelines](../karpathy-guidelines/SKILL.md) (simplicity, surgical diffs) and [audit-gatekeeper](../audit-gatekeeper/SKILL.md) (business invariants, security, zero DB mutations).

```text
Specification ─▶ [Gate 1] ─▶ Pseudocode ─▶ [Gate 2] ─▶ Architecture ─▶ [Gate 3] ─▶ Refinement ─▶ [Gate 4] ─▶ Completion ─▶ [Gate 5]
```

## Phase 1 — Specification (Requirements & Invariants)
- Clarify exact inputs, outputs, UI states (Light + Dark + Mobile if UI), edge cases, and failure modes.
- Identify affected **Blue Trans TMS invariants**:
  - LDM capacity (`occupiedLdm + freeLdm == totalLdm`, `13.6 LDM` trailer / `4.2–6.2 LDM` express),
  - Bi-Temp (`Z1 + Z2 == occupiedLdm`, tonnage `<= 22.0t`),
  - Soft-Lock `3.0 / 4.2 LDM`, Smart Trailer Swap confirmations, multi-tenant (`tenantId`) boundaries.
- **Quality Gate 1:** Assumptions & ambiguities surfaced to the user before design if anything is unclear.

## Phase 2 — Pseudocode (Logic Before Code)
- Sketch the step-by-step state transitions, data flow, API request/response contracts, and error/empty/rate-limit fallbacks.
- Define **verifiable success criteria** (unit checks, Puppeteer E2E selectors/assertions, console/network invariants) up front.
- **Quality Gate 2:** Minimal logic flow verified — remove speculative flags or unused abstractions before coding.

## Phase 3 — Architecture (Modular Boundaries & Tradeoffs)
- Map exact files to create or touch across frontend (`src/`), server (`tmsServer.mjs`, `authServer.mjs`, `server.mjs`), and shared core (`sharedLogisticsCore.mjs`).
- Prefer reusing existing utilities, CSS classes, and components over adding parallel mechanisms.
- For large independent slices (backend vs UI vs verification), consider `invoke_subagent` / `swarm` / `run_workflow`.
- **Quality Gate 3:** Clean separation of concerns, no circular dependencies, zero unintended side effects on existing routes or themes.

## Phase 4 — Refinement (Surgical Implementation & Verify Loop)
- Implement in minimal, surgical steps matching existing repository conventions.
- Run targeted checks iteratively (`npx tsc -b && npx vite build` + relevant Puppeteer scripts, testing Light, Dark, and Mobile where UI is touched).
- Refactor only code introduced or dirtied by this task (remove orphaned imports/variables).
- **Quality Gate 4:** Build passes with 0 TypeScript errors and every relevant E2E/browser check passes after the final edit.

## Phase 5 — Completion (Handoff & Pre-Push Gate)
1. Inspect visual screenshots via file reader whenever UI changed.
2. Prepend a concise entry to `.agents/CHANGELOG.md` following `.agents/rules/paperclip-sync.md`.
3. Run `python3 .agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py` and confirm `🟢 VERDE — 100% SIGUR PENTRU PUSH`.
4. **Quality Gate 5:** Report only verified file paths, symbols, and post-edit test results; ask before `git commit` or `git push`.
