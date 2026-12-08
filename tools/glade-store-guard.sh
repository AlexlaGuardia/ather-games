#!/bin/bash
# M446 s24: byte snapshot + restore of the LIVE Glade store around a prod run of scripts/builder-zone-publish-check.mts.
# Why: the check publishes into prod (the repo IS the prod cwd) and rolls back through the API to the index's live version, but
# glade-edits.json carries dev edits made outside the builder (M355 6e3ef7449 / fb2be1b0c: props), so v0025 != the live file and the
# rollback alone would put the shelved nodes back. pre = copy glade-edits.json, builder/glade/index.json, the draft + the version list;
# post = put all three back byte for byte, delete the version files the run wrote, prove the public /shimmer/open/glade-edits identical.
#   tools/glade-store-guard.sh pre <dir>; OWNER_KEY=... npx tsx scripts/builder-zone-publish-check.mts; tools/glade-store-guard.sh post <dir>
set -u
R=$(cd "$(dirname "$0")/.." && pwd); B=${2:?usage: glade-store-guard.sh pre|post <snapshot dir outside the repo>}; mkdir -p "$B"
F=(src/app/shimmer/world/glade-edits.json src/app/shimmer/world/builder/glade/index.json data/builder/glade/draft.json)
cd $R
case "$1" in
pre)
  for f in "${F[@]}"; do mkdir -p $B/$(dirname $f); cp -p $f $B/$f; done
  ls src/app/shimmer/world/builder/glade > $B/vlist.pre
  (cd $B && sha256sum "${F[@]}") > $B/sha.pre
  curl -s https://ather.games/shimmer/open/glade-edits -H 'Cache-Control: no-cache' | sha256sum > $B/pub.pre
  cat $B/sha.pre $B/pub.pre; wc -l < $B/vlist.pre; git status --short -- src/app/shimmer/world/ ;;
post)
  ls src/app/shimmer/world/builder/glade > $B/vlist.post
  echo "new files:"; comm -13 $B/vlist.pre $B/vlist.post | tee $B/vnew
  sha256sum "${F[@]}" | diff - $B/sha.pre && echo "(tracked files already identical)"
  for f in "${F[@]}"; do cp $B/$f $f.s24.tmp && mv $f.s24.tmp $f; done
  for v in $(cat $B/vnew); do case "$v" in v[0-9]*.json) rm -v src/app/shimmer/world/builder/glade/$v;; esac; done
  sha256sum "${F[@]}" | diff - $B/sha.pre && echo "RESTORED: 3 files byte-identical"
  ls src/app/shimmer/world/builder/glade | diff - $B/vlist.pre && echo "version list identical"
  curl -s https://ather.games/shimmer/open/glade-edits -H 'Cache-Control: no-cache' | sha256sum | diff - $B/pub.pre && echo "public glade-edits identical"
  git status --short -- src/app/shimmer/world/ ;;
esac
