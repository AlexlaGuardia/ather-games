// M269 (Alex 11-28: the Twins ALTERNATE fire): left gun, right gun, left... one gun a shot; the fire interval is the gap between ANY two
// consecutive shots (DPS unchanged), the clip counts both guns. Run: npx tsx src/app/shimmer/open/shared/m269-alternate.test.ts
import { TWINS_GUN, twinsHeld } from './twins-sim'
import { heldDps } from './gun-bench'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const g = TWINS_GUN

// (1) held through two clips and a reload (the game's way): L R L R, the reload, then L again
const real = twinsHeld(g, g.clip * g.fireCd + g.reloadTime + 0.5)
const hands = real.map(s => s.hand).join(',')
ok(real.length >= g.clip + 1, `two clips' worth held (${real.length} shots)`)
ok(real.every((s, i) => s.hand === (i % g.clip % 2 === 0 ? 'left' : 'right')), `hands alternate, LEFT first, each clip (${hands})`)
ok(real.slice(0, g.clip).filter(s => s.hand === 'left').length === g.clip / 2 && real.slice(0, g.clip).filter(s => s.hand === 'right').length === g.clip / 2, 'the clip counts BOTH guns: half its rounds a gun')
// (2) the fire interval = the gap between consecutive shots of EITHER gun (not each gun's own), so the read-out DPS is one gun's
const gaps = real.slice(1, g.clip).map((s, i) => s.t - real[i].t)
ok(gaps.every(d => Math.abs(d - g.fireCd) < 0.01), `left->right->left gaps = the fire interval ${g.fireCd} s (${gaps.map(d => d.toFixed(3)).join(', ')})`)
ok(real[g.clip].t - real[g.clip - 1].t >= g.reloadTime, `after the clip (${g.clip} = both guns) the reload runs before the next shot`)
// (3) the bench Fire preview (a spent clip refills at once): L R L R L R ... at the fire interval, DPS the read-out's heldDps
const bench = twinsHeld(g, 4, true)
ok(bench.every((s, i) => s.hand === (i % 2 === 0 ? 'left' : 'right')), `bench: never two in a row from one gun (${bench.slice(0, 7).map(s => s.hand?.[0]).join('')}...)`)
const rate = (bench.length - 1) / (bench[bench.length - 1].t - bench[0].t), dmg = rate * g.damage * g.pellets
ok(Math.abs(dmg - heldDps(g)) / heldDps(g) < 0.02, `bench: held DPS ${dmg.toFixed(1)} = the read-out's ${heldDps(g).toFixed(1)} (unchanged by alternating)`)

if (fails.length) { console.error(`m269 alternate: ${pass} ok, ${fails.length} FAIL\n  - ` + fails.join('\n  - ')); process.exit(1) }
console.log(`m269 alternate: ${pass}/${pass} ok`)
