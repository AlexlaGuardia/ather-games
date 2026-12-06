// Run: npx tsx src/app/shimmer/open/shared/lines-12-05m.test.ts   (lark 12-05m wiring: M453 s2 Flame Barrage bench labels + card)
// SIGNED by Alex 2026-12-05 (athernyx 29f9ce0): bench all MAIN, the Fan value tag reads `° wide` (the file's optional code-side
// change); card = the ALT that names damage. Each label is read from the canon file and matched against MoveBench.tsx VolleyKnobs
// and move-cards.ts.
import { existsSync, readFileSync } from 'node:fs'
import { MOVE_CARD } from './move-cards'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const bench = readFileSync(new URL('../../dev/editors/moves-bench/MoveBench.tsx', import.meta.url), 'utf8')
const knobs = bench.slice(bench.indexOf('function VolleyKnobs('), bench.indexOf('function StickKnobs('))
ok(knobs.length > 200, 'VolleyKnobs found')
ok(knobs.includes('<b style={val}>{v.spread}° wide</b>'), 'the Fan width value reads ° wide')
ok(knobs.includes('<b style={val}>{v.turn}°/s</b>') && knobs.includes('<b style={val}>{v.n}</b>'), 'Bolts / Turn rate value tags kept')

const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05m.md'
if (!existsSync(F)) { console.log('(lark 12-05m not on this box: canon half skipped)') } else {
  const B = readFileSync(F, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-05: bench all MAIN; card = the ALT/.test(B), '12-05m signed: bench MAIN, card ALT')
  const cells = (key: string) => {
    const l = B.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
    if (!l) throw new Error(`no row ${key}`)
    return l.split('|').slice(1, -1).map(c => c.trim())
  }
  const tick = (cell: string) => { const m = cell.match(/^`([^`]+)`( \(keep\))?$/); if (!m) throw new Error(`no line in ${cell}`); return m[1] }
  for (const [key, knob] of [['bench.volley.n', 'volleyN'], ['bench.volley.spread', 'volleySpread'], ['bench.volley.turn', 'volleyTurn']]) {
    const t = tick(cells(key)[3])
    ok(knobs.includes(`<label style={lab}>${t}\n        <input data-knob="${knob}"`), `${key} = "${t}" on the ${knob} slider`)
  }
  ok(tick(cells('bench.volley.reset')[3]) === 'reset' && /data-act="volley-reset"[\s\S]{0,200}>reset<\/button>/.test(knobs), 'bench.volley.reset kept: reset')
  const note = tick(cells('bench.volley.note')[3])
  const built = note.replace("move's", 'move&apos;s').replace('N bolts', '{own.n} bolts').replace('S° fan', '{own.spread}° fan').replace('T°/s', '{own.turn}°/s')
  ok(note.startsWith("move's own: N bolts, S° fan") && knobs.includes(built), `bench.volley.note = MAIN word for word ("${note}")`)
  const card = tick(cells('card.flame-barrage')[4])
  ok(card.startsWith('A volley of fire bolts') && MOVE_CARD['flame-barrage'] === card, `card.flame-barrage = the signed ALT word for word ("${MOVE_CARD['flame-barrage']}")`)
}
console.log(`lines-12-05m: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
