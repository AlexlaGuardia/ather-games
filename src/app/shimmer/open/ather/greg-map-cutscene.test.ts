// M251 s3a: Greg's Wilds map as a cutscene. Run: npx tsx src/app/shimmer/open/ather/greg-map-cutscene.test.ts
import { readFileSync } from 'node:fs'
import { gregMapCutscene, GREG_MAP_CUTSCENE, GREG_MAP_PANEL } from './greg-map-cutscene'
import { createCutsceneRunner, type CutsceneView } from '../shared/cutscene'
import { GREG_MAP_STAGES } from './greg-map'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const CANON = ['shimmer-quest-glade-tutorial.md', 'shimmer-lines-batch-2026-11-25a.md'].map(f => readFileSync(`/root/athernyx/CANON/game/${f}`, 'utf8')).join('\n')
const cs = gregMapCutscene(undefined)
const lines = cs.steps.filter(s => s.kind === 'line')
ok(cs.id === GREG_MAP_CUTSCENE, 'id')
ok(lines.map(l => l.kind === 'line' && l.key).join() === 'greg.b1.wilds.1,greg.b1.wilds.2,greg.b1.wilds.3,greg.b1.wilds.4', 'the four signed Wilds lines, in order')
for (const l of lines) if (l.kind === 'line') ok(CANON.includes(l.text), `${l.key} is the signed canon text word for word`)
const scenes = lines.filter(l => l.kind === 'line' && l.scene)
ok(scenes.length === 1 && scenes[0].kind === 'line' && scenes[0].key === 'greg.b1.wilds.3', 'the [SCENE] sits on line 3 (after .2), once')
ok(scenes[0]?.kind === 'line' && CANON.includes(`[SCENE: ${scenes[0].scene}]`), 'the scene is the signed one word for word')
ok(!cs.steps.some(s => s.kind === 'line' && /TODO|PLACEHOLDER/i.test(s.text)), 'no placeholder lines')

// played through the runner: one map stage per line (clear, ripple, hollow, dark), then onEnd('end') once
const views: (CutsceneView | null)[] = []; let held = false; const ends: string[] = []
const runner = createCutsceneRunner({ hold: on => { held = on }, show: v => { views.push(v) }, setTimer: () => 0, clearTimer: () => {} })
runner.start(gregMapCutscene(h => ends.push(h)))
const stages: unknown[] = []
for (let k = 0; k < 4; k++) { const v = views[views.length - 1]; stages.push(v?.panel?.id === GREG_MAP_PANEL ? v.panel.props.stage : null); ok(held, `held on line ${k + 1}`); runner.next() }
ok(stages.join() === GREG_MAP_STAGES.join(), `stages per line = ${GREG_MAP_STAGES.join()} (got ${stages.join()})`)
ok(!held && ends.join() === 'end', 'released, onEnd(end) once')
// skipped on line 2: released, onEnd(skip) once
const ends2: string[] = []; let held2 = false
const r2 = createCutsceneRunner({ hold: on => { held2 = on }, show: () => {}, setTimer: () => 0, clearTimer: () => {} })
r2.start(gregMapCutscene(h => ends2.push(h))); r2.next(); r2.skip()
ok(!held2 && ends2.join() === 'skip', 'skip: released, onEnd(skip) once')

console.log(`greg-map-cutscene: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
