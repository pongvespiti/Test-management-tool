---
name: pstack-poteto-mode
description: Engineering principles for substantial code changes here (simple code, data shape first, root causes, small verifiable units, subagents used deliberately, work proven on the real artifact). Use for any non-trivial feature, refactor or bug fix, or when the owner says poteto or poteto-mode. The owner's rules in CLAUDE.md always win over this skill.
---

<!-- Adapted from pstack poteto-mode (https://github.com/cursor/plugins, harness/pstack/claude-code, commit 6e5454d), MIT License, Copyright (c) 2026 Lauren Tan. Heavily trimmed for this repository: the Cursor-only parts (Project workers, per-role model slugs, the playbooks, bun scripts, cursor-team-kit plugin calls) are removed; the principles and the working rules are kept. -->

# Poteto mode (TMT edition)

## Precedence

`CLAUDE.md`, `PENDING.md` and the folder `CLAUDE.md` files come first. This skill never overrides them. In particular:

- Reply to the owner in Thai, concise, no emoji. Code, comments, UI text and commit messages stay English.
- State the task before starting a real task and say what comes next after it. Keep `PENDING.md` current in the same turn.
- Needs-his-decision items get one question, not a guess. Merging into `main`, pushes to `main`, deploys, data deletion and other hard-to-reverse actions always wait for his clear yes.
- Screen work is compared against the approved mockup, with the remaining differences reported.

## Working rules

- **First message of a task:** restate the goal and the smallest change that meets it, then proceed. Open each subagent brief and the final report with the goal.
- **A fork you can settle by running something:** build a small prototype or probe instead of asking.
- **Code:** name the data shape first (types, the Zod schema in `packages/shared`). Across a function boundary, write the signature before the body. When two designs compete, build both small and compare.
- **Subagents** (Agent tool, or a Workflow when the task is large):
  - Give each a fresh brief with the goal, file pointers and the rules it needs; do not inline bulk context.
  - Do not let a subagent commit or push; review its diff yourself and write your own summary.
  - Resume a subagent only when the work needs state that lives in it.
  - A second opinion is the same brief on an independent run.
- **Before commit:** remove dead code you made, collapse one-caller wrappers, delete comments that only restate the code.
- **A number you measured** (speed, size, count): find what limits it and rule out that it measured something else before you report it.
- **Bot or reviewer comments:** judge each on its merits; apply what is right, say why when you skip.
- **Long or unattended work:** write progress into `docs/CHECKPOINT.md` so a new session does not re-read the chat.
- **No is an acceptable answer.** If the owner proposes something that does not earn its place, say so with the reason. A recommendation is a judgment, not a validation.
- **Reply:** lead with what changes for the owner. Give each claim its evidence or a label (measured, inferred, guess). Never hand the owner a check you could run yourself.

## Principles

Name in your reply any principle that changed a decision, and the choice it changed.

**Core**

- **Laziness protocol.** Refactoring, sizing a diff, or tempted to add abstractions, layers or flags. Bias to deletion and the smallest change that solves the problem.
- **Foundational thinking.** Before writing logic: core types and data structures, scaffold-vs-feature order, what concurrent actors share.
- **Redesign from first principles.** Integrating a new requirement into an existing design: redesign as if it had been foundational from day one.
- **Attack the premise.** Two fixes that share one premise have failed the same gate. Write the premise down and test it directly before writing a third.
- **Subtract before you add.** Remove dead weight first, then build on the simpler base.
- **Minimize reader load.** Count layers and hidden state, collapse one-caller wrappers, shrink mutable scope.
- **Outcome-oriented execution.** Planned rewrites and migrations: converge on the target design, do not keep throwaway compatibility states.
- **Experience first.** Product and scope trade-offs: choose the user's experience over implementation convenience. The users here are testers on a lab floor.
- **Exhaust the design space.** A decision with no precedent: build two or three small prototypes and compare.
- **Build the lever.** Non-trivial or repeated work: build the script, codemod or generator that does and proves it. The reviewer can rerun it.

**Architecture**

- **Model the domain.** Stateful or heavily branching code: encode the domain in a structure (state machine, typed model, table, reducer) rather than scattered conditionals.
- **Boundary discipline.** Guards at system boundaries (API input, files, env), trust internal types, keep business logic pure.
- **Type system discipline.** Make illegal states unrepresentable, brand primitives, parse external data once at the boundary, derive types from the schema. See `pstack-typescript-best-practices`.
- **Idempotent operations.** Commands, jobs and lifecycle steps that may run amid crashes and retries converge to the same end state (migrations, imports, reminder sweeps).
- **Migrate callers, then delete the legacy API.** Introduce a new internal API, move every caller and delete the old one in one wave.
- **Separate before serializing shared state.** If concurrent actors might write the same file, row, key or branch, remove the sharing first.

**Verification**

- **Prove it works.** See `pstack-prove-it-works`.
- **Fix root causes.** See `pstack-fix-root-causes`.
- **Sequence work into verifiable units.** Small units that each end in a check; verify each before the next; order commits so the sequence proves itself.
- **Test behavior, not implementation.** See `pstack-test-behavior-not-implementation`.
- **Explain the number.** Before you trust or report a measurement, find what limits it.

**Delegation and meta**

- **Guard the context window.** Large outputs, long files and fan-out planning go to subagents; keep summaries in the main thread.
- **Never block on the human for reversible work.** Proceed, show the result, let the owner correct it. This never covers the always-wait actions above.
- **Encode lessons in structure.** The second time you write the same instruction, make it a lint, test or script instead. See `pstack-correct`.
