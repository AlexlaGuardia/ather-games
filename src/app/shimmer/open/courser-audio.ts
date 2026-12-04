// ── THE COURSER'S VOICE (BETA M321, audit R4) ─ the WebAudio half of the car's sound. Toward a Need for Speed feel (Alex 11-30).
// shared/audio-engine.ts › CarVoiceModel decides (gear, rpm, squeal, echo, impact); this file holds ONE small graph and
// eases its params toward that each frame. Synthesized, no files. Everything rides gun-sound's one AudioContext and the sfx bus,
// so the master volume (Options › volume, 0 = mute) and the sfx slider apply. ~16 nodes, always the same ones: no voice churn.
//   engine   sawtooth at the firing frequency + a square an octave down -> lowpass (opens with rpm x load) -> level
//   tyres    looped noise -> two resonant bandpasses -> level (slip angle)
//   echo     everything -> a send -> 90 ms delay with lowpassed feedback: up in a tunnel bore, off in the open
//   impact   a one-shot thump (sine drop + lowpassed noise) when the car takes a wall
//   surface  M425: one short sfx row (courser-surface-<paved|dirt|grass|sand|rock>) when the wheels cross onto a different ground,
//            debounced in audio-engine.ts › SurfaceSwitch. Rows gated like every sfx (yay), or ?carsound=1 to try them before the vote.
// M425 (Alex 12-04 'the wind doesn't work'): the wind layer is REMOVED here and in the model; see git history before M425.
// GATE (M36): the game plays only `yay` sounds. Each layer sounds when its sounds.json row (courser-engine / -tyre-squeal /
// -impact) is yay, or with ?carsound=1 on the URL to try it before Alex's vote. Off: no graph is built at all.
// M338 s2: a layer whose row resolves to a recorded take (Alex's pick, takes.ts bespokeTake) plays that file LOOPED (impact: one-shot)
// through the same out/echo, its synth layer held at 0; engine rpm -> playbackRate, slip -> squeal rate, the same
// model levels x REC_GAIN. A layer that resolves to the code voice is the synth above, unchanged.
// A watchdog fades it out when the frame loop stops calling (page left, tab hidden), so the engine never drones on alone.
import { audio, masterBus, noise } from './shared/gun-sound'
import { sfxBus, statusOf, bespoke, takeBuffer, play as playSfx, audition } from './shared/sfx'
import { CarVoiceModel, SurfaceSwitch, carSoundFlag, engineRateFor, squealRateFor, surfaceSoundId, REC_GAIN, type CarFrame, type CarSound, type CourserSurface } from './shared/audio-engine'

type Layer = 'engine' | 'squeal' | 'impact'
const ROW: Record<Layer, string> = { engine: 'courser-engine', squeal: 'courser-tyre-squeal', impact: 'courser-impact' }
const ECHO_SEND = 0.42, ECHO_FB = 0.38, ECHO_DELAY = 0.09
const STALE_FRAMES = 10   // frames with no Driver tick before the voice fades (the Driver unmounted)
const EASE = 0.04   // s: setTargetAtTime constant (smooth, but a shift still reads as a step)

interface Graph {
  c: AudioContext; out: GainNode
  o1: OscillatorNode; o2: OscillatorNode; engLp: BiquadFilterNode; eng: GainNode
  sqA: BiquadFilterNode; sqB: BiquadFilterNode; sq: GainNode
  echoSend: GainNode
  /** M338 s2: the recorded loops (only for layers whose take is a file) */
  rec: Partial<Record<'engine' | 'squeal', Rec>>
  nodes: number
}
interface Rec { g: GainNode; src: AudioBufferSourceNode | null; url: string }
let g: Graph | null = null, gate: Record<Layer, boolean> | null = null, take: Record<Layer, string[] | null> | null = null
const model = new CarVoiceModel(), ground = new SurfaceSwitch()
/** M425 probe: every confirmed switch this page (to, ms), newest last, capped */
const switchLog: { to: CourserSurface; at: number }[] = []
let last: CarSound | null = null, lastTick = 0, missed = 0, watch: ReturnType<typeof setInterval> | null = null, thumps = 0

function gates(): Record<Layer, boolean> {
  if (!gate) {
    const flag = typeof window !== 'undefined' && carSoundFlag(window.location.search)
    gate = { engine: false, squeal: false, impact: false }
    for (const k of Object.keys(ROW) as Layer[]) gate[k] = flag || statusOf(ROW[k]) === 'yay'
  }
  return gate
}
/** M338 s2: per layer, the recorded take's files, or null = the code voice (synth) */
function takes(): Record<Layer, string[] | null> {
  if (!take) { take = { engine: null, squeal: null, impact: null }; for (const k of Object.keys(ROW) as Layer[]) take[k] = bespoke(ROW[k]).files ?? null }
  return take
}
const pickFile = (f: string[]) => f[Math.floor(Math.random() * f.length)]
/** a looped recorded take into `out` at level 0; the source starts once its ONE decode lands (silent until then, never blocks) */
function recLoop(c: AudioContext, out: AudioNode, files: string[]): Rec {
  const gn = c.createGain(); gn.gain.value = 0; gn.connect(out)
  const r: Rec = { g: gn, src: null, url: pickFile(files) }
  void takeBuffer.ready(c, r.url).then(b => {
    if (!b) return
    try { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(gn); s.start(0, Math.random() * b.duration); r.src = s } catch { /* fine */ }
  })
  return r
}
const anyOn = () => { const q = gates(); return q.engine || q.squeal || q.impact }

function build(): Graph | null {
  const c = audio(), m = masterBus(); if (!c || !m) return null
  const bus = sfxBus(c, m), out = c.createGain(); out.gain.value = 0; out.connect(bus)
  const loopNoise = () => { const s = c.createBufferSource(); s.buffer = noise(c); s.loop = true; s.start(0, Math.random()); return s }
  // engine
  const o1 = c.createOscillator(), o2 = c.createOscillator(), mix2 = c.createGain(), engLp = c.createBiquadFilter(), eng = c.createGain()
  o1.type = 'sawtooth'; o2.type = 'square'; mix2.gain.value = 0.5; engLp.type = 'lowpass'; engLp.Q.value = 1.4; engLp.frequency.value = 400; eng.gain.value = 0
  o1.connect(engLp); o2.connect(mix2).connect(engLp); engLp.connect(eng).connect(out); o1.start(); o2.start()
  // tyres
  const sqN = loopNoise(), sqA = c.createBiquadFilter(), sqB = c.createBiquadFilter(), sq = c.createGain()
  sqA.type = 'bandpass'; sqA.Q.value = 7; sqB.type = 'bandpass'; sqB.Q.value = 9; sq.gain.value = 0
  sqN.connect(sqA).connect(sq); sqN.connect(sqB).connect(sq); sq.connect(out)
  // the tunnel's echo: a slapback with a darkening tail, fed from the car's whole voice
  const echoSend = c.createGain(), dl = c.createDelay(0.5), fbLp = c.createBiquadFilter(), fb = c.createGain()
  echoSend.gain.value = 0; dl.delayTime.value = ECHO_DELAY; fbLp.type = 'lowpass'; fbLp.frequency.value = 2400; fb.gain.value = ECHO_FB
  out.connect(echoSend).connect(dl); dl.connect(fbLp).connect(fb).connect(dl); dl.connect(bus)
  const tk = takes(), rec: Graph['rec'] = {}
  for (const k of ['engine', 'squeal'] as const) { const f = tk[k]; if (f?.length) rec[k] = recLoop(c, out, f) }
  if (tk.impact?.length) for (const f of tk.impact) void takeBuffer.ready(c, f)   // warm the one-shot so the first wall hit sounds
  return { c, out, o1, o2, engLp, eng, sqA, sqB, sq, echoSend, rec, nodes: 17 + 2 * Object.keys(rec).length }
}

function thump(G: Graph, s: number) {
  const { c } = G, t = c.currentTime + 0.003
  const rf = takes().impact
  if (rf?.length) {   // M338 s2: the picked recorded impact, louder for a harder hit (silent while its decode is still landing)
    const b = takeBuffer.now(c, pickFile(rf)); if (!b) return
    const src = c.createBufferSource(), gn = c.createGain(); src.buffer = b; gn.gain.value = REC_GAIN.impact * (0.35 + 0.65 * s)
    src.connect(gn).connect(G.out); src.start(t); thumps++; return
  }
  const o = c.createOscillator(), og = c.createGain()
  o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22)
  og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.1 + 0.45 * s, t + 0.003); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
  const n = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain()
  n.buffer = noise(c); lp.type = 'lowpass'; lp.frequency.value = 450 + 600 * s
  ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.08 + 0.3 * s, t + 0.003); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
  o.connect(og).connect(G.out); n.connect(lp).connect(ng).connect(G.out)
  o.start(t); o.stop(t + 0.3); n.start(t, Math.random()); n.stop(t + 0.22)
  thumps++
}

function ease(p: AudioParam, v: number, t: number) { p.setTargetAtTime(v, t, EASE) }

/** One call per frame from the continent's Driver. Never throws. */
export function tickCourserAudio(f: CarFrame & { surface?: CourserSurface | null }) {
  tickSurface(f)
  try {
    if (!anyOn()) return
    lastTick = typeof performance !== 'undefined' ? performance.now() : 0
    missed = 0
    const s = model.update(f); last = s
    if (!g) { if (!s.on) return; g = build(); if (!g) return; armWatch() }
    const q = gates(), t = g.c.currentTime
    ease(g.out.gain, s.on ? 1 : 0, t)
    ease(g.o1.frequency, s.engineHz, t); ease(g.o2.frequency, s.engineHz / 2, t)
    const R = g.rec
    ease(g.engLp.frequency, s.engineCut, t); ease(g.eng.gain, q.engine && !R.engine ? s.engineGain : 0, t)
    ease(g.sqA.frequency, s.squealHz, t); ease(g.sqB.frequency, s.squealHz * 1.31, t); ease(g.sq.gain, q.squeal && !R.squeal ? s.squeal : 0, t)
    // M338 s2: the recorded loops follow the same model (level x REC_GAIN, rpm / slip -> playback rate)
    if (R.engine) { ease(R.engine.g.gain, q.engine ? s.engineGain * REC_GAIN.engine : 0, t); if (R.engine.src) ease(R.engine.src.playbackRate, engineRateFor(s.rpm), t) }
    if (R.squeal) { ease(R.squeal.g.gain, q.squeal ? s.squeal * REC_GAIN.squeal : 0, t); if (R.squeal.src) ease(R.squeal.src.playbackRate, squealRateFor(s.squealHz), t) }
    g.echoSend.gain.setTargetAtTime(s.on ? s.echo * ECHO_SEND : 0, t, 0.25)   // the bore's echo swells in over ~0.5 s
    if (s.impact > 0 && q.impact) thump(g, s.impact)
  } catch { /* a sound never breaks the game */ }
}

/** M425: the wheels' ground. Runs whatever the voice gate says (its rows carry their own yay gate): a confirmed switch asks sfx for
 *  courser-surface-<to> (silent until that row is yay); ?carsound=1 auditions a not-yet-voted row so it can be tried in the seat. */
let trySurf: boolean | null = null
function tickSurface(f: CarFrame & { surface?: CourserSurface | null }) {
  try {
    const to = ground.update({ driving: f.driving, surface: f.surface, speed: f.speed, airborne: f.airborne, dt: f.dt })
    if (!to) return
    switchLog.push({ to, at: Math.round(typeof performance !== 'undefined' ? performance.now() : 0) }); if (switchLog.length > 40) switchLog.shift()
    const id = surfaceSoundId(to)
    if (trySurf === null) trySurf = typeof window !== 'undefined' && carSoundFlag(window.location.search)
    if (trySurf && statusOf(id) !== 'yay') { void audition(id) } else playSfx(id)
  } catch { /* a sound never breaks the game */ }
}

function hush() { if (!g) return; try { ease(g.out.gain, 0, g.c.currentTime); g.echoSend.gain.setTargetAtTime(0, g.c.currentTime, 0.05) } catch { /* fine */ } }
function armWatch() {
  if (watch || typeof window === 'undefined') return
  // counted in FRAMES, not ms: the Driver ticks inside the same rAF, so a slow frame (software GL: ~1 s) never reads as stale;
  // STALE_FRAMES frames without a tick = the Driver is gone (page left). A hidden tab runs no rAF: the interval catches that.
  const loop = () => { if (++missed > STALE_FRAMES) hush(); requestAnimationFrame(loop) }
  requestAnimationFrame(loop)
  watch = setInterval(() => { if (document.visibilityState === 'hidden') hush() }, 250)
}

// probe for checks (scripts/courser-audio-check.mts): the graph's live param values + what the model asked for
if (typeof window !== 'undefined') (window as unknown as { __courserAudio?: object }).__courserAudio = {
  read: () => ({
    gate: { ...gates() }, built: !!g,
    /** M338 s2: per layer 'synth' or the recorded take's url; rec = the recorded loops' live state */
    takes: Object.fromEntries((Object.keys(ROW) as Layer[]).map(k => [k, takes()[k] ? (g?.rec[k as 'engine']?.url ?? takes()[k]!.join(',')) : 'synth'])),
    rec: g ? Object.fromEntries(Object.entries(g.rec).map(([k, r]) => [k, { loaded: !!r?.src, gain: r?.g.gain.value ?? 0, rate: r?.src?.playbackRate.value ?? 0 }])) : null, sinceTick: typeof performance !== 'undefined' ? performance.now() - lastTick : 0, missed, state: g?.c.state ?? null, nodes: g?.nodes ?? 0, thumps, shifts: model.shifts, impacts: model.impacts,
    target: last ? { ...last } : null,
    live: g ? { out: g.out.gain.value, engineHz: g.o1.frequency.value, engineGain: g.eng.gain.value, squeal: g.sq.gain.value, echo: g.echoSend.gain.value } : null,
    /** M425: the wheels' ground now, and every confirmed switch (to, ms) */
    surface: ground.cur, switches: switchLog.map(x => ({ ...x })),
  }),
}
