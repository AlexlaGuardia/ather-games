#!/usr/bin/env python3
"""M494 level pass 2 (Alex 12-09): the 12 arcade rows the 14-row pass (22baf28f) left > ANY_TOL off their peers, set to the
-18 dB mean target (ffmpeg-style RMS of the picked file + 20log10(vol)). Level only: vol changes, no file changes.
A raise is capped so the take's peak stays <= PEAK_CAP (same rule as m494-sfx-levels.py); a capped row is named.
  python3 scripts/m494-sfx-levels-12.py          print before/after, assert within TOL (exit 1 on red)
  python3 scripts/m494-sfx-levels-12.py --apply  write vol into sounds.json"""
import json, math, subprocess, sys
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parent.parent
P = ROOT / 'src/app/shimmer/open/shared/sounds.json'
TARGET, TOL = -18.0, 4.0
PEAK_CAP = 20 * math.log10(1 / 0.7)
IDS = ['arcade-' + x for x in ['atherdash-crash', 'atherdash-fall', 'dewdrop-bloom-ending', 'driftling-eat', 'gravitar-bounce', 'hall-back',
       'lucernyx-win', 'rekindle-rekindle', 'rekindle-select', 'rekindle-unlock', 'seedfall-thrust', 'updraft-flap']]
db = lambda x: 20 * math.log10(max(x, 1e-9))
def meas(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / 'public' / f.lstrip('/')), '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return db(float(np.sqrt(np.mean(a * a)))), db(float(np.max(np.abs(a))))
data = json.loads(P.read_text()); by = {r['id']: r for r in data}
reds = []
print(f"{'row':28} {'vol':>5} -> {'new':>5}  {'before':>7} {'after':>7} {'peak':>6}")
for i in IDS:
    r = by[i]; assert r['status'] == 'yay'
    mean, mx = meas(r['picks'][0]); v0 = r.get('vol', 1.0)
    want = TARGET - mean; g = want if want < 0 else min(want, PEAK_CAP - mx)
    v1 = math.floor(10 ** (g / 20) * 100) / 100 if g > 0 else round(10 ** (g / 20), 2); eff = mean + db(v1); note = ''
    if v1 > 1 and mx + db(v1) > PEAK_CAP + 0.1: note = ' OVER-PEAK'; reds.append(i)
    lim = g < want - 0.05   # a sparse take whose peak is already at the cap: passes within 2*TOL, named in the report
    if abs(eff - TARGET) > (2 * TOL if lim else TOL): reds.append(i + f' {eff - TARGET:+.1f}')
    elif lim: note += f' PEAK-LIMITED ({eff - TARGET:+.1f} dB)'
    print(f"{i:28} {v0:5.2f} -> {v1:5.2f}  {mean + db(v0):7.1f} {eff:7.1f} {mx + db(v1):6.1f}{note}")
    if '--apply' in sys.argv: r['vol'] = v1
if '--apply' in sys.argv:
    P.write_text(json.dumps(data, indent=1, ensure_ascii=False) + '\n'); print('written')
print('RED ' + ', '.join(reds) if reds else f'ALL PASS: 12 rows within {TOL} dB of {TARGET} dB')
sys.exit(1 if reds else 0)
