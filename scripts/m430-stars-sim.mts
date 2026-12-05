// M430: tune the Story star conditions with the s7 greedy bot. run: npx tsx scripts/m430-stars-sim.mts [seeds]
// Per level, over the bot's CLEARS (goal-only rule): score-at-clear percentiles, moves-left percentiles, and how often
// each ★3 candidate lands on its own (Surge fired / Prism forged / 4-chain / no cloud spread). The bot never chases
// a star, so its rates are a floor for a player who does. Then the live table: ★2 + ★3 rates for the shipped tuning.
import { LEVELS, starChecks, CHAIN_FEAT } from '../src/app/manana/lib/quests'
import { simLevel } from '../src/app/manana/lib/sim'
const n = Number(process.argv[2] ?? 200)
const pct = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(p * a.length))]
const f = (x: number) => `${Math.round(x * 100)}%`
for (const lv of LEVELS) {
  const sc: number[] = [], ml: number[] = []
  let clears = 0, surge = 0, prism = 0, chain = 0, noc = 0, s2 = 0, s3 = 0
  for (let s = 0; s < n; s++) {
    const r = simLevel(lv, 1 + s * 7919)
    if (!r.cleared) continue
    clears++; sc.push(r.score); ml.push(r.movesLeft)
    if (r.feats.surged) surge++
    if (r.feats.prism) prism++
    if (r.feats.chain >= CHAIN_FEAT) chain++
    if (!r.feats.spread) noc++
    const [, b2, b3] = starChecks(lv, r)
    if (b2) s2++
    if (b3) s3++
  }
  sc.sort((a, b) => a - b); ml.sort((a, b) => a - b)
  const c = Math.max(1, clears)
  console.log(`L${lv.id} ${lv.goal.kind}${lv.puffs ? ` p${lv.puffs}` : ''} clear ${f(clears / n)} | score p25 ${pct(sc, 0.25)} p50 ${pct(sc, 0.5)} p60 ${pct(sc, 0.6)} | left p50 ${pct(ml, 0.5)} p70 ${pct(ml, 0.7)} | surge ${f(surge / c)} prism ${f(prism / c)} chain4 ${f(chain / c)} nocloud ${f(noc / c)} || live ★2 ${lv.score2} ${f(s2 / c)} · ★3 ${JSON.stringify(lv.bonus)} ${f(s3 / c)}`)
}
