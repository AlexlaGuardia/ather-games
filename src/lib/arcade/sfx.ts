// ARCADE TOOLKIT — Web Audio SFX engine + a generic manager. Game-agnostic:
// every game brings its own PATCH (a map of event id -> synth recipe) and gets
// lazy audio-unlock, a master gain, persisted mute + volume, and per-event
// throttling for free. Extracted from Nolmir's first SFX pass (2026-06-11).

import { getSharedAudioContext, peekSharedAudioContext, unlockAudio } from './audioContext'
import { TAKES_URL, gameTakes, lateTake, LoopGate, type ArcadeRow, type GameTakes } from './sfx-takes'

export interface ToneOpts {
  type?: OscillatorType
  dur?: number
  peak?: number
  attack?: number
  glideTo?: number // exponential pitch glide over dur
  detune?: number // a second voice this many cents off (beats / shimmer)
  vibHz?: number // vibrato rate
  vibDepth?: number // vibrato depth in cents
  filter?: number // filter cutoff
  filterType?: BiquadFilterType
  q?: number
}

export interface NoiseOpts {
  dur?: number
  peak?: number
  attack?: number
  filter?: number
  filterType?: BiquadFilterType
  q?: number
  sweepTo?: number // sweep the filter cutoff to here over dur
}

export interface Engine {
  ac: AudioContext
  master: GainNode
  now: () => number
  tone: (t0: number, freq: number, o?: ToneOpts) => void
  noise: (t0: number, o?: NoiseOpts) => void
}

export function makeEngine(ac: AudioContext, master: GainNode): Engine {
  const voice = (t0: number, freq: number, o: ToneOpts, det: number) => {
    const dur = o.dur ?? 0.15
    const osc = ac.createOscillator()
    osc.type = o.type ?? 'square'
    osc.frequency.setValueAtTime(freq, t0)
    if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.glideTo), t0 + dur)
    if (det) osc.detune.setValueAtTime(det, t0)
    if (o.vibHz && o.vibDepth) {
      const lfo = ac.createOscillator()
      const lg = ac.createGain()
      lfo.frequency.value = o.vibHz
      lg.gain.value = o.vibDepth
      lfo.connect(lg).connect(osc.detune)
      lfo.start(t0)
      lfo.stop(t0 + dur + 0.05)
    }
    let node: AudioNode = osc
    if (o.filter) {
      const f = ac.createBiquadFilter()
      f.type = o.filterType ?? 'lowpass'
      f.frequency.value = o.filter
      if (o.q) f.Q.value = o.q
      osc.connect(f)
      node = f
    }
    const g = ac.createGain()
    const peak = o.peak ?? 0.25
    const atk = o.attack ?? 0.005
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(peak, t0 + atk)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    node.connect(g).connect(master)
    osc.start(t0)
    osc.stop(t0 + dur + 0.05)
  }

  const tone: Engine['tone'] = (t0, freq, o = {}) => {
    voice(t0, freq, o, 0)
    if (o.detune) voice(t0, freq, o, o.detune)
  }

  const noise: Engine['noise'] = (t0, o = {}) => {
    const dur = o.dur ?? 0.2
    const len = Math.max(1, Math.floor(ac.sampleRate * dur))
    const buf = ac.createBuffer(1, len, ac.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    const src = ac.createBufferSource()
    src.buffer = buf
    const f = ac.createBiquadFilter()
    f.type = o.filterType ?? 'bandpass'
    f.frequency.setValueAtTime(o.filter ?? 1800, t0)
    if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.sweepTo), t0 + dur)
    f.Q.value = o.q ?? 1
    const g = ac.createGain()
    const peak = o.peak ?? 0.25
    const atk = o.attack ?? 0.004
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(peak, t0 + atk)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    src.connect(f).connect(g).connect(master)
    src.start(t0)
    src.stop(t0 + dur)
  }

  return { ac, master, now: () => ac.currentTime, tone, noise }
}

// a game's sound set: event id -> a recipe that schedules voices at time t
export type Cue = (E: Engine, t: number) => void
export type Patch<Id extends string> = Record<Id, Cue>

// BETA M494 s2: recorded takes. One fetch of the slim arcade rows per page (shared by every manager), then per manager one decode per
// take file. Only rows Alex voted `yay` (or a check's ?take=) resolve to files, so with every row proposed nothing is fetched but the
// rows themselves. A probe for checks: window.__arcadeSfx.
let rowsP: Promise<ArcadeRow[]> | null = null
const loadRows = () => (rowsP ??= fetch(TAKES_URL).then(r => (r.ok ? r.json() : [])).catch(() => []))
// s2b: `missed` = an event whose yayed take could not play (decode failed / too late), so it fell back to the synth or was dropped
// s4: `looping` = the ambience loops sounding now, `<game>:<id>` -> url (hall:room, <cabinet>:attract); `stopped` = each loop stop
type Probe = { takes: Record<string, Record<string, string[]>>; fetched: string[]; played: { game: string; id: string; url: string; gain?: number }[]; missed: { game: string; id: string }[]
  looping: Record<string, string>; stopped: { game: string; id: string; at: number }[] }
function probe(): Probe | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { __arcadeSfx?: Probe }
  return (w.__arcadeSfx ??= { takes: {}, fetched: [], played: [], missed: [], looping: {}, stopped: [] })
}
const TAKE_GAIN = 0.7   // a take into the same master as the synth cues (whose peaks sit ~0.1-0.2); x the row's vol

export interface SfxConfig<Id extends string> {
  throttle?: Partial<Record<Id, number>> // per-event min gap (ms) so flurries stay musical
  storageKey?: string // localStorage prefix for mute/volume (default 'arcade.sfx')
  defaultVolume?: number
  /** M494 s2: the cabinet's slug; its events then play their `arcade-<takes>-<event>` row's take when that row is yay */
  takes?: string
  /** M494 s2: events pulsed while held (thrust, boost): a take LOOPS while play() keeps coming, and fades this many ms after the last */
  holds?: Partial<Record<Id, number>>
  /** M494 s4: also load the cabinet's title-screen loop (row arcade-<takes>-attract, area arcade-attract); see armLoop */
  attract?: boolean
}

export class SfxManager<Id extends string> {
  private ac: AudioContext | null = null
  private master: GainNode | null = null
  private eng: Engine | null = null
  private muted = false
  private vol: number
  private lastAt: Partial<Record<Id, number>> = {}
  private key: string
  private takeMap: GameTakes | null = null
  private dec = new Map<string, Promise<AudioBuffer | null>>() // url -> its decode (started at page load)
  private bufs = new Map<string, AudioBuffer>() // url -> decoded, for a synchronous play
  private waiting = new Set<Id>() // events whose take is still decoding: one deferred play each
  private loops: Partial<Record<Id, { src: AudioBufferSourceNode; g: GainNode; last: number; timer: number }>> = {}
  private ready: Promise<void> = Promise.resolve()
  private amb = new Map<string, { src: AudioBufferSourceNode; g: GainNode } | 'pending'>() // s4: ambience loops (room, attract)
  private gate = new LoopGate()

  constructor(
    private patch: Partial<Patch<Id>>,
    private cfg: SfxConfig<Id> = {},
  ) {
    this.key = cfg.storageKey ?? 'arcade.sfx'
    this.vol = cfg.defaultVolume ?? 0.4
    if (typeof window !== 'undefined') {
      this.muted = localStorage.getItem(`${this.key}.muted`) === '1'
      const v = parseFloat(localStorage.getItem(`${this.key}.vol`) ?? '')
      if (!isNaN(v)) this.vol = v
      if (cfg.takes) this.ready = this.loadTakes(cfg.takes)
    }
  }

  // call from a user gesture (a click) so the browser lets audio start
  ensure() {
    if (typeof window === 'undefined') return
    // one shared AudioContext for the whole arcade (see lib/arcade/audioContext) —
    // this manager just hangs its own master gain off it. No per-game context, so
    // visiting many games never exhausts the browser's context cap.
    const ac = getSharedAudioContext()
    if (!ac) return
    this.ac = ac
    if (!this.master) {
      this.master = ac.createGain()
      this.master.gain.value = this.muted ? 0 : this.vol
      this.master.connect(ac.destination)
      this.eng = makeEngine(ac, this.master)
    }
    // resume + iOS silent-blip unlock, inside this gesture (idempotent)
    unlockAudio()
  }

  // rows + take bytes load AND DECODE on page load (s2b), so the first event of a page (mostly `start`) is already the take. Only yay
  // rows have any: with every row proposed the map is empty, nothing is fetched and no AudioContext is made here. decodeAudioData
  // works on the shared context while it is still suspended (pre-gesture); ensure() resumes it.
  private async loadTakes(game: string) {
    const m = gameTakes(await loadRows(), game, window.location.search, { attract: this.cfg.attract })
    this.takeMap = m
    const pr = probe()
    if (pr) pr.takes[game] = Object.fromEntries([...m].map(([k, v]) => [k, v.files]))
    if (!m.size) return
    const ac = getSharedAudioContext()
    for (const { files } of m.values()) for (const url of files) {
      if (this.dec.has(url)) continue
      pr?.fetched.push(url)
      const d = fetch(url).then(r => (r.ok ? r.arrayBuffer() : null))
        .then(a => (a && ac ? ac.decodeAudioData(a) : null)).catch(() => null)
        .then(b => { if (b) this.bufs.set(url, b); return b })
      this.dec.set(url, d)
    }
  }

  /** the event's yayed take: decoded (play now), still decoding (`wait`), or null = play the synth cue as before (no yay row) */
  private takeFor(id: Id): { url: string; buf: AudioBuffer; vol: number } | { url: string; wait: Promise<AudioBuffer | null>; vol: number } | null {
    const t = this.takeMap?.get(id); if (!t) return null
    const url = t.files[Math.floor(Math.random() * t.files.length)], buf = this.bufs.get(url)
    if (buf) return { url, buf, vol: t.vol }
    const wait = this.dec.get(url)
    return wait ? { url, wait, vol: t.vol } : null
  }

  private playTake(id: Id, take: { url: string; buf: AudioBuffer; vol: number }, t0: number) {
    const ac = this.ac!, hold = this.cfg.holds?.[id]
    probe()?.played.push({ game: this.cfg.takes!, id, url: take.url, gain: TAKE_GAIN * take.vol }) // gain: the row's vol, as played
    const lp = this.loops[id]
    if (hold && lp) { lp.last = performance.now(); return }
    const src = ac.createBufferSource(), g = ac.createGain()
    src.buffer = take.buf; g.gain.value = TAKE_GAIN * take.vol
    src.connect(g).connect(this.master!)
    if (!hold) { src.start(t0); return }
    src.loop = true; src.start(t0)
    const l = { src, g, last: performance.now(), timer: 0 }
    l.timer = window.setInterval(() => {
      if (performance.now() - l.last < hold) return
      window.clearInterval(l.timer); delete this.loops[id]
      const now = ac.currentTime
      g.gain.setTargetAtTime(0, now, 0.05); try { src.stop(now + 0.3) } catch { /* already stopped */ }
    }, 50)
    this.loops[id] = l
  }

  play(id: Id) {
    if (this.gate.onEvent(id)) this.stopLoop('attract') // s4: a run began: the title loop stops the instant it does, muted or not
    if (!this.eng || !this.ac || this.muted) return
    if (this.ac.state !== 'running') return
    const now = this.ac.currentTime
    const gap = this.cfg.throttle?.[id]
    if (gap) {
      const prev = this.lastAt[id] // s2b: unset = never played (a `?? -1` muted a long-gap event in the context's first seconds)
      if (prev !== undefined && now - prev < gap / 1000) return
      this.lastAt[id] = now
    }
    const take = this.takeFor(id)
    if (take && 'buf' in take) { this.playTake(id, take, now + 0.01); return }
    if (take) { this.deferTake(id, take); return }
    this.synth(id)
  }
  private synth(id: Id) {
    const cue = this.patch[id]
    if (cue && this.eng && this.ac) cue(this.eng, this.ac.currentTime + 0.01)
  }
  // s2b: the take is still decoding (an event right after load): play IT when it lands, if that is soon (lateTake); a failed decode
  // falls back to the synth. One deferred play per event; repeats while waiting are dropped (a held event's next pulse re-asks).
  private deferTake(id: Id, take: { url: string; wait: Promise<AudioBuffer | null>; vol: number }) {
    if (this.waiting.has(id)) return
    this.waiting.add(id)
    const t0 = performance.now()
    void take.wait.then(buf => {
      this.waiting.delete(id)
      const what = lateTake(!!buf, performance.now() - t0)
      if (what === 'take' && buf && this.ac && !this.muted) { this.playTake(id, { url: take.url, buf, vol: take.vol }, this.ac.currentTime + 0.01); return }
      probe()?.missed.push({ game: this.cfg.takes!, id })
      if (what === 'synth' && !this.muted) this.synth(id)
    })
  }

  // ── s4: ambience loops (the hall's room, a cabinet's title-screen attract). Take-only: no row yay (or ?take=) = no loop, no synth,
  // no listener, no AudioContext made. armLoop(id) on the screen the loop belongs to; it starts on a context already running (you
  // came from the hall) or on the page's next click / key, and the returned cleanup stops it (leaving the screen). Rides the
  // manager master, so the cabinet's mute silences it.
  /** s4: does this event resolve to a take right now (a yay row, or a check's ?take=)? false while the rows are still loading */
  hasTake(id: string) { return !!this.takeMap?.has(id as Id) }
  armLoop(id: string): () => void {
    if (typeof window === 'undefined') return () => {}
    let on = true
    this.gate.arm()
    const go = () => { if (on) { this.ensure(); this.startLoop(id) } }
    // deferred a tick: the click that STARTS a run runs its handler (play('start') -> the gate) before this lands
    const onGesture = () => { window.setTimeout(go, 0); off() }
    const off = () => { window.removeEventListener('click', onGesture, true); window.removeEventListener('keydown', onGesture, true) }
    void this.ready.then(() => {
      if (!on || !this.takeMap?.has(id as Id)) return
      if (peekSharedAudioContext()?.state === 'running') go()
      else { window.addEventListener('click', onGesture, true); window.addEventListener('keydown', onGesture, true) }
    })
    return () => { on = false; off(); this.stopLoop(id) }
  }
  startLoop(id: string) {
    if (!this.gate.may(id) || this.amb.has(id)) return
    const take = this.takeFor(id as Id); if (!take) return
    this.amb.set(id, 'pending')
    const begin = (buf: AudioBuffer) => {
      if (this.amb.get(id) !== 'pending' || !this.ac || !this.master || !this.gate.may(id)) { if (this.amb.get(id) === 'pending') this.amb.delete(id); return }
      const ac = this.ac, src = ac.createBufferSource(), g = ac.createGain(), now = ac.currentTime
      src.buffer = buf; src.loop = true
      g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(TAKE_GAIN * take.vol, now + 0.5)
      src.connect(g).connect(this.master); src.start(now + 0.01)
      this.amb.set(id, { src, g })
      const pr = probe(); pr?.played.push({ game: this.cfg.takes!, id, url: take.url }); if (pr) pr.looping[`${this.cfg.takes}:${id}`] = take.url
    }
    if ('buf' in take) begin(take.buf)
    else void take.wait.then(b => { if (b) begin(b); else this.amb.delete(id) })
  }
  stopLoop(id: string) {
    const l = this.amb.get(id); if (!l) return
    this.amb.delete(id)
    if (l === 'pending') return
    const now = l.src.context.currentTime
    l.g.gain.cancelScheduledValues(now); l.g.gain.setTargetAtTime(0, now, 0.04); try { l.src.stop(now + 0.25) } catch { /* stopped */ }
    const pr = probe(); if (pr) { delete pr.looping[`${this.cfg.takes}:${id}`]; pr.stopped.push({ game: this.cfg.takes!, id, at: performance.now() }) }
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.master) this.master.gain.value = m ? 0 : this.vol
    if (typeof window !== 'undefined') localStorage.setItem(`${this.key}.muted`, m ? '1' : '0')
  }
  isMuted() {
    return this.muted
  }
  setVolume(v: number) {
    this.vol = v
    if (this.master && !this.muted) this.master.gain.value = v
    if (typeof window !== 'undefined') localStorage.setItem(`${this.key}.vol`, String(v))
  }
  volume() {
    return this.vol
  }
}
