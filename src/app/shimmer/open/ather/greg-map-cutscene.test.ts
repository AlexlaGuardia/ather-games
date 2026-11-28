// M251 s3a: Greg's Wilds map as a cutscene. Run: npx tsx src/app/shimmer/open/ather/greg-map-cutscene.test.ts
import { readFileSync } from 'node:fs'
import { gregMapCutscene, narration, GREG_MAP_CUTSCENE, GREG_MAP_PANEL, GREG_MAP_NARRATION } from './greg-map-cutscene'
import { createCutsceneRunner, type CutsceneView } from '../shared/cutscene'
import { GLADE_LINES } from './glade-tutorial-lines'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the captions are the SIGNED legend words (read from canon), until lark's narration is signed
const CANON = readFileSync('/root/athernyx/CANON/game/shimmer-quest-glade-tutorial.md', 'utf8')
const cs = gregMapCutscene(undefined)
const lines = cs.steps.filter(s => s.kind === 'line')
ok(cs.id === GREG_MAP_CUTSCENE, 'id')
ok(lines.map(l => l.kind === 'line' && l.key).join() === 'greg.map.narr.1,greg.map.narr.2,greg.map.narr.3', 'three narration keys, in order')
const panels = cs.steps.filter(s => s.kind === 'panel').map(s => s.kind === 'panel' && s.panel === GREG_MAP_PANEL && s.props?.stage)
ok(panels.join() === 'clear,ripple,dark', `stages: uncovered -> ripple -> dark (${panels.join()})`)
for (const { key, stage } of GREG_MAP_NARRATION) {
  const n = narration(key, stage)
  if (GLADE_LINES[key]) ok(!n.placeholder && n.text === GLADE_LINES[key].text, `${key}: lark's signed line`)
  else ok(n.placeholder && CANON.includes('Unseen · Hollow ground · Clear') && 'Unseen · Hollow ground · Clear'.split(' · ').includes(n.text), `${key}: placeholder caption "${n.text}" is a signed legend word`)
}
// the drop-in: a signed line beats the caption with no code change
;(GLADE_LINES as Record<string, { who: string | null; text: string }>)['greg.map.narr.2'] = { who: 'Greg', text: 'X signed' }
ok(narration('greg.map.narr.2', 'ripple').text === 'X signed' && gregMapCutscene(undefined).steps.some(s => s.kind === 'line' && s.text === 'X signed'), 'a signed greg.map.narr line drops in')
delete (GLADE_LINES as Record<string, unknown>)['greg.map.narr.2']

// played through the runner: held per line, onEnd('end') once; skip -> onEnd('skip') once
const views: (CutsceneView | null)[] = []; let held = false; const ends: string[] = []
const runner = createCutsceneRunner({ hold: on => { held = on }, show: v => { views.push(v) }, setTimer: () => 0, clearTimer: () => {} })
runner.start(gregMapCutscene(h => ends.push(h)))
for (let k = 0; k < 3; k++) { ok(held && views[views.length - 1]?.panel?.props.stage === GREG_MAP_NARRATION[k].stage, `held on stage ${k + 1}`); runner.next() }
ok(!held && ends.join() === 'end', 'released, onEnd(end) once')
const ends2: string[] = []; let held2 = false
const r2 = createCutsceneRunner({ hold: on => { held2 = on }, show: () => {}, setTimer: () => 0, clearTimer: () => {} })
r2.start(gregMapCutscene(h => ends2.push(h))); r2.next(); r2.skip()
ok(!held2 && ends2.join() === 'skip', 'skip: released, onEnd(skip) once')

console.log(`greg-map-cutscene: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
