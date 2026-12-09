// ── M518 + M519: A LONG SOLO CHAMPION FIGHT HOLDS ITS CUE; THE FOXGLOVE LOOPS ARE SERVED AND MAPPED (play, 12-09) ─────────────
// PROD. A fresh guest (nothing of Alex's), 1280x800, audio muted (--mute-audio: the elements and the AudioContext still run).
// SETUP (stated): the champion is a STAND-IN held on the live sim: combat().champ reads a fixed champion (state 'recover', at the keeper,
//   every write to it ignored, so it neither moves nor strikes) and the Hollows are cleared, i.e. the exact M518 shape: a champion up,
//   no crawler chasing. The page's own setMusicScene + MusicPlan + media elements run untouched. Waits on the AUDIO clock (the
//   subject: the cue is a media element on the AudioContext; frame rate does not slow it).
//   0. the five loops are served: 200, the repo's bytes (sha256)
//   1. the champion up, no Hollow chasing: the music reads boss + combat, the boss cue (boss-combat-<n>.ogg) fades in, looped
//   2. held past the old drop AND past the track's end: 150 s on the cue's own clock, the SAME element, playing, gain ~1, and it
//      wrapped (its time < 150 s: it looped, no stop / restart)
//   3. the champion gone: the cue fades out (after the 2.5 s hold)
//   4. pinned to 'shop' / 'crucible': the area track is shop-<n>.ogg / crucible-1.ogg; the shop loop wraps past its 31 s
//   5. 0 page errors
//   npx tsx scripts/m518-champ-music-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--hold 150]
import puppeteer from 'puppeteer-core'
import { createHash } from 'crypto'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), gl = flag('--gl', 'd3d12'), HOLD = Number(flag('--hold', '150'))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
// the repo's bytes (M519 cde556aee): sha256 prefix + size
const LOOPS: Record<string, [string, number]> = {
  'boss-combat-1.ogg': ['97fcd2093a77aeb8', 2264758], 'boss-combat-2.ogg': ['a4c3ae482d2cc1da', 2045950],
  'shop-1.ogg': ['cc09e60d7bd4f44a', 735986], 'shop-2.ogg': ['256dfce125096357', 739159], 'crucible-1.ogg': ['e0b0eef086f97513', 1394561],
}
for (const [f, [sha, size]] of Object.entries(LOOPS)) {
  const r = await fetch(`${url}/open/music/${f}`).catch(() => null), b = r ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0)
  const h = createHash('sha256').update(b).digest('hex').slice(0, 16)
  ok(r?.status === 200 && b.length === size && h === sha, `0. /open/music/${f}: ${r?.status} ${b.length} B sha ${h} (want ${size} B ${sha})`)
}
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', ...glArgs] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    localStorage.setItem('ather:shimmer:birthRune', 'star')
  })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__music?.state, { timeout: 240000 })
  await dismissStartCard(p, 30000).catch(() => false)
  const st = () => p.evaluate(() => (window as any).__music.state())
  const live = (s: any, layer: string, re: RegExp) => s.tracks.find((t: any) => t.layer === layer && !t.dying && re.test(t.src) && !t.paused)
  const until = async (f: (s: any) => boolean, ms: number) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await st(); if (f(s)) return { s, ms: Date.now() - t0 }; await sleep(250) } return { s: await st(), ms: -1 } }
  for (let i = 0; i < 20 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) {
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
    await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {})
  }
  ok((await p.evaluate(() => (window as any).__ather.zone())) === 'wilds', '   in the Wilds')
  await sleep(4000)
  const s0 = await st()
  ok('boss' in s0, `   this build exposes the boss flag (place ${s0.place}, combat ${s0.combat}, boss ${s0.boss})`)

  // 1. the stand-in champion, no Hollow chasing
  await p.evaluate(() => {
    const a = (window as any).__ather, c = a.combat(), s = a.state()
    const base: Record<string, unknown> = { nodeId: 'm518-check', nx: s.px, nz: s.pz, x: s.px + 6, y: s.py ?? 0, z: s.pz, yaw: 0, bar: 1, hp: 50, state: 'recover', t: 1, attack: null, queue: [], ax: 0, az: 1, hitDone: true, hitFlash: 0, sink: 0 }
    const fake = new Proxy(base, { get: (o, k) => (k === 'queue' ? [] : (o as any)[k]), set: () => true, deleteProperty: () => true })
    ;(window as any).__m518 = fake
    Object.defineProperty(c, 'champ', { get: () => (window as any).__m518, set: () => {}, configurable: true })
    c.hollows.length = 0
    ;(window as any).__m518clear = setInterval(() => { const c = (window as any).__ather.combat(); for (const h of c.hollows) { h.state = 'wander'; h.t = 5 } }, 200)
  })
  const r1 = await until(s => { const t = live(s, 'combat', /\/open\/music\/boss-combat-[12]\.ogg$/); return !!t && t.gain > 0.9 }, 20000)
  const c1 = live(r1.s, 'combat', /boss-combat/)
  ok(r1.ms >= 0 && r1.s.boss && r1.s.combatSlot === 'music-boss-combat', `1. a champion up, no Hollow chasing: boss ${r1.s.boss} combat ${r1.s.combat}, cue ${c1?.src ?? 'none'} in (${r1.ms} ms, slot ${r1.s.combatSlot})`)

  // 2. held on the cue's own clock past the track's end (boss-A 98 s, boss-B 91 s)
  let played = 0, last = c1?.t ?? 0, wraps = 0, lost = '', same = true
  const t0 = Date.now()
  while (c1 && played < HOLD && Date.now() - t0 < (HOLD + 120) * 1000) {
    await sleep(1000)
    const s = await st(), t = live(s, 'combat', /boss-combat/)
    if (!t) { lost = JSON.stringify(s.tracks.map((x: any) => [x.layer, x.src.replace(/^.*\//, ''), x.paused, x.dying])); break }
    if (t.src !== c1.src) same = false
    if (t.t < last - 1) { wraps++; played += t.t + 0.0 } else played += t.t - last
    last = t.t
    if (s.combatSlot !== 'music-boss-combat') { lost = 'slot ' + s.combatSlot; break }
  }
  const s2 = await st(), c2 = live(s2, 'combat', /boss-combat/)
  ok(!lost && same && played >= HOLD - 2 && wraps >= 1 && !!c2 && c2.gain > 0.9, `2. held ${played.toFixed(0)} s on the cue's clock (${(Date.now() - t0) / 1000 | 0} s wall), wrapped ${wraps}x, same element ${same}, now t=${c2?.t?.toFixed?.(1)} gain ${c2?.gain?.toFixed?.(2)} ${lost ? 'LOST ' + lost : ''}`)

  // 3. the champion gone
  await p.evaluate(() => { const c = (window as any).__ather.combat(); delete c.champ; c.champ = undefined })
  const r3 = await until(s => !s.boss && !s.tracks.some((t: any) => t.layer === 'combat' && !t.dying), 12000)
  ok(r3.ms >= 0, `3. the champion gone: the cue fades (${r3.ms} ms; boss ${r3.s.boss}, combatSlot ${r3.s.combatSlot})`)
  await p.evaluate(() => clearInterval((window as any).__m518clear))

  // 4. the shop and the Crucible loops, by pin
  await p.evaluate(() => (window as any).__music.pin('shop'))
  const r4 = await until(s => { const t = live(s, 'area', /\/open\/music\/shop-[12]\.ogg$/); return !!t && t.gain > 0.9 }, 15000)
  const a4 = live(r4.s, 'area', /shop-/)
  ok(r4.ms >= 0 && r4.s.current === 'music-shop', `4. shop: ${a4?.src ?? 'none'} (current ${r4.s.current}, ${r4.ms} ms)`)
  let sl = a4?.t ?? 0, sw = 0, sp = 0; const ts = Date.now()
  while (a4 && sp < 40 && Date.now() - ts < 120000) { await sleep(1000); const t = live(await st(), 'area', /shop-/); if (!t) break; if (t.t < sl - 1) { sw++; sp += t.t } else sp += t.t - sl; sl = t.t }
  ok(sw >= 1 && sp >= 38, `   the shop loop wraps past its 31 s: ${sp.toFixed(0)} s played, wrapped ${sw}x, still playing`)
  await p.evaluate(() => (window as any).__music.pin('crucible'))
  const r5 = await until(s => { const t = live(s, 'area', /\/open\/music\/crucible-1\.ogg$/); return !!t && t.gain > 0.9 }, 15000)
  ok(r5.ms >= 0 && r5.s.current === 'music-crucible', `   the Crucible: ${live(r5.s, 'area', /crucible-/)?.src ?? 'none'} (current ${r5.s.current})`)
  await p.evaluate(() => (window as any).__music.pin(null))

  ok(errs.length === 0, `5. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
