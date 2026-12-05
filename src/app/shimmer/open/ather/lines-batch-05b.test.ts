// SIGNED LINES, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-12-05b.md (Alex 12-05 06:13, all MAIN; 9c7a5f3).
// The three M399 gate labels: gate.name, gate.shut, gate.refused. Diffs each MAIN against the canon file and checks the ALTs do not
// ship. Needs /root/athernyx; elsewhere SKIP.   npx tsx src/app/shimmer/open/ather/lines-batch-05b.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { gateName, GATE_SHUT, GATE_REFUSED } from './settlement-gate-words'

const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05b.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const doc = readFileSync(BATCH, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-05/.test(doc), 'the batch is signed')
/** a row's [MAIN, ALT], backticks and a trailing "(keep)" stripped */
const row = (key: string): [string, string] => {
  const l = doc.split('\n').find(x => x.startsWith(`| \`${key}\` |`)); if (!l) return ['<missing>', '<missing>']
  const c = l.split('|').slice(1, -1).map(x => x.trim()), clean = (t: string) => t.replace(/\s*\(keep( placeholder)?\)\s*$/, '').replace(/`/g, '').trim()
  return [clean(c[c.length - 2]), clean(c[c.length - 1])]
}
const eq = (game: string, canon: string, what: string) => ok(game === canon, `${what}: game "${game}" vs canon "${canon}"`)
eq(gateName('<Place>'), row('gate.name')[0], 'gate.name MAIN')
eq(gateName('Plantainbank'), 'Plantainbank gate', 'gate.name reads with a place')
eq(GATE_SHUT, row('gate.shut')[0], 'gate.shut MAIN')
ok(GATE_SHUT !== row('gate.shut')[1], 'gate.shut ALT not shipped')
eq(GATE_REFUSED, row('gate.refused')[0], 'gate.refused MAIN')
ok(GATE_REFUSED !== row('gate.refused')[1], 'gate.refused ALT (the old placeholder) not shipped')
ok(GATE_REFUSED === "That gate is shut. Clear the settlement's Hollows to open it.", 'gate.refused spelled as signed')
console.log(`lines-batch-05b: ${n - fails}/${n} pass`)
if (fails) process.exit(1)
