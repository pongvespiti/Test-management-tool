#!/usr/bin/env bash
# Read-only: is this instance worth driving? Exit 0 = all checks pass, 1 = something is wrong.
# Usage: doctor.sh [-h|--help]
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
check_args "" "$@"
fail=0
ok() { echo "ok    $*"; }
bad() { echo "FAIL  $*"; fail=1; }

for svc in api web; do
  f="$VERIFY_STATE_DIR/$svc.pid"
  if pid_alive "$f"; then ok "$svc process $(cat "$f") is alive (our pid file)"; else bad "$svc not running from our pid file ($f)"; fi
done
# Port owned by us: the listener on the port must be our pid or one of its descendants.
owned_by_us() { # port, pidfile
  local root; root=$(cat "$2" 2>/dev/null) || return 1
  local pids; pids=$(fuser "$1"/tcp 2>/dev/null | tr -s ' ' '\n' | grep -E '^[0-9]+$' | sort -u)
  [ -n "$pids" ] || return 1
  local p q
  for p in $pids; do
    q=$p
    while [ -n "$q" ] && [ "$q" -gt 1 ]; do
      [ "$q" = "$root" ] && continue 2
      q=$(ps -o ppid= -p "$q" 2>/dev/null | tr -d ' ')
    done
    return 1
  done
  return 0
}
owned_by_us "$VERIFY_API_PORT" "$VERIFY_STATE_DIR/api.pid" && ok "port $VERIFY_API_PORT belongs to our API" || bad "port $VERIFY_API_PORT is not owned by our API"
owned_by_us "$VERIFY_WEB_PORT" "$VERIFY_STATE_DIR/web.pid" && ok "port $VERIFY_WEB_PORT belongs to our web" || bad "port $VERIFY_WEB_PORT is not owned by our web"

mkdir -p "$VERIFY_STATE_DIR"
dbout="$VERIFY_STATE_DIR/doctor-db.out"
if psql "$VERIFY_DB_URL_BASE/$VERIFY_DB_NAME" -qAt -c "select count(*) from projects" >"$dbout" 2>&1; then
  ok "database $VERIFY_DB_NAME reachable, projects: $(cat "$dbout")"
else bad "database $VERIFY_DB_NAME not reachable: $(head -c 200 "$dbout")"; fi
rm -f "$dbout"

code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$VERIFY_WEB_URL/api/v1/auth/login" \
  -H 'content-type: application/json' -H 'x-requested-with: tmt' \
  -d "{\"username\":\"demo.lead\",\"password\":\"$VERIFY_USER_PASSWORD\"}")
[ "$code" = 200 ] && ok "login as demo.lead through the web proxy" || bad "login returned $code"

# Build matches: dist newer than every source it is built from.
cd "$TMT_REPO" || exit 1
if [ -e apps/api/dist/main.js ] && [ -z "$(find apps/api/src packages/shared/src packages/database/src packages/database/prisma -type f -newer apps/api/dist/main.js -print -quit 2>/dev/null)" ]; then
  ok "API build is newer than its sources"
else bad "API dist is missing or older than its sources: rerun launch.sh (it rebuilds)"; fi
[ "$(git rev-parse --abbrev-ref HEAD)" ] && ok "repo $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD), $(git status --short | wc -l) changed files"
[ -d "$VERIFY_EVIDENCE_DIR" ] && ok "evidence dir $VERIFY_EVIDENCE_DIR" || echo "note  evidence dir $VERIFY_EVIDENCE_DIR does not exist yet (drive.cjs creates it)"
exit $fail
