"""M359 emblem guard: every rune emblem carries its canon letter glyph paths UNCHANGED (all 4 trace layers) and its element
column's colour; every element emblem carries its canon element mark. python3 test_emblems.py [ICONDIR]"""
import sys, re
from pathlib import Path
from emblems import glyph, EL_OF, EC, ELS, RUNES, ICONS
from letter_glyphs import frame
D = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[3] / 'docs/looks/m359-emblems-2026-12-02/icons')
bad = 0
assert sorted(EL_OF) == sorted(p.stem[7:] for p in ICONS.glob('letter-*.svg')), 'rune set != the 20 letters'
assert all(len(RUNES[e]) == 5 for e in ELS)
for r, el in EL_OF.items():
    s = (D / f'rune-{r}.svg').read_text(); geom, lit = glyph(r)
    if s.count(geom) != 4: print('FAIL glyph changed:', r); bad += 1
    if EC[el] not in s: print('FAIL frame not tinted', el, r); bad += 1
for el in ELS:
    s = (D / f'element-{el}.svg').read_text()
    if s.count(frame(el)[0]) != 4: print('FAIL element mark missing:', el); bad += 1
    if EC[el] not in s: print('FAIL element colour:', el); bad += 1
print(f'{24 * 2 - bad}/48 ok'); sys.exit(1 if bad else 0)
