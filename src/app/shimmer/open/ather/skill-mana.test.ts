// BETA M353: skills pay. A node's mana drops 0.15% per level of its own skill, capped at level 100 (15% off).
// Run: npx tsx src/app/shimmer/open/ather/skill-mana.test.ts
import { skillManaMult, skillManaCost, skillDial, NODE_SKILL, SKILL_CUT_PER_LEVEL, SKILL_CUT_CAP, manaNeed, TREE_DIAL, CRYSTAL_DIAL, SEEP_DIAL, STONE_DIAL, METAL_DIAL } from './gather-dials'
import { beginWork, stepWork, _resetWork } from './channel'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) < e

// the brief's points: 0 -> base, 50 -> 7.5% off, 100 and 150 -> 15% off
ok(skillManaCost(100, 0) === 100, 'level 0 pays the base')
ok(near(skillManaCost(100, 50), 92.5), `level 50 = 7.5% off (${skillManaCost(100, 50)})`)
ok(near(skillManaCost(100, 100), 85), `level 100 = 15% off (${skillManaCost(100, 100)})`)
ok(near(skillManaCost(100, 150), 85), `level 150 = still 15% off (${skillManaCost(100, 150)})`)
ok(near(skillManaCost(300, 1), 299.55), `level 1 (a fresh keeper) = 0.15% off (${skillManaCost(300, 1)})`)
ok(near(skillManaCost(40, 9999), 34), 'the Mastery tail stays at the cap')
ok(skillManaMult(-5) === 1 && skillManaMult(NaN) === 1, 'a broken level pays the base, never more')
ok(SKILL_CUT_PER_LEVEL === 0.0015 && SKILL_CUT_CAP === 100, 'the dials are Alex\'s (0.15%/level to 100)')
for (let l = 0; l < 160; l++) ok(skillManaMult(l + 1) <= skillManaMult(l), `never dearer a level up (${l})`)

// which skill pays for which node kind
ok(NODE_SKILL.tree === 'forestry' && NODE_SKILL.crystal === 'prospecting', 'trees = Forestry, crystals = Prospecting')

// the dial: every mana figure cut, the drain + reset untouched
const sw = TREE_DIAL.starwillow, sw100 = skillDial(sw, 100)
ok(near(sw100.mana, sw.mana * 0.85) && near(sw100.low[0], sw.low[0] * 0.85) && near(sw100.low[1], sw.low[1] * 0.85), 'own + one-low + two-low mana all 15% off at 100')
ok(sw100.drain === sw.drain && sw100.respawnMs === sw.respawnMs && sw100.need === sw.need, 'drain, reset and need unchanged')
ok(skillDial(sw, 0) === sw, 'level 0 hands the same dial back')
for (const [name, d] of [['goldwood', TREE_DIAL.goldwood], ['tensacia', TREE_DIAL.tensacia], ['raw', CRYSTAL_DIAL[1]], ['ather', CRYSTAL_DIAL[4]], ['seep_l', SEEP_DIAL.seep_l], ['stone', STONE_DIAL], ['metal', METAL_DIAL]] as const)
  for (const rung of [1, 2, 3, 4, 5]) ok(near(manaNeed(skillDial(d, 50), rung), manaNeed(d, rung) * 0.925, 1e-6), `${name} rung ${rung}: 7.5% off at 50`)

// charged where it is spent: channel.ts › stepWork takes the mana off the bar
const g = globalThis as unknown as { localStorage?: Storage }
if (!g.localStorage) { const m = new Map<string, string>(); g.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) }, clear: () => m.clear(), key: () => null, length: 0 } as Storage }
const spentOn = (level: number) => {
  _resetWork()
  const d = skillDial(TREE_DIAL.starwillow, level), w = beginWork('tree', `m353-${level}`, () => ({ drops: [] }), d.respawnMs, 1000), bar = { cur: 1000 }
  let n = 0; while (stepWork(w, d, 1, 0.25, bar, 1000) === 'working' && n++ < 10_000) { /* work it out */ }
  return 1000 - bar.cur
}
const s0 = spentOn(0), s1 = spentOn(1), s100 = spentOn(100)
ok(near(s0, 300, 1e-6), `level 0 spends the one-low 300 (${s0})`)
ok(near(s100, 255, 1e-6), `level 100 spends 255 (${s100})`)
ok(near(s100 / s1, 0.85 / 0.9985, 1e-9), `level 100 vs a fresh keeper: ${(100 * (1 - s100 / s1)).toFixed(3)}% less`)

if (fails.length) { console.error(`FAIL ${fails.length}\n` + fails.slice(0, 20).join('\n')); process.exit(1) }
console.log(`ok ${pass}`)
