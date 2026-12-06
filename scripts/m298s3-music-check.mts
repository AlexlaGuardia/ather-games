// ── M298 s3 MUSIC IN, ON THE LIVE PAGE (2026-11-30, world) ────────────────────────────────────────────────────────────────
// A fresh guest at 1280x720 (desktop only, M305), audio output muted (--mute-audio: the elements and the AudioContext still run).
// Real shipped tracks (Suno, /open/music/*.ogg, sounds.json rows `proposed`), no overrides. Independent instruments installed before
// load: decodeAudioData input sizes, every fetch() url, every createMediaElementSource, and the browser's own media requests.
//   1. the garden by day plays a garden-day track: a media element, playing, src = /open/music/garden-day-<n>.ogg
//   2. night (the day-cycle clock pinned to 23 in this tab) swaps to a garden-night track; back to 14 swaps to day again
//   3. into the Wilds (travel to a waymark): a wilds-<biome> track is playing within 5 s of the zone change, the garden track fades out
//   4. a fight (a Hollow out of wander) brings the combat layer in; the fight over (the Hollows gone) fades it out
//   5. Options > Sound > music slider to 0: the music bus gain is 0 and the level persists
//   6. no music is ever decoded into an AudioBuffer (no decode >= 400 KB, no fetch() of /open/music/), streams are media requests
//   7. 0 page errors. Also prints the repo note (bytes of public/open/music) when run from the repo.
//   npx tsx scripts/m298s3-music-check.mts [--url https://ather.games] [--gl d3d12|swiftshader]
import puppeteer from 'puppeteer-core'
import { readdirSync, statSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), gl = flag('--gl', 'd3d12')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
try { const d = 'public/open/music'; const b = readdirSync(d).reduce((s, f) => s + statSync(`${d}/${f}`).size, 0); console.log(`repo note: public/open/music = ${readdirSync(d).length} files, ${(b / 1048576).toFixed(1)} MB`) } catch { /* not in the repo */ }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...glArgs] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 720 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  const media: string[] = []; p.on('request', r => { if (r.url().includes('/open/music/')) media.push(`${r.resourceType()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const w = window as any; w.__decodes = []; w.__fetches = []; w.__mediaSources = 0
    const dec = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = function (b: ArrayBuffer, ...a: any[]) { w.__decodes.push(b?.byteLength ?? -1); return (dec as any).call(this, b, ...a) }
    const f0 = window.fetch; window.fetch = function (i: any, o?: any) { try { w.__fetches.push(String(i?.url ?? i)) } catch { /* fine */ } return f0.call(this, i, o) } as typeof fetch
    const fm = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (el: HTMLMediaElement) { w.__mediaSources++; return fm.call(this, el) }
  })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__music?.hour, { timeout: 240000 })
  await dismissStartCard(p, 30000).catch(() => false)
  const st = () => p.evaluate(() => (window as any).__music.state())
  const live = (s: any, layer: string, re: RegExp) => s.tracks.find((t: any) => t.layer === layer && !t.dying && re.test(t.src) && !t.paused)
  const until = async (f: (s: any) => boolean, ms: number) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await st(); if (f(s)) return { s, ms: Date.now() - t0 }; await sleep(250) } return { s: await st(), ms: -1 } }

  // 1. garden by day
  const r1 = await until(s => !!live(s, 'area', /\/open\/music\/garden-day-\d+\.ogg$/) && live(s, 'area', /garden-day/).t > 1, 25000)
  const t1 = live(r1.s, 'area', /garden-day/)
  ok(r1.ms >= 0 && r1.s.place === 'garden' && r1.s.current === 'music-garden-day', `1. garden by day: ${t1?.src ?? 'no track'} playing (t=${t1?.t?.toFixed?.(1)} s, gain ${t1?.gain?.toFixed?.(2)}, place ${r1.s.place}, current ${r1.s.current})`)

  // 2. night swaps to a night variant, in place
  await p.evaluate(() => (window as any).__music.hour(23))
  const r2 = await until(s => { const n = live(s, 'area', /\/open\/music\/garden-night-\d+\.ogg$/); return !!n && n.gain > 0.9 }, 9000)
  const old2 = r2.s.tracks.filter((t: any) => /garden-day/.test(t.src) && !t.dying)
  ok(r2.ms >= 0 && old2.length === 0, `2. night: ${live(r2.s, 'area', /garden-night/)?.src ?? 'no night track'} faded in (${r2.ms} ms), the day track gone or fading`)
  await p.evaluate(() => (window as any).__music.hour(14))
  const r2b = await until(s => !!live(s, 'area', /garden-day-\d+\.ogg$/), 6000)
  ok(r2b.ms >= 0, `   and day again: ${live(r2b.s, 'area', /garden-day/)?.src ?? 'none'}`)

  // 3. into the Wilds
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  let zoneAt = -1; const tz = Date.now()
  while (Date.now() - tz < 120000) { if ((await p.evaluate(() => (window as any).__ather.zone()).catch(() => '')) === 'wilds') { zoneAt = Date.now(); break } await sleep(200) }
  ok(zoneAt > 0, `3. travelled into the Wilds (${zoneAt > 0 ? Date.now() - tz : -1} ms)`)
  const r3 = await until(s => !!live(s, 'area', /\/open\/music\/wilds-[a-z]+-day-\d+\.ogg$/), 5000)
  const w3 = live(r3.s, 'area', /wilds-/)
  ok(r3.ms >= 0, `   a Wilds track is playing ${r3.ms} ms after the zone change: ${w3?.src ?? 'none'} (place ${r3.s.place})`)
  const r3b = await until(s => { const w = live(s, 'area', /wilds-/); return !!w && w.gain > 0.9 && !s.tracks.some((t: any) => /garden-/.test(t.src) && t.gain > 0.05) }, 8000)
  ok(r3b.ms >= 0, `   crossfade done: Wilds gain ${live(r3b.s, 'area', /wilds-/)?.gain?.toFixed?.(2)}, garden tracks ${r3b.s.tracks.filter((t: any) => /garden-/.test(t.src)).map((t: any) => t.gain.toFixed(2)).join(',') || 'gone'}`)
  const biome = /^wilds-([a-z]+)$/.exec(r3.s.place ?? '')?.[1] ?? 'meadow'

  // 4. a fight brings the combat layer
  await p.evaluate(() => { const a = (window as any).__ather; a.spawn(0, -5, 'shambler'); a.spawn(2, -6, 'shambler') })
  await sleep(1500)
  await p.evaluate(() => { for (const h of (window as any).__ather.combat().hollows) if (h.state === 'wander') { h.state = 'chase'; h.t = 5 } })
  const cre = new RegExp(`/open/music/wilds-${biome}-combat-\\d+\\.ogg$`)
  const r4 = await until(s => { const c = live(s, 'combat', cre); return !!c && c.gain > 0.9 }, 8000)
  ok(r4.ms >= 0 && !!r4.s.combat, `4. a fight: combat layer ${live(r4.s, 'combat', /combat/)?.src ?? 'none'} in (${r4.ms} ms), area track still there: ${!!live(r4.s, 'area', /wilds-/)}`)
  await p.evaluate(() => { const c = (window as any).__ather.combat(); c.hollows.length = 0 })
  const r4b = await until(s => !s.combat && !s.tracks.some((t: any) => t.layer === 'combat' && !t.dying), 8000)
  ok(r4b.ms >= 0, `   the fight over: combat layer fading out (${r4b.ms} ms)`)

  // 5. the music slider
  await p.keyboard.press('KeyO')
  await p.waitForSelector('[data-panel="options"]', { timeout: 10000 }).catch(() => null); await sleep(800)
  await p.evaluate(() => { const b = [...document.querySelectorAll<HTMLElement>('[data-panel="options"] button')].find(e => /^Sound$/.test(e.textContent ?? '')); b?.click() })
  await sleep(600)
  const set = await p.evaluate(() => {
    const i = document.querySelector<HTMLInputElement>('[data-music-volume] input[type=range]'); if (!i) return false
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, '0'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return true
  })
  await sleep(500)
  const bus = await p.evaluate(() => (window as any).__music.bus()), saved = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('open:sfx-buses.v1') ?? 'null')?.music } catch { return null } })
  ok(set && bus === 0 && saved === 0, `5. Options > Sound > music slider to 0: bus gain ${bus}, saved ${saved}`)

  // 6. streamed, never decoded
  const inst = await p.evaluate(() => { const w = window as any; return { decodes: w.__decodes as number[], fetches: (w.__fetches as string[]).filter(u => u.includes('/open/music/')), sources: w.__mediaSources } })
  const big = inst.decodes.filter(b => b >= 400 * 1024)
  ok(big.length === 0 && inst.fetches.length === 0, `6. no music decoded: ${inst.decodes.length} decodes, largest ${Math.max(0, ...inst.decodes)} B, fetch() of /open/music/: ${inst.fetches.length}`)
  const kinds = [...new Set(media.map(m => m.split(' ')[0]))]
  ok(media.length >= 3 && kinds.every(k => k === 'media'), `   music arrived as media requests: ${media.length} (${kinds.join(',')}), ${inst.sources} media element sources: ${[...new Set(media.map(m => m.split('/').pop()))].join(' ')}`)
  ok(errs.length === 0, `7. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
