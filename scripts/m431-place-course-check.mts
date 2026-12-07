// ── BETA M431 s1 (play, 12-07): THE STATION COURSE FROM THE WORLD BUILDER'S PIECES (Alex: "set up the obstacle course myself in creative")
// OWNER, prod, 1280x800. The Nyx kit has four course pieces (Start and finish / Course stop / Standing target / Moving target, scenery.ts; lark 12-07c SIGNED);
// the published ones build the course (continent/station-course.ts coursePieces), each kind left unplaced keeps today's.
//   A. owner opens Creative mode on map=nyx, Fly, P: the kit offers the four pieces; puts down ONE Course stop + ONE Standing target near
//      today's course (the place API: __terrain.place.choose + put, the same path a right click takes), reads them back from props()
//   B. Save + PUBLISH (refused if the Nyx draft differs from live before the run: never publishes Alex's unpublished work)
//   C. a fresh newborn on the spine (?spine=1) RELOADS onto the continent: __course.course() has ONE spot at the placed spot and ONE plate
//      at the placed target (shot from that spot), the start gate is today's; the placed pieces are not also drawn as scenery
//   D. ALWAYS (finally): roll back to the live version from before the run (live byte-for-byte), the draft = what it was
//   npx tsx scripts/m431-place-course-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m431-place-course-check')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v ?? null)).digest('hex').slice(0, 16)
type W = any
const errs: string[] = []
// today's course from the pure cut (the page's sits on the published layer: the same strip within a metre or two)
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const base = cutStationFor(makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2)))!.course
const sp1 = base.gates.find(g => g.n === 1)!
const WANT_SPOT = { x: Math.round(sp1.x + 3), z: Math.round(sp1.z + 2) }, WANT_TARGET = { x: Math.round(base.plates[0].x + 2), z: Math.round(base.plates[0].z) }

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const owner = await br.createBrowserContext(), op = await owner.newPage()
await op.evaluateOnNewDocument('window.__name = (f) => f')
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const store = () => op.evaluate(async () => { for (let i = 0; i < 6; i++) { const r = await fetch('/shimmer/save-builder?map=nyx', { cache: 'no-store' }); if (r.ok) return r.json(); await new Promise(z => setTimeout(z, 1500)) } return null }) as Promise<any>
const s0 = await store()
if (!s0) { console.log('✗ owner: the Nyx builder store does not answer'); await br.close(); process.exit(1) }
const d0 = hash(s0.draft), l0 = hash(s0.live), v0 = s0.index.live as number
console.log(`  before: live v${v0}, draft ${d0}, live ${l0}, ${(s0.live.props ?? []).length} live props, course pieces live ${(s0.live.props ?? []).filter((p: any) => /^filler:course-/.test(p.k)).length}`)
if (d0 !== l0) { console.log('✗ the Nyx DRAFT differs from live (unpublished work in the builder): this check publishes, so it stops here'); await br.close(); process.exit(3) }
let published = false
try {
  // ── A ──
  const e = await owner.newPage(); await e.setViewport({ width: 1280, height: 800 }); await e.evaluateOnNewDocument('window.__name = (f) => f')
  e.on('pageerror', x => errs.push('builder: ' + String(x).slice(0, 200)))
  await e.goto(`${url}/shimmer/dev?mode=builder&map=nyx`, { waitUntil: 'load', timeout: 240000 })
  await e.waitForFunction('window.__terrain?.map === "nyx" && window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  if (!(await e.$('[data-testid="fly-frame"]'))) await e.click('[data-testid="view-fly"]').catch(() => {})
  await e.waitForFunction('typeof window.__builderFly?.scene === "function" && window.__builderFly.scene().tiles > 0', { timeout: 180000, polling: 500 })
  await sleep(2500)
  await e.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await e.keyboard.press('KeyP'); await sleep(1500)
  ok(await e.evaluate(() => (window as W).__terrain.place?.on === true), 'P opens Place on Nyx')
  await e.evaluate(() => (window as W).__terrain.place.setInv?.(true)).catch(() => {})
  const kit = await e.$$eval('[data-testid^="place-item-filler:course-"]', els => els.map(x => x.getAttribute('data-testid'))).catch(() => [] as string[])
  console.log(`  kit buttons: ${kit.join(', ') || '(inventory closed)'}`)
  const before = await e.evaluate(() => (window as W).__terrain.props()) as any[]
  const putOne = async (k: string, at: { x: number; z: number }) => {
    await e.evaluate((kk: string) => (window as W).__terrain.place.choose(kk), k); await sleep(1200)
    const hand = await e.evaluate(() => (window as W).__terrain.place.hand) as any
    ok(hand?.k === k, `the Nyx kit offers ${k} (hand ${hand?.k})`)
    await e.evaluate((a: number, b: number) => (window as W).__terrain.place.put(a, b), at.x, at.z); await sleep(1500)
  }
  await putOne('filler:course-spot', WANT_SPOT)
  await putOne('filler:course-target', WANT_TARGET)
  const after = await e.evaluate(() => (window as W).__terrain.props()) as any[]
  const added = after.filter(p => !before.some(q => q.id === p.id))
  const spot = added.find(p => p.k === 'filler:course-spot'), target = added.find(p => p.k === 'filler:course-target')
  ok(added.length === 2 && !!spot && !!target, `one Course stop + one Standing target in the draft: ${JSON.stringify(added.map(p => [p.k, p.x, p.z]))}`)
  try { await e.screenshot({ path: `${out}/a-builder.png` }) } catch { /* slow frame */ }
  if (!spot || !target) throw new Error('not placed')
  // ── B ──
  ok(await e.evaluate(() => (window as W).__terrain.save()) === true, 'Save: the draft is written')
  const pubOk = await e.evaluate(() => (window as W).__terrain.publish('check: m431-place-course-check'))
  const s1 = await store(); published = pubOk === true
  ok(published && (s1?.index.live ?? 0) > v0 && (s1?.live.props ?? []).some((p: any) => p.id === spot.id) && (s1?.live.props ?? []).some((p: any) => p.id === target.id), `PUBLISH: live v${v0} -> v${s1?.index.live}, both pieces live`)
  await e.close()
  // ── C: a fresh keeper, a fresh load ──
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', x => errs.push('game: ' + String(x).slice(0, 200)))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(x => r.test((x as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `the newborn on the spine is on the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as W).__course?.course, { timeout: 300000 }).catch(() => {})
  await poll(async () => p.evaluate(() => ((window as W).__course?.course()?.plates?.length ?? 0) === 1), 120000)
  const c = await p.evaluate(() => (window as W).__course?.course() ?? null) as any
  const spots = (c?.gates ?? []).filter((g: any) => g.kind === 'spot')
  ok(spots.length === 1 && Math.abs(spots[0].x - spot.x) < 0.01 && Math.abs(spots[0].z - spot.z) < 0.01, `the course has ONE spot, at the placed one (${JSON.stringify(spots.map((g: any) => [g.x, g.z]))} vs ${spot.x}, ${spot.z})`)
  ok((c?.plates ?? []).length === 1 && Math.abs(c.plates[0].x - target.x) < 0.01 && Math.abs(c.plates[0].z - target.z) < 0.01 && c.plates[0].spot === 1, `the course has ONE plate, at the placed target, shot from spot 1 (${JSON.stringify(c?.plates?.map((q: any) => [q.x, q.z, q.spot]))})`)
  // no start piece placed: the start stays today's. The page lays its cut on the PUBLISHED layer, which sits ~6 m off this script's pure
  // cut on the raw continent (1st run 12-07: page (213.0, -14.4) vs pure (207.7, -17.1)), so 'today's' = within 8 m of the pure start
  // and not at either placed piece; gates = start, the one spot, finish = start
  const g0 = c?.gates?.[0], gl = c?.gates?.at?.(-1)
  ok(!!g0 && c.gates.length === 3 && g0.kind === 'start' && Math.hypot(g0.x - base.gates[0].x, g0.z - base.gates[0].z) < 8 && Math.hypot(g0.x - spot.x, g0.z - spot.z) > 5 && gl.kind === 'finish' && gl.x === g0.x && gl.z === g0.z,
    `the start gate stays today's (${g0?.x?.toFixed?.(1)}, ${g0?.z?.toFixed?.(1)}; pure cut ${base.gates[0].x.toFixed(1)}, ${base.gates[0].z.toFixed(1)}); finish = start`)
  const live = await p.evaluate(() => (window as W).__course?.plates?.() ?? null) as any[] | null
  ok(!!live && live.length === 1, `the live plates: ${JSON.stringify(live)}`)
  await p.evaluate((x: number, z: number) => (window as W).__drive?.footTp?.(x, z + 6, 0, -0.15), target.x, target.z).catch(() => {}); await sleep(3000)
  try { await p.screenshot({ path: `${out}/c-game.png` }) } catch { /* slow frame */ }
  await p.browserContext().close()
} catch (x) { ok(false, `threw: ${String(x).slice(0, 300)}`) } finally {
  // ── D ──
  if (published) {
    const rb = await op.evaluate(async (v: number) => { const r = await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: 'nyx', action: 'rollback', v }) }); return r.ok }, v0)
    ok(rb, `ROLL BACK to v${v0}`)
  }
  const s2 = await store()
  if (s2 && hash(s2.draft) !== d0) await op.evaluate(async (layer: unknown) => { await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: 'nyx', action: 'draft', layer }) }) }, s0.draft)
  const s3 = await store()
  ok(!!s3 && hash(s3.live) === l0 && hash(s3.draft) === d0, `the Nyx live layer + draft are back byte-for-byte (live ${s3 && hash(s3.live)}, draft ${s3 && hash(s3.draft)})`)
  await br.close()
}
if (errs.length) { console.log(`page errors:\n  ${errs.slice(0, 8).join('\n  ')}`); fails += errs.length }
console.log(fails ? `\nRESULT FAIL (${fails})` : '\nRESULT PASS')
process.exit(fails ? 1 : 0)
