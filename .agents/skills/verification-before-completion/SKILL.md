---
name: verification-before-completion
description: Enforces fresh, verified command output before making any completion, pass, or ready-to-push claim (from obra/superpowers).
---

# Verification Before Completion (`obra/superpowers`)

## The Iron Law

> **NO COMPLETION OR PASS CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE.**

## 5-Step Gate Function (Mandatory Before Final Reply)

1. **Identify:** Name the exact commands that prove every claim you plan to make (`node --check`, `npm run build`, E2E scripts, `run_prepush_audit.py`).
2. **Run:** Execute them **after your final edit** (never rely on memory or pre-edit test runs).
3. **Read:** Inspect the full exit code, pass/fail counts, warnings, and errors directly from tool output.
4. **Verify:** Report exact scope, counts, and any skipped/failed edge cases truthfully. Never generalize a subset check into a full pass.
5. **Only Then:** Summarize results with clickable `file://` links to files and artifacts you actually inspected.
