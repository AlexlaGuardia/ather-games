#!/usr/bin/env bash
# /opt/blender/blender -> this file (symlink). Every Blender run waits on `coord memgate` and
# reserves its peak before starting, so a sculpt/render cannot arrive on top of a build that the
# gate already admitted (01:47 + 18:47 on 2026-11-27/28: an ungated ~0.7 GB sculpt took the box to
# the shed floor). The real binary is blender.real next to the link target's install.
#   BLENDER_PEAK_MB  reservation (default 1200)   BLENDER_GATE_WAIT  max wait s (default 900)
#   MEM_GATE=0       skip the gate (same switch as every other coord job)
# exec keeps this pid, so the reservation file (named by pid) follows the Blender process tree.
{
REAL=/opt/blender/blender.real
COORD=/root/ather-games/tools/coord.sh
if [ "${MEM_GATE:-1}" != 0 ] && [ -x "$COORD" ]; then
  what="blender"
  for a in "$@"; do case "$a" in *.py|*.blend|*.glb) what="blender: $(basename "$a")"; break;; esac; done
  "$COORD" memgate "${BLENDER_PEAK_MB:-1200}" "${BLENDER_GATE_WAIT:-900}" "$what" $$ || {
    echo "blender-gated: no memory room for '$what' (MEM_GATE=0 skips the gate)" >&2; exit 75; }
fi
exec "$REAL" "$@"
}
