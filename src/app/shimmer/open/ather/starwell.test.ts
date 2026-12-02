// M366 s2: THE STARWELL ELIXIR + the Starbloom's seed doors (Magii RULED-AFK athernyx 4d14800). Pins: the regen formula,
// the recipe (3 inputs, the Mana Elixir's station, Alchemy 7), the drink + buff, the ripe Starbloom's seed-back, and the
// wild Starbloom growing ONLY in the deep Wilds (and giving its seed).
// Run: npx tsx src/app/shimmer/open/ather/starwell.test.ts
import { readFileSync, existsSync } from 'fs'
import { ALC_POTIONS, ALC_POTION_ORDER, POTENCY, STARWELL_REGEN, effectOf, levelLock, pickFor, stepMakes, potionId, alcName, chainOf } from './alchemy-set'
import { drink, flowMult, starwellBuff, OPEN_FLOW_MULT, BUFF_NAME, type Buffs } from './alchemy'
import { newFarm, plant, harvest, seedId, cropId, CROPS, GRADES } from './farming'
import { wildSpots, pickSpot, FORAGE_GIVES, STARBLOOM_DEEP_M, isDeepWilds, type IndexTile } from './forage'
import { ARRIVAL } from './relief'
import { itemDef } from '../shared/inventory'

let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9

// ── the formula: regen x(1 + potency), 5 min ───────────────────────────────────────────────────────────────────
for (const g of GRADES) ok(near(STARWELL_REGEN(g), 1 + POTENCY[g]), `regen at ${g} = 1 + ${POTENCY[g]}`)
ok(near(STARWELL_REGEN('D'), 2) && near(STARWELL_REGEN('C'), 2.15) && near(STARWELL_REGEN('A'), 2.5) && near(STARWELL_REGEN('S'), 2.75), 'D x2.0, C x2.15, A x2.5, S x2.75')
ok(GRADES.every(g => STARWELL_REGEN(g) >= OPEN_FLOW_MULT), 'Starwell D >= Ather Flow x2: it wins at every grade')
const eB = effectOf(potionId('starwell', 'B'))
ok(!!eB && 'regen' in eB && near(eB.regen, 2.3) && eB.ms === 5 * 60_000, `a B bottle: x2.3 for 5 min (${JSON.stringify(eB)})`)

// ── the recipe ───────────────────────────────────────────────────────────────────────────────────────────────────────
const sw = ALC_POTIONS.starwell
ok(sw && sw.name === 'Starwell Elixir', 'the high-tier mana potion is the Starwell Elixir')
ok(ALC_POTIONS.mana.name === 'Mana Elixir' && !ALC_POTIONS.mana.level, 'the starter stays the Mana Elixir, ungated')
const ins = sw.steps.flatMap(s => s.in.map(x => `${x.id}x${x.n}`)).sort().join(',')
ok(ins === 'crop:starbloomx1,pure_mana_corex1,starwillow_sapx1', `inputs = Pure Mana Core + Starbloom + Starwillow Sap, one each (${ins})`)
const manaLast = chainOf('mana')[chainOf('mana').length - 1]
ok(chainOf('starwell').every(a => a === manaLast), `brewed at the Mana Elixir's station (${manaLast})`)
ok(sw.level === 7 && levelLock('starwell', 6) !== null && levelLock('starwell', 7) === null && levelLock('starwell', 99) === null, 'Alchemy 7 gate')
ok(ALC_POTION_ORDER.filter(p => p !== 'starwell').every(p => levelLock(p, 1) === null), 'no other potion is gated')
const have = { pure_mana_core: 1, [cropId('starbloom', 'A')]: 1, starwillow_sap: 1 }
const pick = pickFor(sw.steps[0], have)
ok(!!pick && pick.length === 3, 'a bag with the three inputs can take the step')
const made = pick && stepMakes('starwell', 0, pick)
ok(!!made && made.id === potionId('starwell', 'A') && made.n === 1, `it pours a Starwell at the Starbloom's grade (${JSON.stringify(made)})`)
ok(pickFor(sw.steps[0], { pure_mana_core: 1, starwillow_sap: 1 }) === null, 'no Starbloom, no brew')
ok(alcName(potionId('starwell', 'A')) === 'Starwell Elixir · A' && itemDef(potionId('starwell', 'S')).name === 'Starwell Elixir · S', 'its bag name')
ok(itemDef(potionId('starwell', 'D')).icon === '/open/icons/potion-starwell.svg' && existsSync('public/open/icons/potion-starwell.svg'), 'its icon exists')
ok(/#1f3a9e/.test(readFileSync('public/open/icons/potion-starwell.svg', 'utf8')), 'the icon is the deep-blue tint')

// ── the words: lark 12-02d (athernyx 71bcfc9, unsigned), read from the canon file ────────────────────────────────────────
const C = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-02d.md'
if (existsSync(C)) {
  const doc = readFileSync(C, 'utf8'), main = (k: string) => new RegExp('`(' + k + '[^`]*)`').exec(doc)?.[1]
  ok(ALC_POTIONS.starwell.blurb === main('Deep blue'), 'blurb = lark 12-02d')
  ok(doc.includes('`Opens at {skill} {level}`') && levelLock('starwell', 6) === 'Opens at Alchemy 7', 'locked step = Opens at Alchemy 7')
  const dd = drink(potionId('starwell', 'D'), { cur: 10, max: 100 }, {}, 0)
  ok(doc.includes('`Mana flows x{N} for {T} min`') && dd.ok && dd.line === 'Starwell Elixir · D · Mana flows x2 for 5 min' || dd.ok && dd.line.endsWith('Mana flows x2 for 5 min'), 'drink line = Mana flows x2 for 5 min')
}

// ── drink: the buff, the regen, refresh-not-stack, Mana Elixir unchanged ──────────────────────────────────────────────
const t0 = 1_000_000, mana = { cur: 10, max: 100 }
const d = drink(potionId('starwell', 'A'), mana, {}, t0)
ok(d.ok && d.mana === undefined && d.buffs[starwellBuff('A')] === t0 + 5 * 60_000, 'drinking starts a 5 min Starwell (no instant mana)')
const b1 = d.ok ? d.buffs : {}
ok(near(flowMult(b1, t0 + 1000), 2.5) && flowMult(b1, t0 + 5 * 60_000 + 1) === 1, 'mana regen x2.5 (A) while it runs, x1 after')
ok(flowMult({}, t0) === 1, 'no buff, no change')
ok(d.ok && drink(potionId('starwell', 'S'), { cur: 100, max: 100 }, {}, t0).ok, 'drinkable at a full bar (it is a flow, not a refill)')
const d2 = drink(potionId('starwell', 'D'), mana, b1, t0 + 60_000)
ok(d2.ok && d2.buffs[starwellBuff('A')] === undefined && d2.buffs[starwellBuff('D')] === t0 + 60_000 + 5 * 60_000, 'a second bottle replaces the first, never stacks')
const both: Buffs = { ather_flow: t0 + 9e9, [starwellBuff('S')]: t0 + 9e9 }
ok(flowMult(both, t0) === Math.max(OPEN_FLOW_MULT, STARWELL_REGEN('S')), 'with Ather Flow: the stronger one, never stacked')
ok(GRADES.every(g => BUFF_NAME[starwellBuff(g)] === 'Starwell'), 'every grade is named Starwell on the HUD')
const dm = drink(potionId('mana', 'D'), mana, {}, t0)
ok(dm.ok && dm.mana === 75 && Object.keys(dm.buffs).length === 0, 'the Mana Elixir still restores 65 mana, no buff')

// ── the ripe Starbloom hands its seed back ────────────────────────────────────────────────────────────────────────────
const p = plant(newFarm(1), 0, seedId('starbloom', 'B'), 0)
const h = p.ok ? harvest(p.farm, 0, CROPS.starbloom.growMs + 1, () => 0.99) : null
ok(!!h && h.ok && h.crops.some(c => c.id === cropId('starbloom', 'B')), 'a ripe Starbloom gives a Starbloom')
ok(!!h && h.ok && h.seeds.some(s => s.id === seedId('starbloom', 'B') && s.n >= 1), 'and its seed back (same grade)')

// ── the wild Starbloom: deep Wilds only, gives its seed ──────────────────────────────────────────────────────────────
const idx = JSON.parse(readFileSync('public/open/wilds/tiles.json', 'utf8')) as { tiles: IndexTile[] }
const all = wildSpots(idx.tiles), sb = all.filter(s => s.kind === 'starbloom')
ok(sb.length >= 20 && sb.length <= 200, `the season map grows a rare handful (${sb.length})`)
ok(sb.every(s => Math.hypot(s.x - ARRIVAL.x, s.z - ARRIVAL.z) >= 1850), 'every one stands deep (~2 km+ from the arrival waymark; a literal, so a moved dial turns this red)')
const sq = (s: { x: number; z: number }) => { for (const t of idx.tiles) for (const n of t.nodes) { const x0 = t.tx * 1000 - 500 + n.i * 200, z0 = t.ty * 1000 - 500 + n.j * 200; if (s.x >= x0 && s.x < x0 + 200 && s.z >= z0 && s.z < z0 + 200) return n.zone ?? 'meadows' } return null }
ok(sb.every(s => { const z = sq(s); return z !== null && z !== 'arid' && z !== 'caverns' }), 'on green ground, never the Scald or caverns')
const home: IndexTile[] = [{ name: 'home', tx: 0, ty: 0, nodes: Array.from({ length: 25 }, (_, k) => ({ i: k % 5, j: Math.floor(k / 5), zone: 'meadows' as const })) }]
ok(wildSpots(home).every(s => s.kind !== 'starbloom'), 'none near the arrival (tile 0,0)')
ok(!isDeepWilds(ARRIVAL.x, ARRIVAL.z) && isDeepWilds(ARRIVAL.x + STARBLOOM_DEEP_M, ARRIVAL.z), 'isDeepWilds reads the distance')
const far: IndexTile[] = [{ name: 'far', tx: -6, ty: -3, nodes: Array.from({ length: 25 }, (_, k) => ({ i: k % 5, j: Math.floor(k / 5), zone: 'meadows' as const })) }]
const farSb = wildSpots(far).filter(s => s.kind === 'starbloom')
ok(farSb.length >= 1 && farSb.length <= 10, `a deep all-meadow tile grows a few (${farSb.length})`)
ok(FORAGE_GIVES.starbloom.length === 1 && FORAGE_GIVES.starbloom[0].id === seedId('starbloom') && FORAGE_GIVES.starbloom[0].n === 1, 'a pick gives one Starbloom seed')
const pk = sb[0] && pickSpot({}, sb[0], 5)
ok(!!pk && pk.give.some(g => g.id === 'seed:starbloom:D'), 'picking a wild Starbloom puts seed:starbloom:D in the bag')

console.log(`starwell: ${pass}/${fail}`)
if (fail) process.exit(1)
