// M298 s2 cheap-audio engine: voice cap + stealing, remote cull, decode-once cache, music crossfade + combat + rest.
// Run: npx tsx src/app/shimmer/open/shared/audio-engine.test.ts
import { VoicePool, RemoteGate, BufferCache, MusicPlan, VOICE_CAP, REMOTE_RANGE, REMOTE_PER_SEC, HEAR_MAX, XFADE_S, REST_MIN_S, REST_MAX_S, COMBAT_HOLD_S, type Voice, type VoiceKind, engineRateFor, squealRateFor, CAR_IDLE_RPM, CAR_SHIFT_RPM, REC_RATE_IDLE, REC_RATE_SHIFT } from './audio-engine'

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

const run = async () => {
  // ── 1. voice cap + stealing ──
  ok(VOICE_CAP >= 16 && VOICE_CAP <= 24, `cap ${VOICE_CAP} sits in Alex's 16-24`)
  {
    const pool = new VoicePool(), stopped: string[] = []
    const v = (id: string, kind: VoiceKind, level: number, start: number, end = 10): Voice => ({ id, kind, level, start, end, stop: () => stopped.push(id) })
    let live = 0, maxLive = 0
    for (let i = 0; i < 40; i++) { if (pool.admit('own', 0.5, 0)) pool.add(v('b' + i, 'own', 0.5, i * 0.001)); live = pool.count(0); maxLive = Math.max(maxLive, live) }
    ok(maxLive === VOICE_CAP, `a burst of 40: never more than the cap live (max ${maxLive})`)
    ok(pool.stolen === 40 - VOICE_CAP && stopped[0] === 'b0', `the OLDEST equal voice is stolen first (stolen ${pool.stolen}, first ${stopped[0]})`)
    ok(pool.count(10.5) === 0, 'finished voices free their slot (prune by end time)')
  }
  {
    const pool = new VoicePool(4), stopped: string[] = []
    const add = (id: string, kind: VoiceKind, level: number, start: number) => { if (pool.admit(kind, level, start)) pool.add({ id, kind, level, start, end: 99, stop: () => stopped.push(id) }) }
    add('loud', 'own', 0.9, 0); add('quiet', 'own', 0.1, 1); add('ui1', 'ui', 0.05, 2); add('far', 'remote', 0.8, 3)
    add('new-own', 'own', 0.5, 4)
    ok(stopped[0] === 'far', `over the cap a remote voice goes before own ones (stole ${stopped[0]})`)
    add('new-own2', 'own', 0.5, 5)
    ok(stopped[1] === 'quiet', `then the QUIETEST own voice (stole ${stopped[1]})`)
    ok(!stopped.includes('ui1'), 'the UI voice is never stolen, even though it is the quietest')
    add('remote2', 'remote', 1, 6)
    ok(stopped.length === 2 && pool.refused === 1, 'a remote voice never steals an own voice: refused instead')
    const p2 = new VoicePool(2); p2.admit('ui', 1, 0); p2.add({ kind: 'ui', level: 1, start: 0, end: 9, stop: () => {} }); p2.add({ kind: 'ui', level: 1, start: 0, end: 9, stop: () => {} })
    ok(!p2.admit('ui', 1, 1) && !p2.admit('own', 1, 1) && p2.count(1) === 2, 'a pool full of UI refuses: UI is never stolen')
    const p3 = new VoicePool(1); p3.add({ kind: 'own', level: 0.2, start: 0, end: 9, stop: () => {} })
    ok(p3.admit('ui', 0.1, 1) && p3.stolen === 1, 'a UI sound steals a game voice when full')
  }
  // ── 2. remote cull ──
  {
    const g = new RemoteGate(), L = { x: 0, y: 0, z: 0 }
    ok(!g.hear(L, { x: REMOTE_RANGE + 1, y: 0, z: 0 }, true, 0, 'p1'), `a remote sound ${REMOTE_RANGE + 1} m off is culled`)
    ok(g.hear(L, { x: REMOTE_RANGE - 1, y: 0, z: 0 }, true, 0, 'p1'), `a remote sound ${REMOTE_RANGE - 1} m off is heard`)
    ok(g.hear(L, { x: REMOTE_RANGE + 5, y: 0, z: 0 }, false, 0), 'the keeper\'s own positional sound at the same distance is NOT culled by the remote range')
    ok(!g.hear(L, { x: HEAR_MAX + 1, y: 0, z: 0 }, false, 0), `any positional sound past ${HEAR_MAX} m is culled`)
    ok(g.hear(L, undefined, true, 0), 'a 2D sound has no distance to cull')
    let heard = 0; for (let i = 0; i < 10; i++) if (g.hear(L, { x: 3, y: 0, z: 0 }, true, 5 + i * 0.05, 'p2')) heard++
    ok(heard === REMOTE_PER_SEC, `one remote player: at most ${REMOTE_PER_SEC} voices a second (${heard} of 10)`)
    ok(g.hear(L, { x: 3, y: 0, z: 0 }, true, 6.6, 'p2'), 'the window slides: heard again a second later')
    ok(g.hear(L, { x: 3, y: 0, z: 0 }, true, 5.2, 'p3'), 'another player has its own allowance')
  }
  // ── 3. decode once, lazily ──
  {
    let loads = 0; const resolvers: Array<() => void> = []
    const cache = new BufferCache<{ n: number }>(() => { loads++; return new Promise(r => resolvers.push(() => r({ n: loads }))) })
    ok(loads === 0 && cache.state('a.ogg') === 'none', 'lazy: nothing loads until a sound asks')
    for (let i = 0; i < 50; i++) cache.get('a.ogg')
    ok(loads === 1 && cache.decodes === 1, `50 asks while loading: ONE decode (${loads})`)
    for (let i = 0; i < 5; i++) cache.warm('a.ogg')
    ok(loads === 1, `preload (warm) x5 on a loading url: still ONE decode (${loads})`)
    resolvers.forEach(f => f()); await new Promise(r => setTimeout(r, 0))
    const b1 = cache.get('a.ogg'), b2 = cache.get('a.ogg')
    ok(!!b1 && b1 === b2 && loads === 1, 'ready: every play shares the same buffer, no re-decode')
    cache.warm('a.ogg'); cache.get('a.ogg'); ok(loads === 1 && cache.get('a.ogg') === b1, 'warm/get on a ready url: no re-decode, same buffer')
    const bad = new BufferCache<number>(() => { loads++; return Promise.reject(new Error('404')) }); const l0 = loads
    bad.get('x'); await new Promise(r => setTimeout(r, 0)); bad.get('x'); bad.get('x')
    ok(loads - l0 === 1 && bad.state('x') === 'fail', 'a failed url is cached as failed: no retry storm')
  }
  // ── 4-5. music: crossfade scheduling, day/night, silence without a source, combat layer, rest ──
  {
    const src = new Map<string, string>([['music-garden-day', 'g-day.ogg'], ['music-garden-night', 'g-night.ogg'], ['music-settlements-day', 's-day.ogg'], ['music-garden-combat', 'g-fight.ogg']])
    const plan = new MusicPlan(s => src.get(s) ?? null, () => 0.5)
    let ops = plan.update(0, { place: 'garden', night: false, combat: false })
    ok(ops.length === 1 && ops[0].op === 'start' && ops[0].slot === 'music-garden-day' && ops[0].fade === XFADE_S && !(ops[0] as { loop: boolean }).loop, 'entering the garden by day: the day track fades in')
    ok(plan.update(1, { place: 'garden', night: false, combat: false }).length === 0, 'same scene: no ops')
    ops = plan.update(2, { place: 'settlements', night: false, combat: false })
    ok(ops.length === 2 && ops[0].op === 'stop' && ops[0].slot === 'music-garden-day' && ops[1].op === 'start' && ops[1].slot === 'music-settlements-day' && ops.every(o => o.fade === XFADE_S), 'an area border: the old track fades out WHILE the new fades in (one crossfade)')
    ok(XFADE_S >= 3 && XFADE_S <= 5, `crossfade ${XFADE_S} s sits in 3-5 s`)
    ops = plan.update(3, { place: 'wilds-woods', night: false, combat: false })
    ok(ops.length === 1 && ops[0].op === 'stop' && plan.phase === 'idle', 'an area with no source: fade to silence, nothing started')
    ops = plan.update(4, { place: 'garden', night: true, combat: false })
    ok(ops.length === 1 && ops[0].op === 'start' && ops[0].slot === 'music-garden-night', 'the night variant from the day-cycle')
    ops = plan.update(5, { place: 'garden', night: false, combat: false })
    ok(ops.length === 2 && ops[0].slot === 'music-garden-night' && ops[1].slot === 'music-garden-day', 'a day/night flip crossfades')
    ops = plan.update(6, { place: 'garden', night: false, combat: true })
    ok(ops.length === 1 && ops[0].op === 'start' && ops[0].layer === 'combat' && (ops[0] as { loop: boolean }).loop, 'a fight: the combat layer fades in OVER the area track (looped)')
    ops = plan.update(7, { place: 'garden', night: false, combat: false })
    ok(ops.length === 0, 'M518: the fight just read off: the combat layer HOLDS (COMBAT_HOLD_S)')
    ops = plan.update(7 + COMBAT_HOLD_S, { place: 'garden', night: false, combat: false })
    ok(ops.length === 1 && ops[0].op === 'stop' && ops[0].layer === 'combat', 'the fight over past the hold: the combat layer fades out, the area track stays')
    plan.ended(100, 'music-garden-day')
    ok(plan.phase === 'resting' && plan.restUntil === 100 + REST_MIN_S + 0.5 * (REST_MAX_S - REST_MIN_S), `the track ends: music rests ${plan.restUntil - 100} s`)
    ok(plan.update(150, { place: 'garden', night: false, combat: false }).length === 0 && plan.update(160, { place: 'settlements', night: false, combat: false }).length === 0, 'resting: no music starts, even across an area border')
    ops = plan.update(100 + 121, { place: 'garden', night: false, combat: false })
    ok(ops.length === 1 && ops[0].op === 'start' && ops[0].slot === 'music-garden-day', 'the rest is over: the next track starts')
    const lo = new MusicPlan(() => 'x', () => 0), hi = new MusicPlan(() => 'x', () => 0.999999)
    lo.update(0, { place: 'garden', night: false, combat: false }); hi.update(0, { place: 'garden', night: false, combat: false }); lo.ended(0, 'music-garden-day'); hi.ended(0, 'music-garden-day')
    ok(Math.abs(lo.restUntil - 60) < 1e-6 && Math.abs(hi.restUntil - 180) < 1e-3, `rest bounds 1-3 min (${lo.restUntil}..${hi.restUntil.toFixed(1)})`)
    const none = new MusicPlan(() => null)
    ok(none.update(0, { place: 'garden', night: false, combat: true }).length === 0, 'no source anywhere (today: every music row is needed): no op, no element')
    plan.ended(300, 'music-nope'); ok(plan.phase === 'playing', 'a stale ended() for another slot is ignored')
  }
  // ── the adapter applies a crossfade as linear gain ramps on the audio clock ──
  {
    ;(globalThis as { window?: unknown }).window = undefined
    const music = await import('./music')
    const ramps: Array<{ g: number; t: number; v: number }> = []; let gid = 0
    const mkGain = () => { const id = gid++; return { gain: { value: 0, cancelScheduledValues() {}, setValueAtTime(v: number) { this.value = v }, linearRampToValueAtTime(v: number, t: number) { ramps.push({ g: id, t, v }) } }, connect() {}, disconnect() {} } }
    const c = { currentTime: 10, createGain: mkGain, createMediaElementSource: () => ({ connect() {}, disconnect() {} }), destination: {} } as unknown as AudioContext
    const els: Array<{ src: string; played: boolean; loop: boolean }> = []
    const make = (u: string) => { const e = { src: u, played: false, loop: false, crossOrigin: '', preload: '', addEventListener() {}, play() { e.played = true; return Promise.resolve() }, pause() {}, removeAttribute() {}, load() {} }; els.push(e); return e as unknown as HTMLAudioElement }
    // M298 s3: a slot's playlist = its proposed|yay track rows with files; needed / nay / other slots never play
    const R = (id: string, status: string, slot: string, f?: string) => ({ id, area: 'music', status, note: '', slot, files: f ? [f] : undefined }) as never
    const rows = [R('music-g-day-2', 'proposed', 'music-g-day', 'b.ogg'), R('music-g-day-1', 'yay', 'music-g-day', 'a.ogg'), R('music-g-day-3', 'nay', 'music-g-day', 'c.ogg'),
      R('music-g-day-10', 'proposed', 'music-g-day', 'j.ogg'), R('music-g-night-1', 'proposed', 'music-g-night', 'n.ogg'), R('music-x-day', 'needed', 'music-x-day')]
    const pl = music.slotPlaylist(rows, 'music-g-day')
    ok(pl.join() === 'a.ogg,b.ogg,j.ogg', `playlist: proposed + yay takes in numeric id order, nay dropped (${pl.join()})`)
    ok(music.slotPlaylist(rows, 'music-x-day').length === 0 && music.slotPlaylist(rows, 'music-g-night').join() === 'n.ogg', 'a needed slot is silent; slots do not leak into each other')
    // the shipped registry: garden day has its two Suno takes; rotation is stable between calls and steps on nextTake
    const g1 = music.musicSource('music-garden-day'), g1b = music.musicSource('music-garden-day'); music.nextTake('music-garden-day'); const g2 = music.musicSource('music-garden-day')
    ok(!!g1 && g1 === g1b && !!g2 && g2 !== g1 && /\/open\/music\/garden-day-[12]\.ogg$/.test(g2), `musicSource stable (${g1}) then the next take (${g2})`)
    ok(music.musicSource('music-wilds-rock-day') === null && music.musicSource('music-crucible-combat') === null && music.musicSource('music-nyx-day') === null, 'an area without a track stays silent (no placeholder)')
    music.applyOps([{ op: 'start', slot: 'a', url: 'a.ogg', fade: XFADE_S, loop: false, layer: 'area' }], c, {} as AudioNode, make, () => {})
    music.applyOps([{ op: 'stop', slot: 'a', fade: XFADE_S, layer: 'area' }, { op: 'start', slot: 'b', url: 'b.ogg', fade: XFADE_S, loop: false, layer: 'area' }], c, {} as AudioNode, make, () => {})
    ok(els.length === 2 && els.every(e => e.played) && els[0].src === 'a.ogg', 'each track is ONE streamed media element (no buffer decode), played on start')
    const up = ramps.filter(r => r.v === 1), down = ramps.filter(r => r.v === 0)
    ok(up.length === 2 && down.length === 1 && down[0].g === up[0].g && down[0].t === 10 + XFADE_S && up[1].t === 10 + XFADE_S && up[1].g !== down[0].g, 'crossfade: A ramps to 0 and B ramps to 1 over the same window on the audio clock')
  }
  // M338 s2: a recorded courser take follows the model: rpm -> rate (monotone, idle..shift), squeal rate bounded (M425: wind removed)
  ok(engineRateFor(CAR_IDLE_RPM) === REC_RATE_IDLE && engineRateFor(CAR_SHIFT_RPM) === REC_RATE_SHIFT, 'recorded engine: idle rate / shift rate')
  ok(engineRateFor(3000) > engineRateFor(2000) && engineRateFor(0) === REC_RATE_IDLE && engineRateFor(99999) === REC_RATE_SHIFT, 'recorded engine: rate climbs with rpm, clamped')
  ok(squealRateFor(9999) === 1.4 && squealRateFor(0) === 0.7, 'recorded squeal rate bounded')
  console.log(fails ? `FAIL (${fails})` : 'PASS')
  process.exit(fails ? 1 : 0)
}
void run()
