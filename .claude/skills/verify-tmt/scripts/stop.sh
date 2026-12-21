#!/usr/bin/env bash
# Stop only what launch.sh started (by pid file and its descendants). Keeps the evidence folder,
# the logs and the scratch database (drop it with: stop.sh --drop-db).
# Usage: stop.sh [--drop-db] [-h|--help]
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
check_args --drop-db "$@"
descendants() { local p; for p in $(pgrep -P "$1" 2>/dev/null); do descendants "$p"; echo "$p"; done; }
for svc in web api; do
  f="$VERIFY_STATE_DIR/$svc.pid"
  [ -s "$f" ] || { echo "[stop] no pid file for $svc (nothing of this instance was started, or VERIFY_* differs from launch: state dir $VERIFY_STATE_DIR)"; continue; }
  root=$(cat "$f")
  if kill -0 "$root" 2>/dev/null; then
    all="$(descendants "$root") $root"
    kill $all 2>/dev/null
    for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$root" 2>/dev/null || break; sleep 0.5; done
    # Only if it ignored SIGTERM.
    for p in $all; do kill -0 "$p" 2>/dev/null && kill -9 "$p" 2>/dev/null; done
    echo "[stop] $svc stopped (pid $root and its children)"
  else echo "[stop] $svc (pid $root) was not running"; fi
  rm -f "$f"
done
git -C "$TMT_REPO" checkout -- apps/web/next-env.d.ts 2>/dev/null || true
if [ "${1:-}" = "--drop-db" ]; then
  # Only drop a database that launch.sh of this state dir created (recorded in db-name).
  if [ "$(cat "$VERIFY_STATE_DIR/db-name" 2>/dev/null)" != "$VERIFY_DB_NAME" ]; then
    echo "[stop] refusing to drop $VERIFY_DB_NAME: not the database recorded by launch.sh in $VERIFY_STATE_DIR/db-name (is VERIFY_DB_NAME exported in this shell?)" >&2; exit 2
  fi
  psql "$VERIFY_DB_URL_BASE/postgres" -qAt -c "DROP DATABASE IF EXISTS \"$VERIFY_DB_NAME\" WITH (FORCE)" && { rm -f "$VERIFY_STATE_DIR/db-name"; echo "[stop] database dropped"; }
fi
echo "[stop] evidence kept in $VERIFY_RUN_ROOT"
