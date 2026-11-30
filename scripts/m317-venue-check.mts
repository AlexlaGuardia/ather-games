// BETA M317 s1 (Alex 11-30): NYX CONCERTS, THE VENUE, BUILT SILENT. On the continent at Fernhollow (continent/concerts.ts): walk to the
// venue at 09:00 (?hour=9 = Ivory Ash's set), see the stage + the three performers (their nameplates), the live one ON the stage with the
// lights on, real E to talk to the live act (the bubble: the signed greet, then E again = the signed silent-set line: no tracks yet), then a reload:
// the venue and the set are the same, and the talk was kept (open.met.v1 has them). 0 page errors. Desktop 1280x800.
//   npx tsx scripts/m317-venue-check.mts [--url https://ather.games] [--out dir]      (non-owner: tools/edesk-check.sh scripts/m317-venue-check.mts)
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { STAGE_SPOT, setAt, GREET, SILENT_SET, ARTISTS } from '../src/app/shimmer/open/continent/concerts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m317-venue')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const HOUR = 9, want = setAt(HOUR).artist
const res: Record<string, unknown> = { url, want: want.id }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(500) } return false }
const C = (f: string) => p.evaluate((k: string) => { const c = (window as any).__concert; return c ? c[k]() : null }, f) as Promise<any>
const load = async () => {
  await p.goto(`${url}/shimmer/open/continent?hour=${HOUR}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive?.state, { timeout: 240000, polling: 1000 }); await sleep(3000)
  await p.mouse.click(640, 400).catch(() => {}); await sleep(500)
  // the courser to Fernhollow, then on foot in front of the stage, facing it (yaw 0 looks down -z: the stage is north)
  await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 40, 0, 0), STAGE_SPOT.x, STAGE_SPOT.z); await sleep(5000)
  await p.evaluate((x, z) => (window as any).__drive.footTp(x, z, 0, -0.02), STAGE_SPOT.x, STAGE_SPOT.z + 10); await sleep(1500)
  return poll(async () => (await C('near')) === true, 30000)
}
let pass = false
try {
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  res.near = await load()
  const set = await C('set'), st = (await C('standings')) as { id: string; onStage: boolean; y: number }[] | null
  res.set = set; res.onStage = st?.filter(s => s.onStage).map(s => s.id)
  res.three = st?.length === ARTISTS.reduce((n, a) => n + a.members.length, 0) && new Set(st?.map((s: any) => s.act)).size === 3
  res.liveOnStage = set?.live === true && set?.artist === want.id && st!.filter(s => s.onStage).every((s: any) => s.act === want.id) && st!.some((s: any) => s.onStage && s.role === 'front')
  res.lights = await C('lights')
  // M317 s2: the stage is the PUBLISHED World Builder zone (nyx-edits.json zone m317-venue), found by its id, not a code zone
  res.zone = await C('zone')
  const lay = await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json() as { zones?: { id: string; build?: unknown[] }[] }
  res.published = res.zone === 'm317-venue' && !!lay.zones?.some(z => z.id === 'm317-venue' && (z.build?.length ?? 0) > 0)
  await sleep(2500)
  res.plates = await p.evaluate(() => [...document.querySelectorAll('[data-concert-plate]')].map(e => e.textContent))
  try { await p.screenshot({ path: `${out}/m317-1-venue.png` }) } catch { /* slow frame */ }
  // up to the stage's edge, aim at the performer, real E
  await p.evaluate((x, z) => (window as any).__drive.footTp(x, z, 0, 0.12), STAGE_SPOT.x, STAGE_SPOT.z + 3.4); await sleep(2000)
  res.reach = await poll(async () => (await C('reach')) === want.id, 20000)
  await p.keyboard.press('KeyE')
  res.bubble = await poll(async () => ((await p.evaluate(() => document.querySelector('[data-talk-bubble]')?.textContent ?? '')) as string).includes(GREET[want.id]), 15000)
  await sleep(1500); try { await p.screenshot({ path: `${out}/m317-2-talk.png` }) } catch { /* slow frame */ }
  // the talk's own answer ends it (Esc can open the options over the world), then E again: a silent set says so
  const bye = async () => { const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => (e.textContent ?? '').includes('Goodbye.')); b?.click(); return !!b }); await sleep(1500); return ok }
  res.bye = await bye()
  res.reach2 = await poll(async () => (await C('reach')) === want.id, 10000)
  await p.keyboard.press('KeyE')
  res.silentLine = await poll(async () => ((await p.evaluate(() => document.querySelector('[data-talk-bubble]')?.textContent ?? '')) as string).includes(SILENT_SET), 15000)
  await sleep(1000); try { await p.screenshot({ path: `${out}/m317-3-silent.png` }) } catch { /* slow frame */ }
  await bye()
  // a reload: the same venue and set, and the talk kept
  res.near2 = await load()
  const set2 = await C('set')
  res.same = set2?.artist === want.id && set2?.live === true && (await C('standings'))?.find((s: any) => s.onStage)?.act === want.id
  res.met = await p.evaluate((n: string) => Object.keys(localStorage).filter(k => k.includes('open.met.v1')).some(k => (localStorage.getItem(k) ?? '').includes(n)), want.name.toLowerCase())
  pass = res.near === true && res.published === true && res.three === true && res.liveOnStage === true && res.lights === true && (res.plates as string[]).length === 3 && res.silentLine === true
    && res.reach === true && res.bubble === true && res.near2 === true && res.same === true && res.met === true && errs.length === 0
} catch (e) { res.error = String(e).slice(0, 300) }
res.pageErrors = errs
console.log(JSON.stringify(res)); console.log(pass ? 'PASS' : 'FAIL'); await br.close(); process.exit(pass ? 0 : 1)
