// M518 + M519: the fight cue holds a LONG solo champion fight to its end; the boss / shop / Crucible loops are mapped.
// Run: npx tsx src/app/shimmer/open/shared/music-scene.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import { fightOn, bossOn, musicPlaceOf, type FightSim } from './music-scene'
import { MusicPlan, BOSS_SLOT, COMBAT_HOLD_S, type MusicOp } from './audio-engine'
import { slotPlaylist } from './music'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m) } }

// ── 1. the cause: a champion is not a Hollow. The page's OLD rule saw a fight only while a Hollow was out of 'wander' ──
const oldRule = (c: FightSim) => c.hollows.some(h => h.state !== 'wander')
const solo: FightSim = { hollows: [], champ: { state: 'act' } }
ok(!oldRule(solo), 'cause: a solo champion with no crawler chasing read as NO fight under the old rule (the cue faded midway)')
ok(fightOn(solo) && bossOn(solo), 'a champion up is a fight, and the boss fight')
for (const st of ['rise', 'idle', 'windup', 'act', 'recover', 'submerge']) ok(bossOn({ hollows: [], champ: { state: st } }), `champion ${st}: still the fight`)
ok(!bossOn({ hollows: [], champ: { state: 'home' } }) && !fightOn({ hollows: [{ state: 'wander' }], champ: { state: 'home' } }), 'a champion walking home (leashed) ends it')
ok(bossOn({ hollows: [], champs: [{ state: 'idle' }] }) && !fightOn(null) && !fightOn({ hollows: [] }), 'champs[] count; no sim / no mobs = no fight')
ok(fightOn({ hollows: [{ state: 'wander' }, { state: 'chase' }] }) && !bossOn({ hollows: [{ state: 'chase' }] }), 'a Hollow chasing is a fight, not a boss')

// ── 2. a LONG solo champion fight through the plan: 10 min (> any track: boss-A is 98 s), crawlers come and go, bars break
//       (submerge / rise), the keeper strafes across biome borders (one with no combat track). ONE cue start, no stop till it falls ──
const SRC: Record<string, string> = { [BOSS_SLOT]: 'boss-1.ogg', 'music-wilds-woods-day': 'wd.ogg', 'music-wilds-woods-combat': 'wc.ogg', 'music-wilds-water-day': 'td.ogg', 'music-wilds-water-combat': 'tc.ogg', 'music-wilds-shore-day': 'sd.ogg', 'music-shop': 'shop-1.ogg', 'music-crucible': 'cru-1.ogg' }
function longFight(src: (s: string) => string | null, withBoss: boolean) {
  const plan = new MusicPlan(src, () => 0.5), combatOps: Array<MusicOp & { t: number }> = []
  const biomes = ['woods', 'shore', 'water', 'woods']
  let downAt = 0
  for (let t = 0; t <= 600; t += 0.25) {
    const cyc = t % 90   // each bar: crawlers chase 0-20 s, then the champion alone; it sinks at 80-84 s (submerge) and rises
    const champ = t < 590 ? { state: cyc >= 80 && cyc < 84 ? 'submerge' : cyc >= 84 ? 'rise' : 'act' } : undefined
    const sim: FightSim = { hollows: cyc < 20 ? [{ state: 'chase' }, { state: 'chase' }] : cyc < 25 ? [{ state: 'wander' }] : [], champ }
    if (!champ && !downAt) downAt = t
    const place = `wilds-${biomes[Math.floor(t / 37) % biomes.length]}`
    for (const o of plan.update(t, { place, night: false, combat: withBoss ? fightOn(sim) : oldRule(sim) || !!champ, boss: withBoss && bossOn(sim) })) if (o.layer === 'combat') combatOps.push({ ...o, t })
  }
  return { combatOps, downAt }
}
{
  const { combatOps, downAt } = longFight(s => SRC[s] ?? null, true)
  const starts = combatOps.filter(o => o.op === 'start'), stops = combatOps.filter(o => o.op === 'stop')
  ok(starts.length === 1 && starts[0].slot === BOSS_SLOT && (starts[0] as { loop: boolean }).loop, `long champion fight: ONE boss cue start, looped (${starts.map(o => o.slot + '@' + o.t).join()})`)
  ok(stops.length === 1 && stops[0].slot === BOSS_SLOT && stops[0].t >= downAt - 0.25 + COMBAT_HOLD_S - 1e-9 && stops[0].t <= downAt + COMBAT_HOLD_S, `the cue holds 590 s to the fall and fades ${COMBAT_HOLD_S} s after it (stops ${stops.map(o => o.t).join()}, down ${downAt})`)
}
{ // no boss track sourced: the area combat layer still holds the whole fight across the borders (shore has none: no drop)
  const { combatOps } = longFight(s => (s === BOSS_SLOT ? null : SRC[s] ?? null), true)
  const starts = combatOps.filter(o => o.op === 'start'), stops = combatOps.filter(o => o.op === 'stop')
  ok(starts.length === 1 && starts[0].slot === 'music-wilds-woods-combat' && stops.length === 1 && stops[0].t > 590, `no boss cue: the woods fight layer holds across 3 borders to the end (${combatOps.map(o => o.op + ':' + o.slot + '@' + o.t).join()})`)
}
{ // a Hollow fight: the cue rises to the boss cue when a champion joins, and a 1 s blind flicker to 'wander' never drops it
  const plan = new MusicPlan(s => SRC[s] ?? null), at = (t: number, combat: boolean, boss = false) => plan.update(t, { place: 'wilds-woods', night: false, combat, boss })
  at(0, false); const a = at(1, true)
  ok(a.length === 1 && a[0].op === 'start' && a[0].slot === 'music-wilds-woods-combat', 'Hollows: the woods fight layer')
  ok(at(1.25, false).length === 0 && at(1 + COMBAT_HOLD_S - 0.5, false).length === 0 && at(1 + COMBAT_HOLD_S - 0.25, true).length === 0, 'a flicker shorter than the hold: no op')
  const b = at(5, true, true)
  ok(b.length === 2 && b[0].op === 'stop' && b[1].op === 'start' && b[1].slot === BOSS_SLOT, 'a champion joins: the boss cue takes over')
}

// ── 3. M519: the loop places + the place rule ──
{
  const plan = new MusicPlan(s => SRC[s] ?? null)
  const o = plan.update(0, { place: 'shop', night: true, combat: false })
  ok(o.length === 1 && o[0].op === 'start' && o[0].slot === 'music-shop' && (o[0] as { loop: boolean }).loop, 'a shop: ONE slot music-shop (no day/night), looped')
  const c = plan.update(1, { place: 'crucible', night: false, combat: false })
  ok(c.length === 2 && c[1].op === 'start' && c[1].slot === 'music-crucible' && (c[1] as { loop: boolean }).loop, 'the Crucible: music-crucible, looped')
  const g = plan.update(2, { place: 'wilds-woods', night: false, combat: false })
  ok(g[1]?.op === 'start' && !(g[1] as { loop: boolean }).loop, 'an area track still plays once (then rests)')
  plan.ended(3, 'music-wilds-woods-day')
  ok(plan.phase === 'resting' && plan.update(4, { place: 'wilds-water', night: false, combat: false }).length === 0, 'resting: no area track')
  const r = plan.update(5, { place: 'shop', night: false, combat: false })
  ok(r.length === 1 && r[0].op === 'start' && r[0].slot === 'music-shop', 'a shop opened in a rest: its loop starts anyway')
}
const P = { zone: 'wilds' as const, sorbz: null, shop: false, crucible: false, settlement: false, biome: 'woods' }
ok(musicPlaceOf(P) === 'wilds-woods' && musicPlaceOf({ ...P, settlement: true }) === 'settlements' && musicPlaceOf({ ...P, crucible: true, settlement: true }) === 'crucible', 'place: biome / settlement / the Crucible over both')
ok(musicPlaceOf({ ...P, shop: true }) === 'shop' && musicPlaceOf({ ...P, zone: 'plot', biome: null }) === 'garden' && musicPlaceOf({ ...P, zone: 'glade', biome: null }) === 'settlements' && musicPlaceOf({ ...P, zone: 'plot', sorbz: 'sorbz-x' }) === 'sorbz-x', 'place: shop / garden / glade / a Sorbz')

// ── 4. the shipped registry: the five Foxglove loops are yay rows on the right slots ──
const rows = JSON.parse(readFileSync(join(process.cwd(), 'src/app/shimmer/open/shared/sounds.json'), 'utf8'))
const want: Record<string, string> = { [BOSS_SLOT]: '/open/music/boss-combat-1.ogg,/open/music/boss-combat-2.ogg', 'music-shop': '/open/music/shop-1.ogg,/open/music/shop-2.ogg', 'music-crucible': '/open/music/crucible-1.ogg' }
for (const [slot, files] of Object.entries(want)) ok(slotPlaylist(rows, slot).join() === files, `${slot} plays ${slotPlaylist(rows, slot).join()}`)
ok(rows.filter((r: { id: string; status: string }) => /^music-(boss-combat|shop|crucible)-\d$/.test(r.id)).every((r: { status: string }) => r.status === 'yay'), 'all five ship yay (Alex picked them by ear)')

console.log(`music-scene: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
