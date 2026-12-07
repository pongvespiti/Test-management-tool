---
name: tmt-release-devops
description: Use when changing CI, Docker images, docker-compose, environment variables, migrations on deploy, backup/restore, or preparing a TMT release.
---

# TMT release and DevOps

## Facts (verified)

- Git host: GitHub. CI: `.github/workflows/ci.yml` (verify: format, lint, typecheck, build, coverage;
  e2e with PostgreSQL 16 service; docker image build for api and web, not pushed).
- Runtime: Node >= 22.12 (`.nvmrc`), pnpm 10.28 pinned in `package.json`.
- Deployment: on-premise `docker-compose.yml` (`db`, one-shot `migrate`, `api`, `web`); Dockerfiles in
  `apps/api` and `apps/web` (Next.js standalone output). Details: `docs/deployment.md`.
- Backup: `scripts/backup.sh` (database dump + `DATA_DIR` archive, `KEEP_DAYS`), `scripts/restore.sh`.
  A backup cron and a restore drill are still open (see root `CLAUDE.md`).

## Rules

- New env var: validate in `apps/api/src/config`, add to `.env.example` and `docs/deployment.md`,
  never a hard-coded value.
- Deploy always runs `pnpm db:deploy`; list new migrations in root `CLAUDE.md`.
- Behind HTTPS set `COOKIE_SECURE=true`; behind a proxy `TRUST_PROXY=true` and a proxy that replaces
  `X-Forwarded-For`; large uploads need proxy limits (see `docs/deployment.md`).
- Keep `APP_SECRET` with the backups. Never commit `.env`. No zip files unless the owner asks.
- Push only to the session branch; open a PR only when the owner asks.
