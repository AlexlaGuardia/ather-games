// ── CUTSCENE RUNNER (BETA M251 s3a, Alex 11-28) ────────────────────────────────────────────────────────────────────────────────
// A cutscene is plain data: { id, steps, onEnd }. While one runs the player's input is HELD (the host freezes the walker, the
// camera, the hotbar, E and the pad), the camera is the cutscene's (a target pose, or a full-screen panel over the world), its
// lines show in the game's own talk box, and SKIP (the button, Esc, pad B) ends it at once. On end or skip the host hands the
// game back exactly as it was: camera restored, input released, onEnd called ONCE. The tutorial director (M251 s2) starts one
// by id (a page keeps its cutscenes in a registry: id -> Cutscene).
//   line    a speaker's line (and an optional [SCENE] stage direction); waits for the player's "next", or with `ms` moves on
//           by itself after that long (a timed line: the overlay shows no answer button, only Skip)
//   panel   what covers the screen from here on (a panel id the page draws, with props), null = the world again
//   camera  a camera pose the host eases to, null = hand the camera back
//   wait    a pause of `ms`, then on by itself
// ★ PURE: no DOM, no React, no clock of its own (the host gives it a timer), so a test drives it step by step.

export interface CameraPose { x: number; y: number; z: number }
export interface CutsceneLine { speaker: string; /** the signed line's id (where its words come from) */ key: string; text: string; scene?: string
  /** timed: on by itself after this many ms (no answer button) */ ms?: number }
export type CutsceneStep =
  | ({ kind: 'line' } & CutsceneLine)
  | { kind: 'panel'; panel: string | null; props?: Readonly<Record<string, unknown>> }
  | { kind: 'camera'; pose: CameraPose | null }
  | { kind: 'wait'; ms: number }
export type CutsceneEnd = 'end' | 'skip'
export interface Cutscene { id: string; steps: readonly CutsceneStep[]; onEnd?: (how: CutsceneEnd) => void }

/** What the overlay draws right now. */
export interface CutsceneView {
  id: string
  /** the step the cutscene is on (0-based) */
  at: number
  line: CutsceneLine | null
  panel: { id: string; props: Readonly<Record<string, unknown>> } | null
  /** the line shown is the cutscene's last one (its button ends it) */
  last: boolean
}

export interface CutsceneHost {
  /** hold the player's input (true) / give it back (false) */
  hold: (on: boolean) => void
  /** ease the camera to a pose; null = hand it back as it was before the cutscene */
  camera?: (pose: CameraPose | null) => void
  /** draw this (null = the overlay goes away) */
  show: (v: CutsceneView | null) => void
  setTimer: (f: () => void, ms: number) => unknown
  clearTimer: (h: unknown) => void
}

export interface CutsceneRunner {
  /** start a cutscene; false (and nothing happens) while another is running */
  start: (c: Cutscene) => boolean
  /** the player's "next": past the line on screen (ignored during a wait) */
  next: () => void
  /** end it now (the Skip button, Esc, pad B) */
  skip: () => void
  /** the running cutscene's id, or null */
  active: () => string | null
}

export function createCutsceneRunner(host: CutsceneHost): CutsceneRunner {
  let cur: Cutscene | null = null, at = -1, timer: unknown = null, waiting: 'line' | 'wait' | null = null, camMoved = false
  let line: CutsceneLine | null = null, panel: CutsceneView['panel'] = null
  const lastLine = (c: Cutscene, i: number) => !c.steps.slice(i + 1).some(s => s.kind === 'line')
  const show = () => { if (cur) host.show({ id: cur.id, at, line, panel, last: !!line && lastLine(cur, at) }) }
  function finish(how: CutsceneEnd) {
    const c = cur; if (!c) return
    cur = null; waiting = null; line = null; panel = null
    if (timer !== null) { host.clearTimer(timer); timer = null }
    // hand the game back BEFORE the page's own onEnd runs: a throw in it must never leave the keeper frozen
    if (camMoved) { camMoved = false; host.camera?.(null) }
    host.show(null); host.hold(false)
    c.onEnd?.(how)
  }
  function run(from: number) {
    const c = cur; if (!c) return
    for (at = from; at < c.steps.length; at++) {
      const s = c.steps[at]
      if (s.kind === 'panel') panel = s.panel ? { id: s.panel, props: s.props ?? {} } : null
      else if (s.kind === 'camera') { camMoved = camMoved || !!s.pose; host.camera?.(s.pose) }
      else if (s.kind === 'line' && s.ms === undefined) { line = { speaker: s.speaker, key: s.key, text: s.text, scene: s.scene }; waiting = 'line'; show(); return }
      else if (s.kind === 'line' || s.kind === 'wait') {
        if (s.kind === 'line') line = { speaker: s.speaker, key: s.key, text: s.text, scene: s.scene, ms: s.ms }
        waiting = 'wait'; show(); const here = at
        timer = host.setTimer(() => { timer = null; if (cur === c && waiting === 'wait' && at === here) { waiting = null; run(here + 1) } }, Math.max(0, s.ms ?? 0))
        return
      }
    }
    finish('end')
  }
  return {
    start(c) {
      if (cur) return false
      cur = c; line = null; panel = null; camMoved = false
      host.hold(true)
      run(0)
      return true
    },
    next() { if (cur && waiting === 'line') { waiting = null; run(at + 1) } },
    skip() { finish('skip') },
    active: () => cur?.id ?? null,
  }
}

// M251 tidy: THE KEY THAT ENDED A CUTSCENE NEVER REACHES WHAT RESUMES AFTER IT. A keeper who presses Esc to skip a beat too late
// (the timer ran the cutscene out first) lands that Esc on the talk the cutscene hands back to, and the talk closes. So for a
// short window after any end (timer, Skip, Esc) an Escape is swallowed. Long enough for a late skip press (~1 s, the tester's
// report), short enough that a keeper who means to leave the talk is never kept in it.
export const CUTSCENE_RESUME_GUARD_MS = 1000

export interface ResumeGuard {
  /** the cutscene just ended (the runner's host.hold(false)) */
  ended: () => void
  /** true = this key is the late skip press: swallow it, the resumed talk / panel must not hear it */
  swallow: (code: string) => boolean
}
export function createResumeGuard(now: () => number, ms = CUTSCENE_RESUME_GUARD_MS): ResumeGuard {
  let endedAt: number | null = null
  return {
    ended: () => { endedAt = now() },
    swallow: code => code === 'Escape' && endedAt !== null && now() - endedAt >= 0 && now() - endedAt < ms,
  }
}
