"""M575 pilot: every second-form prompt carries its SIGNED canon look line word for word, and each pilot key's element
matches the canon stage-2 grid column.  python3 test_m575_pilot.py"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import m575_pilot_gen as M

GRID = open('/root/athernyx/CANON/world/spirits-species.md').read().split('### The 40 Second Forms', 1)[1].split('\n\n**', 1)[0]
COLS = ['mana', 'storm', 'earth', 'water']
for key, (form, ref) in M.FORMS.items():
    seen = M.canon_seen(form)
    assert seen in open(M.CANON_LINES).read(), key
    assert seen in M.prompt(key), f'{key}: prompt does not quote the canon line'
    row = next(l for l in GRID.splitlines() if l.startswith('| **') and re.search(rf'\b{form.capitalize()}\b', l))
    cells = [c.strip().strip('*') for c in row.split('|')[2:6]]
    assert cells[COLS.index(key.split('_')[1])] == form.capitalize(), f'{key}: grid says {cells}'
    assert os.path.exists(ref), ref
assert 'flux-kontext-pro' in M.C.MODEL and 'dev' not in M.C.MODEL
assert set(M.KEYS) == set(M.PAIR) == set(M.NAME)
print('ok', len(M.FORMS), 'forms')
