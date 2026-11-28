// M251 s3a: the cutscene runner. Run: npx tsx src/app/shimmer/open/shared/cutscene.test.ts
import { createCutsceneRunner, createResumeGuard, CUTSCENE_RESUME_GUARD_MS, type Cutscene, type CutsceneHost, type CutsceneView, type CameraPose } from './cutscene'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

function rig() {
  const log: string[] = [], views: (CutsceneView | null)[] = []
  let held = false, cam: CameraPose | null = null, timers: { f: () => void; ms: number; live: boolean }[] = []
  const host: CutsceneHost = {
    hold: on => { held = on; log.push(on ? 'hold' : 'release') },
    camera: p => { cam = p; log.push(p ? 'cam' : 'cam-back') },
    show: v => { views.push(v) },
    setTimer: (f, ms) => { const t = { f, ms, live: true }; timers.push(t); return t },
    clearTimer: h => { (h as { live: boolean }).live = false },
  }
  const fire = () => { const t = timers.filter(x => x.live); timers = []; for (const x of t) { x.live = false; x.f() } }
  return { host, log, views, fire, held: () => held, cam: () => cam, view: () => views[views.length - 1] ?? null }
}
const L = (key: string) => ({ kind: 'line' as const, speaker: 'Greg', key, text: `text ${key}` })

// 1. a plain run: hold on start, lines advance on next, release + onEnd('end') once at the end
{
  const r = rig(), runner = createCutsceneRunner(r.host), ends: string[] = []
  const cs: Cutscene = { id: 'a', steps: [{ kind: 'panel', panel: 'map', props: { stage: 'clear' } }, L('l1'), { kind: 'panel', panel: 'map', props: { stage: 'dark' } }, L('l2')], onEnd: h => ends.push(h) }
  ok(runner.start(cs), 'start returns true')
  ok(r.held(), 'input held while the cutscene runs')
  ok(runner.active() === 'a', 'active id')
  ok(r.view()?.line?.key === 'l1' && r.view()?.panel?.id === 'map' && r.view()?.panel?.props.stage === 'clear', 'first line shows over its panel')
  ok(r.view()?.last === false, 'first line is not the last')
  ok(!runner.start({ id: 'b', steps: [L('x')] }), 'a second cutscene is refused while one runs')
  runner.next()
  ok(r.view()?.line?.key === 'l2' && r.view()?.panel?.props.stage === 'dark' && r.view()?.last === true, 'next: second line, new panel, last')
  ok(r.held(), 'still held on the last line')
  runner.next()
  ok(!r.held(), 'released at the end')
  ok(r.view() === null, 'overlay cleared at the end')
  ok(ends.join() === 'end', 'onEnd once, with end')
  ok(runner.active() === null, 'no longer active')
  runner.next(); runner.skip()
  ok(ends.length === 1 && r.log.filter(x => x === 'release').length === 1, 'next/skip after the end do nothing (onEnd once, one release)')
}
// 2. skip mid-way: releases, restores the camera, onEnd('skip') once; a second skip is a no-op
{
  const r = rig(), runner = createCutsceneRunner(r.host); let n = 0, how = ''
  runner.start({ id: 'c', steps: [{ kind: 'camera', pose: { x: 1, y: 2, z: 3 } }, L('a'), L('b')], onEnd: h => { n++; how = h } })
  ok(!!r.cam(), 'camera step moves the camera')
  runner.skip(); runner.skip()
  ok(!r.held() && r.cam() === null && r.view() === null, 'skip: input back, camera back, overlay gone')
  ok(n === 1 && how === 'skip', 'skip: onEnd once, with skip')
  ok(r.log.indexOf('release') > r.log.indexOf('cam-back'), 'camera handed back before input is released')
  ok(runner.start({ id: 'd', steps: [L('z')] }), 'a new cutscene can start after a skip')
}
// 3. wait: next is ignored during it; the timer moves on; skip during a wait cancels the timer
{
  const r = rig(), runner = createCutsceneRunner(r.host), ends: string[] = []
  runner.start({ id: 'w', steps: [L('a'), { kind: 'wait', ms: 500 }, L('b')], onEnd: h => ends.push(h) })
  runner.next()
  ok(r.view()?.line?.key === 'a', 'the line stays up during the wait (the view keeps it)')
  runner.next()
  ok(r.view()?.at === 1, 'next ignored during a wait')
  r.fire()
  ok(r.view()?.line?.key === 'b', 'the timer moves on to the next line')
  runner.skip()
  ok(ends.join() === 'skip', 'skip after a wait')
  const r2 = rig(), run2 = createCutsceneRunner(r2.host); let n2 = 0
  run2.start({ id: 'w2', steps: [{ kind: 'wait', ms: 100 }, L('x')], onEnd: () => n2++ })
  run2.skip(); r2.fire()
  ok(n2 === 1 && r2.view() === null, 'a timer after a skip does nothing')
}
// 3b. a timed line: shown, next ignored, on by itself; the last timed line ends the cutscene
{
  const r = rig(), runner = createCutsceneRunner(r.host), ends: string[] = []
  runner.start({ id: 'tl', steps: [{ ...L('a'), ms: 4000 }, { ...L('b'), ms: 3000 }], onEnd: h => ends.push(h) })
  ok(r.view()?.line?.key === 'a' && r.view()?.line?.ms === 4000, 'timed line shows with its ms')
  runner.next()
  ok(r.view()?.line?.key === 'a', 'next ignored on a timed line')
  r.fire()
  ok(r.view()?.line?.key === 'b' && r.held(), 'timer -> next timed line, still held')
  r.fire()
  ok(ends.join() === 'end' && !r.held() && r.view() === null, 'last timed line -> end, released')
}
// 4. no camera step: the camera is never touched (a full-screen panel needs no pose); no lines at all ends at once
{
  const r = rig(), runner = createCutsceneRunner(r.host); let n = 0
  runner.start({ id: 'e', steps: [{ kind: 'panel', panel: 'p' }], onEnd: () => n++ })
  ok(n === 1 && !r.held() && !r.log.includes('cam-back'), 'a line-less cutscene ends at once, camera untouched')
}
// 5. a throwing onEnd still leaves the keeper free
{
  const r = rig(), runner = createCutsceneRunner(r.host)
  runner.start({ id: 't', steps: [L('a')], onEnd: () => { throw new Error('boom') } })
  let threw = false; try { runner.skip() } catch { threw = true }
  ok(threw && !r.held() && runner.active() === null, 'input released even when onEnd throws')
}
// 6. M251 tidy: the late skip press. The map runs out on its timer, the talk resumes, and the keeper's Esc (meant as a skip) lands a
//    beat later: the guard swallows it, the talk stays open. Wired as useCutscene wires it (host.hold(false) -> guard.ended()), the
//    keydown chain as the page has it (the guard's capture listener first, the page's "Esc closes the talk" after it).
{
  let t = 0
  const r = rig(), guard = createResumeGuard(() => t)
  const host = { ...r.host, hold: (on: boolean) => { if (!on) guard.ended(); r.host.hold(on) } }
  const runner = createCutsceneRunner(host)
  let talk = false
  const press = (code: string) => { if (guard.swallow(code)) return 'swallowed'; if (code === 'Escape' && talk) talk = false; return 'heard' }
  t = 5000; ok(press('Escape') === 'heard', 'no cutscene yet: Esc is the page\'s')
  runner.start({ id: 'map', steps: [{ ...L('n1'), ms: 4000 }, { ...L('n2'), ms: 4000 }], onEnd: () => { talk = true } })
  r.fire(); t = 13000; r.fire()   // ran out by itself; the talk is back
  ok(talk && !r.held(), 'the map ran out, Greg\'s talk resumed')
  t = 13000 + 150; ok(press('Escape') === 'swallowed' && talk, 'Esc 150 ms after the end: swallowed, the talk stays open')
  t = 13000 + CUTSCENE_RESUME_GUARD_MS - 1; ok(press('Escape') === 'swallowed' && talk, 'Esc just inside the window: still swallowed')
  t = 13000 + 300; ok(press('KeyE') === 'heard', 'only Esc is guarded: E (the talk\'s pick) is heard at once')
  t = 13000 + CUTSCENE_RESUME_GUARD_MS; ok(press('Escape') === 'heard' && !talk, 'past the window: Esc closes the talk as before')
  // a skip (Esc / Skip button) ends it too: the same window covers a held key's repeat
  talk = false; runner.start({ id: 'map', steps: [{ ...L('n1'), ms: 4000 }], onEnd: () => { talk = true } })
  t = 20000; runner.skip(); t = 20400
  ok(press('Escape') === 'swallowed' && talk, 'after a skip: a second Esc 400 ms on does not close the resumed talk')
  ok(CUTSCENE_RESUME_GUARD_MS >= 500 && CUTSCENE_RESUME_GUARD_MS <= 1500, `guard window ${CUTSCENE_RESUME_GUARD_MS} ms: covers a late press, never traps a keeper`)
}

console.log(`cutscene: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
