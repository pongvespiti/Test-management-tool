#!/usr/bin/env bash
# Start TMT (API + web) against a scratch database and scratch data dir, from an empty database.
# Usage: launch.sh [-h|--help]   (settings: see env.sh; export VERIFY_* in this shell first)
# Steps: build if stale -> create scratch DB -> migrate -> start API (creates admin) -> seed demo
# data -> start web -> wait until login works through the web proxy. Prints READY when usable.
set -euo pipefail
# A launch always starts a new evidence folder (unless VERIFY_EVIDENCE_DIR is given).
export VERIFY_RUN_ID="${VERIFY_RUN_ID:-$(date +%Y%m%d-%H%M%S)}"
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
check_args "" "$@"
cd "$TMT_REPO"
mkdir -p "$VERIFY_STATE_DIR" "$VERIFY_DATA_DIR" "$VERIFY_EVIDENCE_DIR"
# Fresh random secrets for every launch, unless the caller exported their own (not loaded from a
# previous launch's file). The file is readable by this user only.
if [ -z "${VERIFY_USER_PASSWORD:-}" ] || [ -n "${VERIFY_SECRETS_LOADED:-}" ]; then
  ( umask 077
    printf 'VERIFY_USER_PASSWORD=%s\nVERIFY_ADMIN_PASSWORD=%s\nVERIFY_APP_SECRET=%s\n' \
      "Dv-$(openssl rand -hex 10)-9Z" "Av-$(openssl rand -hex 10)-9Z" "$(openssl rand -hex 32)" >"$VERIFY_SECRETS_FILE" )
  # shellcheck disable=SC1090
  . "$VERIFY_SECRETS_FILE"; export VERIFY_USER_PASSWORD VERIFY_ADMIN_PASSWORD VERIFY_APP_SECRET; export VERIFY_SECRETS_LOADED=1
fi
export_api_env
echo "$VERIFY_EVIDENCE_DIR" >"$VERIFY_STATE_DIR/evidence-dir"
API_PID="$VERIFY_STATE_DIR/api.pid"; WEB_PID="$VERIFY_STATE_DIR/web.pid"
log() { echo "[launch] $*"; }
trap 'rc=$?; [ $rc -ne 0 ] && echo "[launch] FAILED (exit $rc); logs: $VERIFY_STATE_DIR/*.log; run scripts/stop.sh" >&2' EXIT

if pid_alive "$API_PID" || pid_alive "$WEB_PID"; then
  echo "[launch] an instance from this skill is already running; run scripts/doctor.sh or scripts/stop.sh" >&2; exit 2
fi
for p in "$VERIFY_API_PORT" "$VERIFY_WEB_PORT"; do
  if (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null; then
    echo "[launch] port $p is already owned by someone else; pick another VERIFY_*_PORT" >&2; exit 2
  fi
done

# 1. Build when any dist is missing or older than its sources.
stale() { # $1 dist marker, rest: source dirs
  local marker="$1"; shift
  [ -e "$marker" ] || return 0
  [ -n "$(find "$@" -type f -newer "$marker" -print -quit 2>/dev/null)" ]
}
if stale apps/api/dist/main.js apps/api/src packages/shared/src packages/database/src packages/database/prisma packages/excel/src \
   || [ ! -e packages/database/src/generated ]; then
  log "build is stale or missing: generate + build"
  pnpm db:generate >"$VERIFY_STATE_DIR/build.log" 2>&1
  pnpm --filter "@tmt/api..." build >>"$VERIFY_STATE_DIR/build.log" 2>&1
else
  log "build is current"
fi

# 2. Scratch database, always from empty (dropped if a previous run left it).
psqlx() { psql "$VERIFY_DB_URL_BASE/postgres" -v ON_ERROR_STOP=1 -qAt -c "$1"; }
case "$VERIFY_DB_NAME" in tmt_verify*) ;; *) echo "refusing to drop DB $VERIFY_DB_NAME: scratch names must start with tmt_verify" >&2; exit 2;; esac
psqlx "DROP DATABASE IF EXISTS \"$VERIFY_DB_NAME\" WITH (FORCE)" >/dev/null
psqlx "CREATE DATABASE \"$VERIFY_DB_NAME\"" >/dev/null
rm -rf "$VERIFY_DATA_DIR"; mkdir -p "$VERIFY_DATA_DIR"
echo "$VERIFY_DB_NAME" >"$VERIFY_STATE_DIR/db-name"   # stop.sh --drop-db only drops a database recorded here
log "database $VERIFY_DB_NAME created"

# 3. Migrate.
pnpm --filter @tmt/database exec prisma migrate deploy >"$VERIFY_STATE_DIR/migrate.log" 2>&1
log "migrated: $(grep -c 'Applying migration' "$VERIFY_STATE_DIR/migrate.log" || true) migrations applied"

# 4. API (first start creates the admin the seed needs).
start_api() { (cd apps/api; setsid nohup node dist/main.js >"$VERIFY_STATE_DIR/api.log" 2>&1 </dev/null & echo $! >"$API_PID"); }
wait_url() { # url, seconds
  for _ in $(seq 1 "$2"); do curl -fsS -o /dev/null "$1" 2>/dev/null && return 0; sleep 1; done; return 1
}
start_api
wait_url "$VERIFY_API_URL/api/health" 90 || { echo "API did not answer /api/health" >&2; exit 1; }
log "API up (pid $(cat "$API_PID"))"

# 5. Demo data (the seed starts its own in-process API on a random port, the running API is untouched).
(cd apps/api && node dist/scripts/seed.js) >"$VERIFY_STATE_DIR/seed.log" 2>&1
log "seed: $(grep -m1 '^Seeded' "$VERIFY_STATE_DIR/seed.log" || echo 'no summary line, see seed.log')"

# 6. Web dev server.
(cd apps/web; export API_URL="$VERIFY_API_URL"; setsid nohup npx next dev -H 127.0.0.1 -p "$VERIFY_WEB_PORT" >"$VERIFY_STATE_DIR/web.log" 2>&1 </dev/null & echo $! >"$WEB_PID")
wait_url "$VERIFY_WEB_URL/login" 180 || { echo "web did not serve /login" >&2; exit 1; }

# 7. Usable = login works through the web proxy, and the demo project is visible.
code=$(curl -s -o "$VERIFY_STATE_DIR/login.json" -w '%{http_code}' -X POST "$VERIFY_WEB_URL/api/v1/auth/login" \
  -H 'content-type: application/json' -H 'x-requested-with: tmt' \
  -d "{\"username\":\"demo.lead\",\"password\":\"$VERIFY_USER_PASSWORD\"}")
[ "$code" = 200 ] || { echo "login as demo.lead returned $code" >&2; exit 1; }
# Warm the pages the recipes use so the first drive does not wait for compilation.
for p in /projects/1/runs /projects/1/defects /projects/1/reports /projects/1/cases; do
  curl -s -o /dev/null --max-time 120 "$VERIFY_WEB_URL$p" || true
done
# next dev may rewrite this tracked file.
git -C "$TMT_REPO" checkout -- apps/web/next-env.d.ts 2>/dev/null || true
log "READY  web $VERIFY_WEB_URL  api $VERIFY_API_URL  db $VERIFY_DB_NAME  evidence $VERIFY_EVIDENCE_DIR"
trap - EXIT
