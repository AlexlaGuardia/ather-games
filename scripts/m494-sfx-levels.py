#!/usr/bin/env python3
"""M494 (Luna QA 12-08, docs/looks/m494-luna-picks-2026-12-08.md): the arcade takes' EFFECTIVE loudness, i.e. the picked file's
mean level (ffmpeg volumedetect, Luna's metric) + 20*log10(row vol), compared with its peers:
  one-shots (bus sfx)       -> the median of the same cabinet's other yay one-shots
  loops (bus ambience)      -> the median of every arcade loop (11 attract + the hall room: the hall must not jump cabinet to cabinet)
Loops also report the wrap seam: level of the last vs the first 0.25 s.
  python3 scripts/m494-sfx-levels.py            table + asserts (exit 1 on a red)
  python3 scripts/m494-sfx-levels.py --propose  also prints the vol each flagged row needs (peer median; a raise capped at PEAK_CAP)
Reads the WORKING-TREE sounds.json (commit before you trust a green for prod)."""
import json, math, subprocess, sys, statistics as st
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
import os
ROWS = json.loads(Path(os.environ.get('M494_SOUNDS', ROOT / 'src/app/shimmer/open/shared/sounds.json')).read_text())  # env: a mutation run
# Luna's QA list: 15-25 dB under peers (8 one-shots + 5 loops), and the hot rekindle-rotate
QUIET = ['gravitar-best', 'manana-pop', 'seedfall-plant', 'seedfall-select', 'squall-graze', 'squall-select', 'voranyx-eat',
         'voranyx-best', 'hall-room', 'lucernyx-attract', 'squall-attract', 'updraft-attract', 'seedfall-attract']
HOT = ['rekindle-rotate']
FIXED = ['arcade-' + x for x in QUIET + HOT]
TOL = 4.0        # a fixed row must land within this of its peer median
ANY_TOL = 12.0   # info only: rows further than this from their peers that Luna's QA did not flag (not this slice's to move)
# a raised row's peak, file-relative: the cabinet plays a take at TAKE_GAIN 0.7 x vol into a master <= 1, so +3 dBFS here = 0 dBFS out
# at a full master. The decoded ElevenLabs files already peak up to ~+3 (mp3 overs), so a raised row may go as high as its peers.
PEAK_CAP = 20 * math.log10(1 / 0.7)
SEAM_TOL = 5.0   # loop wrap: last vs first 0.25 s (Luna: every other loop is within 5 dB)

def pcm(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / 'public' / f.lstrip('/')), '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)

def db(x): return 20 * math.log10(max(x, 1e-9))
def rms(a): return float(np.sqrt(np.mean(np.square(a, dtype=np.float64)))) if len(a) else 0.0

def measure(f):
    a = pcm(f); q = int(0.25 * 44100)
    return {'mean': db(rms(a)), 'max': db(float(np.max(np.abs(a)))), 'dur': len(a) / 44100,
            'head': db(rms(a[:q])), 'tail': db(rms(a[-q:]))}

rows = [r for r in ROWS if str(r.get('area', '')).startswith('arcade-') and r['status'] == 'yay']
M = {}
for r in rows:
    m = measure(r['picks'][0]); v = r.get('vol', 1.0)
    m.update(id=r['id'], area=r['area'], loop=r.get('bus') == 'ambience', vol=v, eff=m['mean'] + db(v), effmax=m['max'] + db(v))
    M[r['id']] = m

def peers(m):
    if m['loop']: ps = [o for o in M.values() if o['loop'] and o['id'] != m['id']]
    else: ps = [o for o in M.values() if not o['loop'] and o['area'] == m['area'] and o['id'] != m['id']]
    clean = [o for o in ps if o['id'] not in FIXED] or ps   # judge against the un-flagged rows, not the rows being fixed
    return st.median(o['eff'] for o in clean)

reds, notes = [], []
print(f"{'row':34} {'vol':>5} {'mean':>6} {'eff':>6} {'peer':>6} {'off':>6} {'effmax':>6}  seam")
for m in sorted(M.values(), key=lambda o: (not o['loop'], o['id'])):
    p = peers(m); off = m['eff'] - p; m['peer'] = p; m['off'] = off
    seam = f"{m['tail'] - m['head']:+.1f}" if m['loop'] else ''
    mark = '*' if m['id'] in FIXED else ' '
    print(f"{mark}{m['id']:33} {m['vol']:5.2f} {m['mean']:6.1f} {m['eff']:6.1f} {p:6.1f} {off:+6.1f} {m['effmax']:6.1f}  {seam}")
    # PEAK-LIMITED: a raised row whose peak already sits at PEAK_CAP cannot go louder without clipping (a sparse take: its mean
    # lags its peers' with its peak as high as theirs); it passes only if it is still within 2*TOL, and it is named in the report
    limited = m['vol'] > 1 and m['effmax'] > PEAK_CAP - 1.0
    if m['id'] in FIXED and abs(off) > TOL:
        if limited and abs(off) <= 2 * TOL: notes.append(f"{m['id']} {off:+.1f} dB from peers, PEAK-LIMITED (peak {m['effmax']:+.1f} dBFS)")
        else: reds.append(f"{m['id']} {off:+.1f} dB from peers (> {TOL})")
    if abs(off) > ANY_TOL and m['id'] not in FIXED: notes.append(f"{m['id']} {off:+.1f} dB from peers (not in Luna's list)")
    if m['loop'] and abs(m['tail'] - m['head']) > SEAM_TOL: reds.append(f"{m['id']} loop seam {m['tail'] - m['head']:+.1f} dB (> {SEAM_TOL})")
    if m['vol'] > 1 and m['effmax'] > PEAK_CAP: reds.append(f"{m['id']} raised peak {m['effmax']:+.1f} dBFS (> {PEAK_CAP:+.1f}: clips at a full master)")

if '--propose' in sys.argv:
    print('\nproposed vol (peer median, a raise capped at PEAK_CAP):')
    for i in FIXED:
        m = M[i]; want = m['peer'] - m['mean']; cap = PEAK_CAP - m['max']; g = want if want < 0 else min(want, cap)
        print(f"  {i:34} {10 ** (g / 20):.2f}  ({g:+.1f} dB{', CAPPED by peak' if cap < want else ''})")

print('\n' + '\n'.join('note ' + x for x in notes))
print('\n' + ('\n'.join('RED ' + x for x in reds) if reds else f'ALL PASS: {len(M)} yay rows, {len(FIXED)} Luna rows within {TOL} dB, raised peaks <= {PEAK_CAP:+.1f} dBFS, loop seams within {SEAM_TOL} dB'))
sys.exit(1 if reds else 0)
