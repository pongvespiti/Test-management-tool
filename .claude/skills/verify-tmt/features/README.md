# TMT verification map

This directory is the maintained source for verifying the user-facing behavior of the TMT web app.
Read this index, then use the matching feature file as the recipe. When a screen changes, ask for a
refresh of the map and note it in `PENDING.md`.

## Baseline preconditions

- `scripts/launch.sh` finished with `READY` and `scripts/doctor.sh` exits 0 (see `../SKILL.md`).
- The demo data is the seed as loaded by launch: project `DEMO`, plan `26TR-DEMO-01-001`, run
  `RUN-4` with case `AO-007` (four steps, untested), `RUN-1`..`RUN-3` and later runs with results.
- Sign in as `demo.lead` (lead) unless a recipe names another role. English labels in the recipes;
  the Thai label is in brackets where it differs and `drive.cjs open({lang:'th'})` switches language.
- Never drive an instance that was not started by this verification run.

## Driving conventions

- Start every recipe from a fresh launch unless its preconditions say otherwise: recipes that write
  data (feature 2) change the scratch database, `launch.sh` rebuilds it.
- Prefer ARIA roles and accessible names (`getByRole`, `getByLabel`) over CSS selectors. The few
  stable ids used: `#step-note-<index>` (0-based) and `tr[data-step-row=<index>]`.
- Wait for the settled page (`d.go` waits for network idle plus a pause) or for a named element;
  never for a fixed sleep alone.
- Dev server compiles on first visit; the first screenshot of a page can be slow.

## Proof and skip reporting

- Capture the user action and the resulting state: a screenshot before, in the middle and after.
- Mutation proof includes a read-only second view through the API (`d.api`).
- Name evidence `f<N>-<lang>-<step>.png` in `$VERIFY_EVIDENCE_DIR`; record the feature id and
  entry point used with every artifact.
- Compare the screenshot with the approved mockup named in the feature file and list the
  differences that remain.
- Report an unreachable path with the attempted command and the unmet precondition. Do not report a
  skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It
then uses exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`,
`Driving it with drive.cjs`, `Gotchas`.

## Features

1. [Run page normal view](./run-page-normal-view.md) covers the case list, the steps table, setting OK / NG per step and Mark all OK.
2. [Log defect from an NG step](./log-defect-from-ng-step.md) covers the two-column dialog, copied files with their screen roles, and the keep / remove prompt. Scripted in `scripts/proof-log-defect.cjs`.
3. [Defects page stuck view](./defects-stuck-view.md) covers the Stuck quick view, its count line and footnote.
4. [Reports release summary](./reports-release-summary.md) covers the quality gate, the four tiles and the scope toolbar.
5. [Test cases library](./test-cases-library.md) covers suite sections, search and the case sheet.

Features 1, 3, 4 and 5 are scripted read-only in `scripts/smoke-features.cjs`.
