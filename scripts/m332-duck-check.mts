// -- M332 s2 THE AREA MUSIC DUCKS UNDER THE COURSER RADIO (play lane, play-M332s2, 11-30) --
// A FRESH keeper (no owner key) at 1280x800 on the continent. Reads window.__music.duck() (open/shared/music.ts: the gain every area /
// zone track feeds the music bus through) and window.__radio (open/radio/radio-player.ts).
//   npx tsx scripts/m332-duck-check.mts [--url https://ather.games]
// Asserts: ?radio=1 in the courser on a station = the area duck target RADIO_DUCK and the gain eased down to it (not a jump: half way
// a moment after) · T to Radio off = back to 1 · T on again = down again · on foot = back to 1 · no ?radio=1 = never ducked ·
// 0 page errors (the five-set day is concerts.test.ts). Read-only: writes nothing.
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import { RADIO_DUCK } from '../src/app/shimmer/open/radio/radio'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const errs: string[] = []
const open = async (q: string) => {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(3000)
  await kp.keyboard.press('ControlLeft')   // the first key starts the game
  await sleep(1000)
  return { ctx, kp }
}
type D = { target: number; gain: number | null }
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { network: { edges: { id: string; kind: string; pts: number[][] }[] } }
const e = meta.network.edges.filter(x => x.kind === 'paved').sort((a, b) => b.pts.length - a.pts.length)[0], i = Math.floor(e.pts.length / 2)
const paved = { x: e.pts[i][0], z: e.pts[i][1], nx: e.pts[i + 1][0], nz: e.pts[i + 1][1] }
try {
  const A = await open('&radio=1')
  const duck = () => A.kp.evaluate(() => (window as any).__music?.duck?.() ?? null) as Promise<D | null>
  const tune = () => A.kp.evaluate(() => (window as any).__radio?.state().tune ?? null) as Promise<number | null>
  // wait (capped) for the duck to settle near `to`
  const settle = async (to: number) => { let d = await duck(); for (let k = 0; k < 20 && !(d && d.gain !== null && Math.abs(d.gain - to) < 0.03); k++) { await sleep(500); d = await duck() } return d }
  await A.kp.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, handbrake: true }))
  await A.kp.evaluate((a: number[]) => (window as any).__drive.tp(a[0], a[1], Math.atan2(a[2] - a[0], a[3] - a[1]), 0), [paved.x, paved.z, paved.nx, paved.nz])
  await A.kp.waitForFunction(() => (window as any).__radio?.state().driving && (window as any).__music?.duck?.().gain !== null, { timeout: 30000 }).catch(() => {})
  const t0 = await tune(), d0 = await settle(RADIO_DUCK)
  ok(t0 === 0 && !!d0 && d0.target === RADIO_DUCK && d0.gain !== null && Math.abs(d0.gain - RADIO_DUCK) < 0.03, `?radio=1, Lastdark on in the courser: area music ducked (target ${d0?.target}, gain ${d0?.gain?.toFixed(3)})`)
  // T x3: Duskfall, Deep Night, Radio off
  for (let k = 0; k < 3; k++) { await A.kp.keyboard.press('KeyT'); await sleep(400) }
  await A.kp.waitForFunction(() => (window as any).__radio.state().tune === -1, { timeout: 15000 }).catch(() => {})
  await sleep(250)
  const mid = await duck(), d1 = await settle(1)
  ok((await tune()) === -1 && !!d1 && d1.target === 1 && (d1.gain ?? 0) > 0.97, `T -> Radio off: area music back (target ${d1?.target}, gain ${d1?.gain?.toFixed(3)})`)
  ok(!!mid && mid.gain !== null && mid.gain < 0.97, `the restore is a fade, not a jump (gain ${mid?.gain?.toFixed(3)} a moment after T)`)
  await A.kp.keyboard.press('KeyT')   // -> Lastdark
  await A.kp.waitForFunction(() => (window as any).__radio.state().tune === 0, { timeout: 15000 }).catch(() => {})
  const d2 = await settle(RADIO_DUCK)
  ok(!!d2 && d2.target === RADIO_DUCK && Math.abs((d2.gain ?? 1) - RADIO_DUCK) < 0.03, `T -> Lastdark: ducked again (gain ${d2?.gain?.toFixed(3)})`)
  // on foot: back to full
  await A.kp.evaluate((p: { x: number; z: number }) => (window as any).__drive.footTp(p.x + 8, p.z), paved)
  await A.kp.waitForFunction(() => (window as any).__drive.foot().mode === 'foot', { timeout: 15000 }).catch(() => {})
  const d3 = await settle(1)
  ok(!!d3 && d3.target === 1 && (d3.gain ?? 0) > 0.97, `on foot: area music back (gain ${d3?.gain?.toFixed(3)})`)
  await A.ctx.close()
  // no flag: the radio never ducks anything
  const N = await open('')
  await N.kp.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, handbrake: true })); await sleep(3000)
  const dn = await N.kp.evaluate(() => (window as any).__music?.duck?.() ?? null) as D | null
  ok(!!dn && dn.target === 1 && (dn.gain === null || dn.gain > 0.97), `no ?radio=1: never ducked (target ${dn?.target}, gain ${dn?.gain})`)
  await N.ctx.close()
} catch (err) { ok(false, 'run: ' + String(err).slice(0, 300)) } finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
