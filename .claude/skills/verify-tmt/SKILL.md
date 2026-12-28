---
name: verify-tmt
description: Launch and drive the TMT web app (Next.js UI + NestJS API, demo data) in a scratch database to prove a UI or API change works in the real app. Use when asked to run the app, take screenshots, compare a screen with its approved mockup, or show that a Run page, defect, report or library change behaves correctly. Not for unit tests (see tmt-automation-testing).
---

# verify-tmt

Drives the real TMT app the way a tester does: a browser (Playwright) on the web UI, plus the same
session on the API to read back what was stored. Everything runs against a **scratch database and a
scratch data dir**, never the owner's data. Settings (ports, database, folders) are declared once in
`scripts/env.sh` (`drive.cjs` reads the same variables and has no defaults of its own); export a `VERIFY_*` variable before any script to change one. Run
`bash scripts/env.sh` to print the resolved values.

All paths below are relative to this folder (`.claude/skills/verify-tmt/`).

**Same shell every time.** Bash calls do not share state, so every script call (launch, doctor,
drive, stop) must run with the same `VERIFY_*` values, set in that very call. If you change any
setting, export the four instance values together in each call, for example
`export VERIFY_API_PORT=4301 VERIFY_WEB_PORT=3301 VERIFY_DB_NAME=tmt_verify2 VERIFY_RUN_ROOT=$PWD/../../../.verify-evidence/inst2; source scripts/env.sh; scripts/doctor.sh`.
A call that forgets them silently uses the defaults (4300, 3300, `tmt_verify`) and may hit another
instance. `drive.cjs` has no defaults and exits with a message when `env.sh` was not sourced
(`source scripts/env.sh` before any `node scripts/...` call). All scripts accept `-h/--help` and
refuse unknown arguments.

## Launch

```bash
scripts/launch.sh        # about 1-3 minutes; prints "[launch] READY ..." when usable
```

It builds `@tmt/api` and its packages when `dist` is missing or older than the sources, drops and
re-creates the scratch database (`VERIFY_DB_NAME`, refuses real names), runs
`prisma migrate deploy`, starts the API (the first start creates the admin the seed needs), loads the
demo data (`node apps/api/dist/scripts/seed.js`), starts `next dev` against that API, then waits
until `demo.lead` can log in **through the web proxy** and warms the pages. The pids go to
`$VERIFY_STATE_DIR/*.pid`, logs to `$VERIFY_STATE_DIR/*.log`, and a new evidence folder is created
and remembered in `$VERIFY_STATE_DIR/evidence-dir`.

It refuses to start when its own pid files are alive or when a port is taken by someone else (it
never drives or kills an instance it did not start). Two instances side by side need different
`VERIFY_API_PORT`, `VERIFY_WEB_PORT`, `VERIFY_DB_NAME` (must start with `tmt_verify`) and
`VERIFY_RUN_ROOT`. Put the alternate root **under `.verify-evidence/`** (for example
`<repo>/.verify-evidence/inst2`) so git keeps ignoring it; a root elsewhere shows up in `git status`.

Demo data: project `DEMO`, plan `26TR-DEMO-01-001`, runs `RUN-1`..`RUN-n`; `RUN-4` is the steps run
(case `AO-007`, four steps, untested). Accounts `demo.lead`, `demo.manager`, `demo.tester`,
`demo.dev1`, `demo.dev2`, `demo.viewer`, `admin`; passwords come from `VERIFY_USER_PASSWORD` /
`VERIFY_ADMIN_PASSWORD`. `launch.sh` makes new random values (and the API signing secret) on every launch and saves them in `$VERIFY_STATE_DIR/secrets.env` (mode 600); `env.sh` reads that file, so source it in the same shell before `drive.cjs`. The web dev server listens on 127.0.0.1 only. Ids on a fresh database are stable (project 1,
`RUN-4` = run 4) but recipes look them up by code through `drive.cjs findRun`.

## Doctor

```bash
scripts/doctor.sh        # read-only; exit 0 = worth driving
```

Checks: both processes alive **from our pid files**, each port is owned by our process tree, the
scratch database answers, login works through the web proxy, the API build is newer than its sources,
the repo revision. Run it first whenever anything looks odd (blank page, 401, stale screen). On FAIL
run `scripts/stop.sh` and `scripts/launch.sh` again.

## Drive

Read `features/README.md`, pick the feature file, follow its recipe. Handles come from the code: ARIA
roles and accessible names, `#step-note-<n>`, `data-step-row`, routes with `?case=`, `?stuck=1`,
`?tab=release`. The UI language is stored in `localStorage` key `tmt.locale` (`en` or `th`);
`drive.cjs` sets it before the page loads. English labels are used in the recipes, the Thai label is
given where a recipe is run in Thai.

```js
const d = require('./scripts/drive.cjs'); // from this folder
const s = await d.open({ role: 'lead', lang: 'en', width: 1440 });
await d.go(s.page, '/projects/1/defects?stuck=1');
await d.shot(s.page, 'f3-en-stuck');
const defects = await d.api(s.page, 'GET', '/projects/1/defects'); // read-back with the session
await s.close();
```

Ready scripts (exit 0 only when every check passed). Run `proof-safe-save.cjs` after any change to
the unsent queue (`features/runs/unsent`), the bulk bar, sign-in or the result endpoints:

```bash
node scripts/proof-log-defect.cjs en        # feature 2 end to end (writes data), also: th
node scripts/smoke-features.cjs en          # features 1, 3, 4, 5, read-only, also: th
node scripts/proof-safe-save.cjs            # safe saving of results (Thai UI, writes data, fresh launch)
node scripts/drive.cjs shot lead en "/projects/1/runs/4?case=27" run-ao007 1440   # one-off screenshot
node scripts/drive.cjs text lead en /projects/1/defects                              # page text
node scripts/drive.cjs api  lead GET /projects/1/runs/4/cases                        # API as that user
```

Library calls: `open({role, lang, width, height})`, `go(page, route)`, `shot(page, name, {fullPage})`,
`text(page, selector)`, `api(page, method, path, body)` (path after `/api/v1`, CSRF header added),
`uploadFile(page, projectId, entityType, entityId, stepIndex|null, {name, mimeType, buffer})`,
`tinyPng([r,g,b])` (a valid PNG without a fixture file), `findRun(page, code)`, `note(name, json)`.

### Compare with the approved mockup

The owner's rule (root `CLAUDE.md`): screen work is compared with the approved mockup. Take the
screenshot of the real page, put it next to the matching picture in
`docs/mockups/approved-queue/` (for example `A23-Run-normal-v5-state1-EN.png`,
`A23-F3-defect-form-EN.png`, `A20-Defects-stuck-EN.png`, `A20-Release-summary-EN.png`; each feature
file names its mockup) and report the differences that remain. View both images with the Read tool;
do not claim a match without looking at both.

## Evidence

Folder: `$VERIFY_EVIDENCE_DIR` (default `<repo>/.verify-evidence/<run id>/`, git-ignored, kept by
`stop.sh`). Name files `f<feature number>-<lang>-<step>.png`. A proof is:

- the **real user path**: click the controls, fill the fields, press the buttons. Do not call
  internal setters or test-only endpoints. API calls are for preconditions the seed lacks and for the
  read-back, and the recipe says which is which.
- the **action and the resulting state**, not only the last screen: a screenshot before, during
  (dialog or prompt) and after.
- the **side effects**: read the stored rows/files back through the API (a second view), for example
  the new defect, its links, the copied attachments with their roles.
- no mocks inside the app. The only substitutes are the scratch database and demo data.
- an unreachable path is reported with the command tried and the unmet precondition, never counted as
  verified through another path.

Say what you looked at (screenshot names) and what you read back, and list what you could not prove.

## Cleanup

```bash
scripts/stop.sh              # stops only the pids in our pid files (and their children)
scripts/stop.sh --drop-db    # same, and drops the scratch database
```

Check that the evidence survived: `ls "$VERIFY_EVIDENCE_DIR"` after `stop.sh` still lists your
screenshots. `--drop-db` only drops a database that `launch.sh` recorded in
`$VERIFY_STATE_DIR/db-name`; it refuses (exit 2) when `VERIFY_DB_NAME` differs, and `stop.sh` says
"no pid file" when nothing of this instance was started (usually a forgotten export).

Never kill by process name. Cleanup keeps the evidence folder and the logs. Run it after every failed
attempt too, then `pgrep -af "next dev|dist/main.js"` to see nothing of yours is left (other
sessions' processes may be listed; leave them). `next dev` can rewrite `apps/web/next-env.d.ts`;
`launch.sh` and `stop.sh` restore it with `git checkout`.

## Helpers

| File                           | What it does                                                                       | Usage                                             |
| ------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------- |
| `scripts/env.sh`               | every setting with its default, shared by the others                               | `source scripts/env.sh` or `bash scripts/env.sh`  |
| `scripts/launch.sh`            | build if stale, scratch DB, migrate, seed, start API + web, wait until login works | `scripts/launch.sh`                               |
| `scripts/doctor.sh`            | read-only health check                                                             | `scripts/doctor.sh`                               |
| `scripts/stop.sh`              | stop our processes, keep evidence                                                  | `scripts/stop.sh [--drop-db]`                     |
| `scripts/drive.cjs`            | Playwright library and small CLI                                                   | see Drive                                         |
| `scripts/proof-log-defect.cjs` | feature 2 recipe as a script                                                       | `node scripts/proof-log-defect.cjs en\|th`        |
| `scripts/smoke-features.cjs`   | features 1, 3, 4, 5 recipes as a read-only script                                  | `node scripts/smoke-features.cjs en\|th`          |
| `scripts/proof-safe-save.cjs`  | regression of saving results: keys, errors, offline, conflicts, sign-in, bulk      | `node scripts/proof-safe-save.cjs [scenario ...]` |

Project rules for anything this skill writes: no company, real model or real person names (use Demo
Lead, Phone A, ACU-01, AO-007), English text, no hex colours in app code.

## Known limits

- `next dev` compiles each page on first visit; the first drive after launch can be slow
  (launch warms the main pages). A page that is blank right after launch: wait, run doctor.
- The scratch database is rebuilt on every launch, so there is no state to carry between launches.
- Verified on Linux with Postgres on `localhost:5432` (user `tmt`, allowed to create databases).
  Override `VERIFY_DB_URL_BASE` for another server. Needs `psql`, `curl`, `fuser` and Playwright at
  `VERIFY_PLAYWRIGHT`.
- Not covered: Jira integration, Excel import/export files, QR pages on a phone, real browsers other
  than Chromium.
