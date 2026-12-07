// MANA'NANA quest-engine verification — run: npx tsx src/app/manana/lib/quests.test.ts
import { W, H, idx, gem, swapped, resolve, type Cell, type ResolveStep } from './match3'
import { LEVELS, levelAt, isLastLevel, trackStep, goalMet, goalProgress, goalLabel, starsFor, starChecks, starLabels, bonusMet, noteMove, emptyRunFeats, levelCleared, mergeStars, CHAIN_FEAT, type Goal, type RunEnd } from './quests'
import { simRate, simLevel } from './sim'
import { ZONES } from './zones'

let seed = 424242
const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
let ok = 0, bad = 0
const chk = (n: string, c: boolean, x = '') => { c ? ok++ : (bad++, console.error('  FAIL:', n, x)) }

// a minimal fake step exposing only what trackStep reads
const step = (o: Partial<ResolveStep>): ResolveStep => ({
  matched: [], spawned: [], fired: [], blasts: [], fallen: [], fall: [], gained: 0, bonus: 0, mult: 1, puffs: 0, freed: 0,
  colorCounts: new Array(6).fill(0), ...o,
})

// ── ladder shape ────────────────────────────────────────────────────────────
chk('ladder has levels', LEVELS.length >= 10)
chk('ids are 1..N in order', LEVELS.every((l, i) => l.id === i + 1))
chk('every level has a positive move budget', LEVELS.every((l) => l.moves > 0))
chk('collect levels name a colour', LEVELS.filter((l) => l.goal.kind === 'collect').every((l) => l.goal.color != null))
chk('levelAt clamps', levelAt(-5).id === 1 && levelAt(999).id === LEVELS.length)
chk('isLastLevel', isLastLevel(LEVELS.length - 1) && !isLastLevel(0))

// ── collect goal: only the goal colour counts ───────────────────────────────
{
  const goal: Goal = { kind: 'collect', target: 10, color: 1 } // Water
  let got = 0
  got = trackStep(got, goal, step({ colorCounts: [3, 4, 0, 0, 0, 0] })) // 4 Water
  got = trackStep(got, goal, step({ colorCounts: [0, 5, 2, 0, 0, 0] })) // 5 Water
  chk('collect tallies only goal colour', got === 9, `got ${got}`)
  chk('collect not met at 9/10', !goalMet(got, goal, 0))
  got = trackStep(got, goal, step({ colorCounts: [0, 2, 0, 0, 0, 0] }))
  chk('collect met at 11/10', goalMet(got, goal, 0))
  chk('progress caps at target', goalProgress(got, goal, 0) === 10)
}

// ── bloom goal counts spawned specials ──────────────────────────────────────
{
  const goal: Goal = { kind: 'bloom', target: 3 }
  let got = 0
  got = trackStep(got, goal, step({ spawned: [{ i: 0, kind: 'surgeH' }, { i: 1, kind: 'star' }] }))
  chk('bloom counts spawns', got === 2)
  got = trackStep(got, goal, step({ spawned: [{ i: 2, kind: 'prism' }] }))
  chk('bloom met at 3', goalMet(got, goal, 0))
}

// ── puffs goal counts burst puffs ───────────────────────────────────────────
{
  const goal: Goal = { kind: 'puffs', target: 4 }
  let got = trackStep(0, goal, step({ puffs: 2 }))
  got = trackStep(got, goal, step({ puffs: 3 }))
  chk('puffs accumulate + met', goalMet(got, goal, 0) && got === 5)
}

// ── score goal reads the running score, not `got` ───────────────────────────
{
  const goal: Goal = { kind: 'score', target: 3500 }
  chk('score not met below', !goalMet(0, goal, 3000))
  chk('score met at/above', goalMet(0, goal, 3600))
  chk('score label', goalLabel(goal) === 'Reach 3,500')
}

chk('collect label reads element', goalLabel({ kind: 'collect', target: 22, color: 1 }) === 'Clear 22 Water')

// ── resolve actually reports colour counts that match the clear ─────────────
{
  // a guaranteed horizontal 3-run of colour 2 at row 0
  const b: Cell[] = Array.from({ length: W * H }, () => gem(5))
  b[idx(0, 0)] = gem(2); b[idx(1, 0)] = gem(2); b[idx(3, 0)] = gem(2)
  // swap (2,0)<->(3,0)? need a real match — place so a swap makes the run:
  b[idx(2, 0)] = gem(0); b[idx(2, 1)] = gem(2)
  const nb = swapped(b, idx(2, 0), idx(2, 1)) // brings a colour-2 into (2,0) → 3-run of colour 2
  const res = resolve(nb, rng, { swapAt: idx(2, 0) })
  const totalColor2 = res.steps.reduce((a, s) => a + s.colorCounts[2], 0)
  chk('resolve tallies colour-2 clears (>=3)', totalColor2 >= 3, `got ${totalColor2}`)
  const sumMatched = res.steps.reduce((a, s) => a + s.matched.length, 0)
  const sumColors = res.steps.reduce((a, s) => a + s.colorCounts.reduce((x, y) => x + y, 0), 0)
  chk('colour totals ≤ matched totals (puffs excluded)', sumColors <= sumMatched)
}

// ── M416 s7: the difficulty curve + mechanic drip (greedy bot, seeded, deterministic) ──
{
  const N = 160
  const rates = LEVELS.map((lv) => simRate(lv, N).rate)
  console.log('  bot clear %:', rates.map((r, i) => `L${i} ${Math.round(r * 100)}`).join(' · '))
  for (let i = 0; i <= 3; i++) chk(`L${i} bot clear rate >= 0.9`, rates[i] >= 0.9, `${rates[i]}`)
  const zoneRate = ZONES.map((z) => z.levels.reduce((a, l) => a + rates[l], 0) / z.levels.length)
  for (let z = 1; z < zoneRate.length; z++)
    chk(`zone ${ZONES[z].id} no easier than ${ZONES[z - 1].id}`, zoneRate[z] <= zoneRate[z - 1], `${zoneRate[z - 1].toFixed(3)} -> ${zoneRate[z].toFixed(3)}`)
  chk('the finale is still a challenge (< 0.8)', zoneRate[zoneRate.length - 1] < 0.8, `${zoneRate[zoneRate.length - 1]}`)
  chk('sim is deterministic', JSON.stringify(simLevel(LEVELS[5], 77)) === JSON.stringify(simLevel(LEVELS[5], 77)))
  // drip: each zone's levels share ONE new idea, and its first level carries the how-to tip where it is new
  const idea = (l: (typeof LEVELS)[number]) => l.goal.kind
  chk('Moonwell teaches colour collect', ZONES[0].levels.every((l) => idea(LEVELS[l]) === 'collect' && !LEVELS[l].puffs && !LEVELS[l].collars))
  chk('Mycelial teaches clouds', ZONES[1].levels.every((l) => idea(LEVELS[l]) === 'puffs'))
  chk('Mana Springs teaches specials', ZONES[2].levels.every((l) => idea(LEVELS[l]) === 'bloom'))
  chk('Spirit Meadows teaches collars', ZONES[3].levels.every((l) => idea(LEVELS[l]) === 'free'))
  chk('no collars before Spirit Meadows', LEVELS.slice(0, ZONES[3].levels[0]).every((l) => !l.collars))
  for (const z of ZONES.slice(0, 5)) {
    const [first, second] = z.levels.map((l) => LEVELS[l])
    chk(`${z.id}: first level has a tip`, !!first.tip)
    if (second) chk(`${z.id}: second level tests (target >= first)`, second.goal.target >= first.goal.target && !second.tip)
  }
}

// ── M430: star conditions (★1 goal · ★2 score · ★3 rotating bonus) ───────────
chk('every level has a ★2 score + a ★3 bonus', LEVELS.every((l) => (l.score2 ?? 0) > 0 && !!l.bonus))
chk('no-cloud bonus only on levels with puffs', LEVELS.every((l) => l.bonus?.kind !== 'nocloud' || l.puffs > 0))
chk('a score level\'s ★2 is above its goal', LEVELS.filter((l) => l.goal.kind === 'score').every((l) => l.score2! > l.goal.target))
{ // the bonus rotates: no two neighbours share one, and all three kinds + all three feats appear
  const key = (l: (typeof LEVELS)[number]) => JSON.stringify(l.bonus)
  chk('★3 bonus rotates (no two neighbours alike)', LEVELS.every((l, i) => i === 0 || key(l) !== key(LEVELS[i - 1])))
  const kinds = new Set(LEVELS.map((l) => l.bonus!.kind)), feats = new Set(LEVELS.map((l) => l.bonus!.kind === 'feat' ? l.bonus!.feat : ''))
  chk('all three bonus kinds used', kinds.has('moves') && kinds.has('feat') && kinds.has('nocloud'))
  chk('all three feats used', feats.has('surge') && feats.has('prism') && feats.has('chain4'))
}
{
  const lv = LEVELS[0] // Still Waters: collect 15 Water · ★2 score · ★3 moves to spare
  const n = lv.bonus!.kind === 'moves' ? lv.bonus!.n : -1
  chk('L1 bonus is moves to spare', n > 0)
  const base: RunEnd = { got: lv.goal.target, score: 0, movesLeft: 0, feats: emptyRunFeats() }
  chk('goal only = 1 star', starsFor(lv, base) === 1)
  chk('goal + score = 2 stars', starsFor(lv, { ...base, score: lv.score2! }) === 2)
  chk('score one short = 1 star', starsFor(lv, { ...base, score: lv.score2! - 1 }) === 1)
  chk('goal + bonus = 2 stars', starsFor(lv, { ...base, movesLeft: n }) === 2)
  chk('bonus one move short = 1 star', starsFor(lv, { ...base, movesLeft: n - 1 }) === 1)
  chk('goal + score + bonus = 3 stars', starsFor(lv, { ...base, score: lv.score2!, movesLeft: n }) === 3)
  chk('no goal = 0 stars, whatever else', starsFor(lv, { ...base, got: lv.goal.target - 1, score: 99999, movesLeft: 99 }) === 0)
  chk('checks list each condition', JSON.stringify(starChecks(lv, { ...base, score: lv.score2! })) === '[true,true,false]')
  chk('the clear is the goal alone (no score gate)', levelCleared(lv.goal.target, lv, 0) && !levelCleared(lv.goal.target - 1, lv, 99999))
  const [l1, l2, l3] = starLabels(lv)
  chk('labels: goal / score / bonus', l1 === goalLabel(lv.goal) && l2.includes((lv.score2!).toLocaleString()) && l3.includes(String(n)), `${l1} | ${l2} | ${l3}`)
}
{ // each bonus kind reads its own feat
  const r = (f: Partial<ReturnType<typeof emptyRunFeats>>): RunEnd => ({ got: 0, score: 0, movesLeft: 0, feats: { ...emptyRunFeats(), ...f } })
  chk('surge feat', bonusMet({ kind: 'feat', feat: 'surge' }, r({ surged: true })) && !bonusMet({ kind: 'feat', feat: 'surge' }, r({ prism: true, chain: 9 })))
  chk('prism feat', bonusMet({ kind: 'feat', feat: 'prism' }, r({ prism: true })) && !bonusMet({ kind: 'feat', feat: 'prism' }, r({ surged: true })))
  chk('4-chain feat', bonusMet({ kind: 'feat', feat: 'chain4' }, r({ chain: CHAIN_FEAT })) && !bonusMet({ kind: 'feat', feat: 'chain4' }, r({ chain: CHAIN_FEAT - 1 })))
  chk('no cloud spread', bonusMet({ kind: 'nocloud' }, r({})) && !bonusMet({ kind: 'nocloud' }, r({ spread: true })))
  chk('no bonus = never', !bonusMet(undefined, r({ surged: true })))
  // noteMove folds a move: prism spawned, longest chain, surge sticks
  let f = noteMove(emptyRunFeats(), [{ spawned: [] }, { spawned: [{ kind: 'surgeH' }] }])
  chk('noteMove: chain = links, a Surge orb is not a Prism', f.chain === 2 && !f.prism && !f.surged)
  f = noteMove(f, [{ spawned: [{ kind: 'prism' }] }], true)
  chk('noteMove: prism + surge stick, chain keeps the max', f.prism && f.surged && f.chain === 2)
  f = noteMove(f, [{ spawned: [] }, { spawned: [] }, { spawned: [] }, { spawned: [] }])
  chk('noteMove: a 4-link move sets the chain', f.chain === 4 && f.prism && f.surged)
}
chk('best stars never lower', mergeStars({ 1: 3 }, 1, 1)[1] === 3 && mergeStars({ 1: 1 }, 1, 2)[1] === 2 && mergeStars({}, 4, 3)[4] === 3)
chk('best stars cap at 3', mergeStars({}, 1, 7)[1] === 3)
chk('an old s8 save (count map) still merges', mergeStars({ 1: 2, 2: 1 }, 2, 3)[2] === 3 && mergeStars({ 1: 2, 2: 1 }, 1, 1)[1] === 2)
{ // tuning: the greedy bot (never chases a star) earns each level's ★2 and ★3 on its own sometimes, but not always
  const N = 160
  for (const lv of LEVELS) {
    let clears = 0, s2 = 0, s3 = 0
    for (let k = 0; k < N; k++) {
      const r = simLevel(lv, 1 + k * 7919)
      if (!r.cleared) continue
      clears++
      const [, b2, b3] = starChecks(lv, r)
      if (b2) s2++
      if (b3) s3++
    }
    const r2 = s2 / clears, r3 = s3 / clears
    chk(`L${lv.id} ★2 earnable, not free (bot 35-75% of clears)`, r2 >= 0.35 && r2 <= 0.75, r2.toFixed(2))
    chk(`L${lv.id} ★3 earnable, not free (bot 8-70% of clears)`, r3 >= 0.08 && r3 <= 0.7, r3.toFixed(2))
  }
}

console.log(`\nquests: ${ok} passed, ${bad} failed`)
if (bad) process.exit(1)
