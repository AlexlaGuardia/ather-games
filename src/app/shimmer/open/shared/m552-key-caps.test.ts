// BETA M552 N6 (walk 6): a key named in quotes on a card ("I", "W" "A" "S" "D", "Esc") is drawn as a key cap, never with its quote
// marks. The signed text keeps its quotes (canon, word for word); only the drawing strips them. Run: npx tsx <this file>
import { readFileSync } from 'node:fs'
import { capParts } from './key-caps'
import { COPY } from './click-to-play-state'
import { cardText, WALK_LINES } from '../ather/walkthrough'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const here = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const shown = (t: string) => capParts(t).map(q => q.text).join('')

// the click-to-play subline: five caps, no quote left in what is drawn, the signed text intact
const sub = capParts(COPY.sub)
ok(sub.filter(q => q.cap).map(q => q.text).join() === 'W,A,S,D,Esc', `click-to-play: W A S D + Esc as caps (${JSON.stringify(sub)})`)
ok(!shown(COPY.sub).includes('"'), 'click-to-play: no quote mark drawn')
ok(sub.map(q => (q.cap ? `"${q.text}"` : q.text)).join('') === COPY.sub, 'click-to-play: the signed text, quotes back on, is unchanged')
ok(/<CapText text=\{COPY\.sub\} \/>/.test(here('./click-to-play.tsx')), 'click-to-play.tsx draws the subline through CapText')
// the walkthrough's key cards (W1 "Press "I" to open your pack", W11, W12)
for (const k of ['W1', 'W11card', 'W12card'] as const) {
  const t = cardText(WALK_LINES[k], 'I')
  ok(capParts(t).filter(q => q.cap).length === 1 && !shown(t).includes('"'), `${k}: one cap, no quote drawn (${t})`)
}
ok(/<CapText text=\{cardText\(/.test(here('../ather/walk-layer.tsx')), 'walk-layer.tsx draws its key card through CapText')

console.log(`m552-key-caps: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
