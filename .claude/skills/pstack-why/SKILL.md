---
name: pstack-why
description: "Use for 'why does X work this way', 'why we picked Y', design rationale, regressions, postmortems, or thresholds. Answers from the record (ADRs, PENDING.md, commits), not from the code. Use pstack-how for runtime behavior."
---

<!-- Adapted from pstack (https://github.com/cursor/plugins, harness/pstack/claude-code, commit 6e5454d), MIT License, Copyright (c) 2026 Lauren Tan. Reviewed and trimmed for this repository; model invocation is enabled here. -->

# Why

Answer from the record, not the code: read the commits and PR discussions that introduced the target and each later change, and other sources if the trail is thin. Cite what the authors wrote, mark your own inferences as inferences, and say what the record does not answer.

In this repository the record is: `docs/adr/`, `docs/superpowers/{specs,plans}/`, `PENDING.md` (including closed rows), `docs/handoff-*.md`, `docs/CHECKPOINT.md`, and `git log` / `git blame` for the target.
