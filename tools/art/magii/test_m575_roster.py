"""M575 roster: 10 bases + 40 second forms + 160 awakened; every prompt quotes its SIGNED canon Seen line word for word when
one exists; each element matches the canon grid / stage-3 ledger; birds get distinct poses.  python3 test_m575_roster.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import m575_roster_gen as M

R = M.roster()
assert [sum(e['stage'] == s for e in R) for s in (1, 2, 3)] == [10, 40, 160], 'roster counts'
assert len({e['key'] for e in R}) == 210
grid = {f.lower(): el for _, el, f in M.grid()}
led = {x['name'].lower(): x for x in json.load(open(M.LEDGER3))['locks']}
L2, L3 = open(M.LINES2).read(), open(M.LINES3).read()
for e in R:
    if e['stage'] == 1:
        assert os.path.exists(e['face']) and e['element'] in M.ELS, e['key']; continue
    assert os.path.exists(e['ref']), e['ref']
    p = M.prompt(e)
    if e['stage'] == 2:
        assert e['look'] and e['look'] in L2 and e['look'] in p, f'{e["key"]}: signed line not quoted'
        assert grid[e['slug']] == e['element'], e['key']
    else:
        assert led[e['slug']]['element'] == e['element'], e['key']
        if e['look']:
            assert e['look'] in L3 and e['look'] in p, e['key']
assert sum(1 for e in R if e['stage'] == 3 and e['look']) == 40, 'awakened #001-040 signed lines'
birds2 = [M.pose(e) for e in R if e['stage'] == 2 and e['base'] in M.BIRDS]
assert len(birds2) == 8 and len(set(birds2)) == 8, 'every bird second form its own pose'
for e in R:
    if e['stage'] == 3 and e['base'] in M.BIRDS:
        sib = [M.pose(x) for x in R if x['stage'] == 3 and x.get('second_form') == e['second_form']]
        assert len(set(sib)) == 4, f'{e["second_form"]}: awakened birds repeat a pose'
assert 'flux-kontext-pro' in M.C.MODEL and 'dev' not in M.C.MODEL
print('ok', len(R), 'spirits')
