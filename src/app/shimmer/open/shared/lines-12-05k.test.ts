// Run: npx tsx src/app/shimmer/open/shared/lines-12-05k.test.ts   (lark 12-05k wiring: M451 Threshold bench labels + registry line, M442 Speed)
// SIGNED by Alex 2026-12-05, all MAIN (athernyx 56cdaf6). Every MAIN cell is read from the canon file and pinned against the source:
// the bench's 'Skin HP' (shell is retired), the kept bubble/bolt labels + notes, the HUD toast, and the registry effect line word for word.
// Collar stays 'no-contest' (Alex 12-05k).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { KEEPER_MOVES } from '../../play3d/keeper-moves'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const here = __dirname
const BENCH = readFileSync(join(here, '../../dev/editors/moves-bench/MoveBench.tsx'), 'utf8')
const HUD = readFileSync(join(here, 'bubble-view.tsx'), 'utf8')
const thr = KEEPER_MOVES.find(m => m.id === 'threshold')
const bubbleKnobs = BENCH.slice(BENCH.indexOf('function BubbleKnobs'), BENCH.indexOf('function BubbleKnobs') + 3000)
const boltKnobs = BENCH.slice(BENCH.indexOf('function BoltKnobs'), BENCH.indexOf('function BoltKnobs') + 1600)
const label = (src: string, knob: string) => { const i = src.indexOf(`data-knob="${knob}"`); const m = i < 0 ? null : src.slice(src.lastIndexOf('<label', i), i).match(/^<label style=\{lab\}>([^\n<]+)\n\s*<input $/); return m ? m[1].trim() : '' }
// the bench writes an apostrophe as &apos; and the canon's X/Y/Z as live values: reduce both sides to the words
const words = (s: string) => s.replace(/&apos;/g, "'").replace(/\{[^}]+\}/g, '#').replace(/\b[XYZ]\b/g, '#').replace(/<[^>]+>/g, '').trim()

// no canon file needed for the retirement itself
ok(!/Shell HP/.test(BENCH), "the bench no longer says 'Shell HP' (shell is retired)")
ok(!!thr && !/shell|doorway|set down/i.test(thr.effect), 'the registry line no longer talks of a shell set down across a doorway')
ok(thr?.collar === 'no-contest', "Threshold's collar stays 'no-contest' (Alex 12-05k)")

const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05k.md'
if (!existsSync(F)) { console.log('(lark 12-05k not on this box: canon half skipped)') } else {
  const B = readFileSync(F, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-05, all MAIN\*\*/.test(B), '12-05k signed, all MAIN')
  ok(/Threshold stays `no-contest`/.test(B), 'the batch records the collar ruling')
  const main = (key: string) => {
    const l = B.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
    ok(!!l, `row ${key} is in the batch`)
    return l ? l.split('|').slice(1, -1).map(c => c.trim())[3].replace(/\s*\(keep\)$/, '').replace(/^`|`$/g, '') : '\u0000'
  }
  // 1. M451 bubble knobs
  ok(label(bubbleKnobs, 'bubbleSecs') === main('bench.bubble.secs'), `bubble duration label (got "${label(bubbleKnobs, 'bubbleSecs')}")`)
  ok(label(bubbleKnobs, 'bubbleHp') === main('bench.bubble.hp'), `Skin HP label (got "${label(bubbleKnobs, 'bubbleHp')}")`)
  ok(main('bench.bubble.hp') === 'Skin HP', "the hp MAIN is 'Skin HP'")
  ok(label(bubbleKnobs, 'bubbleRange') === main('bench.bubble.range'), `range label (got "${label(bubbleKnobs, 'bubbleRange')}")`)
  ok(new RegExp(`>${main('bench.bubble.reset')}</button>`).test(bubbleKnobs), 'bubble reset button')
  const note = bubbleKnobs.match(/color: '#8d86a0' \}\}>([^\n]+)<\/span>/)
  ok(!!note && words(note[1]) === words(main('bench.bubble.note')), `bubble note (got "${note && words(note[1])}" vs "${words(main('bench.bubble.note'))}")`)
  // HUD toast: mate = `${label} · <name>`, self = label alone, and the label is the move's name
  const mate = main('hud.threshold.mate'), self = main('hud.threshold.self')
  ok(mate === `${self} · <mate name>`, `HUD mate MAIN shape (got "${mate}")`)
  ok(HUD.includes('hudSay(w.label, \'item\')') && HUD.includes('hudSay(`${w.label} · ${'), 'HUD toast: self = label, mate = label · name')
  ok(thr?.name === self, `the HUD label is the move's name '${self}'`)
  // 2. M442 bolt speed
  ok(label(boltKnobs, 'boltSpeed') === main('bench.bolt.speed'), `bolt Speed label (got "${label(boltKnobs, 'boltSpeed')}")`)
  const hint = boltKnobs.match(/color: '#8d86a0' \}\}>([^\n]+)<\/span>/)
  ok(!!hint && words(hint[1]) === words(main('bench.bolt.hint')), `bolt hint (got "${hint && words(hint[1])}")`)
  // 3. registry effect line, word for word
  const eff = main('keeper-moves.threshold.effect')
  ok(eff.startsWith('A bubble of mana skin'), `the effect MAIN is the bubble line ("${eff.slice(0, 40)}")`)
  ok(thr?.effect === eff, `keeper-moves.threshold.effect = MAIN word for word (got "${thr?.effect}")`)
}
console.log(`lines-12-05k: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
