// Run: npx tsx src/app/shimmer/open/shared/lines-12-05l.test.ts   (lark 12-05l wiring: M449 Meltbore Stick knobs on the Move Bench)
// SIGNED by Alex 2026-12-05, all MAIN (athernyx be3544b). Each label is read from the canon file's MAIN cell and matched against
// MoveBench.tsx StickKnobs. The Burn damage value tag reads `dmg/s` (Alex's call on the file's optional code-side gap).
import { existsSync, readFileSync } from 'node:fs'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const bench = readFileSync(new URL('../../dev/editors/moves-bench/MoveBench.tsx', import.meta.url), 'utf8')
const knobs = bench.slice(bench.indexOf('function StickKnobs('), bench.indexOf('function BubbleKnobs('))
ok(knobs.length > 200, 'StickKnobs found')
ok(knobs.includes('<b style={val}>{v.dps} dmg/s</b>') && !/\{v\.dps\} \/s/.test(knobs), 'the Burn damage value reads dmg/s')

const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05l.md'
if (!existsSync(F)) { console.log('(lark 12-05l not on this box: canon half skipped)') } else {
  const B = readFileSync(F, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-05[^\n]*all MAIN/.test(B), '12-05l signed, all MAIN')
  const main = (key: string) => {
    const l = B.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
    if (!l) throw new Error(`no row ${key}`)
    const m = l.split('|').slice(1, -1).map(c => c.trim())[3].match(/^`([^`]+)`( \(keep\))?$/)
    if (!m) throw new Error(`no MAIN in ${key}`)
    return m[1]
  }
  for (const [key, knob] of [['bench.stick.secs', 'stickSecs'], ['bench.stick.dps', 'stickDps'], ['bench.stick.break', 'breakSecs']]) {
    const t = main(key)
    ok(knobs.includes(`<label style={lab}>${t}\n        <input data-knob="${knob}"`), `${key} = "${t}" on the ${knob} slider`)
  }
  ok(main('bench.stick.reset') === 'reset' && /data-act="stick-reset"[\s\S]{0,200}>reset<\/button>/.test(knobs), 'bench.stick.reset kept: reset')
  const note = main('bench.stick.note')
  const built = note.replace("move's", 'move&apos;s').replace('X s', '{own.secs} s').replace('Y damage/s', '{own.dps} damage/s').replace('Z s', '{own.breakSecs} s')
  ok(note.startsWith("move's own: X s, Y damage/s") && knobs.includes(built), `bench.stick.note = MAIN word for word ("${note}")`)
}
console.log(`lines-12-05l: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
