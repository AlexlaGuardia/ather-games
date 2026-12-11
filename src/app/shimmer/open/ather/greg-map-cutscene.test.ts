// M251 s3a: Greg's Wilds map as a cutscene. Run: npx tsx src/app/shimmer/open/ather/greg-map-cutscene.test.ts
import { readFileSync } from 'node:fs'
import { gregMapCutscene, GREG_MAP_CUTSCENE, GREG_MAP_PANEL, GREG_MAP_NARRATION } from './greg-map-cutscene'
import { createCutsceneRunner, type CutsceneView } from '../shared/cutscene'
import { RIPPLE_MS, FADE_MS } from './greg-map'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the narration is SIGNED canon, word for word (athernyx batch 11-28a, each row's bold Main)
const CANON = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-28a.md', 'utf8')
const cs = gregMapCutscene(undefined)
const lines = cs.steps.flatMap(s => (s.kind === 'line' ? [s] : []))
ok(cs.id === GREG_MAP_CUTSCENE, 'id')
ok(lines.map(l => l.key).join() === 'greg.map.narr.1,greg.map.narr.2,greg.map.narr.3', 'three narration lines, in order')
for (const l of lines) ok(new RegExp('\\| `' + l.key.replace(/\./g, '\\.') + '` \\|[^|]*\\| \\*\\*' + l.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\*\\*').test(CANON), `${l.key} = the signed Main word for word ("${l.text}")`)
const panels = cs.steps.flatMap(s => (s.kind === 'panel' && s.panel === GREG_MAP_PANEL ? [s.props?.stage] : []))
ok(panels.join() === 'clear,ripple,dark', `stages: uncovered -> ripple -> dark (${panels.join()})`)
ok(lines.every(l => (l.ms ?? 0) > 0), 'every stage on a timer, not on taps (beat sheet beat 5)')
const ms = Object.fromEntries(GREG_MAP_NARRATION.map(n => [n.stage, n.ms]))
ok(ms.ripple > RIPPLE_MS + 1000 && ms.dark > FADE_MS + 1000, 'the ripple and the fade finish (with a beat to read) before the next stage')
// M552 N3: the fade to dark runs BEFORE "Yours is dark" (a wait between the dark panel and its line, at least the whole fade)
const iDark = cs.steps.findIndex(s => s.kind === 'panel' && s.props?.stage === 'dark'), iL3 = cs.steps.findIndex(s => s.kind === 'line' && s.key === 'greg.map.narr.3')
const between = cs.steps.slice(iDark + 1, iL3)
ok(iDark >= 0 && iL3 > iDark && between.length === 1 && between[0].kind === 'wait' && between[0].ms >= FADE_MS + 300, `N3: the dark panel, a wait >= the fade, then its line (${JSON.stringify(between)})`)
ok(!cs.steps.slice(0, iDark).some(s => s.kind === 'wait'), 'N3: only the dark stage leads with a wait')
// N3 (EliteDesk run 1211-154838: the layer mounted AT the dark stage began its fade only when the line landed): the Unseen layer is
// composed early (from the ripple on), the dark stage only raises it
const gwm = readFileSync(new URL('./greg-wilds-map.tsx', import.meta.url), 'utf8')
ok(!/transition: `opacity/.test(gwm) && /setFade\(/.test(gwm), 'N3: the fade runs on a timer (the cutscene clock), not a CSS transition')
ok(/const early = stage !== 'clear'/.test(gwm) && /const over = useMemo\(\(\) => \(early \?/.test(gwm), 'N3: the dark layer mounts from the ripple stage, not at the dark one')

// played through the runner on its timers: held throughout, onEnd('end') once; skip -> onEnd('skip') once
const views: (CutsceneView | null)[] = []; let held = false; const ends: string[] = []
let pending: (() => void) | null = null
const runner = createCutsceneRunner({ hold: on => { held = on }, show: v => { views.push(v) }, setTimer: f => { pending = f; return 1 }, clearTimer: () => { pending = null } })
runner.start(gregMapCutscene(h => ends.push(h)))
for (let k = 0; k < 3; k++) {
  ok(held && views[views.length - 1]?.panel?.props.stage === GREG_MAP_NARRATION[k].stage, `held on stage ${k + 1}`)
  if (GREG_MAP_NARRATION[k].lead) {   // N3: during the fade the previous line stays up, the new one is not shown yet
    ok(views[views.length - 1]?.line?.key === GREG_MAP_NARRATION[k - 1].key, `stage ${k + 1}: the fade runs under the previous line`)
    const w = pending as (() => void) | null; pending = null; w?.()
  }
  runner.next(); ok(views[views.length - 1]?.line?.key === GREG_MAP_NARRATION[k].key, `a tap does not move stage ${k + 1}`)
  const f = pending as (() => void) | null; pending = null; f?.()
}
ok(!held && ends.join() === 'end', 'released, onEnd(end) once')
const ends2: string[] = []; let held2 = false
const r2 = createCutsceneRunner({ hold: on => { held2 = on }, show: () => {}, setTimer: () => 1, clearTimer: () => {} })
r2.start(gregMapCutscene(h => ends2.push(h))); r2.skip()
ok(!held2 && ends2.join() === 'skip', 'skip: released, onEnd(skip) once')

console.log(`greg-map-cutscene: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
