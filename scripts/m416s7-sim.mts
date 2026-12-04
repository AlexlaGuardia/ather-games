// M416 s7: print the greedy-bot clear table for the Story ladder. run: npx tsx scripts/m416s7-sim.mts [seeds]
import { LEVELS, goalLabel } from '../src/app/manana/lib/quests'
import { simRate } from '../src/app/manana/lib/sim'
import { ZONES, zoneForLevel } from '../src/app/manana/lib/zones'
const n = Number(process.argv[2] ?? 30)
console.log('| L | zone | name | goal | moves | clear | moves left | mean got |\n|---|---|---|---|---|---|---|---|')
LEVELS.forEach((lv, i) => {
  const r = simRate(lv, n)
  console.log(`| ${i} | ${ZONES[zoneForLevel(i)].name} | ${lv.name} | ${goalLabel(lv.goal)}${lv.collars ? ` (${lv.collars} collars)` : ''}, ${lv.puffs} puffs | ${lv.moves} | ${Math.round(r.rate * 100)}% | ${r.movesLeft.toFixed(1)} | ${r.meanGot.toFixed(0)} |`)
})
