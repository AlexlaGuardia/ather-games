// BETA M493 s5: PvP damage inside the Crucible only, by numbers. Run: npx tsx src/app/shimmer/open/ather/crucible-pvp.test.ts
import { readFileSync } from 'node:fs'
import { buildCrucible, walkGrid, climbRoute, CRUCIBLE_SEED, type WalkGrid } from './crucible-map'
import { seatMatch, stepSquads, huntTarget, type CrucibleBot } from './crucible-squads'
import { newArena, hurtBot, hurtBody, canHurt, arenaRound, arenaBolt, keeperAt, stepArena, shotTarget, takeKeeperBlows, levelAt, lootHeal,
  setArena, activeArena, BODY_HP, BODY_SKIN, BOT_GUN, BOT_DMG, MEND_R, MEND_DELAY, type Arena } from './crucible-pvp'
import { newCombat, fire, stepCombat, hurtKeeper, KEEPER_HP } from './combat'
import { MANA_SKIN_DR } from '../shared/mana-skin-rule'
import { M245_HOLLOW_SCALE } from '../shared/gunplay'
import { FLAT } from './wilds-sim'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e
const AT = { x: -300, z: 300, y: 140 }
const c = buildCrucible(CRUCIBLE_SEED, AT)
const grids: WalkGrid[] = [0, 1, 2, 3].map(l => walkGrid(c, l))
const climb = (pad: number) => climbRoute(c, grids, c.pads[pad])
const fresh = () => {
  const m = seatMatch(c, grids, climb, 4, [{ id: 'keeper', name: 'Keeper' }], 0)
  const a = newArena(m, c.floors)
  const me = a.me!
  const foe = m.bots.find(b => b.bot && b.squad !== me.squad)!
  const mate = m.bots.find(b => b.bot && b.squad === me.squad)!
  for (const b of m.bots) if (b.bot) { b.mode = 'wait'; b.wait = 1e9 }   // everyone stands still unless a test walks them
  return { m, a, me, foe, mate }
}
const put = (b: CrucibleBot, x: number, y: number, z: number, level = 0) => { b.x = x; b.y = y; b.z = z; b.level = level }
const hp = (a: Arena, b: CrucibleBot) => a.vit.get(b.id)!.hp
const sk = (a: Arena, b: CrucibleBot) => a.vit.get(b.id)!.skin

// ── the gate: who may hurt whom ──
{
  const { a, me, foe, mate } = fresh()
  ok(canHurt(me, foe) && canHurt(foe, me), 'keeper and a bot of another squad can hurt each other')
  ok(!canHurt(me, mate) && !canHurt(mate, me), 'no friendly fire: the keeper\'s own squad is safe (Alex 12-05)')
  ok(!hurtBot(a, me, mate, 10, { kind: 'gun', id: 'repeater' }) && hp(a, mate) === BODY_HP && sk(a, mate) === BODY_SKIN, 'a blow on a squad-mate does nothing')
  ok(!hurtBody(a, mate, me, 10, { kind: 'gun', id: 'repeater' }) && a.keeperBlows.length === 0, 'a squad-mate cannot queue a blow on the keeper')
  ok(a.vit.size === 15 && !a.vit.has('keeper'), 'vitals for the 15 bots, the keeper\'s are combat\'s own')
}

// ── the mana skin rule (40%) on a bot: a manalic blow is cut while the skin holds, full once stripped; a Hollow's (no src) is never cut ──
{
  const { a, me, foe } = fresh()
  const h = hurtBot(a, me, foe, 10, { kind: 'gun', id: 'repeater' })!
  ok(near(h.cost, 10 * (1 - MANA_SKIN_DR)) && near(sk(a, foe), BODY_SKIN - 6) && hp(a, foe) === BODY_HP, `skin holds: a 10 gun blow costs 6 and the skin takes it (cost ${h.cost}, skin ${sk(a, foe)})`)
  hurtBot(a, me, foe, 10, { kind: 'cast', id: 'meltbore' })
  ok(near(sk(a, foe), BODY_SKIN - 12), 'a cast (mana ability) is cut 40% too')
  a.vit.get(foe.id)!.skin = 0
  hurtBot(a, me, foe, 10, { kind: 'gun', id: 'repeater' })
  ok(near(hp(a, foe), BODY_HP - 10), `stripped skin = full damage (hp ${hp(a, foe)})`)
  const v = a.vit.get(foe.id)!; v.skin = 5; v.hp = BODY_HP
  hurtBot(a, me, foe, 20, { kind: 'gun', id: 'repeater' })
  ok(near(v.skin, 0) && near(v.hp, BODY_HP - (20 * 0.6 - 5)), `a blow past the skin: cut 40% (12), skin takes 5, health 7 (hp ${v.hp})`)
  // the keeper's side: a bot's shot through combat.ts hurtKeeper, skin holding = 40% off
  const k = newCombat(1); k.skin = { cur: 50 }
  hurtKeeper(k, BOT_DMG, { kind: 'gun', id: BOT_GUN })
  ok(near(k.skin.cur, 50 - Math.max(1, Math.round(BOT_DMG)) * 0.6) && k.keeper.hp === KEEPER_HP, `a bot's shot on a skinned keeper: 40% off, skin takes it (skin ${k.skin.cur})`)
  ok(MANA_SKIN_DR === 0.4, 'the skin rule is still 40%')
}

// ── death and drop out ──
{
  const { m, a, me, foe } = fresh()
  put(foe, me.x + 8, me.y, me.z)
  let n = 0
  while (!foe.down && n < 100) { hurtBot(a, me, foe, 25, { kind: 'gun', id: 'repeater' }); n++ }
  ok(foe.down === true && hp(a, foe) === 0 && a.kills === 1, `a bot taken to 0 goes down (${n} blows)`)
  ok(!hurtBot(a, me, foe, 25, { kind: 'gun', id: 'repeater' }) && a.kills === 1, 'a down bot takes no more blows, dies once')
  foe.mode = 'roam'; foe.leg = [{ x: foe.x + 20, y: foe.y, z: foe.z }]; foe.li = 0
  const x0 = foe.x; stepSquads(m, 1)
  ok(foe.x === x0, 'a down bot is never stepped (it dropped out)')
  ok(huntTarget(me, m.bots) !== foe && shotTarget(a, me) !== foe, 'a down bot is nobody\'s hunt or shot')
  ok(!canHurt(me, foe), 'nor can it be hurt')
}

// ── rounds: my fight's round reaches a bot only through the arena hook (the Crucible); no hook (the Wilds) = nothing is hit ──
const shootAt = (withPvp: boolean) => {
  const { a, me, foe } = fresh()
  put(me, c.cx, c.y, c.cz); put(foe, c.cx + 12, c.y, c.cz)
  const k = newCombat(7, 'repeater')
  if (withPvp) k.pvp = { round: (ax, ay, az, bx, by, bz, d, cr, g) => arenaRound(a, ax, ay, az, bx, by, bz, d, cr, g), bolt: (ax, ay, az, bx, by, bz, d, mv) => arenaBolt(a, ax, ay, az, bx, by, bz, d, mv) }
  const feet = { x: me.x, y: me.y, z: me.z }
  ok(fire(k, { x: me.x, y: me.y + 1.03, z: me.z }, { x: 1, y: 0, z: 0 }, true), 'fired')   // aim = a direction, along +x at the chest
  for (let i = 0; i < 20; i++) stepCombat(k, FLAT, feet, 1 / 30)
  return { a, foe, k }
}
{
  const on = shootAt(true), off = shootAt(false)
  const v = on.a.vit.get(on.foe.id)!, dealt = BODY_SKIN - v.skin + BODY_HP - v.hp
  ok(dealt > 0 && on.k.rounds.length === 0, `Crucible: my round hits the bot (dealt ${dealt.toFixed(2)})`)
  const g = on.k.gun.damage / M245_HOLLOW_SCALE * (1 - MANA_SKIN_DR)
  ok(near(dealt, g, 1e-6), `... at the keeper scale (gun /${M245_HOLLOW_SCALE.toFixed(2)}), cut 40% by its skin: ${g.toFixed(2)}`)
  ok(on.a.log.length === 1 && on.a.log[0].src.kind === 'gun' && on.a.log[0].on === on.foe.id, 'one hit logged, a gun source')
  const w = off.a.vit.get(off.foe.id)!
  ok(w.hp === BODY_HP && w.skin === BODY_SKIN && off.a.hits === 0, 'Wilds (no pvp hook): the same round hurts nobody')
  // bolts
  const { a, me, foe } = fresh(); put(me, c.cx, c.y, c.cz); put(foe, c.cx + 10, c.y, c.cz)
  const t = arenaBolt(a, me.x, me.y + 1, me.z, me.x + 20, me.y + 1, me.z, 12, 'meltbore')
  ok(t !== null && t > 0.4 && t < 0.55 && near(sk(a, foe), BODY_SKIN - 12 * 0.6), `a cast bolt strikes the bot where it stands (t ${t}), cut 40%`)
  ok(arenaBolt(a, me.x, me.y + 1, me.z, me.x - 20, me.y + 1, me.z, 12, 'meltbore') === null, 'a bolt the other way meets nobody')
}

// ── the gate's lifetime: one arena, set and cleared by its owner; combat-layer wires it only while it lives ──
{
  ok(activeArena() === null, 'no arena by default (the Wilds)')
  const { a } = fresh(); setArena(a); ok(activeArena() === a, 'set'); setArena(null); ok(activeArena() === null, 'cleared')
  const src = readFileSync(new URL('./combat-layer.tsx', import.meta.url), 'utf8')
  const i = src.indexOf('const A = activeArena()'), j = src.indexOf('stepBolts(C, T, dt)')
  ok(i > 0 && j > i, 'combat-layer reads the arena before the bolts and rounds step')
  const blk = src.slice(i, j)
  ok(/if \(A\) \{[\s\S]*C\.pvp \?\?=[\s\S]*C\.noRegen = true[\s\S]*\} else if \(C\.pvp \|\| C\.noRegen\) \{ C\.pvp = undefined; C\.noRegen = false \}/.test(blk), 'pvp + noRegen set only with an arena, cleared without one')
  ok((src.match(/C\.pvp\s*(\?\?|)=/g) ?? []).length === 2, 'combat-layer sets C.pvp in exactly those two places')
  const view = readFileSync(new URL('./crucible-view.tsx', import.meta.url), 'utf8')
  ok(/setArena\(arena\); return \(\) => \{ if \(activeArena\(\) === arena\) setArena\(null\) \}/.test(view), 'the squads view sets the arena and clears it on unmount')
}

// ── no passive heal in the Crucible (Alex 12-08) ──
{
  const { m, a, me, foe } = fresh()
  put(foe, me.x + 200, me.y, me.z + 200)   // alone, far from every body
  const v = a.vit.get(foe.id)!; v.skin = 0; v.hp = 40
  // let it climb: its squad's route, many minutes of game time
  foe.mode = 'climb'
  for (let t = 0; t < 600; t += 0.1) { stepSquads(m, 0.1); stepArena(a, 0.1); if (foe.climbed > 0) break }
  for (let t = 0; t < 60; t += 0.1) { stepSquads(m, 0.1) }
  ok(v.hp <= 40 && v.skin === 0, `a lone hurt bot climbing gets nothing back (hp ${v.hp.toFixed(1)}, climbed ${foe.climbed})`)
  // the keeper: combat's regen is off under noRegen, on without it
  const k = newCombat(3); k.keeper.hp = 50; k.keeper.sinceHurt = 99; k.noRegen = true
  for (let i = 0; i < 300; i++) stepCombat(k, FLAT, { x: 0, y: 0, z: 0 }, 0.1)
  ok(k.keeper.hp === 50, `keeper in the Crucible: no regen (hp ${k.keeper.hp})`)
  const w = newCombat(3); w.keeper.hp = 50; w.keeper.sinceHurt = 99
  for (let i = 0; i < 300; i++) stepCombat(w, FLAT, { x: 0, y: 0, z: 0 }, 0.1)
  ok(w.keeper.hp > 50, `keeper outside it regens as before (hp ${w.keeper.hp.toFixed(1)})`)
  // loot (the stub hook) is the one other heal
  lootHeal(a, foe, 10); ok(near(v.hp, Math.min(BODY_HP, 50)) || v.hp > 40, 'lootHeal heals (the loot slice\'s hook)')
}

// ── squad-mates mend each other ──
{
  const { a, m, me } = fresh()
  const sq = m.bots.filter(b => b.bot && b.squad !== me.squad && b.squad === m.bots.find(o => o.bot && o.squad !== me.squad)!.squad)
  const [h, mate] = sq
  put(h, c.cx, c.y, c.cz); put(mate, c.cx + MEND_R - 0.5, c.y, c.cz)
  for (const b of m.bots) if (b !== h && b !== mate) put(b, b.x + 500, b.y, b.z)   // nobody else near
  const v = a.vit.get(h.id)!; v.hp = 50; v.sinceHurt = 0
  stepArena(a, MEND_DELAY - 0.5)
  ok(v.hp === 50, 'not mended while freshly hurt')
  for (let i = 0; i < 20; i++) stepArena(a, 0.1)
  ok(v.hp > 50, `a squad-mate within ${MEND_R} m mends it (hp ${v.hp.toFixed(1)})`)
  const hp1 = v.hp; put(mate, c.cx + MEND_R + 3, c.y, c.cz)
  for (let i = 0; i < 20; i++) stepArena(a, 0.1)
  ok(v.hp === hp1, 'a mate out of reach mends nothing')
  // the keeper is mended by a squad-mate bot too (queued for combat)
  const { a: a2, m: m2, me: me2, mate: mt2 } = fresh()
  for (const b of m2.bots) if (b.bot) put(b, b.x + 500, b.y, b.z)
  put(me2, c.cx, c.y, c.cz); put(mt2, c.cx + 2, c.y, c.cz)
  keeperAt(a2, { x: c.cx, y: c.y, z: c.cz }, { hp: 60, maxHp: 100, sinceHurt: 10 })
  stepArena(a2, 1)
  ok(a2.keeperMend > 0, 'a squad-mate bot mends the keeper')
}

// ── bots shoot back: a foe in range fires its gun at the keeper (queued for hurtKeeper) and at other squads' bots ──
{
  const { a, me, foe } = fresh()
  put(me, c.cx, c.y, c.cz); put(foe, c.cx + 10, c.y, c.cz)
  for (const b of a.m.bots) if (b.bot && b !== foe) put(b, b.x + 500, b.y, b.z)
  keeperAt(a, { x: me.x, y: me.y, z: me.z }, { hp: 100, maxHp: 100, sinceHurt: 99 })
  for (let i = 0; i < 100; i++) stepArena(a, 0.1)
  const blows = takeKeeperBlows(a)
  ok(a.shots >= 8 && blows.length >= 4, `the foe fires at the keeper (${a.shots} shots, ${blows.length} landed)`)
  ok(blows.every(b => b.src.kind === 'gun' && b.src.id === BOT_GUN && b.raw === BOT_DMG && b.by === foe.id), 'each a gun blow from that bot')
  const k = newCombat(5); for (const b of blows) hurtKeeper(k, b.raw, b.src)
  ok(k.keeper.hp < KEEPER_HP, `through hurtKeeper the keeper loses hp (${k.keeper.hp})`)
  // other floor = no shot
  const { a: a3, me: me3, foe: f3 } = fresh()
  put(me3, c.cx, c.y, c.cz, 0); put(f3, c.cx + 10, c.floors[1].y, c.cz, 1)
  for (const b of a3.m.bots) if (b.bot && b !== f3) put(b, b.x + 500, b.y, b.z)
  keeperAt(a3, { x: me3.x, y: me3.y, z: me3.z }, { hp: 100, maxHp: 100, sinceHurt: 99 })
  for (let i = 0; i < 50; i++) stepArena(a3, 0.1)
  ok(a3.shots === 0, 'a foe on another floor does not shoot')
  ok(levelAt(c.floors, c.y) === 0 && levelAt(c.floors, c.floors[1].y + 0.1) === 1 && levelAt(c.floors, c.floors[2].y) === 2, 'the keeper\'s floor read from its y')
  // bot vs bot
  const { a: a4, m: m4, me: me4 } = fresh()
  const [x1, x2] = [m4.bots.find(b => b.bot && b.squad === 1)!, m4.bots.find(b => b.bot && b.squad === 2)!]
  for (const b of m4.bots) if (b.bot) put(b, b.x + 500, b.y, b.z)
  put(me4, c.cx - 300, c.y, c.cz); put(x1, c.cx, c.y, c.cz); put(x2, c.cx + 8, c.y, c.cz)
  for (let i = 0; i < 200 && !x1.down && !x2.down; i++) stepArena(a4, 0.1)
  ok(a4.hits > 0 && (hp(a4, x1) < BODY_HP || sk(a4, x1) < BODY_SKIN) && (hp(a4, x2) < BODY_HP || sk(a4, x2) < BODY_SKIN), 'two bots of other squads fight each other')
}

console.log(`crucible-pvp: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
