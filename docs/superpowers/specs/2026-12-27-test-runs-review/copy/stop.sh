#!/usr/bin/env bash
# stops only the two processes of the review copy; data stays
. "$(dirname "$0")/env.sh"
for n in web api; do [ -s "$RR/data/$n.pid" ] && kill "$(cat "$RR/data/$n.pid")" 2>/dev/null; rm -f "$RR/data/$n.pid"; done
