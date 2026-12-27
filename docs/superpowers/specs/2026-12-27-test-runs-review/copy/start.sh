#!/usr/bin/env bash
# (re)start API and web of the review copy when not running. Data is kept. Never reseeds.
set -euo pipefail
. "$(dirname "$0")/env.sh"
pg_lsclusters | grep -q online || pg_ctlcluster 16 main start
up() { [ -s "$RR/data/$1.pid" ] && kill -0 "$(cat "$RR/data/$1.pid")" 2>/dev/null; }
w() { for _ in $(seq 60); do curl -fsS -o /dev/null "$1" && return 0; sleep 1; done 2>/dev/null; echo "no answer $1"; return 1; }
if ! up api; then cd "$RR/app/apps/api"; setsid nohup node dist/main.js >>"$RR/data/api.log" 2>&1 </dev/null & echo $! >"$RR/data/api.pid"; fi
w $API_URL/api/health
W="$RR/app/apps/web/.next/standalone/apps/web"
if ! up web; then
  rm -rf "$W/.next/static" "$W/public"; cp -r "$RR/app/apps/web/.next/static" "$W/.next/static"; [ -d "$RR/app/apps/web/public" ] && cp -r "$RR/app/apps/web/public" "$W/public"
  cd "$W"; HOSTNAME=127.0.0.1 PORT=$WEB_PORT setsid nohup node server.js >>"$RR/data/web.log" 2>&1 </dev/null & echo $! >"$RR/data/web.pid"
fi
w $WEB_URL/login
echo "UP web $WEB_URL api $API_URL"
