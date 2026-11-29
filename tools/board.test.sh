#!/usr/bin/env bash
# board.py test: migrate a copy of BETA.legacy.md (or BETA.md) losslessly, validation refuses bad input, new is race-safe.
{ set -u; cd "$(dirname "$0")/.."; SRC=BETA.legacy.md; [ -f "$SRC" ] || SRC=BETA.md
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; cp "$SRC" "$T/BETA.md"; export BOARD_ROOT=$T; B="python3 tools/board.py"; fail=0
ok(){ if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; fail=1; fi; }
$B migrate >/dev/null || { echo "FAIL migrate"; exit 1; }
ok "lossless" "python3 - \"$T\" <<'P'
import sys,os,re,yaml
S=sys.argv[1]; L=open(S+'/BETA.legacy.md').read()
blob=''.join(open(os.path.join(d,f)).read() for d,_,fs in os.walk(S+'/board') for f in fs if f.endswith('.md'))
gone=[l for l in L.split('\n') if l.strip() and not l.startswith('|') and not l.startswith('## ') and l not in blob]
bad=0
for ln in L.split('\n'):
    if re.match(r'\|\s*M[0-9]',ln):
        c=[x.strip() for x in re.split(r'(?<!\\\\)\|',ln.strip().strip('|'))]
        t=open(S+'/board/rows/'+c[0]+'.md').read(); m=re.match(r'---\n(.*?)\n---\n?(.*)',t,re.S)
        hay=m.group(2)+str(yaml.safe_load(m.group(1)).get('check',''))
        bad+=any(x and x not in hay for x in c[1:])
sys.exit(1 if gone or bad else 0)
P"
R=$(ls "$T/board/rows" | head -1 | sed 's/\.md$//')
for bad in status=bogus area=nowhere waiting_on=bob colour=red; do ok "refuses $bad" "! $B set $R $bad >/dev/null 2>&1"; done
ok "refuses new in unknown area" "! $B new --area nope x >/dev/null 2>&1"
ok "alex-look sets waiting_on + ALEX.md shows look" "$B set $R status=alex-look ask=q look=a/b.jpg >/dev/null && grep -q '^waiting_on: alex' $T/board/rows/$R.md && grep -q 'look: \`a/b.jpg\`' $T/board/ALEX.md"
ok "done clears ask + waiting" "$B set $R status=done >/dev/null && ! grep -qE '^(ask|waiting_on: alex)' $T/board/rows/$R.md"
before=$(ls "$T/board/rows" | wc -l); for i in 1 2 3 4 5 6 7 8; do $B new --area ui "race $i" >/dev/null & done; wait
ok "8 parallel new = 8 distinct rows" "[ \$(ls $T/board/rows/*.md | wc -l) -eq $((before+8)) ] && [ \$(grep -l '^title: race' $T/board/rows/*.md | wc -l) -eq 8 ]"
exit $fail; }
