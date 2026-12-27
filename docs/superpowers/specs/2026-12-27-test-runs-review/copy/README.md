> Copy of the scratch README. Ids can differ after a rebuild. env.sh (settings, random passwords) is not kept; its variables are named in start.sh, seed-ml.cjs and notes-1.

# Review copy of TMT for the Test runs review

Folder `RR=/tmp/claude-0/s/552009818166/scratchpad/runs-review`. A production build of commit ebcbe6f in `$RR/app` (a clone; the main tree is not used). It keeps running: do not stop it, do not reseed it. Put data you change back, or add your own rows.

| What                   | Value                                                         |
| ---------------------- | ------------------------------------------------------------- |
| Web                    | http://127.0.0.1:3410                                         |
| API                    | http://127.0.0.1:4410 (also through the web at `/api/v1/...`) |
| Database               | `tmt_runs_review` on localhost:5432, URL in `$PSQL_URL`       |
| Settings and passwords | `$RR/env.sh` (`source` it in every shell call)                |

## Accounts (the same role in all three projects)

Password of every account except `admin` = `$SEED_USER_PASSWORD`; `admin` = `$INITIAL_ADMIN_PASSWORD` (both in `env.sh`). Never copy them into the repository.

| Role                              | Accounts                                                                |
| --------------------------------- | ----------------------------------------------------------------------- |
| lead                              | `demo.lead`; MID and LARGE also `rev.lead2`                             |
| manager                           | `demo.manager`; also `rev.manager2`                                     |
| tester                            | `demo.tester` (has the most runs); also `rev.tester1` to `rev.tester18` |
| developer                         | `demo.dev1`, `demo.dev2`; also `rev.dev3`                               |
| viewer / executive                | `demo.viewer`; also `rev.viewer2`, `rev.viewer3`                        |
| administrator (lead in all three) | `admin`                                                                 |

## Projects

| Size  | Key   | URL of the list    | Runs  | Plans | Topics / sub topics | Releases                                                            |
| ----- | ----- | ------------------ | ----- | ----- | ------------------- | ------------------------------------------------------------------- |
| small | DEMO  | `/projects/1/runs` | 8     | 1     | 3 / 4               | v1.0 active                                                         |
| M     | MID   | `/projects/2/runs` | 300   | 9     | 12 / 34             | 1.1.6 completed, **1.1.7 and 1.1.8 active**, 1.2.0 planned          |
| L     | LARGE | `/projects/3/runs` | 2,999 | 59    | 26 / 56             | 1.1.0 to 1.1.6 completed, **1.1.7 and 1.1.8 active**, 1.2.0 planned |

One sub topic in MID and LARGE has no topic, so it stands under its own name. Run codes repeat between plans (`RUN-1` exists in nearly every plan), as the app itself makes them.

At seeding (LARGE): 1.1.7 has 640 runs (410 done, 168 in progress, 62 not started, 80 overdue, 125 with NG, 53 with blocked, 26 without tester); 1.1.8 has 550 (119 / 140 / 291, 49 overdue, 55 NG, 37 blocked, 80 without tester). 318 defects in LARGE, 27 in MID, linked to NG cases. Biggest sub topic: 240 runs.

## Useful runs

| Run page                    | What it shows                                                                                                                                                                                                                                      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`/projects/3/runs/2811`** | **The big run: 400 cases, 24 sub-sections, 6 to 14 long Thai/English steps, 226 tested (17 NG, 16 blocked), 8 defects, tester demo.tester.** Case EC56-007 (run case 39380) is NG and has two pictures, one on step 3; EC56-006 has a case picture |
| `/projects/1/runs/4`        | small demo run with the steps case                                                                                                                                                                                                                 |
| `/projects/2/runs/147`      | MID, steps, partly tested, NG, long scenario                                                                                                                                                                                                       |
| `/projects/3/runs/2328`     | text cases (no steps), partly tested, NG                                                                                                                                                                                                           |
| `/projects/3/runs/2189`     | nothing tested except blocked cases                                                                                                                                                                                                                |
| `/projects/3/runs/2171`     | no tester                                                                                                                                                                                                                                          |
| `/projects/3/runs/2206`     | overdue, held by demo.tester                                                                                                                                                                                                                       |
| `/projects/3/runs/2224`     | 23 environment rows                                                                                                                                                                                                                                |
| `/projects/3/runs/2186`     | very long run code                                                                                                                                                                                                                                 |
| `/projects/3/runs/477`      | completed plan (locked), with NG                                                                                                                                                                                                                   |

Run report: add `/report` to a run page.

## Helper `$RR/shot.cjs`

```bash
source /tmp/claude-0/s/552009818166/scratchpad/runs-review/env.sh
node $RR/shot.cjs lead th 1440 /projects/3/runs my-name [--full]    # role lang size path name -> $RR/shots/my-name.png
node $RR/shot.cjs api tester GET /projects/3/runs/2811              # JSON as that role
```

Sizes: 1440 = 1440x900, 1280 = 1280x720. Roles: lead manager tester dev viewer admin, or any username. In a script: `const h = require(process.env.RR + '/shot.cjs')`, then `h.open({role,lang,width})` gives `page`, `problems` (console errors and 4xx/5xx) and `close()`; `h.go(page, path)` waits until settled and returns the milliseconds; `h.shot(page, name)`. Prefix your screenshot names with your part. Time zone is Asia/Bangkok.

## Restart and recovery

- `$RR/start.sh` starts only what is not running and keeps the data; `$RR/stop.sh` stops only these two processes. Logs: `$RR/data/api.log`, `web.log`.
- `$RR/data/seeded.dump` is the database right after seeding (`pg_restore --clean --if-exists -d "$PSQL_URL" $RR/data/seeded.dump`). Only for a broken database: it wipes other agents' rows.
- New container: `docs/superpowers/specs/2026-12-27-test-runs-review/` in the repository has the rebuild notes, `seed-ml.cjs`, `check.sql`, `shot.cjs`, `proof.cjs`.

## Proof

- Counts from list, groups and filter menus agree with SQL in all three projects (8 / 300 / 2,999) for each of the six roles, logged in through the web port.
- List and run page opened in all three projects, 1440 and 1280, English as lead and Thai as tester: 24 of 24 without console errors or failed requests. Pictures: `$RR/shots/proof/`. Viewer, manager and developer also opened the LARGE list and the big run.
- Stored counters are right (`check.sql`, every check 0). A new case, run and defect made through the API got the right next numbers in both projects; they were removed again.
- Stop and start tested; the data stayed.

## Limits of the data

- The list sorts by the run's `updated_at`. In the app, recording a result does **not** change it (only editing the run or its case list does; checked in the source and on the demo rows), so the seed keeps the creation time for runs that are not finished. That order is real app behaviour, not a data error.
- Section names of the big run repeat the suite name, so its long breadcrumb comes from the data.
- Every completed plan says "pass", even with NG runs, and finished runs with blocked but no NG say "pass". A mismatch with "Suggested: NOT PASS" there comes from the data.
- `tested_date` is typed by hand in the app. The seed filled it for every fully tested run, so real lists show "No date" more often.
- Runs were written by SQL, so the activity log only has "created" lines for them, and plans of 1.1.7 and 1.1.8 have no judgement on runs yet. Do not report either as a UI finding.
- People are called "Tester Kilo" and so on, so "Tester Tester Kilo" on the run page comes from the data.
- Only a few different scenarios, titles and remarks, so repeated texts come from the data.
- Due dates count from 2026-12-27; run "overdue" numbers grow every day.
- Not made: Test plan tables, device tables, sign-offs, saved views, environment lists. Say so when a screen is empty for that reason.
- `demo.tester` has unread reminders (52 in LARGE when first opened) made by the app itself.
