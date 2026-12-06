#!/usr/bin/env bash
# edesk-reap.sh — runs ON the EliteDesk (as ajin) inside edesk-check.sh's flock, before and after every check.
# Kills ORPHANED check browsers: a `chrome` main process whose parent is WSL's init, i.e. its node check died
# (timeout, ssh drop, crash) without closing it. A live check's chrome has node as its parent and is left alone.
# 12-06: one such orphan ran 2 days 14 h at ~750% CPU (SwiftShader renders on the CPU), load 22 on 12 cores, and every
# check after it rendered at ~3 fps. Name-matched with pgrep -x (never -f: the pattern would match this shell).
{
n=0
for pid in $(pgrep -u "$(id -u)" -x chrome); do
  ppid=$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ') || continue
  [ -n "$ppid" ] || continue
  # Orphans are re-parented to WSL's init: pid 1, "init", or a per-session "Relay(<n>)" (both seen 12-06).
  pcomm=$(ps -o comm= -p "$ppid" 2>/dev/null)
  case "$ppid:$pcomm" in 1:*|*:init|*:Relay\(*) ;; *) continue ;; esac
  echo "edesk-reap: orphan chrome pid=$pid up $(ps -o etime= -p "$pid" | tr -d ' ') cpu=$(ps -o pcpu= -p "$pid" | tr -d ' ')%" >&2
  kill -TERM "$pid" 2>/dev/null; n=$((n+1))
  ( sleep 3; kill -KILL "$pid" 2>/dev/null ) &
done
[ "$n" -gt 0 ] && wait
exit 0
}
