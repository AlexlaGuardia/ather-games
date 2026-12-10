// BETA M493 s9: the Crucible is its own zone. Run: npx tsx src/app/shimmer/open/ather/crucible-zone.test.ts
import { hudZoneOf, sayAllowed, placeNamesOn, minimapOf, drawsWilds, atherSkyOn, crucibleWhere, crucibleAirOk, crucibleSightM, CRUCIBLE_AIR, CRUCIBLE_PLACE } from './crucible-zone'
import { buildCrucible, CRUCIBLE, CRUCIBLE_SEED } from './crucible-map'
import { hudSay, linesAt, setSayGate } from '../shared/hud-say'
import { readFileSync } from 'node:fs'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── the zone ──
ok(hudZoneOf('wilds', true) === 'crucible', 'the Wilds with the Crucible up is the Crucible')
ok(hudZoneOf('wilds', false) === 'wilds' && hudZoneOf('plot', true) === 'plot' && hudZoneOf('glade', true) === 'glade', 'no Crucible = the zone as it was')

// ── zone=crucible => no place toast; everything else stays ──
ok(!sayAllowed('crucible', 'zone'), "the Crucible lets a place toast ('zone') through")
for (const k of ['info', 'item', 'chat', 'morel', 'caption'] as const) ok(sayAllowed('crucible', k), `the Crucible drops a '${k}' line`)
for (const z of ['wilds', 'plot', 'glade'] as const) ok(sayAllowed(z, 'zone'), `${z} lost its zone toasts`)
ok(!placeNamesOn('crucible') && placeNamesOn('wilds'), 'the Ather place names (settlement / camp / fair) run in the Crucible')

// ── minimap / scenery / sky ──
ok(minimapOf('crucible') === 'crucible', 'the Crucible draws the Ather minimap (or none): s11 = its own map')   // s9 said none; s11 gives it its own
ok(minimapOf('wilds') === 'ather' && minimapOf('plot') === 'ather' && minimapOf('glade') === 'none', 'the Ather minimap moved off the Wilds / plot')
ok(!drawsWilds('crucible') && drawsWilds('wilds'), 'the Wilds scenery draws in the Crucible')
ok(!atherSkyOn('crucible') && atherSkyOn('wilds') && atherSkyOn('plot'), 'the Ather sky / fog runs in the Crucible')

// ── the status line: the floor, never a biome or infection ──
const c = buildCrucible(CRUCIBLE_SEED, { x: -300, z: 300, y: 140 })
const F = c.floors
ok(crucibleWhere(F, c.cx + 150, F[0].y, c.cz - 150) === `${CRUCIBLE_PLACE} · City`, `City: ${crucibleWhere(F, c.cx + 150, F[0].y, c.cz - 150)}`)
ok(crucibleWhere(F, c.cx, F[1].y + 0.01, c.cz + 100) === `${CRUCIBLE_PLACE} · Dawn`, `Dawn: ${crucibleWhere(F, c.cx, F[1].y, c.cz + 100)}`)
ok(crucibleWhere(F, c.cx, F[2].y, c.cz + 40) === `${CRUCIBLE_PLACE} · Throne`, `Throne: ${crucibleWhere(F, c.cx, F[2].y, c.cz + 40)}`)
{ const vx = (F[3].x0 + F[3].x1) / 2, vz = (F[3].z0 + F[3].z1) / 2; ok(crucibleWhere(F, vx, F[3].y, vz) === `${CRUCIBLE_PLACE} · the Vault`, `Vault: ${crucibleWhere(F, vx, F[3].y, vz)}`) }
ok(crucibleWhere(F, c.cx, F[0].y + 2, c.cz + 100) === `${CRUCIBLE_PLACE} · City`, 'walking the City under the Dawn reads as the Dawn')
ok(crucibleWhere(F, c.cx + 400, F[0].y, c.cz) === CRUCIBLE_PLACE, 'outside the pyramid names a floor')
for (const x of [c.cx, c.cx + 150]) for (const l of [0, 1, 2, 3]) { const w = crucibleWhere(F, x, F[l].y, (F[l].z0 + F[l].z1) / 2); ok(!/infected|cleared|meadow|wilds|camp/i.test(w), `a biome / ground word in the Crucible line: ${w}`) }

// ── the air: the whole City seen from above / outside, the fog under the camera's far plane ──
const PAGE = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
const far = Number(/camera=\{\{[^}]*far: (\d+)/.exec(PAGE)?.[1])
ok(far > 0, 'the page camera far plane was not found')
ok(crucibleAirOk(CRUCIBLE.HALF, far), `the Crucible air: fog ${CRUCIBLE_AIR.fogNear}..${CRUCIBLE_AIR.fogFar} vs sight ${crucibleSightM(CRUCIBLE.HALF).toFixed(0)} m, camera far ${far}`)
ok(!crucibleAirOk(CRUCIBLE.HALF, far, { fogNear: 80, fogFar: 200 }), "the Wilds' own day fog (80..200) passes: it hid the whole map (s2/s3 shots)")
ok(!crucibleAirOk(CRUCIBLE.HALF, 600), 'a fog past the camera far plane passes')

// ── the gate on the message line (hud-say setSayGate) ──
hudSay('The Wilds', 'zone')
hudSay('You took a hit', 'info')
setSayGate((_t, k) => sayAllowed('crucible', k))
ok(!linesAt().some(l => l.text === 'The Wilds'), "a 'The Wilds' line said before the Crucible came up stayed up")
ok(linesAt().some(l => l.text === 'You took a hit'), 'an info line was dropped by the gate')
hudSay('Burrfolk camp', 'zone')
ok(!linesAt().some(l => l.text === 'Burrfolk camp'), "'Burrfolk camp' went up in the Crucible")
hudSay('Infected ground', 'zone')
ok(!linesAt().some(l => l.text === 'Infected ground'), "'Infected ground' went up in the Crucible")
setSayGate(null)
hudSay('The Wilds', 'zone')
ok(linesAt().some(l => l.text === 'The Wilds'), 'the gate stayed on after the Crucible came down')

// ── the page wires the rules (a source read: the page is too big to mount in a test) ──
ok(/setSayGate\(/.test(PAGE) && /sayAllowed\(/.test(PAGE), 'the page does not gate the message line by zone')
ok(/minimapOf\(/.test(PAGE), 'the page does not pick the minimap by zone')
ok(/minimapOf\(hz\) === 'crucible'[^\n]*<CrucibleMiniMap/.test(PAGE), 'the page does not draw the Crucible its own minimap')
ok(/crucibleWhere\(/.test(PAGE), 'the page does not name the floor in the Crucible')
ok(/atherSkyOn\(/.test(PAGE) && /<CrucibleAir/.test(PAGE), 'the page does not swap the Ather sky for the Crucible air')

console.log(`${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
