#!/usr/bin/env bash
# Single source of the verification settings. Sourced by launch.sh, doctor.sh, stop.sh; drive.cjs
# reads the same names from process.env and has no defaults (it fails when they are missing, so
# run `source scripts/env.sh` in the same shell before `node scripts/drive.cjs ...`).
# Override any value by exporting it before the call, in the same shell as each script call.
# Usage: source env.sh     (prints nothing; `bash env.sh` prints the resolved settings)

VERIFY_SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export TMT_REPO="${TMT_REPO:-$(cd "$VERIFY_SKILL_DIR/../../.." && pwd)}"

# Ports, database and scratch locations (defaults declared here only).
export VERIFY_API_PORT="${VERIFY_API_PORT:-4300}"
export VERIFY_WEB_PORT="${VERIFY_WEB_PORT:-3300}"
export VERIFY_DB_NAME="${VERIFY_DB_NAME:-tmt_verify}"
export VERIFY_DB_URL_BASE="${VERIFY_DB_URL_BASE:-postgresql://tmt:tmt@localhost:5432}"
export VERIFY_RUN_ROOT="${VERIFY_RUN_ROOT:-$TMT_REPO/.verify-evidence}"
export VERIFY_STATE_DIR="${VERIFY_STATE_DIR:-$VERIFY_RUN_ROOT/.state}"   # pid files, logs, data dir
# Evidence of one launch: launch.sh writes its folder to $VERIFY_STATE_DIR/evidence-dir, later
# scripts reuse it. Set VERIFY_EVIDENCE_DIR yourself to choose another folder.
if [ -z "${VERIFY_EVIDENCE_DIR:-}" ] && [ -z "${VERIFY_RUN_ID:-}" ] && [ -s "$VERIFY_STATE_DIR/evidence-dir" ]; then
  VERIFY_EVIDENCE_DIR="$(cat "$VERIFY_STATE_DIR/evidence-dir")"
fi
export VERIFY_RUN_ID="${VERIFY_RUN_ID:-$(date +%Y%m%d-%H%M%S)}"
export VERIFY_EVIDENCE_DIR="${VERIFY_EVIDENCE_DIR:-$VERIFY_RUN_ROOT/$VERIFY_RUN_ID}"
export VERIFY_PLAYWRIGHT="${VERIFY_PLAYWRIGHT:-/opt/node-tools/node_modules/playwright}"

# Scratch secrets (demo-account passwords and the API signing secret). launch.sh writes new random
# values to $VERIFY_SECRETS_FILE (mode 600) on every launch; this file is read here when the three
# variables are not already exported. Nothing fixed is shipped, so a reachable instance cannot be
# logged into with a published password. Export your own values to override (all three together).
VERIFY_SECRETS_FILE="${VERIFY_SECRETS_FILE:-$VERIFY_STATE_DIR/secrets.env}"
if [ -z "${VERIFY_USER_PASSWORD:-}" ] && [ -z "${VERIFY_ADMIN_PASSWORD:-}" ] && [ -z "${VERIFY_APP_SECRET:-}" ] && [ -s "$VERIFY_SECRETS_FILE" ]; then
  # shellcheck disable=SC1090
  . "$VERIFY_SECRETS_FILE" && export VERIFY_USER_PASSWORD VERIFY_ADMIN_PASSWORD VERIFY_APP_SECRET VERIFY_SECRETS_LOADED=1
fi

# Derived values.
export VERIFY_API_URL="http://127.0.0.1:$VERIFY_API_PORT"
export VERIFY_WEB_URL="http://127.0.0.1:$VERIFY_WEB_PORT"   # the web dev server listens on loopback only (launch.sh -H)
export VERIFY_DATABASE_URL="$VERIFY_DB_URL_BASE/$VERIFY_DB_NAME?schema=public"
export VERIFY_DATA_DIR="$VERIFY_STATE_DIR/data"

# The environment the API (and the seed) read. DATA_DIR is scratch so uploads touch nothing else.
export_api_env() {
  export NODE_ENV=development TURBO_TELEMETRY_DISABLED=1
  export DATABASE_URL="$VERIFY_DATABASE_URL"
  export API_HOST=127.0.0.1 API_PORT="$VERIFY_API_PORT"
  export WEB_ORIGINS="$VERIFY_WEB_URL,http://localhost:$VERIFY_WEB_PORT"
  export PUBLIC_URL="$VERIFY_WEB_URL" API_URL="$VERIFY_API_URL"
  export DATA_DIR="$VERIFY_DATA_DIR"
  export INITIAL_ADMIN_USERNAME=admin INITIAL_ADMIN_PASSWORD="$VERIFY_ADMIN_PASSWORD"
  export SEED_USER_PASSWORD="$VERIFY_USER_PASSWORD"
  export APP_SECRET="${VERIFY_APP_SECRET:?VERIFY_APP_SECRET is not set: run launch.sh first (it creates $VERIFY_SECRETS_FILE)}"
  export REMINDER_SWEEP_MINUTES=0 COOKIE_SECURE=false LOG_LEVEL=warn
}

# Argument guard shared by the scripts: check_args "<allowed extra flag or empty>" "$@".
# -h/--help prints the header comment of the calling script and exits 0; anything else exits 2.
check_args() {
  local allowed="$1"; shift
  case "${1:-}" in
    "") return 0;;
    -h|--help) sed -n '2,/^[^#]/p' "$0" | grep '^#' | sed 's/^# \?//'; exit 0;;
    "$allowed") [ -n "$allowed" ] && [ $# -eq 1 ] && return 0;;
  esac
  echo "unknown argument: $*  (try --help)" >&2; exit 2
}

# True when pid file $1 names a live process.
pid_alive() { [ -s "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  env | grep -E '^(VERIFY_|TMT_REPO)' | grep -vE 'PASSWORD|SECRET' | sort
fi
