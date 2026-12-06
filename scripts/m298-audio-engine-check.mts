// ── M298 s2 CHEAP-AUDIO ENGINE, ON THE LIVE PAGE (2026-11-29, sprites) ─────────────────────────────────────────────────────
// A fresh guest at 1280x720 (was 390x844 before M305) in the garden (Alex's save never touched). An independent instrument counts every AudioNode the page
// creates (AudioContext.prototype.create* wrapped before load), so "no node" is measured by the browser, not by the engine's word.
//   1. a burst of 40 yay sounds in one frame: live voices never exceed the cap; stealing happened
//   2. a remote player's sound past the range creates ZERO nodes (and is counted culled); one inside the range does make nodes
//   3. music: with every music row `needed`, the garden makes no media element at all; the real page wiring reports place=garden
//   4. a synth placeholder track (made in-page by THIS check, a WAV blob; nothing shipped) fed to music-garden-day fades in;
//      an area change (pinned to settlements) crossfades: A's gain ramps down while B's ramps up, both read off the audio clock
//   5. B plays to its end: the music RESTS 60-180 s · 0 page errors
//   npx tsx scripts/m298-audio-engine-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 720 })   // M305: desktop only (a 390 touch viewport now lands on /desktop-only)
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const w = window as any; w.__nodes = 0
    const AC = (w.AudioContext ?? w.webkitAudioContext); if (!AC) return
    for (const k of Object.getOwnPropertyNames(BaseAudioContext.prototype)) {
      if (!k.startsWith('create') || k === 'createBuffer' || k === 'createPeriodicWave') continue
      const f = (BaseAudioContext.prototype as any)[k]; if (typeof f !== 'function') continue
      ;(BaseAudioContext.prototype as any)[k] = function (...a: unknown[]) { w.__nodes++; return f.apply(this, a) }
    }
    const fm = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (el: HTMLMediaElement) { w.__nodes++; w.__mediaSources = (w.__mediaSources ?? 0) + 1; return fm.call(this, el) }
  })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__sfx?.engine && !!(window as any).__music, { timeout: 180000 })
  await dismissStartCard(p)
  await sleep(2500)

  // 3 (first, before any music is fed): needed rows are silent and cost nothing; the page reports where you are
  const m0 = await p.evaluate(() => (window as any).__music.state())
  ok(m0.place === 'garden', `3. the page's real wiring: music place = ${m0.place}`)
  // (M298 s3: the garden now plays its real Suno tracks; 'a slot with no track stays silent' moved to the unit test + m298s3-music-check)

  // 1. burst of 40
  const burst = await p.evaluate(() => {
    const s = (window as any).__sfx; s.play('ui-tap'); const before = s.engine()
    let max = 0; for (let i = 0; i < 40; i++) { s.play('step-grass'); max = Math.max(max, s.engine().live) }
    return { before, max, after: s.engine() }
  })
  ok(burst.max <= burst.after.cap && burst.max >= Math.min(burst.after.cap, 10), `1. 40 sounds in one burst: max ${burst.max} live, cap ${burst.after.cap}`)
  ok(burst.after.stolen - burst.before.stolen >= 40 - burst.after.cap - 1, `   over the cap voices were stolen (${burst.after.stolen - burst.before.stolen}), refused ${burst.after.refused}`)

  // 2. remote cull, measured by the node counter
  await sleep(600)   // let the burst's short voices end so the positive control has room
  const cull = await p.evaluate(() => {
    const w = window as any, s = w.__sfx, L = s.engine().listener
    const n0 = w.__nodes, c0 = s.engine().culled
    s.play('hollow-hit', { at: { x: L.x + 40, y: L.y, z: L.z }, remote: true, from: 'peer-far' })
    const n1 = w.__nodes, c1 = s.engine().culled
    s.play('hollow-hit', { at: { x: L.x + 6, y: L.y, z: L.z }, remote: true, from: 'peer-near' })
    return { far: n1 - n0, culled: c1 - c0, near: w.__nodes - n1 }
  })
  ok(cull.far === 0 && cull.culled === 1, `2. a remote sound 40 m off: ${cull.far} nodes created, culled +${cull.culled}`)
  ok(cull.near > 0, `   positive control: a remote sound 6 m off creates nodes (${cull.near})`)

  // 4. the placeholder track: crossfade on an area change
  await p.evaluate(() => {
    const wav = (hz: number, secs: number) => {
      const sr = 8000, n = sr * secs, b = new ArrayBuffer(44 + n * 2), v = new DataView(b)
      const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)) }
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
      v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true)
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / sr * hz * 2 * Math.PI) * 3000, true)
      return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))
    }
    const m = (window as any).__music
    m.override('music-wilds-rock-day', wav(220, 30)); m.override('music-wilds-rock-night', wav(220, 30)); m.override('music-settlements-day', wav(330, 14)); m.override('music-settlements-night', wav(330, 14))
    m.pin('wilds-rock')   // s3: the garden plays a real track now, so the test tracks go to two places that have none (rock, settlements)
  })
  const sample = async (ms: number) => { const out: any[] = []; for (let t = 0; t <= ms; t += 700) { out.push(await p.evaluate(() => (window as any).__music.state())); await sleep(700) } return out }
  const fadeIn = await sample(4900)
  const gA = fadeIn.map(s => s.tracks.find((t: any) => t.slot.startsWith('music-wilds-rock') && !t.dying)?.gain ?? -1)
  ok(fadeIn[0].current?.startsWith('music-wilds-rock') && gA.at(-1)! > 0.9 && gA[0] < 0.5 && gA.every((g, i) => i === 0 || g >= gA[i - 1] - 1e-6), `4. the test track fades in: ${gA.map(g => g.toFixed(2)).join(' ')}`)
  const tr = fadeIn.at(-1).tracks.filter((t: any) => t.slot.startsWith('music-wilds-rock'))
  ok(tr.length === 1 && tr[0].t > 1 && !tr[0].paused, `   ONE media element for the slot, streaming (t=${tr[0]?.t?.toFixed?.(1)} s)`)
  await p.evaluate(() => (window as any).__music.pin('settlements'))
  const xf = await sample(5600)
  const a = xf.map(s => s.tracks.find((t: any) => t.slot.startsWith('music-wilds-rock'))?.gain ?? 0), b = xf.map(s => s.tracks.find((t: any) => t.slot.startsWith('music-settlements'))?.gain ?? -1)
  ok(xf[0].current?.startsWith('music-settlements'), `   area change -> current ${xf[0].current}`)
  ok(a[0] > 0.5 && a.slice(1).some(g => g > 0.05 && g < 0.95) && a.at(-1)! < 0.05 && a.every((g, i) => i === 0 || g <= a[i - 1] + 1e-6), `   A ramps DOWN: ${a.map(g => g.toFixed(2)).join(' ')}`)
  ok(b[0] < 0.5 && b.slice(1).some(g => g > 0.05 && g < 0.95) && b.at(-1)! > 0.9 && b.every((g, i) => i === 0 || g >= b[i - 1] - 1e-6), `   B ramps UP: ${b.map(g => g.toFixed(2)).join(' ')}`)
  // 5. rest after B ends (14 s track)
  let st: any = null
  for (let i = 0; i < 20; i++) { await sleep(1000); st = await p.evaluate(() => (window as any).__music.state()); if (st.phase === 'resting') break }
  ok(st?.phase === 'resting' && st.restIn > 50 && st.restIn <= 180, `5. the track ended: music rests ${st?.restIn?.toFixed?.(0)} s (phase ${st?.phase})`)
  await p.evaluate(() => (window as any).__music.pin(null))
  ok(errs.length === 0, `   0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
