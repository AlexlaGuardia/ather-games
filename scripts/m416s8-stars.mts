// M416 s8: derive the Story 1/2/3-star scores from the s7 greedy bot. run: npx tsx scripts/m416s8-stars.mts [seeds]
// 1 star: the highest score (step 50) at or under the bot's median score-at-goal whose clear-rate drop is <= 3 points
// (a score-goal level's 1 star is its target); 2 stars: bot 75th pct; 3 stars: bot 92nd pct (each kept >= 10% over
// the star below). Paste the printed STARS block into src/app/manana/lib/quests.ts.
import { LEVELS } from '../src/app/manana/lib/quests'
import { simLevel, simRate } from '../src/app/manana/lib/sim'
const n = Number(process.argv[2] ?? 160)
const r50 = (x: number) => Math.round(x / 50) * 50
const pct = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(p * a.length))]
const out: string[] = []
for (const lv of LEVELS) {
  const sc: number[] = []
  for (let s = 0; s < n; s++) { const r = simLevel(lv, 1 + s * 7919, 0); if (r.cleared) sc.push(r.score) }
  sc.sort((a, b) => a - b)
  const base = simRate(lv, n, 1, 0).rate
  let s1: number
  if (lv.goal.kind === 'score') s1 = lv.goal.target
  else {
    let lo = 0, hi = Math.floor(pct(sc, 0.5) / 50) // in steps of 50
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (base - simRate(lv, n, 1, mid * 50).rate <= 0.03) lo = mid; else hi = mid - 1 }
    s1 = lo * 50
  }
  const s2 = Math.max(r50(pct(sc, 0.75)), r50(s1 * 1.1))
  const s3 = Math.max(r50(pct(sc, 0.92)), r50(s2 * 1.1))
  const after = simRate(lv, n, 1, s1).rate
  console.error(`L${lv.id} ${lv.name}: base ${(base * 100).toFixed(1)} -> ${(after * 100).toFixed(1)} · median ${pct(sc, 0.5)} p75 ${pct(sc, 0.75)} p92 ${pct(sc, 0.92)} · stars ${s1}/${s2}/${s3}`)
  out.push(`  ${lv.id}: [${s1}, ${s2}, ${s3}],`)
}
console.log(`export const STARS: Record<number, [number, number, number]> = {\n${out.join('\n')}\n}`)
