// ── THE COURSER'S VOICE (BETA M321, audit R4) ─ the WebAudio half of the car's sound. Toward a Need for Speed feel (Alex 11-30).
// shared/audio-engine.ts › CarVoiceModel decides (gear, rpm, squeal, wind, echo, impact); this file holds ONE small graph and
// eases its params toward that each frame. Synthesized, no files. Everything rides gun-sound's one AudioContext and the sfx bus,
// so the master volume (Options › volume, 0 = mute) and the sfx slider apply. ~16 nodes, always the same ones: no voice churn.
//   engine   sawtooth at the firing frequency + a square an octave down -> lowpass (opens with rpm x load) -> level
//   tyres    looped noise -> two resonant bandpasses -> level (slip angle)
//   wind     looped noise -> bandpass (rises with speed) -> level (speed²)
//   echo     everything -> a send -> 90 ms delay with lowpassed feedback: up in a tunnel bore, off in the open
//   impact   a one-shot thump (sine drop + lowpassed noise) when the car takes a wall
// GATE (M36): the game plays only `yay` sounds. Each layer sounds when its sounds.json row (courser-engine / -tyre-squeal / -wind /
// -impact) is yay, or with ?carsound=1 on the URL to try it before Alex's vote. Off: no graph is built at all.
// A watchdog fades it out when the frame loop stops calling (page left, tab hidden), so the engine never drones on alone.
import { audio, masterBus, noise } from './shared/gun-sound'
import { sfxBus, statusOf } from './shared/sfx'
import { CarVoiceModel, carSoundFlag, type CarFrame, type CarSound } from './shared/audio-engine'

type Layer = 'engine' | 'squeal' | 'wind' | 'impact'
const ROW: Record<Layer, string> = { engine: 'courser-engine', squeal: 'courser-tyre-squeal', wind: 'courser-wind', impact: 'courser-impact' }
const ECHO_SEND = 0.42, ECHO_FB = 0.38, ECHO_DELAY = 0.09
const STALE_FRAMES = 10   // frames with no Driver tick before the voice fades (the Driver unmounted)
const EASE = 0.04   // s: setTargetAtTime constant (smooth, but a shift still reads as a step)

interface Graph {
  c: AudioContext; out: GainNode
  o1: OscillatorNode; o2: OscillatorNode; engLp: BiquadFilterNode; eng: GainNode
  sqA: BiquadFilterNode; sqB: BiquadFilterNode; sq: GainNode
  wBp: BiquadFilterNode; wind: GainNode
  echoSend: GainNode
  nodes: number
}
let g: Graph | null = null, gate: Record<Layer, boolean> | null = null
const model = new CarVoiceModel()
let last: CarSound | null = null, lastTick = 0, missed = 0, watch: ReturnType<typeof setInterval> | null = null, thumps = 0

function gates(): Record<Layer, boolean> {
  if (!gate) {
    const flag = typeof window !== 'undefined' && carSoundFlag(window.location.search)
    gate = { engine: false, squeal: false, wind: false, impact: false }
    for (const k of Object.keys(ROW) as Layer[]) gate[k] = flag || statusOf(ROW[k]) === 'yay'
  }
  return gate
}
const anyOn = () => { const q = gates(); return q.engine || q.squeal || q.wind || q.impact }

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
  // wind
  const wN = loopNoise(), wBp = c.createBiquadFilter(), wind = c.createGain()
  wBp.type = 'bandpass'; wBp.Q.value = 0.7; wind.gain.value = 0
  wN.connect(wBp).connect(wind).connect(out)
  // the tunnel's echo: a slapback with a darkening tail, fed from the car's whole voice
  const echoSend = c.createGain(), dl = c.createDelay(0.5), fbLp = c.createBiquadFilter(), fb = c.createGain()
  echoSend.gain.value = 0; dl.delayTime.value = ECHO_DELAY; fbLp.type = 'lowpass'; fbLp.frequency.value = 2400; fb.gain.value = ECHO_FB
  out.connect(echoSend).connect(dl); dl.connect(fbLp).connect(fb).connect(dl); dl.connect(bus)
  return { c, out, o1, o2, engLp, eng, sqA, sqB, sq, wBp, wind, echoSend, nodes: 20 }
}

function thump(G: Graph, s: number) {
  const { c } = G, t = c.currentTime + 0.003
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
export function tickCourserAudio(f: CarFrame) {
  try {
    if (!anyOn()) return
    lastTick = typeof performance !== 'undefined' ? performance.now() : 0
    missed = 0
    const s = model.update(f); last = s
    if (!g) { if (!s.on) return; g = build(); if (!g) return; armWatch() }
    const q = gates(), t = g.c.currentTime
    ease(g.out.gain, s.on ? 1 : 0, t)
    ease(g.o1.frequency, s.engineHz, t); ease(g.o2.frequency, s.engineHz / 2, t)
    ease(g.engLp.frequency, s.engineCut, t); ease(g.eng.gain, q.engine ? s.engineGain : 0, t)
    ease(g.sqA.frequency, s.squealHz, t); ease(g.sqB.frequency, s.squealHz * 1.31, t); ease(g.sq.gain, q.squeal ? s.squeal : 0, t)
    ease(g.wBp.frequency, s.windHz, t); ease(g.wind.gain, q.wind ? s.wind : 0, t)
    g.echoSend.gain.setTargetAtTime(s.on ? s.echo * ECHO_SEND : 0, t, 0.25)   // the bore's echo swells in over ~0.5 s
    if (s.impact > 0 && q.impact) thump(g, s.impact)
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
    gate: { ...gates() }, built: !!g, sinceTick: typeof performance !== 'undefined' ? performance.now() - lastTick : 0, missed, state: g?.c.state ?? null, nodes: g?.nodes ?? 0, thumps, shifts: model.shifts, impacts: model.impacts,
    target: last ? { ...last } : null,
    live: g ? { out: g.out.gain.value, engineHz: g.o1.frequency.value, engineGain: g.eng.gain.value, squeal: g.sq.gain.value, wind: g.wind.gain.value, echo: g.echoSend.gain.value } : null,
  }),
}
