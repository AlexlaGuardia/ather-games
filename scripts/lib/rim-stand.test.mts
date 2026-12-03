// npx tsx scripts/lib/rim-stand.test.mts — M131 s2b fix: a Rootwalker check never stands where the game drops the keeper into the fog
import { pickRimStand, stretchClear, STAND, type RimStandIn } from './rim-stand.mts'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
// a straight rim along x (s = x), land to +z (inward = +z); 10 km round
const base = (voidW: (x: number, z: number) => number): RimStandIn => ({ s0: 5000, len: 10000, rimAt: s => ({ x: s, z: 0 }), inward: () => ({ x: 0, z: 1 }), voidW, lip: 0.6 })
{ const r = pickRimStand(base(() => 0))
  ok(!!r && r.s === 5000 && r.tried === 1 && r.stand.z === STAND.inset, 'no void: the first pick stands, 40 m in') }
// the 12-03 case: a lost zone (a 300 m disc of void) over the first pick's keeper spot
const lost = (cx: number, cz: number, R: number) => (x: number, z: number) => Math.hypot(x - cx, z - cz) < R ? 1 : 0
{ const I = base(lost(5000, 40, 150)), r = pickRimStand(I)
  ok(!stretchClear(I, 5000), 'a lost zone over the keeper spot: the first pick is NOT clear')
  ok(!!r && r.s !== 5000, `it walks the rim to a clear stretch (s ${r?.s}, ${r?.tried} tries)`)
  ok(!!r && stretchClear(I, r.s) && Math.abs(r.s - 5000) >= 150 + STAND.span, '   and that whole stretch (horde ahead, legs, raids) is off the void')
  ok(!!r && I.voidW(r.stand.x, r.stand.z) === 0, '   the stand itself is open ground') }
// void only DEEP in (a raid's walk, 70 m in) and only AHEAD (where the horde wakes): still refused
{ ok(!stretchClear(base(lost(5000, 70, 3)), 5000), 'a void where a raid walks (70 m in) refuses the stretch')
  ok(!stretchClear(base(lost(5060, 0, 3)), 5000), 'a void on the rim 60 m ahead (where the horde wakes) refuses the stretch')
  ok(stretchClear(base(lost(5000, 120, 10)), 5000), 'a void well inland (120 m in) does not') }
// a weight just under half the lip is ground a keeper may stand on (the page's openAt rule: < FALL_LIP / 2)
{ ok(stretchClear(base(() => 0.29), 5000) && !stretchClear(base(() => 0.3), 5000), 'the bar is the page\'s own: weight < lip / 2') }
// all void: null, never a pick on the void
ok(pickRimStand(base(() => 1)) === null, 'all void: no stand (null), never a pick in the fog')
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
