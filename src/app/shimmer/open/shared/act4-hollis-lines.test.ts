// BETA M523 s3: act 4's Hollis lines + tracker lines word for word against the signed lark files (12-10a F3, 12-10c a/b),
// T9/T10's scene lines against 12-10a F2, and act4Hollis's gating. Run: npx tsx src/app/shimmer/open/shared/act4-hollis-lines.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { ACT4_QUEST_HOLLIS, ACT4_QUEST_GATE, ACT4_HOLLIS_SCENE, ACT4_HOLLIS_ASK, ACT4_HOLLIS_TALK, ACT4_HOLLIS_BARK, act4Hollis } from './act4-hollis-lines'
import { T9_RETURN, T10_GATE } from './spine-station-lines'
import { freshSpine, metHollis, spineQuest, spineTarget } from './spine'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

const A = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10a.md', C = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10c.md'
if (existsSync(A) && existsSync(C)) {
  const a = readFileSync(A, 'utf8'), c = readFileSync(C, 'utf8')
  ok(/^\*\*SIGNED by Alex/.test(a) && /^\*\*SIGNED by Alex/.test(c), 'both lark files are signed')
  const main = (md: string, key: string) => { const m = md.match(new RegExp('^\\| `' + key.replace(/[:]/g, '\\$&') + '`[^|]*\\|[^|]*\\| (.+?) \\| .+? \\|$', 'm')); return m ? m[1] : null }
  ok(main(a, 'act4:quest-hollis') === `QUEST: ${ACT4_QUEST_HOLLIS}`, `F3 hollis quest (${main(a, 'act4:quest-hollis')})`)
  ok(main(a, 'act4:quest-gate') === `QUEST: ${ACT4_QUEST_GATE}`, `F3 gate quest (${main(a, 'act4:quest-gate')})`)
  ok(main(a, 'station:veyra-return') === T9_RETURN[0].scene, `F2 T9 scene (${T9_RETURN[0].scene})`)
  ok(main(a, 'station:veyra-gate') === T10_GATE[1].scene, `F2 T10 scene (${T10_GATE[1].scene})`   /* lark 12-10d D1: T10.2 cut, the scene is on the warning (now [1]) */)
  ok([...T9_RETURN, ...T10_GATE].every(l => !/the Player/i.test(`${l.scene ?? ''} ${l.line}`)), 'F2 no "the Player" printed in T9/T10')
  const talk = [...c.matchAll(/^\| (\d) \| HOLLIS: (.+?) \| HOLLIS: .+? \|$/gm)].map(m => m[2])
  ok(JSON.stringify(talk) === JSON.stringify(ACT4_HOLLIS_TALK), `12-10c (a) the four lines (${talk.length})`)
  ok(c.includes(`\n> ${ACT4_HOLLIS_ASK}\n`), '12-10c (a) the keeper\'s choice')
  ok(c.includes(`[SCENE: ${ACT4_HOLLIS_SCENE}]`), '12-10c (a) the scene box')
  const bark = c.match(/^\| HOLLIS: (.+?) \| HOLLIS: .+? \|$/m)
  ok(bark?.[1] === ACT4_HOLLIS_BARK, `12-10c (b) the repeat bark (${bark?.[1]})`)
} else console.log('(canon files absent: word checks skipped)')

// gating: act 4 only, repair order off only; talk until hollis, then the bark
const s4 = { ...freshSpine(), act: 4 as const }
ok(act4Hollis(s4, 'off') === 'talk', 'act 4, not met: the talk')
ok(act4Hollis({ ...s4, hollis: true }, 'off') === 'bark', 'act 4, met: the repeat bark')
ok(act4Hollis(s4, 'open') === null && act4Hollis({ ...s4, hollis: true }, 'quoted') === null, 'the repair order open: his shop scenes, not these')
ok(act4Hollis({ ...s4, act: 3 }, 'off') === null && act4Hollis({ ...s4, act: 5, hollis: true }, 'off') === null && act4Hollis(null, 'off') === null, 'not act 4 / off the spine: neither')
ok(act4Hollis({ ...s4, glade: true }, 'off') === null, 'through the gate already, never met: no talk')
// the tracker + marker flip with metHollis
ok(spineQuest(s4) === ACT4_QUEST_HOLLIS && spineTarget(s4) === 'hollis', `act 4 tracker: Hollis first (${spineQuest(s4)})`)
const met = metHollis(s4)
ok(spineQuest(met) === ACT4_QUEST_GATE && spineTarget(met) === 'rune-gate', `after line 4: the gate (${spineQuest(met)})`)
ok(spineQuest({ ...met, glade: true }) === null, 'through the gate: no act-4 tracker line')

console.log(fails ? `${fails}/${n} FAILED` : `act4-hollis-lines: ${n} passed`)
process.exit(fails ? 1 : 0)
