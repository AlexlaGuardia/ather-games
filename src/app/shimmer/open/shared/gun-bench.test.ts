// M150 s5: the bench's gameplay dials + bench-only guns (gun-bench.ts) and the two LIVE balance calls (gunplay / combat).
// Run: npx tsx src/app/shimmer/open/shared/gun-bench.test.ts
import { BENCH_GUNS, BENCH_ONLY_GUNS, GRINDER_GUN, STAT_DIALS, benchGun, cleanStats, heldDps, statsOf, loadStats, saveStats, GUN_STATS_KEY } from './gun-bench'
import { RANGE_GUNS, BACKBONE_DAMAGE, BACKBONE_ROW_DAMAGE, HEAD_MULT, headOf, firedGun, M265_STATS } from './gunplay'
import { WEAPONS } from '../../engine/weapons'
import { HEAD_Y, BODY_Y, SHAMBLER, newCombat, spawnHollow, stepCombat, fire, type Terrain } from '../ather/combat'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const gun = (id: string) => RANGE_GUNS.find(g => g.id === id)!

// ── (4) LIVE (M245 replaced M150 s5's calls): the re-numbered body damage, head = body x HEAD_MULT, NO headKill rule ──
const lanceEngine = WEAPONS.find(w => w.id === 'lance')!
// M265 (meaning MOVED): a gun's damage is checked AS FIRED (firedGun: its row on its baked rhythm), Alex's bench: Lance 98.1, Charred 68.5
const fired = (id: string) => firedGun(BENCH_GUNS.find(g => g.id === id)!)
ok(Math.abs(fired('lance').damage - 98.1) < 1e-9 && Math.abs(fired('charred-rifle').damage - 68.5) < 1e-9, `M265 body as fired: Lance ${fired('lance').damage} (98.1, was 108), Charred ${fired('charred-rifle').damage} (68.5, was 77)`)
ok(lanceEngine.damage === 22, 'engine/weapons.ts (play3d) keeps its Lance 22: M245 applies over it, in the open world only')
ok(!RANGE_GUNS.some(g => 'headKill' in g), 'M245: no gun carries the M150 s5 headKill rule any more')
// M265: AS FIRED; a head Alex set (Lance 209.9, Charred 133.7) is his word over the table; a rhythm-scaled row keeps head / body exact
for (const g of BENCH_GUNS.map(firedGun)) ok(M265_STATS[g.id]?.crit !== undefined || (Math.abs(g.crit - g.damage * HEAD_MULT[g.id]) <= 0.05 + 1e-9 && (g.id === 'backbone' || Math.abs(g.crit - headOf(g.id, g.damage)) < 1e-9 || Math.abs(g.crit / g.damage - HEAD_MULT[g.id]) < 1e-9)), `${g.id}: head ${g.crit} = body ${g.damage} x HEAD_MULT ${HEAD_MULT[g.id]}`)

const flat: Terrain = { heightAt: () => 0, walkable: () => true }
/** one aimed (ADS) round from `id` at a still shambler 10 m off, at the head or the body: [hp before, hp after, killed] */
function oneShot(id: string, at: 'head' | 'body', hp = SHAMBLER.hp) {
  const c = newCombat(7, id); c.hollows.length = 0; c.gun = firedGun(c.gun as never)   // M265: the gun as everyone fires it (combat-layer arms the dialled gun)
  const h = spawnHollow(c, flat, 0, 0, 'shambler'); Object.assign(h, { state: 'recover', t: 99, hp, maxHp: hp })
  const y = (at === 'head' ? HEAD_Y : BODY_Y) + 0.08   // fire() lets the round go 8 cm under the eye
  ok(fire(c, { x: 0, y, z: 10 }, { x: 0, y: 0, z: -1 }, true), `${id}: fires`)
  let killed = false
  for (let i = 0; i < 30 && c.rounds.length; i++) { stepCombat(c, flat, { x: 60, y: 0, z: 60 }, 1 / 60); if (c.events.some(e => e.kind === 'hit' && e.killed)) killed = true }
  return { after: h.hp, killed, hit: h.hp < hp }
}
ok(SHAMBLER.hp === 150, `a fresh shambler is 150 hp (${SHAMBLER.hp})`)
{ const r = oneShot('lance', 'head'); ok(r.killed && r.after <= 0, `Lance HEADSHOT (M265: 209.9) drops a 150 shambler in one only because 209.9 > 150 (hp after ${r.after})`) }
{ const r = oneShot('lance', 'head', 240); ok(r.hit && !r.killed && Math.abs(r.after - (240 - 209.9)) < 1e-9, `a bigger body (a merged one, 240) takes the 209.9 and lives: hp after ${r.after} (the insta-kill rule is gone)`) }
{ const r = oneShot('lance', 'body'); ok(r.hit && !r.killed && Math.abs(r.after - (SHAMBLER.hp - 98.1)) < 1e-9, `Lance BODY shot = 98.1 (M265, was 108) (hp ${SHAMBLER.hp} -> ${r.after})`) }
{ const r = oneShot('backbone', 'head'); ok(r.hit && !r.killed && Math.abs(r.after - (SHAMBLER.hp - headOf('backbone', 22.1))) < 1e-6, `M150 s6 (Alex's stats 11-29, re-pinned): Backbone headshot as fired = 22.1 x 1.5 (row ${BACKBONE_ROW_DAMAGE}) (hp after ${r.after}; in hand, on the baked rhythm: m245-damage.test)`) }
{ const r = oneShot('charred-rifle', 'body'); ok(r.hit && Math.abs(r.after - (SHAMBLER.hp - 68.5)) < 1e-9, `Charred Rifle body shot = 68.5 (M265, was 77) (hp after ${r.after})`) }

// ── (3) the M9 Grinder: bench only, full auto, slower than the Backbone, more a round, DPS inside the band ──
ok(!RANGE_GUNS.some(g => g.id === 'grinder') && BENCH_GUNS.some(g => g.id === 'grinder') && BENCH_ONLY_GUNS.has('grinder'), 'Grinder: on the bench, not on the range (no player holds it)')
ok(GRINDER_GUN.auto && GRINDER_GUN.burst === 1 && GRINDER_GUN.slot === 'LONGBARREL' && GRINDER_GUN.name === 'M9 GRINDER', 'Grinder: a full-auto LONGBARREL, canon name')
// M265 (meaning MOVED): Alex's bench fires it every 0.32 s (was 0.18-0.22) at 30.5 a round
const gr = firedGun(GRINDER_GUN)
ok(Math.abs(gr.fireCd - 0.32) < 1e-9 && Math.abs(gr.damage - 30.5) < 1e-9 && gr.projSpeed === 105, `Grinder: 0.32 s a round, 30.5, round speed 105 (${gr.fireCd}, ${gr.damage}, ${gr.projSpeed})`)
const bb = gun('backbone')
ok(gr.fireCd > firedGun(bb).burstGap && gr.damage > BACKBONE_DAMAGE * 1.2, 'Grinder: slower than the Backbone fires inside a burst, more per bullet')
const band = RANGE_GUNS.map(heldDps), lo = Math.min(...band), hi = Math.max(...band), gd = heldDps(GRINDER_GUN)
ok(gd >= lo && gd <= hi, `Grinder DPS held ${gd.toFixed(1)} inside the range's band ${lo.toFixed(1)}..${hi.toFixed(1)}`)
// M265 (Alex 11-28 17:0x): the band is damage PER CLIP as fired (was DPS held, where the 4-round Backbone burst out-paces it)
const perClip = (g: typeof gr) => g.damage * g.pellets * g.clip, fb = firedGun(bb)
ok(perClip(gr) > perClip(fb), `Grinder out-damages the Backbone per clip as fired (${perClip(gr).toFixed(0)} vs ${perClip(fb).toFixed(0)})`)
ok(BENCH_GUNS.some(g => g.id === 'twins' && g.pellets > 1), 'the Twins are on the bench (their sim row)')

// ── (1) the gameplay dials ──
ok(benchGun(bb, null) === bb && benchGun(bb, {}) === bb, 'untouched: the same gun object back')
{ const g = benchGun(bb, { damage: 20, crit: 31 }); ok(g.damage === 20 && g.crit === 31 && g.fireCd === bb.fireCd && bb.damage === BACKBONE_ROW_DAMAGE, 'damage / crit move alone, the row is untouched') }
{ const g = benchGun(bb, { projSpeed: 164 }); ok(g.projSpeed === 164 && Math.abs(g.projSpeed * g.projLife - bb.projSpeed * bb.projLife) < 1e-9, 'round speed keeps the reach') }
ok(benchGun(bb, { pellets: 9 }) === bb, 'a dial a gun does not have (pellets on the Backbone) does nothing')
ok(benchGun(gun('roar'), { pellets: 12 }).pellets === 12 && benchGun(gun('charred-rifle'), { charge: 0.6 }).charge === 0.6, 'pellets on the Roar, charge on the Charred Rifle')
ok(benchGun(bb, { burst: 4 }).burst === 4, 'rounds a burst on a burst gun')
ok(cleanStats({ damage: 999, clip: -4, nope: 3, crit: 'x' } as never).damage === STAT_DIALS.find(d => d.k === 'damage')!.max && cleanStats({ clip: -4 }).clip === 1 && !('crit' in cleanStats({ crit: 'x' } as never)), 'cleanStats clamps, drops junk')
for (const g of BENCH_GUNS) for (const d of STAT_DIALS) if (!d.only || d.only(g)) { const v = statsOf(g)[d.k]; ok(v >= d.min && v <= d.max, `${g.id}: ${d.k} ${v} sits inside its dial ${d.min}..${d.max}`) }

// saved per gun (a fake localStorage)
{ const mem: Record<string, string> = {}
  ;(globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v }, removeItem: (k: string) => { delete mem[k] } } as Storage
  saveStats('lance', { damage: 30 }); saveStats('grinder', { clip: 50 })
  ok(loadStats().lance?.damage === 30 && loadStats().grinder?.clip === 50 && JSON.parse(mem[GUN_STATS_KEY]).lance.damage === 30, 'saved per gun under open:gun-stats.v1')
  saveStats('lance', null); ok(!loadStats().lance && loadStats().grinder?.clip === 50, 'reset forgets one gun')
  mem[GUN_STATS_KEY] = '{bad'; ok(Object.keys(loadStats()).length === 0, 'a broken save loads empty') }

console.log(`gun-bench: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
