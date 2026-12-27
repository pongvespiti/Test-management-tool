# Test runs review, part 1: the review copy (working notes)

Scratch folder `RR=/tmp/claude-0/s/552009818166/scratchpad/runs-review` (lost when the container is lost).

- `git clone /home/user/tmt-next $RR/app`, `pnpm install --offline`, `pnpm db:generate` (needs DATABASE_URL, not NODE_ENV=production), `pnpm build` (about 1 minute).
- PostgreSQL role `runs_review`, database `tmt_runs_review`; settings with random passwords only in `$RR/env.sh` (never committed).
- API `node dist/main.js` on 127.0.0.1:4410, web `.next/standalone/apps/web/server.js` on 127.0.0.1:3410; `$RR/start.sh`, `$RR/stop.sh`.
- Demo data: `node apps/api/dist/scripts/seed.js`. Then `seed-ml.cjs` (this folder) for projects M (300 runs) and L (3000 runs).

- Start and stop scripts: start API with `NODE_ENV=production` and the settings above, copy `.next/static` into the standalone folder first. Use `REMINDER_SWEEP_MINUTES=0`, `LOGIN_RATE_LIMIT_PER_MIN=600`.
- `seed-ml.cjs M`, then `L`, then `check.sql` (every "bad" must be 0). `shot.cjs` = helper, `proof.cjs <run of MID> <big run>` = proof.
- Ids in the copy: DEMO 1, MID 2, LARGE 3 (2,999 runs); big run 2811 (400 cases).

Status 2026-12-27: finished and proved. List and run page open in all three projects (EN, TH, 1440 and 1280) without errors, for lead and tester; counts agree with SQL for all six roles. The README with accounts and useful runs is `$RR/README.md`.
