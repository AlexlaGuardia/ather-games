// BETA M493 s11: the Crucible's own minimap (crucible-minimap.ts). npx tsx src/app/shimmer/open/ather/crucible-minimap.test.ts
import { readFileSync } from 'node:fs'
import { buildCrucible, CRUCIBLE_SEED, LEVELS } from './crucible-map'
import { miniLevel, miniLayers, miniMates, miniAt, miniFrame, MINI_TINT, MINI_PAD, CRU_REACH, CRU_PX_M } from './crucible-minimap'
import { minimapOf } from './crucible-zone'

let pass = 0
const fails: string[] = []
const ok = (c: unknown, m: string) => { if (c) pass++; else fails.push(m) }

const c = buildCrucible(CRUCIBLE_SEED, { x: -300, z: 300, y: 140 })
const F = c.floors

// ── which floor the map shows ──
ok(miniLevel(F, c.cx + 150, F[0].y, c.cz - 150) === 0, 'a keeper on the City is not mapped to the City')
ok(miniLevel(F, c.cx + 100, F[1].y, c.cz + 100) === 1, 'a keeper on the Dawn is not mapped to the Dawn')
ok(miniLevel(F, c.cx, F[2].y, c.cz + 40) === 2, 'a keeper on the Throne is not mapped to the Throne')
const vz = (F[3].z0 + F[3].z1) / 2
ok(miniLevel(F, c.cx, F[3].y, vz) === 3, 'a keeper in the Vault is not mapped to the Vault')
// under the Dawn's deck, on the City (inside the Dawn's rect but feet on the City): the City
ok(miniLevel(F, c.cx + 100, F[0].y + 0.1, c.cz + 100) === 0, 'a keeper on the City under the Dawn is mapped to the Dawn')
// part way up an airlock stair (half a storey): still the floor below
ok(miniLevel(F, c.cx + 100, F[0].y + 15, c.cz + 100) === 0, 'half way up a stair the map already shows the floor above')
// on the Dawn outside the Throne's rect, at the Throne's height (cannot happen, but the rect must hold her): the Dawn
ok(miniLevel(F, c.cx + 150, F[2].y, c.cz + 150) === 1, 'a body outside the Throne rect is mapped to the Throne')
ok(miniLevel(F, c.cx + 900, F[0].y, c.cz) === 0, 'off the pyramid the map is not the City')

// ── what each floor's picture holds ──
for (let L = 0; L < LEVELS.length; L++) {
  const rs = miniLayers(c, L), want = c.parts.filter(p => p.level === L).length
  ok(rs.length === want && want > 0, `level ${L}: ${rs.length} rects drawn, ${want} parts on that level`)
  ok(rs.every(r => !!r.col && /^#[0-9a-f]{3,6}$/i.test(r.col)), `level ${L}: a rect without a colour`)
  // paint order: what stands up paints over the deck it stands on
  const parts = c.parts.filter(p => p.level === L).sort((a, b) => a.y1 - b.y1)
  ok(rs.every((r, i) => r.kind === parts[i].kind), `level ${L}: not painted lowest-top first`)
}
// every kind the map draws has a top-down colour (a new kind would silently draw the fallback grey)
for (const k of new Set(c.parts.map(p => p.kind))) ok(k in MINI_TINT, `part kind '${k}' has no minimap colour`)
const city = miniLayers(c, 0)
// the floor goes first, the 20 pads are there in their chamber's colour, the stairs up are there
ok(city[0].kind === 'floor', 'the City picture does not start with its floor')
const pads = city.filter(r => r.kind === 'pad')
ok(pads.length === c.pads.length && pads.every(r => r.col === MINI_PAD[r.chamber]), `pads: ${pads.length} drawn of ${c.pads.length}, chamber colours`)
const upCity = c.stairs.filter(s => s.level === 0)
ok(upCity.length > 0 && upCity.every(s => city.some(r => (r.kind === 'stair' || r.kind === 'landing') && r.x0 >= s.x0 - 0.01 && r.x1 <= s.x1 + 0.01 && r.z0 >= s.z0 - 0.01 && r.z1 <= s.z1 + 0.01)), "a City stair up is missing from the City's map")
ok(city.filter(r => r.kind === 'stair').every(r => r.col === MINI_TINT.stair) && MINI_TINT.stair !== MINI_TINT.floor, 'the way up does not stand out from the floor')
// no other floor shows through: the Dawn's map has no City pad, the City's no Throne
ok(!miniLayers(c, 1).some(r => r.kind === 'pad'), "the Dawn's map shows the City's pads")
ok(!city.some(r => r.kind === 'throne' || r.kind === 'vaultdoor'), "the City's map shows the Throne / Vault")
ok(miniLayers(c, 2).some(r => r.kind === 'throne'), "the Throne's map has no throne")
ok(miniLayers(c, 3).some(r => r.kind === 'vaultdoor'), "the Vault's map has no wooden door")
// the cover + props (s10) are on the map they stand on
ok(city.some(r => r.kind === 'crate' || r.kind === 'vat' || r.kind === 'stall'), "the City's props are not on its map")

// ── the frame + the crop ──
const fr = miniFrame(c)
ok(fr.x0 === c.cx - c.half && fr.z0 === c.cz - c.half && fr.px === 2 * c.half * CRU_PX_M, `frame ${JSON.stringify(fr)}`)
const S = 240
{ const a = miniAt(S, c.cx, c.cz, c.cx, c.cz); ok(a.px === S / 2 && a.py === S / 2 && a.inside, 'the keeper is not in the middle') }
{ const a = miniAt(S, c.cx, c.cz, c.cx, c.cz - CRU_REACH / 2); ok(a.px === S / 2 && a.py === S / 4 && a.inside, `north is not up: ${JSON.stringify(a)}`) }
{ const a = miniAt(S, c.cx, c.cz, c.cx + CRU_REACH / 2, c.cz); ok(a.px === 3 * S / 4, `east is not right: ${JSON.stringify(a)}`) }
{ const a = miniAt(S, c.cx, c.cz, c.cx + CRU_REACH * 1.5, c.cz); ok(!a.inside, 'a point past the reach is inside the crop') }

// ── my squad, nobody else ──
const body = (id: string, squad: number, level: number, extra: Partial<{ down: boolean }> = {}) => ({ id, squad, x: c.cx + 100, y: F[level].y, z: c.cz + 100, ...extra })
const bodies = [body('me', 1, 0), body('m1', 1, 0), body('m2', 1, 1), body('m3', 1, 0, { down: true }), body('f1', 0, 0), body('f2', 2, 0), body('f3', 3, 1)]
const ms = miniMates({ id: 'me', squad: 1 }, bodies, F, 0)
ok(ms.map(m => m.id).join() === 'm1,m2', `mates: ${ms.map(m => m.id).join()} (want m1,m2: alive, mine, not me)`)
ok(ms.find(m => m.id === 'm1')?.here === true && ms.find(m => m.id === 'm2')?.here === false, 'a mate on another floor is marked here (or one on mine is not)')
ok(!ms.some(m => m.id.startsWith('f')), 'another squad is on my map (the map is not a radar)')
ok(miniMates(null, bodies, F, 0).length === 0, 'no squad (no match) still draws mates')

// ── the zone rule + the page ──
ok(minimapOf('crucible') === 'crucible' && minimapOf('wilds') === 'ather', 'the Crucible does not get its own map (or the Wilds lost theirs)')
const VIEW = readFileSync(new URL('./crucible-minimap-view.tsx', import.meta.url), 'utf8')
ok(/data-map="crucible"/.test(VIEW) && !/data-map="mini"/.test(VIEW), 'the Crucible map is tagged as the Ather minimap')
ok(/miniLayers\(/.test(VIEW) && /miniMates\(/.test(VIEW) && /miniLevel\(/.test(VIEW), 'the view does not draw from the rules')
ok(!/fillText\(/.test(VIEW), 'the Crucible map writes words (lark owns every word)')

console.log(`${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
