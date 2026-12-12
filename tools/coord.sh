#!/usr/bin/env bash
{ # ★ PARSED WHOLE BEFORE IT RUNS (2026-11-27, serb). bash reads a script AS IT EXECUTES; an in-place
  # edit while one is running (a `browser run` lasts minutes, a devwin hours) makes it resume at a stale byte
  # offset: 11-27 a running coord.sh executed the fragment 'ing,' of a comment (rc 127). Inside braces bash
  # must read to the closing '}' first, so a running copy never sees the edit. Edit by write-new + mv as well.
# coord.sh — multi-window game-dev coordination for /root/ather-games
#
# One shared machine, one master branch, one build (:3200). Windows swarm a
# single game in disjoint lanes. This script is the ONE mechanism etiquette
# can't be trusted with: serializing the build/deploy so two `npm run build`s
# never corrupt .next or OOM the box.
#
# Identity: export COORD_WIN=<lane> once per window (e.g. hub, world, sprites).
# COORD_SESSION=<cc-session-id> attributes cortex signals to your window AND is
# recorded in the claim file, so `status` can tell you which lanes are yours.
# Falls back safely if unset (the lane reads as "session ?" — unknown, not dead).
#
# ⚠ A CLAIM IS NOT A HEARTBEAT. Nothing here observes whether a window is still
# running; `status` reports who claimed a lane and how long ago, and you judge.
# This existed to be judged wrong: before 2026-08-12 the session id was read and
# thrown away, so a live window and a dead claim were byte-identical on disk and
# a booting window mistook another window's lane for its own.
#
# Usage:
#   coord claim <lane> [note]   register this window as owner of a lane
#     ★ Make the note FALSIFIABLE, not a self-description. "solo jin session" reads fresh (its
#       timestamp keeps updating) while its content rots, and a peer reasoning correctly from it
#       force-took a live lane (2026-08-25). Write something a reader can check in one command:
#       "live hub — HEAD=<sha>, tree clean 0 unpushed (verify: git status)".
#   coord status                show all claims + registered dev servers + build-lock state
#   coord reap                  stop every dev server whose lane has no claim (orphans)
#   coord build [msg]           acquire build lock -> build -> pm2 restart -> release
#   coord sweep [args]          acquire the SAME lock -> run the full suite -> release
#     ★ `npm run sweep` routes here on purpose (2026-09-04). The guard belongs where the habit
#       already goes; a lock you have to remember to take is a lock nobody takes. `npm run
#       sweep:nolock` is the escape hatch for a deliberate concurrent run.
#   coord release [lane]        drop your claim
#   coord lock / unlock         manual build-lock control (edge cases)

set -euo pipefail

REPO="/root/ather-games"
COORD_DIR="${COORD_DIR:-$REPO/.coord}"   # overridable so the tool can be tested on a scratch board
CLAIMS_DIR="$COORD_DIR/claims"
DEVWINS_DIR="$COORD_DIR/devwins"   # dev servers registered by tools/devwin.sh (2026-09-15)
LOCKDIR="$COORD_DIR/build.lock"        # mkdir is atomic -> our mutex
STALE_LOCK_SECS="${STALE_LOCK_SECS:-900}"   # 15m: a build that outlives this is dead, steal it
# ⚠ SIZED AGAINST A SWEEP, NOT A BUILD (raised 240 -> 1200 on 2026-09-04, measured not guessed).
# 240s was tuned when the only thing that held this lock was another BUILD, which takes ~90s. Since
# sweeps joined the same mutex the same day, the longest legitimate hold is a full suite run — and
# the very first real collision proved the point: a build queued behind a live sweep, printed
# "held by ..., sweeping" for 240s, and then FAILED while the sweep was still perfectly healthy at
# 8m56s. A build that gives up on a hold that is working as intended is friction the lock invented
# for itself. Twenty minutes outlasts the worst sweep on record (plot.test.ts alone has read 266s
# under load) and still ends in a sentence rather than hanging forever.
WAIT_SECS="${WAIT_SECS:-1200}"              # how long `build` waits for the lock before giving up
# Credentials come from the local untracked env file. This repo is public;
# never inline a secret here.
# shellcheck source=/dev/null
[ -f /root/cortex/.env ] && . /root/cortex/.env
MCP_URL="https://mcp.guardiacontent.com/mcp/call?key=${CORTEX_MCP_KEY:-}"

WIN="${COORD_WIN:-$(hostname)-$$}"
SESSION="${COORD_SESSION:-}"

mkdir -p "$CLAIMS_DIR" "$DEVWINS_DIR"
# The ONE shared dev server every lane previews through (2026-11-26): see tools/devshared.sh.
# shellcheck source=devshared.sh
. "$REPO/tools/devshared.sh"

# ── ★ THE MEMORY GATE (2026-11-26, serb, Alex's call) ─────────────────────────────────────────────
# Four lanes on the 8 GB box: mem-watcher shed a ~2 GB process four times on 11-26, each time
# killing a check or build halfway, which wastes the whole run. A heavy step now WAITS for room
# instead of starting into a shed: build/sweep need 2500 MB available, a browser run 1800 MB, a
# fresh shared dev server 2500 MB. It holds its lock while it waits, so the queue order stands.
# Gives up after the wait with the numbers NAMED (exit 1), never silently. MEM_GATE=0 skips it.
mem_avail_mb() { awk '/^MemAvailable:/{print int($2/1024)}' /proc/meminfo; }
# ── ★★ RESERVATIONS: a gate that admits a job must hold room for what it WILL use (2026-11-27, serb) ──
# The first gate read MemAvailable once, at start. 00:15 11-27: a typecheck passed it with ~2.2 GB free,
# then grew to 1.9 GB beside a browser run that was ALSO still growing, next to the 2 GB shared dev
# server: 123 MB left and mem-watcher shed the typecheck. The gate had admitted two jobs against the same
# free memory. Now an admitted job writes `.coord/reserve/<pid>` = its expected PEAK, and the gate
# measures `MemAvailable - (each live job's peak - what its process tree already uses)`, so memory a
# running job is still growing into is not handed out twice. Admission is under a flock so two lanes
# cannot both pass on the same reading. A dead pid's reservation is dropped at once.
#   cmd_memgate <peak_mb> <max_wait_s> <what> [owner_pid]   need = peak + MEM_FLOOR (stay off the shed floor)
# 12-12 (serb): was 400. A build (3200) + a tsc (2800) admitted together ran the box to 479 MB; on 12-11
# the same pair hit 107 MB and cloudflared wedged = prod 530 for ~7 min. 1000 keeps the box above the
# ops line (700) and mem-watcher shed (350); in practice a tsc now waits for a running build.
MEM_FLOOR=1000
RESERVE_DIR="$COORD_DIR/reserve"
tree_rss_mb() {
  local all="$1" frontier="$1" kids q
  while [ -n "$frontier" ]; do
    kids=""; for q in $frontier; do kids="$kids $(pgrep -P "$q" 2>/dev/null | tr '\n' ' ')"; done
    frontier="$(echo $kids)"; all="$all $frontier"
  done
  local kb=0 r w
  for q in $all; do   # RSS + VmSwap (see devshared.sh shared_tree_rss_mb: swap is memory too)
    r=$(awk '/^VmRSS:/{print $2}' /proc/$q/status 2>/dev/null); w=$(awk '/^VmSwap:/{print $2}' /proc/$q/status 2>/dev/null)
    kb=$((kb + ${r:-0} + ${w:-0}))
  done
  echo $((kb / 1024))
}
mem_pending_mb() {   # memory admitted jobs have reserved but not yet grown into
  local f p mb used pend=0
  mkdir -p "$RESERVE_DIR"
  for f in "$RESERVE_DIR"/*; do
    [ -e "$f" ] || continue
    p=$(basename "$f")
    if ! kill -0 "$p" 2>/dev/null; then rm -f "$f"; continue; fi
    mb=$(sed -n 's/^mb=//p' "$f"); used=$(tree_rss_mb "$p")
    [ "${mb:-0}" -gt "${used:-0}" ] && pend=$((pend + mb - used))
  done
  echo "$pend"
}
cmd_memgate() {
  local peak="${1:-2800}" maxw="${2:-900}" what="${3:-heavy step}" owner="${4:-}" waited=0 have pend eff said=0
  local need=$((peak + MEM_FLOOR))
  [ "${MEM_GATE:-1}" = 0 ] && return 0
  mkdir -p "$RESERVE_DIR"
  while :; do
    # check + reserve atomically: two lanes must not both pass on the same reading
    if (
      flock -w 30 7 || exit 1
      have=$(mem_avail_mb); pend=$(mem_pending_mb); eff=$((have - pend))
      [ "$eff" -ge "$need" ] || exit 1
      [ -n "$owner" ] && printf 'mb=%s\nwhat=%s\nwin=%s\nts=%s\n' "$peak" "$what" "$WIN" "$(now_iso)" > "$RESERVE_DIR/$owner"
      exit 0
    ) 7>"$COORD_DIR/memgate.lock"; then
      if [ "$said" = 1 ]; then
        echo ">> memgate: room for '$what' after ${waited}s" >&2
        printf '%s\twait\t%s\t%ss\tok\t%s\n' "$(now_iso)" "$WIN" "$waited" "$what" >> "$COORD_DIR/waits.log"
      fi
      return 0
    fi
    have=$(mem_avail_mb); pend=$(mem_pending_mb); eff=$((have - pend))
    if [ "$waited" -ge "$maxw" ]; then
      echo "memgate: gave up on '$what' after ${waited}s: ${have} MB available, ${pend} MB reserved by running jobs, needs ${need} MB." >&2
      printf '%s\twait\t%s\t%ss\tGAVE-UP\t%s\n' "$(now_iso)" "$WIN" "$waited" "$what" >> "$COORD_DIR/waits.log"
      echo "  biggest: $(ps -eo rss,args --sort=-rss | awk 'NR>1&&NR<=4{printf "%dMB %s; ", $1/1024, substr($2,1,40)}')" >&2
      return 1
    fi
    if [ "$said" = 0 ]; then
      echo ">> memgate: '$what' waits: ${have} MB available - ${pend} MB reserved by running jobs < ${need} MB (up to ${maxw}s; MEM_GATE=0 skips)" >&2
      said=1
    fi
    sleep 15; waited=$((waited+15))
  done
}

now_epoch() { date +%s; }
now_iso()   { date -u +%Y-%m-%dT%H:%M:%SZ; }

iso_to_epoch() { date -u -d "${1:-}" +%s 2>/dev/null || echo 0; }

age_human() {
  local s="${1:-0}"
  if   [ "$s" -lt 60 ]   ; then echo "${s}s"
  elif [ "$s" -lt 3600 ] ; then echo "$((s/60))m"
  elif [ "$s" -lt 86400 ]; then echo "$((s/3600))h$(((s%3600)/60))m"
  else                          echo "$((s/86400))d$(((s%86400)/3600))h"
  fi
}

signal() {
  # best-effort cortex signal, never fails the command
  [ "${COORD_NO_SIGNAL:-}" = "1" ] && return 0   # tests only — never set this in a real window
  local content="$1"
  local args="{\"content\":\"[coord] $content\",\"from_agent\":\"jin-cc\""
  [ -n "$SESSION" ] && args="$args,\"session_id\":\"$SESSION\""
  args="$args}"
  curl -s --max-time 8 -X POST "$MCP_URL" \
    -H "Content-Type: application/json" \
    -d "{\"tool\":\"cortex_signal\",\"arguments\":$args}" >/dev/null 2>&1 || true
}

# Is the session that holds a claim still alive? Ground truth, in order of strength (PATTERNS
# 08-26, *three instruments, three different questions*): a `cc-end` boot row keyed to the session
# proves it ENDED; its newest signal proves it was alive at that moment; nothing at all is UNKNOWN
# — and unknown is printed as unknown, never laundered into "gone".
holder_state() {
  local sess="$1" db=/root/guardia-core/cortex.db ended last
  command -v sqlite3 >/dev/null 2>&1 && [ -r "$db" ] || { echo unknown; return 0; }
  ended=$(sqlite3 "$db" "SELECT booted_at FROM interface_boots WHERE interface='cc-end' AND agent_id='$sess' ORDER BY booted_at DESC LIMIT 1;" 2>/dev/null || true)
  if [ -n "$ended" ]; then echo "ended $ended"; return 0; fi
  last=$(sqlite3 "$db" "SELECT CAST((julianday('now')-julianday(MAX(created_at)))*86400 AS INTEGER) FROM signals WHERE session_id='$sess';" 2>/dev/null || true)
  if [ -n "$last" ]; then echo "live $last"; else echo unknown; fi
}

cmd_claim() {
  local lane="${1:?usage: coord claim <lane> [note]}"; shift || true
  local note="${*:-}"
  # ★ Claiming a lane someone else holds silently DELETED their claim — same hole `release` had,
  # and it bit within the hour: a window re-claimed `hub` believing the board was free and
  # overwrote a live claim, leaving the board asserting the wrong owner while both edited one file.
  # Re-claiming your OWN lane stays free (that is how you update the note), and an unattributed
  # claim stays claimable so a crashed window's lane can be taken.
  #
  # ★★ AND THE ESCAPE HATCH WAS THE HOLE (2026-09-03 eve — two hubs for six hours). The refusal above
  # was in place and still a window took a LIVE hub claim ten seconds after booting onto an empty
  # board, because `COORD_FORCE=1` asked for nothing: "take it anyway only if that window is gone"
  # was a sentence, and a sentence cannot check anything. Now force has to PROVE the holder is gone,
  # from the same ground truth PATTERNS names for liveness (`interface_boots` cc-end / `signals`):
  #   · holder has a cc-end row          → dead, take it (says so in the signal)
  #   · holder signalled < 30 min ago    → ALIVE, refused even with force; dbr them instead
  #   · holder silent ≥ 30 min / unknown → take it, and the signal names the evidence
  #   · COORD_FORCE=dead                 → the last override, for a wedged window you have LOOKED at
  # And a claimer with no COORD_SESSION cannot take an attributed lane at all — an unattributed
  # window cannot be asked "is that you?", so it cannot be trusted to answer "they are gone".
  if [ -f "$CLAIMS_DIR/$lane" ]; then
    local held; held=$(sed -n 's/^session=//p' "$CLAIMS_DIR/$lane")
    if [ -n "$held" ] && [ "$held" != "$SESSION" ]; then
      local force="${COORD_FORCE:-}" state; state=$(holder_state "$held")
      if [ -z "$SESSION" ]; then
        echo "lane '$lane' is held by session ${held:0:8} and you have no COORD_SESSION — refusing."
        echo "  an unattributed window cannot take an attributed lane. Set COORD_SESSION=<your cc-session-id>."
        return 1
      fi
      if [ "$force" != "1" ] && [ "$force" != "dead" ]; then
        echo "lane '$lane' is already claimed by session ${held:0:8} (yours: ${SESSION:0:8})."
        sed 's/^/  /' "$CLAIMS_DIR/$lane"
        echo "  holder: $state"
        echo "  if that window is gone: COORD_FORCE=1 coord claim $lane \"note\"  (force checks the holder is really gone)"
        echo "  if it is alive: dbr them — COORD_WIN=$WIN python3 /root/cortex/scripts/dbr.py send <their-lane> \"...\""
        return 1
      fi
      case "$state" in
        live\ *)
          local age="${state#live }"
          if [ "$force" != "dead" ] && [ "$age" -lt "${FORCE_QUIET_SECS:-1800}" ]; then
            echo "REFUSING to force lane '$lane': holder ${held:0:8} signalled $(age_human "$age") ago — that window is ALIVE."
            echo "  talk to it: COORD_WIN=$WIN python3 /root/cortex/scripts/dbr.py send <their-lane> \"...\""
            echo "  only if you have looked and it is wedged: COORD_FORCE=dead coord claim $lane \"note\""
            return 1
          fi
          state="holder last signalled $(age_human "$age") ago, no cc-end${force:+ (COORD_FORCE=$force)}" ;;
        ended\ *) state="holder session ended ${state#ended }" ;;
        *)        state="holder liveness UNKNOWN (no signals, no cc-end)" ;;
      esac
      echo "⚠ FORCE-TAKING lane '$lane' from session ${held:0:8} — $state"
      signal "$WIN FORCE-TOOK lane '$lane' from session ${held:0:8} — $state"
    elif [ -z "$held" ] && [ -n "$SESSION" ]; then
      echo "⚠ taking an UNATTRIBUTED claim on '$lane' ($(sed -n 's/^owner=//p' "$CLAIMS_DIR/$lane"), $(sed -n 's/^ts=//p' "$CLAIMS_DIR/$lane")) — a crashed or legacy window; the board keeps no record of who it was."
    fi
  fi
  # ★ session= is written BEFORE note= on purpose: note is free text and is the
  # one field that could ever carry something odd, so it stays last where it can
  # only swallow itself. Empty when COORD_SESSION is unset — an unattributed
  # claim must read as "unknown", never get silently credited to whoever asks.
  printf 'owner=%s\nts=%s\nsession=%s\nnote=%s\n' "$WIN" "$(now_iso)" "$SESSION" "$note" > "$CLAIMS_DIR/$lane"
  echo "claimed lane '$lane' as '$WIN'${note:+ — $note}"
  signal "$WIN claims lane '$lane'${note:+ — $note}"
}

# ── devwins: the dev servers on the board (2026-09-15) ─────────────────────────────────────────
# `tools/devwin.sh <lane>` writes `$DEVWINS_DIR/<lane>` (lane/pid/port/session/ts) while it runs.
# A record whose pid is dead is stale (the shell was SIGKILLed before its trap); a record whose lane
# has NO claim is an ORPHAN — a window that wrapped and released without stopping its preview. The
# 09-15 case: two days on :3205 at ~600MB, and the next build OOMed against it.
devwin_pid()   { sed -n 's/^pid=//p' "$DEVWINS_DIR/$1" 2>/dev/null; }
# A devwin is OWNED if its lane is claimed, or if the SESSION that started it holds any claim — a hub
# window previewing on the play port (it may not run a hub dev server) is not an orphan.
devwin_owned() {
  local lane="$1" sess f
  [ -f "$CLAIMS_DIR/$lane" ] && return 0
  sess=$(sed -n 's/^session=//p' "$DEVWINS_DIR/$lane" 2>/dev/null)
  [ -n "$sess" ] || return 1
  for f in "$CLAIMS_DIR"/*; do [ -e "$f" ] || continue; [ "$(sed -n 's/^session=//p' "$f")" = "$sess" ] && return 0; done
  return 1
}
devwin_alive() { local p; p=$(devwin_pid "$1"); [ -n "$p" ] && kill -0 "$p" 2>/dev/null; }
kill_tree() {
  # children first, then the process — next-server and its postcss workers hang off the npx wrapper
  local p="$1" c
  for c in $(pgrep -P "$p" 2>/dev/null); do kill_tree "$c"; done
  kill -TERM "$p" 2>/dev/null || true
}
reap_devwin() {
  local lane="$1" why="${2:-}"
  [ -f "$DEVWINS_DIR/$lane" ] || return 0
  local p port; p=$(devwin_pid "$lane"); port=$(sed -n 's/^port=//p' "$DEVWINS_DIR/$lane")
  if [ -n "$p" ] && kill -0 "$p" 2>/dev/null; then
    kill_tree "$p"
    sleep 1
    kill -0 "$p" 2>/dev/null && kill -KILL "$p" 2>/dev/null || true
    echo "reaped devwin '$lane' (pid $p, :$port)${why:+ — $why}"
    signal "$WIN reaps devwin '$lane' (pid $p, :$port)${why:+ — $why}"
  else
    echo "cleared stale devwin record '$lane' (pid ${p:-?} not running)"
  fi
  rm -f "$DEVWINS_DIR/$lane"
  shared_gc   # the last lane out stops the shared dev server
}
cmd_reap() {
  # Kill every devwin whose lane has no claim. A claimed lane's devwin is someone's live preview.
  local f lane any=0
  for f in "$DEVWINS_DIR"/*; do
    [ -e "$f" ] || continue
    lane=$(basename "$f")
    if devwin_owned "$lane"; then continue; fi
    any=1
    reap_devwin "$lane" "no claim on the lane and none by its session"
  done
  [ "$any" = 1 ] || echo "no orphan devwins"
  shared_gc   # a shared server no live lane uses is an orphan too
}

cmd_release() {
  local lane="${1:-$WIN}"
  if [ -f "$CLAIMS_DIR/$lane" ]; then
    # Releasing someone else's lane deletes the only record that they exist. A
    # claim we can positively attribute to a DIFFERENT session is the one case
    # worth blocking; an unattributed claim (legacy format, or a window that
    # never passed COORD_SESSION) stays freely releasable, because cleaning
    # those up is exactly what a human does after a crash.
    local sess; sess=$(sed -n 's/^session=//p' "$CLAIMS_DIR/$lane")
    if [ -n "$sess" ] && [ -n "$SESSION" ] && [ "$sess" != "$SESSION" ] && [ "${COORD_FORCE:-}" != "1" ]; then
      echo "refusing to release lane '$lane' — held by session ${sess:0:8}, not yours (${SESSION:0:8})."
      echo "  if that window is definitely gone: COORD_FORCE=1 coord release $lane"
      return 1
    fi
    rm -f "$CLAIMS_DIR/$lane"
    echo "released lane '$lane'"
    signal "$WIN releases lane '$lane'"
  else
    echo "no claim on lane '$lane'"
  fi
  # The lane's preview goes with the lane: a released lane with a live dev server is the orphan.
  reap_devwin "$lane" "lane released"
}

lock_owner_info() {
  [ -f "$LOCKDIR/info" ] && cat "$LOCKDIR/info" || echo "owner=? ts=0 pid=?"
}

lock_age() {
  local ts
  ts=$(sed -n 's/^ts=//p' "$LOCKDIR/info" 2>/dev/null || echo 0)
  echo $(( $(now_epoch) - ${ts:-0} ))
}

acquire_lock() {
  local waited=0
  while true; do
    if mkdir "$LOCKDIR" 2>/dev/null; then
      # ★ session= stamped on the LOCK, not just owner=. owner is the lane name ("hub"), which is
      # byte-identical across two windows that both call themselves hub — so it cannot tell a slow
      # build of MINE from a live PEER's. session can. (Hardened 2026-08-25; diagnosis by 164b5211.)
      # ★ kind= (2026-09-04): a sweep holds this lock too, and a sweep is MINUTES. "held by play"
      # with no verb reads as a stuck build and invites a force-steal; "held by play, sweeping"
      # tells the waiting window both what is happening and roughly how long it has.
      printf 'owner=%s\nsession=%s\nkind=%s\nts=%s\npid=%s\n' "$WIN" "$SESSION" "${LOCK_KIND:-build}" "$(now_epoch)" "$$" > "$LOCKDIR/info"
      return 0
    fi
    # lock exists. Steal ONLY a stale lock we can positively attribute to NOBODY (empty session) or
    # to OURSELVES. A stale lock stamped with a different, non-empty session may be a peer's slow
    # build — rm -rf would corrupt it while every line of output still says the lane name. That one
    # case needs an explicit COORD_FORCE=1, the same asymmetry claim/release already encode.
    local age held; age=$(lock_age); held=$(sed -n 's/^session=//p' "$LOCKDIR/info" 2>/dev/null)
    local attributed_to_peer=0
    [ -n "$held" ] && [ -n "$SESSION" ] && [ "$held" != "$SESSION" ] && [ "${COORD_FORCE:-}" != "1" ] && attributed_to_peer=1
    if [ "$age" -gt "$STALE_LOCK_SECS" ] && [ "$attributed_to_peer" = "0" ]; then
      echo "build lock stale (${age}s, held by: $(lock_owner_info | tr '\n' ' ')) — stealing"
      rm -rf "$LOCKDIR"
      continue
    fi
    if [ "$waited" -ge "$WAIT_SECS" ]; then
      echo "could not acquire build lock after ${WAIT_SECS}s. Held by:"
      lock_owner_info | sed 's/^/  /'
      # ⚠ ONLY CALL IT STALE IF IT IS (fixed 2026-09-04). This printed "⚠ stale (6s)" for a lock six
    # seconds old against a 900s threshold, because the branch tested attribution and then described
    # AGE it had not checked. On the one screen where somebody is deciding whether to force-steal a
    # peer's lock, the tool was volunteering the word "stale" about a hold that was plainly alive.
    if [ "$attributed_to_peer" = "1" ]; then
      if [ "$age" -gt "$STALE_LOCK_SECS" ]; then
        echo "  ⚠ stale (${age}s) but attributed to live session ${held:0:8}, not yours — NOT auto-stolen. If that window is truly gone: COORD_FORCE=1 ... coord build"
      else
        echo "  held by session ${held:0:8}, $(age_human "$age") old — NOT stale, that window is working. dbr them rather than forcing."
      fi
    fi
      return 1
    fi
    local kind; kind=$(sed -n 's/^kind=//p' "$LOCKDIR/info" 2>/dev/null)
    echo "build lock held by $(sed -n 's/^owner=//p' "$LOCKDIR/info" 2>/dev/null)${kind:+, ${kind}ing}${held:+ (session ${held:0:8})} — waiting... (${waited}s)"
    sleep 6; waited=$((waited+6))
  done
}

release_lock() { rm -rf "$LOCKDIR"; }

# ── ★★★ A SWEEP TAKES THE BUILD LOCK (2026-09-04, Alex's ruling) ───────────────────────────────
# The lock serialized builds against builds and left the expensive overlap wide open: `npm run
# build` REWRITES THE LIVE `.next` IN PLACE, and on 2026-09-03 a sweep was loading the box while a
# build did exactly that — ~3 minutes of prod 500s. Not a code fault and not a lock failure; the
# lock was simply never asked about sweeps.
#
# ⚠ A SWEEP HOLDS THIS FOR MINUTES, AND THAT IS THE POINT, NOT A REGRESSION. A build that waits for
# a running sweep is waiting in the correct order — you wanted that sweep's result before shipping
# anyway. `acquire_lock` waits 240s and then fails with the holder NAMED, and a lock attributed to a
# live peer session is never auto-stolen, so the wait ends in a sentence rather than a mystery.
#
# ⚠ AND IT RUNS `scripts/sweep.mts` DIRECTLY, NEVER `npm run sweep` — package.json points that
# script at THIS function, so calling it here would recurse until the box gave out.
cmd_sweep() {
  LOCK_KIND=sweep acquire_lock || exit 1
  trap release_lock EXIT
  cmd_memgate 2800 900 "sweep" $$ || exit 1
  echo ">> build lock acquired by '$WIN' for a SWEEP — deploys will wait on this"
  signal "$WIN sweeping (holds the build lock)"
  cd "$REPO"
  # A satellite dev server's NEXT_DIST_DIR must not decide what a suite reads, same as in build.
  unset NEXT_DIST_DIR
  # ⚠ No pipe. `$?` after a pipeline is the LAST stage's status (PATTERNS 08-31), and a sweep whose
  # failure is eaten by a `| tail` is the exact instrument this file exists to be trusted over.
  npx tsx scripts/sweep.mts "$@"
}

# ── ★ ONE TYPECHECK AT A TIME (2026-11-26, serb) ─────────────────────────────────────────────────
# `npx tsc --noEmit` on this app peaks at ~2 GB. With four lanes each gating its ship on it, two ran at
# once (3.8 GB) and those were the ~2 GB 'MainThread' victims mem-watcher shed on 11-26. The tree is
# shared and tsconfig is incremental (tsconfig.tsbuildinfo), so a queued check after a peer's is also
# FAST: it reuses the peer's work. Usage: `tools/coord.sh tsc [extra tsc args]`, exit code = tsc's.
cmd_tsc() {
  mkdir -p "$COORD_DIR"
  (
    if ! flock -n 8; then
      echo ">> coord tsc: another lane's typecheck is running; queued behind it (one at a time, up to ~3 GB each)" >&2
      t0=$(now_epoch)
      flock -w 1200 8 || { echo "coord tsc: waited 20 min for the typecheck lock; giving up" >&2; printf '%s\ttsc-queue\t%s\t1200s\tGAVE-UP\t-\n' "$(now_iso)" "$WIN" >> "$COORD_DIR/waits.log"; exit 1; }
      printf '%s\ttsc-queue\t%s\t%ss\tok\t-\n' "$(now_iso)" "$WIN" "$(( $(now_epoch) - t0 ))" >> "$COORD_DIR/waits.log"
    fi
    # 12-04: tsc outgrew Node's ~2 GB default heap (sprites-wire1204d OOM'd; 3072 passed). Same 3 GB
    # ceiling as the build, and the gate reserves what that ceiling can actually reach.
    cmd_memgate 2800 900 "typecheck" $BASHPID || exit 1
    cd "$REPO"
    NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--max-old-space-size=3072" npx tsc --noEmit "$@"
  ) 8>"$COORD_DIR/tsc.lock"
}

cmd_build() {
  local msg="${*:-deploy}"
  acquire_lock || exit 1
  trap release_lock EXIT
  echo ">> build lock acquired by '$WIN'"
  # ── ★ THE BUILD GETS A 3 GB JS HEAP (2026-12-04, serb) ─────────────────────────────────────────
  # Node 24's default heap here is 2240 MB. 12-04 two builds in 30 min (world M402 s3, sprites M404 s2)
  # died in next build's "Running TypeScript" worker at ~2040 MB: V8 heap OOM, not a box OOM (3.7 GB
  # available, no kernel kill). The type-check outgrew the default. The worker inherits NODE_OPTIONS.
  # The gate reserves 3200 (was 2800) so the bigger ceiling is paid for before the build starts.
  cmd_memgate 3200 900 "build: $msg" $$ || exit 1
  # ── ★★ THE BUILD CARRIES ITS OWN OBSERVATION, TAKEN HERE (2026-08-20, second incident) ────────
  # The post-deploy warning below tells you what you just shipped. That is one line too late by
  # design, and the fix for it is NOT "remember to run `git status` first" — the same seat DID run
  # it, hit a full-disk build failure, spent fifteen minutes clearing space, and re-ran without
  # re-checking. **The check was real and it expired.** A pre-build check made by a human is a
  # perishable observation, and every minute between the check and the build is a window another
  # window can commit into; a check taken HERE cannot go stale, because there is no gap.
  #
  # ⚠ It prints and continues — it does not prompt and does not refuse. A build that stops to ask
  # is a build people stop running, and on a shared box the deploy path must stay boring. Naming
  # the files is enough: "greedy.ts is dirty and it isn't mine" is a thought you can only have if
  # something says `greedy.ts`.
  local pre
  # ⚠ UNTRACKED FILES SHIP TOO, AND THIS GREP COULD NOT SEE THEM (fixed 2026-09-04). The pattern
  # was '^ *[MADRC]' — modified, added, deleted, renamed, copied — which excludes '??'. A file that
  # exists but has never been committed is invisible to `git log`, invisible to a diff, and the one
  # thing here that was supposed to name it stayed silent. It is also the WORST case: a modified
  # file at least has a committed version to fall back to; a new one exists in no history anywhere,
  # and it goes live under a build message that never mentions it. Caught when this build shipped an
  # untracked `vessel-card.tsx` and listed only the tracked file beside it.
  pre=$(git -C "$REPO" status --porcelain 2>/dev/null | grep -E '^( *[MADRC]|\?\?)' || true)
  if [ -n "$pre" ]; then
    if [ "${COORD_BUILD_TREE:-0}" = "1" ]; then
      echo ">> ⚠ BUILDING A DIRTY TREE (COORD_BUILD_TREE=1) — these uncommitted files are about to go live:"
      echo "$pre" | sed 's/^/>>    /'
      echo ">>   ?? = untracked: it exists in NO history anywhere, and it is about to be served."
      echo ">>   if any of them are not yours, STOP and ask that window before this ships."
    else
      echo ">> uncommitted files in the shared tree (NOT shipping: this build is a snapshot of HEAD):"
      echo "$pre" | sed 's/^/>>    /'
    fi
  fi

  # ── ★★★ TWO THINGS THIS NOW REFUSES, AND WHY THESE TWO ONLY (2026-09-09, play lane) ───────────
  # The block above prints and continues, on purpose, and that argument still stands for the
  # ordinary dirty file: naming it is enough, and a deploy path that interrogates you is one people
  # route around. ⚠ But on 2026-09-09 it PRINTED AND LOST TWICE IN ONE DAY — a peer's commit went
  # to prod inside another lane's build, and untracked art under public/ went live in no commit.
  # Both were detected here and narrated past. So the refusal is deliberately narrow: it fires only
  # where the loss is UNRECOVERABLE and the thing being shipped is NOT THE BUILDER'S to ship.
  # Everything else still prints and continues.
  #
  # 1. UNPUSHED COMMITS. On one shared tree, building your own commit builds every commit beneath
  #    it, and the receipt prints ONE sha so it reads as one change. The day's second build was
  #    safe for exactly one reason: `git log origin/master..HEAD` came back EMPTY because the peer
  #    had pushed. That is the invariant, so make it the gate — if everything is pushed, the tree
  #    you are about to ship is the tree everyone can already see, and no window can be surprised
  #    by what went out under its name. Pushing is also the cheap half: it is one command and it
  #    makes the work recoverable, which the alternative never does.
  # 2. UNTRACKED FILES UNDER public/. `public/` is SERVED. An untracked file there ships to the
  #    internet while existing in no history anywhere, so a `git clean` destroys something that is
  #    simultaneously live. That is the only state in this repo that is both public and
  #    unrecoverable, and it happened twice today.
  local unpushed pub_untracked
  unpushed=$(git -C "$REPO" log --oneline origin/master..HEAD 2>/dev/null || true)
  pub_untracked=$(git -C "$REPO" status --porcelain 2>/dev/null | sed -n 's/^?? //p' | grep '^public/' || true)

  if [ -n "$unpushed" ] && [ "${COORD_SHIP_UNPUSHED:-0}" != "1" ]; then
    echo ">> ⛔ REFUSING: there are unpushed commits, so this build would ship work nobody else can see."
    echo "$unpushed" | sed 's/^/>>    /'
    echo ">>   On ONE shared tree, building your commit builds every commit under it — and the"
    echo ">>   receipt prints a single sha, which reads as a single change. That is how a peer's"
    echo ">>   work went to prod inside another lane's deploy on 2026-09-09."
    echo ">>   FIX: 'git push' (one command, and it makes the work recoverable), then build."
    echo ">>   Override, only if you mean it: COORD_SHIP_UNPUSHED=1 tools/coord.sh build \"msg\""
    exit 3
  fi

  if [ -n "$pub_untracked" ] && [ "${COORD_SHIP_UNTRACKED_PUBLIC:-0}" != "1" ]; then
    echo ">> ⛔ REFUSING: untracked files under public/ — public/ is SERVED, so these would be live"
    echo ">>   on the internet while existing in no history anywhere. A 'git clean' then destroys"
    echo ">>   something that is simultaneously in production. Commit them, or move them out of public/."
    echo "$pub_untracked" | sed 's/^/>>    /'
    echo ">>   Override, only if you mean it: COORD_SHIP_UNTRACKED_PUBLIC=1 tools/coord.sh build \"msg\""
    exit 3
  fi

  # 3. UNCOMMITTED DEV-PAGE SAVES (BETA M94, 2026-11-22, play). An owner dev page writes the WORKING TREE; this build ships
  #    a snapshot of HEAD, so a vote/edit not yet committed is dropped without a word (Alex's rin-splash yay nearly was).
  #    The file list + classes live in tools/dev-written.txt (data = refuse, source = warn); test: tools/dev-written.test.sh.
  if [ "${COORD_BUILD_TREE:-0}" != "1" ] && [ "${COORD_SHIP_WITHOUT_DEV_SAVES:-0}" != "1" ]; then
    if ! "$REPO/tools/dev-written-check.sh" "$REPO"; then
      echo ">>   Override, only if you mean to drop them: COORD_SHIP_WITHOUT_DEV_SAVES=1 tools/coord.sh build \"msg\""
      exit 3
    fi
  fi
  # ── ★★★ THE SHA THIS BUILD IS ACTUALLY BUILDING, PRINTED HERE (2026-09-08) ────────────────────
  # A near-miss the same afternoon: a build sat queued behind a live sweep, and by the time it
  # would have taken the lock the working tree had advanced onto a commit NO SWEEP HAD EVER SEEN.
  # It would have shipped it and reported success, citing a 248/248 taken at the parent.
  #
  # ⚠⚠ AND THE OBVIOUS MECHANISM IS THE WRONG ONE, WHICH IS WHY THIS COMMENT NAMES IT. The first
  # diagnosis was "coord build pulls before it builds". It does not — there is no git pull, fetch,
  # reset, checkout, merge or rebase anywhere in this file. **There is ONE working tree and every
  # window is in it**, so the tree moved the instant a peer ran `git commit`, with nothing on the
  # builder's side happening at all.
  #
  # ★★ THAT IS WHY THE 08-20 REMEDY CANNOT REACH IT. That entry's fix is to move a reading INTO the
  # act so no interval exists — and here there is no act and no interval, only a subject mutating
  # continuously under a reading already taken. Nothing the builder does can be made atomic with a
  # commit in another window. So the build states the sha it is building, and the human (or the
  # peer who swept) compares it against the sha they tested. That comparison is the only thing that
  # closes it, and it cannot be closed by remembering to look sooner.
  local sha
  sha=$(git -C "$REPO" rev-parse --short HEAD 2>/dev/null || echo unknown)
  echo ">> building sha $sha — if that is not the sha your sweep covered, STOP and re-sweep"
  signal "$WIN building: $msg (sha $sha)"
  cd "$REPO"
  # A satellite's dev server sets NEXT_DIST_DIR. If one ever leaks into this shell the deploy would build into the
  # lane's dir. Cleared here, then set EXPLICITLY to the slot this build owns.
  unset NEXT_DIST_DIR
  # ── ★★★ TWO SLOTS: THE SITE STAYS UP WHILE THIS BUILDS (2026-11-14, hub) ─────────────────────────────────
  # This used to `npm run build` straight into the `.next` the live server reads, so EVERY deploy took the whole
  # site to 500 for its length ("client reference manifest does not exist", "middleware-manifest.json not found",
  # hit twice in one evening), and a FAILED build left prod on a half-written artifact. Now:
  #   build into the slot that is NOT live  →  check it is whole  →  point `.next-active` at it  →  restart  →
  #   probe  →  roll back to the old slot if the new one does not answer.
  # next.config.ts reads `.next-active` at startup, so any restart by anyone comes up on the live slot.
  # ⚠ The slots are never renamed: a Next build bakes its dist dir's name into every route module and resolves its
  # manifests from it at runtime, so a build cannot be moved into place after the fact.
  local live target
  live=$(tr -d '[:space:]' < "$REPO/.next-active" 2>/dev/null || true)
  case "$live" in .next|.next_b) ;; *) live=.next ;; esac
  if [ "$live" = ".next" ]; then target=".next_b"; else target=".next"; fi
  # Both slots' generated route types are in tsconfig `include`, so this build's typecheck would also read the LIVE
  # slot's last validator.ts, which names routes that may since be gone (the 08-13 failure class). `types/` is
  # build-time only — the running server never reads it — so it is safe to clear from under the live slot.
  rm -rf "$REPO/$live/types" "$REPO/$live/dev/types"
  echo ">> live slot $live keeps serving; building into $target"
  # ── ★★★ THE BUILD IS A SNAPSHOT OF HEAD, NOT THE SHARED TREE (2026-11-18, hub; Alex pinned it 11-18 01:30) ──────
  # Three incidents in one night: a lane editing DURING a build shipped its half-edits, because the dirty check above
  # is a reading taken at build START and the tree keeps moving for the build's whole length. No reading can close
  # that (see 09-08 above: there is no act to make atomic). So the build no longer reads the shared tree at all: it
  # builds `git archive HEAD` in /root/.ather-games-snap (node_modules hard-linked, .env copied; public/ is served from $REPO at
  # runtime, never from the build), then moves the finished slot into $REPO. A slot keeps its NAME (.next / .next_b)
  # through the move, which is the only thing route modules bake in; the one absolute path, in
  # required-server-files, is rewritten back to $REPO. A peer's uncommitted edit can no longer ship, mid-build or not.
  # Escape hatch (old behaviour, the working tree): COORD_BUILD_TREE=1.
  local bdir="$REPO"
  if [ "${COORD_BUILD_TREE:-0}" != "1" ]; then
    # OUTSIDE the repo (11-18, first try): inside it, Turbopack takes the repo as the workspace root (two lockfiles)
    # and Tailwind's scan of both trees timed the PostCSS loader out. node_modules is HARD-LINKED in (same disk, no
    # extra space): a symlink points outside the project root, which Turbopack refuses.
    bdir="${COORD_SNAP_DIR:-/root/.ather-games-snap}"
    rm -rf "$bdir" && mkdir -p "$bdir"
    if ! git -C "$REPO" archive HEAD | tar -x -C "$bdir"; then echo ">> ⛔ snapshot of HEAD failed; nothing built"; rm -rf "$bdir"; exit 1; fi
    if ! cp -al "$REPO/node_modules" "$bdir/node_modules"; then echo ">> ⛔ could not link node_modules into the snapshot; nothing built"; rm -rf "$bdir"; exit 1; fi
    for _e in "$REPO"/.env "$REPO"/.env.local "$REPO"/.env.production; do [ -f "$_e" ] && cp "$_e" "$bdir/"; done
    # keep the idle slot's build cache warm across the move
    [ -d "$REPO/$target/cache" ] && mv "$REPO/$target/cache" "$bdir/.cache-carry" 2>/dev/null && mkdir -p "$bdir/$target" && mv "$bdir/.cache-carry" "$bdir/$target/cache"
    echo ">> snapshot of $sha at $bdir (the shared tree is not read by this build)"
  fi
  cd "$bdir"
  # ── ★ A FAILED BUILD KEEPS ITS LOG (2026-11-27, serb) ───────────────────────────────────────────
  # sprites' M202 sha 080d83b6 FAILED twice and then deployed OK on a third identical run: a flake, and
  # nobody could say what failed, because the output only ever reached the lane's own terminal. tee keeps
  # it (pipefail is on, so npm's exit still decides); on failure it is kept as build-fail-<ts>.log (last 10).
  if NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--max-old-space-size=3072" NEXT_DIST_DIR="$target" npm run build 2>&1 | tee "$COORD_DIR/build-last.log" && { [ "$bdir" = "$REPO" ] || {
        rm -rf "$REPO/$target" && mv "$bdir/$target" "$REPO/$target" &&
        sed -i "s#$bdir#$REPO#g" "$REPO/$target"/required-server-files.json "$REPO/$target"/required-server-files.js 2>/dev/null; true; }; }; then
    cd "$REPO"; [ "$bdir" != "$REPO" ] && rm -rf "$bdir"
    # ── ★★★ THE ARTIFACT HAS TO BE WHOLE, AND `npm run build` EXITING 0 DOES NOT PROVE IT ──────
    # 2026-08-27: a build was KILLED MID-WRITE by a harness timeout; the lock released cleanly and the board
    # read FREE while the dir had no BUILD_ID. Checked BEFORE anything switches now (the old order restarted
    # first and checked after), so an incomplete build never becomes the live slot.
    if [ ! -f "$REPO/$target/BUILD_ID" ]; then
      echo ">> ⚠⚠ INCOMPLETE ARTIFACT — $target has no BUILD_ID after a build that reported success."
      echo ">>   Nothing switched: prod is still on $live. Re-run this build."
      exit 1
    fi
    _chunks=$(ls "$REPO/$target"/static/chunks/*.js 2>/dev/null | wc -l)
    if [ "$_chunks" -lt 20 ]; then
      echo ">> ⚠⚠ INCOMPLETE ARTIFACT — BUILD_ID exists but only $_chunks chunk(s) under $target/static."
      echo ">>   Nothing switched: prod is still on $live. Re-run this build."
      exit 1
    fi
    echo ">> artifact OK — BUILD_ID $(cat "$REPO/$target/BUILD_ID"), $_chunks chunks"
    echo "$target" > "$REPO/.next-active.tmp" && mv -f "$REPO/.next-active.tmp" "$REPO/.next-active"
    pm2 restart ather-games >/dev/null
    # ── the switch is only real once the new slot ANSWERS. A restart that comes up broken rolls back. ──
    _up=""
    for _i in $(seq 1 30); do
      sleep 2
      _code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://localhost:3200/shimmer || true)
      if [ "$_code" = "200" ]; then _up=1; break; fi
    done
    if [ -z "$_up" ]; then
      echo ">> ⚠⚠ $target DID NOT ANSWER 200 within 60s of the restart (last: ${_code:-none}). ROLLING BACK to $live."
      echo "$live" > "$REPO/.next-active.tmp" && mv -f "$REPO/.next-active.tmp" "$REPO/.next-active"
      pm2 restart ather-games >/dev/null
      signal "$WIN DEPLOY ROLLED BACK: $msg ($target did not answer)"
      exit 1
    fi
    echo ">> live slot is now $target (answered 200 after ${_i}x2s)"
    echo ">> build + restart OK"
    # Breadcrumb for the health monitor. The lock dies on the next line, but the
    # process we just restarted needs ~5min to look stable — without a marker that
    # outlives the deploy, a monitor tick in that window reads intentional deploy
    # restarts as a crash loop and pages. Written only on SUCCESS: a failed build
    # deploys nothing, so it must not buy suppression.
    date +%s > "$REPO/.coord/last-deploy" 2>/dev/null || true
    signal "$WIN deployed OK: $msg"
    # ── ★★ DEPLOYED AND PUSHED ARE DIFFERENT FACTS, AND ONLY ONE OF THEM LEAVES EVIDENCE ────────
    # 2026-08-20: two commits ran live on prod for half an hour while existing on this box only.
    # Nobody was careless — prod answered 200 with the right pixels, which FEELS like completion,
    # so nothing prompted anyone to check the half that leaves no trace. And on a shared box with a
    # single working tree the gap is invisible by construction: every window's tree agrees, so no
    # window can see it by looking at what it has. Only `origin` knows, and nothing asked it.
    #
    # So the deploy asks. Purely advisory — it must never fail a build that succeeded, and it must
    # never push for you: pushing is a judgment call (a satellite may be mid-rebase, a commit may be
    # deliberately local) and a script that pushes on your behalf turns a visible omission into an
    # invisible action. State the fact, name the command, stop.
    # ⚠⚠ AND THE DIRTY-TREE CASE IS THE WORSE ONE, ADDED THE SAME DAY THE ABOVE WAS. The first
    # version counted COMMITS ahead of origin — and I promptly deployed an uncommitted tree past it,
    # because `ahead` is 0 when nothing has been committed at all. **Unpushed means prod runs code
    # that exists on one box; UNCOMMITTED means prod runs code that exists in no history anywhere**,
    # which no `git` command will ever recover if the file is edited again. The narrower guard read
    # as covering the general problem, and it silently covered the milder half of it.
    local dirty
    dirty=$(git -C "$REPO" status --porcelain 2>/dev/null | grep -c '^ *[MADRC]' || true)
    if [ "${COORD_BUILD_TREE:-0}" = "1" ] && [ "${dirty:-0}" -gt 0 ] 2>/dev/null; then
      echo ">> ⚠⚠ DEPLOYED FROM A DIRTY TREE — $dirty modified file(s) are live on prod and in no commit."
      echo ">>   git add -p && git commit    (then push; see below)"
    fi
    # ★ THE RECEIPT NAMES THE SHA TOO, not just the pre-flight. A peer who swept cites THIS line
    # rather than their own `rev-parse`, which by the time they read it is a statement about the
    # tree now and not about the tree that was built.
    echo ">> built from sha $sha"
    local ahead
    ahead=$(git -C "$REPO" rev-list --count @{u}..HEAD 2>/dev/null || echo 0)
    if [ "${ahead:-0}" -gt 0 ] 2>/dev/null; then
      echo ">> ⚠ DEPLOYED BUT NOT PUSHED — $ahead commit(s) live on prod exist only on this box."
      echo ">>   git push origin master   (pull --rebase first if a satellite has landed work)"
    fi
  else
    cd "$REPO"; [ "$bdir" != "$REPO" ] && rm -rf "$bdir"
    _flog="$COORD_DIR/build-fail-$(date -u +%Y%m%dT%H%M%SZ)-$WIN.log"
    cp "$COORD_DIR/build-last.log" "$_flog" 2>/dev/null && ls -t "$COORD_DIR"/build-fail-*.log 2>/dev/null | tail -n +11 | xargs -r rm -f
    echo ">> BUILD FAILED — nothing deployed; prod is still serving $live"
    echo ">> full build output kept: $_flog"
    signal "$WIN BUILD FAILED: $msg"
    release_lock; trap - EXIT
    exit 1
  fi
  release_lock; trap - EXIT
}

cmd_lock()   { acquire_lock && echo "locked by '$WIN' (release with: coord unlock)"; }
cmd_unlock() { release_lock; echo "build lock released"; }

cmd_status() {
  echo "=== window: $WIN${SESSION:+  (session ${SESSION:0:8})} ==="
  echo "--- lane claims ---"
  if ls "$CLAIMS_DIR"/* >/dev/null 2>&1; then
    for f in "$CLAIMS_DIR"/*; do
      local lane owner ts sess note ep age mark
      lane=$(basename "$f")
      owner=$(sed -n 's/^owner=//p' "$f"); ts=$(sed -n 's/^ts=//p' "$f")
      sess=$(sed -n 's/^session=//p' "$f"); note=$(sed -n 's/^note=//p' "$f")
      ep=$(iso_to_epoch "$ts")
      if [ "$ep" -gt 0 ]; then age="$(age_human $(( $(now_epoch) - ep ))) ago"; else age="?"; fi
      # ★ A CLAIM IS NOT PROOF A WINDOW IS ALIVE. This column is the whole point
      # of the field: say which session owns the lane, and say "?" plainly when
      # the claim predates this format. "?" means UNKNOWN, not dead — the tool
      # must not assert a liveness it cannot observe.
      if   [ -z "$sess" ]           ; then mark="session ?"
      elif [ "$sess" = "$SESSION" ] ; then mark="session ${sess:0:8} (YOU)"
      else                                 mark="session ${sess:0:8}"
      fi
      printf "  %-8s %-8s %-9s %-24s %s\n" "$lane" "$owner" "$age" "$mark" "${note:+— $note}"
    done
  else
    echo "  (none)"
  fi
  echo "--- dev servers ---"
  if ls "$DEVWINS_DIR"/* >/dev/null 2>&1; then
    local f dl dp dport dsess dts dep dage state
    for f in "$DEVWINS_DIR"/*; do
      dl=$(basename "$f"); dp=$(devwin_pid "$dl"); dport=$(sed -n 's/^port=//p' "$f")
      dsess=$(sed -n 's/^session=//p' "$f"); dts=$(sed -n 's/^ts=//p' "$f")
      dep=$(iso_to_epoch "$dts"); if [ "$dep" -gt 0 ]; then dage="$(age_human $(( $(now_epoch) - dep ))) ago"; else dage="?"; fi
      if ! kill -0 "$dp" 2>/dev/null; then state="DEAD (stale record)"
      elif ! devwin_owned "$dl"; then state="⚠ ORPHAN — no claim on the lane and none by its session; 'coord reap' stops it"
      else state="live"
      fi
      grep -q '^own=1' "$f" 2>/dev/null && state="$state (--own server)"
      printf "  %-8s pid %-8s :%-5s %-9s %-16s %s\n" "$dl" "${dp:-?}" "$dport" "$dage" "${dsess:+session ${dsess:0:8}}" "$state"
    done
  else
    echo "  (none registered)"
  fi
  if [ -f "$SHARED_REC" ]; then
    local sp; sp=$(shared_pid)
    if shared_alive; then
      printf "  %-8s pid %-8s :%-5s %s\n" "SHARED" "$sp" "$DEV_SHARED_PORT" "live, $(shared_users) lane(s) forwarding, $(shared_tree_rss_mb) MB (recycled when idle >= 3000 MB); 'coord reap' stops it once unused"
    else
      printf "  %-8s pid %-8s :%-5s %s\n" "SHARED" "${sp:-?}" "$DEV_SHARED_PORT" "DEAD (shed?): the next devwin.sh restarts it"
    fi
  fi
  echo "--- memory ---"
  echo "  $(mem_avail_mb) MB available, $(mem_pending_mb) MB reserved by running jobs (peaks: build 3200, sweep 2800, dev server 2200, tsc 2800, browser 1500, blender 1200; +${MEM_FLOOR} floor)"
  echo "--- build lock ---"
  if [ -d "$LOCKDIR" ]; then
    echo "  HELD — $(lock_owner_info | tr '\n' ' ')  age=$(lock_age)s"
  else
    echo "  free"
  fi
}


# ── THE BOX BROWSER LOCK (11-19, hub): one headless browser on THIS box at a time ─────────────────────────────────────
# Was a dbr convention ("browser UP / DOWN"); sprites ran over play's open UP twice in one day, both honestly (it read
# one lane's DOWN, not every lane's). A step every window must remember is a step one will forget, so it is a lock:
#   ★ coord browser run "<what>" -- <cmd...>   -> THE ONE-CALL FORM (11-23). Takes the lock (refuses exit 1 like up),
#       runs <cmd>, ALWAYS releases on exit (trap EXIT/INT/TERM), exits with <cmd>'s code. Records the wrapper's pid, so
#       a SIGKILLed wrapper (no trap) leaves a holder whose pid is dead = stale at once, taken over by the next up/run.
#       Why: all day 11-23 lanes took `up` in one Bash call and `down` in another, lost COORD_WIN between them, `down`
#       was refused and the lock stranded up to 45 min. With run there is no second call to get wrong.
#   coord browser up "<what>"   -> refuses (exit 1) while another window holds it; stale after 45 min (no pid recorded)
#   coord browser down          -> releases (only the holder, or COORD_FORCE=1)
#   A refusal exits 1 and says why on STDERR. ⚠ Gate on the EXIT, never through a pipe: `coord browser up x | tail -1 && run`
#   runs anyway (a pipeline's status is tail's). Twice on 11-21 (play, sprites). Write: `coord browser up x && run`, or set
#   -o pipefail. tools/coord-browser.test.sh proves both.
# EliteDesk runs (tools/edesk-check.sh) do NOT take it: they are not on this box.
BROWSER_FILE="$COORD_DIR/browser"
# pid start time (field 22 of /proc/<pid>/stat) so a recycled pid never reads as the holder still alive
pid_start() { [ -r "/proc/$1/stat" ] && sed 's/^.*) //' "/proc/$1/stat" 2>/dev/null | awk '{print $20}'; }
cmd_browser() {
  local op="${1:-status}"; shift || true
  local holder="" ts="" ep=0 age=0 hpid="" hstart="" stale=0 why=""
  if [ -f "$BROWSER_FILE" ]; then
    holder=$(sed -n 's/^owner=//p' "$BROWSER_FILE"); ts=$(sed -n 's/^ts=//p' "$BROWSER_FILE"); ep=$(iso_to_epoch "$ts"); age=$(( $(now_epoch) - ep ))
    hpid=$(sed -n 's/^pid=//p' "$BROWSER_FILE"); hstart=$(sed -n 's/^pidstart=//p' "$BROWSER_FILE")
    if [ -n "$hpid" ]; then
      # a pid-holder is alive exactly while its wrapper is; no age rule (a long live run is still a run)
      if ! kill -0 "$hpid" 2>/dev/null || { [ -n "$hstart" ] && [ "$(pid_start "$hpid")" != "$hstart" ]; }; then stale=1; why="holder pid $hpid is dead"; fi
    elif [ "${age:-0}" -ge 2700 ]; then stale=1; why="older than 45 min"; fi
  fi
  case "$op" in
    up|_take)
      # _take (from run) also refuses a live pid-holder of the SAME window: two runs never share the browser
      if [ -n "$holder" ] && [ "$stale" = 0 ] && [ "${COORD_FORCE:-0}" != 1 ] \
         && { [ "$holder" != "$WIN" ] || { [ "$op" = _take ] && [ -n "$hpid" ]; }; }; then
        echo "box browser HELD by '$holder' ($(age_human "$age") ago$([ -n "$hpid" ] && echo ", pid $hpid alive")): $(sed -n 's/^note=//p' "$BROWSER_FILE")" >&2
        echo "  wait for it (coord browser), run your prod check on the EliteDesk (tools/edesk-check.sh), or COORD_FORCE=1 if that window is gone" >&2
        return 1
      fi
      [ -n "$holder" ] && [ "$stale" = 1 ] && echo "box browser: taking over STALE holder '$holder' ($why)" >&2
      mkdir -p "$COORD_DIR"
      local mypid="" mystart=""
      if [ "$op" = _take ]; then mypid="$$"; mystart="$(pid_start $$)"; fi
      printf 'owner=%s\nts=%s\nsession=%s\nnote=%s\npid=%s\npidstart=%s\n' "$WIN" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "${SESSION:-}" "$*" "$mypid" "$mystart" > "$BROWSER_FILE.tmp.$$" && mv "$BROWSER_FILE.tmp.$$" "$BROWSER_FILE"
      echo "box browser UP for '$WIN': $*" ;;
    run)
      local what="${1:-}"; shift || true
      [ "${1:-}" = "--" ] && shift
      if [ -z "$what" ] || [ $# -eq 0 ]; then echo 'usage: coord browser run "<what>" -- <cmd...>' >&2; return 2; fi
      cmd_browser _take "$what" || return 1
      if ! cmd_memgate 1500 600 "browser run: $what" $$; then
        [ "$(sed -n 's/^pid=//p' "$BROWSER_FILE" 2>/dev/null)" = "$$" ] && rm -f "$BROWSER_FILE"
        return 1
      fi
      local child="" rc=0
      # release only if the file still names THIS wrapper (a COORD_FORCE takeover is not ours to delete)
      _browser_release() { [ -f "$BROWSER_FILE" ] && [ "$(sed -n 's/^pid=//p' "$BROWSER_FILE")" = "$$" ] && rm -f "$BROWSER_FILE" && echo "box browser DOWN (run by '$WIN' ended)" >&2; return 0; }
      trap '_browser_release' EXIT
      trap '[ -n "$child" ] && kill -TERM "$child" 2>/dev/null; _browser_release; exit 130' INT
      trap '[ -n "$child" ] && kill -TERM "$child" 2>/dev/null; _browser_release; exit 143' TERM
      # child in the background + wait, so a signal to the wrapper runs its trap at once (not after the child exits)
      "$@" <&0 & child=$!
      wait "$child" || rc=$?
      _browser_release; trap - EXIT INT TERM
      return "$rc" ;;
    down)
      if [ -z "$holder" ]; then echo "box browser already free"; return 0; fi
      if [ "$holder" != "$WIN" ] && [ "$stale" = 0 ] && [ "${COORD_FORCE:-0}" != 1 ]; then echo "refusing: held by '$holder', not '$WIN' (COORD_FORCE=1 if it is gone)" >&2; return 1; fi
      rm -f "$BROWSER_FILE"; echo "box browser DOWN (was '$holder'$([ "$stale" = 1 ] && echo ", stale: $why"))" ;;
    *)
      if [ -n "$holder" ]; then echo "  held by $holder, $(age_human "$age") ago$([ -n "$hpid" ] && echo " (run pid $hpid)"): $(sed -n 's/^note=//p' "$BROWSER_FILE")$([ "$stale" = 1 ] && echo "  ⚠ STALE ($why)")"; else echo "  free"; fi ;;
  esac
}

case "${1:-status}" in
  claim)   shift; cmd_claim "$@" ;;
  release) shift; cmd_release "$@" ;;
  build)   shift; cmd_build "$@" ;;
  sweep)   shift; cmd_sweep "$@" ;;
  lock)    cmd_lock ;;
  unlock)  cmd_unlock ;;
  status)  cmd_status; echo "--- box browser ---"; cmd_browser status ;;
  browser) shift; cmd_browser "$@" ;;
  reap)    cmd_reap ;;
  memgate) shift; cmd_memgate "$@" ;;
  tsc)     shift; cmd_tsc "$@" ;;
  shared-stats)    # one TSV line for the 5-min sampler: ts, MemAvailable MB, shared alive, shared MB, lanes forwarding, own servers
    own=$( { grep -l '^own=1' "$DEVWINS_DIR"/* 2>/dev/null || true; } | wc -l)
    printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$(now_iso)" "$(mem_avail_mb)" "$(shared_alive && echo 1 || echo 0)" "$(shared_alive && shared_tree_rss_mb || echo 0)" "$(shared_users)" "$own" ;;
  shared-recycle)  # [--if-bloated <mb> <idle_s>]: restart the shared dev server now, or only when bloated + idle
    shift
    if [ "${1:-}" = "--if-bloated" ]; then shared_recycle_if_bloated "${2:-3000}" "${3:-300}"; else shared_recycle; fi ;;
  *) echo "usage: coord {claim <lane> [note] | status | build [msg] | sweep [args] | release [lane] | reap | lock | unlock | browser run <what> -- <cmd...>|up <what>|down | memgate <mb> [max_s] [what] | tsc [args] | shared-recycle [--if-bloated <mb> <idle_s>]}"; exit 1 ;;
esac
exit $?
}
