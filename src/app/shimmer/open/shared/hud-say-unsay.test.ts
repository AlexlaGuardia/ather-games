// M510 walk 9 N7: a door's 'E to go in' rode the message log through the talk it opened. hudUnsay takes a transient hint back at once
// (business/market-view.tsx calls it when the crosshair leaves the door, or a talk / panel turns the doors off).
// Run: npx tsx src/app/shimmer/open/shared/hud-say-unsay.test.ts
import { hudSay, hudUnsay, sayLines, subscribe, _resetSay } from './hud-say'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const texts = () => sayLines().map(l => `${l.kind}:${l.text}`)

_resetSay(); let notes = 0; const un = subscribe(() => { notes++ })
hudSay('Moonwell Glade', 'zone'); hudSay('Travelers Station · E to go in', 'item'); hudSay('Saved.', 'info')
ok(texts().join('|') === 'zone:Moonwell Glade|item:Travelers Station · E to go in|info:Saved.', `premise: three lines up (${texts()})`)
const n0 = notes
hudUnsay('Travelers Station · E to go in', 'item')
ok(texts().join('|') === 'zone:Moonwell Glade|info:Saved.', `the door line is taken back, the rest stay (${texts()})`)
ok(notes > n0, 'the HUD is told (a new snapshot)')
const s1 = sayLines(), n1 = notes
hudUnsay('Travelers Station · E to go in', 'item')
ok(sayLines() === s1 && notes === n1, 'taking back a line that is not up changes nothing (no redraw)')
hudSay('Saved.', 'info'); hudUnsay('Saved.', 'item')
ok(texts().includes('info:Saved.'), 'only the kind asked for: an info line with the same text stays')
un(); _resetSay()
console.log(`hud-say-unsay: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
