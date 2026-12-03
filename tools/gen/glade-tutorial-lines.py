#!/usr/bin/env python3
"""M68: generate src/app/shimmer/open/ather/glade-tutorial-lines.ts from the SIGNED lines in
athernyx CANON/game/shimmer-quest-glade-tutorial.md (rev1), then the amendment batch 11-25a (the guided tour: its Mains win, its
retired ids go). Lines are wired by id, verbatim; re-run after a canon revision."""
import re, json, subprocess
SRC = '/root/athernyx/CANON/game/shimmer-quest-glade-tutorial.md'
import os
OUT = os.environ.get('GLADE_OUT', '/root/ather-games/src/app/shimmer/open/ather/glade-tutorial-lines.ts')
rev = subprocess.run(['git', '-C', '/root/athernyx', 'log', '-1', '--format=%h', '--', 'CANON/game/shimmer-quest-glade-tutorial.md'], capture_output=True, text=True).stdout.strip()
lines = {}
for raw in open(SRC, encoding='utf-8'):
    m = re.match(r'^- `([a-z0-9_.]+)`\s*(?:\[[^\]]*\]\s*)?(.*)$', raw.rstrip('\n'))
    if not m: continue
    lid, rest = m.group(1), m.group(2).strip()
    rest = re.sub(r'\s*\*\([^)]*\)\*\s*$', '', rest)          # trailing *(signed, ...)* notes
    if rest.startswith('> '): lines[lid] = {'who': None, 'text': rest[2:].strip(), 'choice': True}; continue
    sm = re.match(r'^([A-Z][A-Z ]+):\s*(.*)$', rest)
    if sm: lines[lid] = {'who': sm.group(1).title(), 'text': sm.group(2).strip()}
    else: lines[lid] = {'who': None, 'text': rest}
src_lines = open(SRC, encoding='utf-8').read().split('\n')
for i, raw in enumerate(src_lines):                            # overlay: `- `id` (replaces ...)` then the text bold on the next line
    m = re.match(r'^- `([a-z0-9_.]+)` \(replaces', raw)
    if m and i + 1 < len(src_lines):
        nm = re.match(r'^\s+\*\*(.+)\*\*\s*$', src_lines[i + 1])
        if nm: lines[m.group(1)] = {'who': None, 'text': nm.group(1)}
for raw in open(SRC, encoding='utf-8'):                        # quest titles: [quest log] `id` **Title**
    m = re.match(r'^\[quest log\] `([a-z0-9_.]+)` \*\*(.+?)\*\*', raw)
    if m: lines[m.group(1)] = {'who': None, 'text': m.group(2)}; continue
    m = re.match(r'^\[quest log\] `([a-z0-9_.]+)` ([^*].*)$', raw.rstrip('\n'))   # M70: a plain quest-log step (quest.m70.after)
    if m: lines[m.group(1)] = {'who': None, 'text': m.group(2).strip()}
# M155: the guided tour's batch. A table row's Main (bold) replaces or adds its id; a (kept) row keeps the text, or for a scene takes
# the text the row itself quotes. Scene boxes have their brackets off (the bubble draws them in italics).
BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-25a.md'
brev = subprocess.run(['git', '-C', '/root/athernyx', 'log', '-1', '--format=%h', '--', 'CANON/game/shimmer-lines-batch-2026-11-25a.md'], capture_output=True, text=True).stdout.strip()
unbox = lambda x: re.sub(r'^\[SCENE: (.*)\]$', r'\1', x)
for raw in open(BATCH, encoding='utf-8'):
    c = [x.strip() for x in raw.rstrip('\n').split('|')]
    if len(c) < 6 or c[0] or not c[1].startswith('`'): continue
    lid = re.match(r'^`([^`]+)`', c[1]).group(1)
    if lid == '[SCENE]': lid = 'greg.b1.wilds.scene'                       # the one box the batch gives no id
    if not re.match(r'^[a-z0-9]+\.[a-z0-9_.]+$', lid): continue           # MOREL_*: not a talk line (M155 s2)
    if lid in ('greg.b1.bark.pending',) or not c[3].startswith('**(kept'):
        m = re.match(r'^\*\*(.+?)\*\*', c[3])
        if not m: continue
        text = unbox(m.group(1))
    elif lid.endswith('.scene'): text = unbox(c[2])
    else:
        assert lid in lines, lid
        continue
    sp = lid.split('.')[0]
    lines[lid] = {'who': None if sp == 'quest' or lid.endswith('scene') else sp.title(), 'text': text}
for lid in ('greg.b1.wilds.5', 'bonn.b1.gift.3', 'quest.b1.step'): lines.pop(lid, None)   # its 'Signed ids that change or retire'
# M251 s3a: batch 11-28a (SIGNED by Alex 11-28): Greg narrates the Wilds map cutscene, greg.map.narr.1-3 (the row's bold Main)
B28 = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-28a.md'
b28 = subprocess.run(['git', '-C', '/root/athernyx', 'log', '-1', '--format=%h', '--', 'CANON/game/shimmer-lines-batch-2026-11-28a.md'], capture_output=True, text=True).stdout.strip()
for raw in open(B28, encoding='utf-8'):
    c = [x.strip() for x in raw.rstrip('\n').split('|')]
    m = re.match(r'^`(greg\.map\.narr\.[0-9]+)`$', c[1]) if len(c) >= 6 and not c[0] else None
    if not m: continue
    t = re.match(r'^\*\*(.+?)\*\*', c[3])
    if t: lines[m.group(1)] = {'who': 'Greg', 'text': t.group(1)}
# M251 s2b (M72): batch 11-28a § 3, the skip path's two tool quests (gift-and-try): otto/bonn.b1.skip.* + quest.b1.skip.* (bold Main)
for raw in open(B28, encoding='utf-8'):
    c = [x.strip() for x in raw.rstrip('\n').split('|')]
    m = re.match(r'^`((?:otto|bonn)\.b1\.skip\.[a-z0-9.]+|quest\.b1\.skip\.(?:otto|bonn))`', c[1]) if len(c) >= 5 and not c[0] else None
    if not m: continue
    t = re.match(r'^\*\*(.+?)\*\*', c[2])
    if not t: continue
    lid = m.group(1)
    lines[lid] = {'who': None if lid.startswith('quest.') or lid.endswith('.scene') else lid.split('.')[0].title(), 'text': unbox(t.group(1))}
# M282 s2: the reshuffle (SIGNED by Alex 11-29, athernyx ded5bf1): greg.grimoire.1-4 + its opening [SCENE] (moved from Beat 1),
# and its 'Retires / moves': greg.b1.spirits.3/.4/.5 retire (.1, .2 and the closer .6 stay). s3: greg.seeds. s4: greg.bed.
M282 = '/root/athernyx/CANON/game/shimmer-quest-glade-tutorial-m282.md'
m282 = subprocess.run(['git', '-C', '/root/athernyx', 'log', '-1', '--format=%h', '--', 'CANON/game/shimmer-quest-glade-tutorial-m282.md'], capture_output=True, text=True).stdout.strip()
blk = None
for raw in open(M282, encoding='utf-8'):
    h = re.match(r'^## (greg\.[a-z]+)\s*$', raw)
    if h: blk = h.group(1); continue
    if blk not in ('greg.grimoire', 'greg.seeds', 'greg.bed'): continue   # M282 s3: + greg.seeds (Greg's seed bag, its pick panel's two UI strings); s4: + greg.bed
    sc = re.match(r'^\[SCENE: (.*)\]\s*$', raw)
    if sc and f'{blk}.scene' not in lines: lines[f'{blk}.scene'] = {'who': None, 'text': sc.group(1).strip()}; continue
    m = re.match(r'^- `(greg\.(?:grimoire|seeds|bed)\.[a-z0-9.]+)` (GREG|UI):\s*(.*)$', raw.rstrip('\n'))
    if m: lines[m.group(1)] = {'who': 'Greg' if m.group(2) == 'GREG' else None, 'text': m.group(3).strip()}
assert all(f'greg.grimoire.{k}' in lines for k in (1, 2, 3, 4)), 'M282 grimoire lines not found'
assert all(f'greg.seeds.{k}' in lines for k in ('1', '2', 'react', 'ui.title', 'ui.prompt', 'scene')), 'M282 seeds lines not found'
assert all(f'greg.bed.{k}' in lines for k in ('1', '2', 'scene')), 'M282 bed lines not found'
for lid in ('greg.b1.spirits.3', 'greg.b1.spirits.4', 'greg.b1.spirits.5'): lines.pop(lid, None)
# M378: batch 12-03a (SIGNED by Alex 12-03, athernyx 8dceafd): the pad re-cut (M377 ruling: every build room is a PAD on screen).
# Table A rows: | # | `id`, ... | source | OLD | NEW (MAIN) |. Each id must exist and still read OLD (a drift is loud), then takes NEW.
B03 = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03a.md'
b03 = subprocess.run(['git', '-C', '/root/athernyx', 'log', '-1', '--format=%h', '--', 'CANON/game/shimmer-lines-batch-2026-12-03a.md'], capture_output=True, text=True).stdout.strip()
recut = 0
for raw in open(B03, encoding='utf-8'):
    c = [x.strip() for x in raw.rstrip('\n').split('|')]
    m = re.match(r'^`([a-z]+\.b1\.[a-z0-9.]+)`', c[2]) if len(c) >= 7 and not c[0] and re.fullmatch(r'\d+', c[1]) else None
    if not m: continue
    lid, old, new = m.group(1), c[4], c[5]
    assert lid in lines, f'12-03a id not in the tutorial: {lid}'
    assert lines[lid]['text'] == old, f'12-03a OLD drifted for {lid}: {lines[lid]["text"]!r} != {old!r}'
    lines[lid] = {**lines[lid], 'text': new}; recut += 1
assert recut == 12, f'12-03a: expected 12 re-cut rows, got {recut}'
body = ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in lines.items())
open(OUT, 'w', encoding='utf-8').write(f"""// GENERATED by tools/gen/glade-tutorial-lines.py from athernyx CANON/game/shimmer-quest-glade-tutorial.md ({rev}) +
// shimmer-lines-batch-2026-11-25a.md ({brev}, the guided tour: it wins where the two differ) + 11-28a ({b28}, Greg's map narration + the skip path's tool quests)
// + shimmer-quest-glade-tutorial-m282.md ({m282}, M282: the grimoire beat moved to the garden's opening; b1.spirits.3-5 retired; s3 greg.seeds; s4 greg.bed)
// + shimmer-lines-batch-2026-12-03a.md ({b03}, M378: the pad re-cut, 12 tour/quest lines name the Pads).
// The SIGNED Glade tutorial lines (@lark, Alex), keyed by their ids. Do not edit by hand: fix canon, re-run the script.
export interface Line {{ who: string | null; text: string; choice?: true }}
export const GLADE_LINES: Readonly<Record<string, Line>> = {{
{body},
}}
/** A line's text by id; throws on a missing id so a canon rename is loud, never a blank bubble. */
export function line(id: string): string {{ const l = GLADE_LINES[id]; if (!l) throw new Error(`glade line missing: ${{id}}`); return l.text }}
""")
print(len(lines), 'lines', rev)
