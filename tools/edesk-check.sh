#!/usr/bin/env bash
# Run a PROD browser check on the EliteDesk instead of this box (Alex 11-19: "can we use the desktop to help").
# Chrome lives there, so a check never competes with the live site for this server's 8 GB, and lanes don't have to
# take turns on one browser. ONLY for checks aimed at https://ather.games: the EliteDesk cannot see localhost devwins.
#   tools/edesk-check.sh scripts/<check>.mts [args...]        e.g. tools/edesk-check.sh scripts/gem-check.mts --url https://ather.games
# It runs what is PUSHED on origin/master (git pull there first), so push your check before you run it.
# Before the pull, tools/edesk-prepull.sh clears untracked files origin now tracks (a check's own shots, 11-27) so the pull can't abort.
# Output: the full log is printed here; each run's log stays on the EliteDesk under /home/ajin/edesk-out/<check>-<lane>-<stamp>-<pid>/
# (edesk-out/<check>-latest points at the newest), and its screenshots wherever the check's own --out says.
# OWNER_KEY (Alex 11-24): owner checks get it from /home/ajin/.config/ather-games/owner.env on the EliteDesk (mode 600,
# ajin only, outside the repo; copied over ssh stdin, verified by hash). Never put it in the repo, a command line or a log.
# Every run reaps orphaned check browsers before and after (tools/edesk-reap.sh, 12-06: a 2.5-day orphan ate 7.5 of 12 cores).
# EDESK_TIMEOUT=<s> raises the 1800 s cap for a long check (11-21: the M9 30-min heap run). Exit code = the check's. The desktop must be powered on; if ssh fails, run the check here as before (one browser at a time).
{
set -uo pipefail
[ $# -ge 1 ] || { sed -n 2,8p "$0"; exit 2; }
script="$1"; shift
# ONE EDESK RUN AT A TIME, ENFORCED (12-02): the edesk is ~3 fps, so concurrent runs make every one flaky. The run takes an exclusive
# flock (fd 8, under coord.sh's $COORD_DIR) held until exit/kill. Waiters print ONE line then block; EDESK_LOCK_WAIT=<s> (default 3600)
# is how long they wait before giving up (exit 98). The lock file holds the holder's lane/pid/script/start time.
COORD_DIR="${COORD_DIR:-/root/ather-games/.coord}"; mkdir -p "$COORD_DIR"
edesk_lock="$COORD_DIR/edesk-run.lock"
exec 8>>"$edesk_lock"
if ! flock -n 8; then
  echo "edesk: waiting on lock held by $(head -n1 "$edesk_lock" 2>/dev/null || echo unknown)" >&2
  flock -w "${EDESK_LOCK_WAIT:-3600}" 8 || { echo "edesk: gave up after ${EDESK_LOCK_WAIT:-3600}s waiting on lock held by $(head -n1 "$edesk_lock" 2>/dev/null || echo unknown); retry later (EDESK_LOCK_WAIT=<s> to wait longer)" >&2; exit 98; }
fi
printf '%s\n' "${COORD_WIN:-nolane} pid=$$ script=edesk-check.sh $script started=$(date -u +%FT%TZ)" > "$edesk_lock"
name=$(basename "$script" .mts)
args=""
for a in "$@"; do args+=" $(printf '%q' "$a")"; done
# ★ A RUN GETS ITS OWN FOLDER (11-20): edesk-out/<script>-<lane>-<utc stamp>-<pid>/log.txt, plus edesk-out/<script>-latest ->
# the newest run. The old shared edesk-out/<script>/log.txt let two windows running ONE check truncate each other's log
# mid-run (11-19 night: a phone loop and a desktop glade-check). Pass --out <dir> to put a check's screenshots elsewhere.
run="$name-${COORD_WIN:-nolane}-$(date -u +%m%d-%H%M%S)-$$"
# M446 s34 (12-10): EDESK_SEED_FILE=<box path> (set by scripts/seeded-edesk.mts, never by hand) = a seed file of test keepers' signed
# cookies. It goes over ssh STDIN (never a command line or a log) into the run's folder (0600, ajin), the check gets SEED_FILE=<it>,
# and it is deleted on the EliteDesk right after the check exits. The session secret itself never leaves the box.
seedenv=""
if [ -n "${EDESK_SEED_FILE:-}" ]; then
  [ -r "$EDESK_SEED_FILE" ] || { echo "edesk: EDESK_SEED_FILE not readable" >&2; exit 96; }
  { printf '%s\n' "set -e; umask 077; d=/home/ajin/edesk-out/$run; mkdir -p \$d; base64 -d > \$d/seed.json <<'SEEDEOF'"; base64 -w0 "$EDESK_SEED_FILE"; printf '\nSEEDEOF\nchown -R ajin:ajin "$d"; echo EDESK_SEED_OK\n'; } \
    | ssh hp-elitedesk "wsl -u root -e bash -s" 2>&1 | tr -d '\000' | grep -q EDESK_SEED_OK || { echo "edesk: seed file copy failed" >&2; exit 96; }
  seedenv="SEED_FILE=/home/ajin/edesk-out/$run/seed.json "
fi
/root/cortex/scripts/elitedesk "su - ajin -c 'cd /home/ajin/ather-games && { [ -f tools/edesk-prepull.sh ] && bash tools/edesk-prepull.sh; true; } && git pull -q --ff-only && { [ -f tools/edesk-reap.sh ] && bash tools/edesk-reap.sh; true; } && mkdir -p /home/ajin/edesk-out/$run && cd /home/ajin/ather-games && { set -a; [ -r /home/ajin/.config/ather-games/owner.env ] && . /home/ajin/.config/ather-games/owner.env; set +a; true; } && ${seedenv}timeout ${EDESK_TIMEOUT:-1800} npx tsx $script$args > /home/ajin/edesk-out/$run/log.txt 2>&1; rc=\$?; rm -f /home/ajin/edesk-out/$run/seed.json; { [ -f tools/edesk-reap.sh ] && bash tools/edesk-reap.sh; true; }; ln -sfn $run /home/ajin/edesk-out/$name-latest; cat /home/ajin/edesk-out/$run/log.txt; echo EDESK_RUN=$run; echo EDESK_EXIT=\$rc'" 2>&1 | tr -d '\000' | tee /dev/stderr | grep -o 'EDESK_EXIT=[0-9]*' | tail -1 | { IFS== read -r _ rc; exit "${rc:-99}"; }
exit $?; }
