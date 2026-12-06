#!/usr/bin/env bash
# accounts-dev-seed.sh — give dev servers their OWN accounts db (Alex 12-06: "go ahead" on serb ask #2).
# Dev servers (devshared.sh, devwin.sh --own) run with ACCOUNTS_DB_PATH=data/accounts-dev.db, so a dev click can never
# write PROD data/accounts.db (saves, purses, exchange, clusters, Alex's live save). This keeps that file real-looking:
#   tools/accounts-dev-seed.sh            seed ONLY if accounts-dev.db is missing (the launchers call this)
#   tools/accounts-dev-seed.sh --refresh  overwrite it from a fresh prod snapshot (nightly cron)
# Prod is only READ, through sqlite's online backup API (.backup), which is safe while prod is writing. The dev file is
# replaced in place with .restore, so a running dev server sees the new data without a restart.
{
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
PROD="$REPO/data/accounts.db"; DEV="$REPO/data/accounts-dev.db"
[ "${1:-}" = "--refresh" ] || [ ! -s "$DEV" ] || exit 0
[ -s "$PROD" ] || { echo "accounts-dev-seed: no prod db at $PROD, dev starts empty" >&2; exit 0; }
snap="$(mktemp "$REPO/data/.accounts-snap.XXXXXX")"; trap 'rm -f "$snap"' EXIT
sqlite3 "$PROD" ".backup '$snap'"
sqlite3 "$DEV" ".restore '$snap'"
[ "$(sqlite3 "$DEV" 'PRAGMA integrity_check')" = ok ] || { echo "accounts-dev-seed: integrity_check failed on $DEV" >&2; exit 1; }
echo "accounts-dev-seed: $DEV <- prod snapshot ($(sqlite3 "$DEV" "select count(*) from saves") saves)" >&2
exit 0
}
