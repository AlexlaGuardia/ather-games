// M463 s3: Atherdash difficulty past minute 2, measured with the human-ish bot (lib/bot.ts) on many seeds.
// Usage: npx tsx scripts/m463-atherdash-ramp-sim.mts [baselineModule.ts] [n]
// Prints survival past 60/120/180/240 s for the live sim (and the baseline module if given), plus whether
// every run that dies at or before 120 s dies identically (the first two minutes unchanged).
import * as live from '../src/app/atherdash/lib/atherdash.ts'
import { botStats, type SimApi } from '../src/app/atherdash/lib/bot.ts'
const base = process.argv[2] && !/^\d+$/.test(process.argv[2]) ? process.argv[2] : null
const n = +(process.argv.find((a, i) => i >= 2 && /^\d+$/.test(a)) ?? 300)
const row = (name: string, s: ReturnType<typeof botStats>) =>
  console.log(`${name.padEnd(9)} n=${s.n} past60 ${(s.past60 * 100).toFixed(1)}% past120 ${(s.past120 * 100).toFixed(1)}% past180 ${(s.past180 * 100).toFixed(1)}% past240 ${(s.past240 * 100).toFixed(1)}% medianT ${s.medianT.toFixed(1)}s medianScore ${s.medianScore}`)
const L = botStats(live as unknown as SimApi, n)
row('live', L)
if (base) {
  const B = botStats((await import(base)) as unknown as SimApi, n)
  row('baseline', B)
  console.log(`early deaths (<=120 s) identical: ${B.deathsBefore120 === L.deathsBefore120} (${B.deathsBefore120.split(',').filter(Boolean).length} runs)`)
}
