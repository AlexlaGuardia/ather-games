// ── M328 (audit C2): THE WORLD BUILDER SHOWS THE GAME ON NYX ─────────────────────────────────────────────────────────────────
// Alex rebuilds Nyx's towns himself, so the builder draws what the game stands on: roads, every standing building's outline, the
// shop doors (marker + label), bridges and the builder zones (the m317 venue), in Fly AND the top-down tile view, ON from the start
// on Nyx (O still toggles). READ-ONLY: no stroke, no Save / Publish / Delete / Roll back; the Nyx draft + live are compared before / after.
//   A. flag off, at Rune Hold (1280x800, Fly = the default view): overlay on at start; Fly draws roads > 0 + Rune Hold outlines > 0
//      + door labels; the scene's MESH count is unchanged (9 tiles, 1 sea, 1 ring, other = []: the layer is lines + sprites);
//      the venue zone + bridges are in the layer's data; O hides all of it, O again brings it back; the 2D tile view draws the
//      same outlines + roads.
//   B. ?nyxclear=1 (M323 owner preview): Rune Hold shows 0 outlines in Fly and in the tile view; roads still drawn.
// SETUP: OWNER_KEY from .env or env (run on the BOX; take the browser lock).
//   npx tsx scripts/builder-m328-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/builder-m328-check')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/nyx-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const snap = () => op.evaluate(async () => {
  for (let i = 0; i < 6; i++) { const r = await fetch('/shimmer/save-builder?map=nyx', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); return JSON.stringify({ draft: j.draft, draftAt: j.draftAt, live: j.index.live, n: j.index.versions.length }) } await new Promise(z => setTimeout(z, 1500)) }
  return 'null' }) as Promise<string>
const before = await snap()
ok(before !== 'null', 'owner: the Nyx builder answers')
const draftZones = (JSON.parse(before).draft?.zones ?? []) as { id: string; x0: number; z0: number; x1: number; z1: number }[]
const venue = draftZones.find(z => z.id === 'm317-venue')
const cont = await op.evaluate(async () => (await fetch('/open/continent.json')).json()) as { places: { id: string; x: number; z: number }[] }
const rh = cont.places.find(p => p.id === 'rune-hold')!
const TILE = `nyx_${Math.round(rh.x / 1000)}_${Math.round(rh.z / 1000)}`

interface FlyOv { roads: number; pins: number; labels: { kind: string; name: string }[]; bridges: number; zones: number; outlines: number; outlineObjs: number; byPlace: Record<string, number> }
const flyOv = (p: Page) => p.evaluate('window.__builderFly?.overlay?.() ?? null') as Promise<FlyOv | null>
const tileCounts = (p: Page) => p.evaluate(() => { const t = document.querySelector('[data-testid="ov-tile"]'); return t ? { roads: t.querySelectorAll('[data-road]').length, outlines: t.querySelectorAll('[data-outline]').length, rh: t.querySelectorAll('[data-outline="rune-hold"]').length, shops: t.querySelectorAll('[data-poi="shop"]').length } : null }) as Promise<{ roads: number; outlines: number; rh: number; shops: number } | null>

async function open(clear: boolean): Promise<Page> {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${clear ? 'clear' : 'off'}: ` + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/dev?mode=builder&map=nyx${clear ? '&nyxclear=1' : '&nyxclear=0'}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.map === "nyx" && !!document.querySelector("select")', { timeout: 240000, polling: 500 })
  await p.select('select', TILE)
  await p.waitForFunction(`window.__terrain?.tile === ${JSON.stringify(TILE)} && window.__terrain?.ready === true`, { timeout: 240000, polling: 500 })
  await p.waitForFunction('window.__terrain?.overlay?.doors === true', { timeout: 180000, polling: 500 }).catch(() => {})
  await p.waitForFunction('typeof window.__builderFly?.scene === "function" && window.__builderFly.scene().tiles > 0 && (window.__builderFly.overlay?.().roads ?? 0) > 0', { timeout: 180000, polling: 500 }).catch(() => {})
  await sleep(2500)
  return p
}
const press = async (p: Page, code: string) => { await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await p.keyboard.press(code as never); await sleep(1500) }

try {
  // ── A. flag off ──
  const a = await open(false)
  const onAtStart = await a.evaluate('window.__terrain.overlay.on') as boolean
  const sc = await a.evaluate('window.__builderFly.scene()') as { tiles: number; sea: number; ring: number; other: string[] }
  const f = await flyOv(a)
  const data = await a.evaluate('(() => { const d = window.__terrain.overlay.data(); return { bridges: d.roads.filter(r => r.kind === "bridge").length, zones: d.pois.filter(p => p.kind === "zone").map(p => [p.x, p.z]), outlines: (d.outlines ?? []).length, rh: (d.outlines ?? []).filter(o => o.place === "rune-hold").length } })()') as { bridges: number; zones: [number, number][]; outlines: number; rh: number }
  ok(onAtStart, `A ${TILE}: the game layer is ON from the start on Nyx (overlay.on ${onAtStart})`)
  ok(sc.tiles === 9 && sc.sea === 1 && sc.ring === 1 && sc.other.length === 0, `A: scene mesh count unchanged with the layer drawn: ${JSON.stringify(sc)} (want 9 tiles, 1 sea, 1 ring, no other)`)
  ok(!!f && f.roads > 0 && (f.byPlace['rune-hold'] ?? 0) > 0 && f.outlineObjs <= 2, `A: Fly draws ${f?.roads} road lines + ${f?.byPlace['rune-hold'] ?? 0} Rune Hold outlines (${f?.outlines} in the ring, in ${f?.outlineObjs} LineSegments)`)
  ok(!!f && f.labels.filter(l => l.kind === 'shop').length > 0, `A: door markers + labels in Fly: ${f?.labels.filter(l => l.kind === 'shop').length} (${f?.labels.filter(l => l.kind === 'shop').slice(0, 4).map(l => l.name).join(', ')})`)
  ok(data.bridges > 0 && data.rh === f?.byPlace['rune-hold'], `A: the layer carries ${data.bridges} bridges + ${data.outlines} building outlines (Rune Hold ${data.rh} = drawn)`)
  const vc = venue ? [(venue.x0 + venue.x1) / 2, (venue.z0 + venue.z1) / 2] : null
  ok(!venue || data.zones.some(([x, z]) => Math.abs(x - vc![0]) < 1 && Math.abs(z - vc![1]) < 1), venue ? `A: the m317 venue zone is drawn at its draft rectangle (${vc!.map(v => v.toFixed(0)).join(', ')})` : 'A: no m317-venue zone in the Nyx draft (nothing to draw)')
  await a.evaluate((x: number, z: number) => { const c = (window as any).__builderFly.cam(); if (c) { c.x = x; c.z = z + 260; c.y = Math.max(c.y, 260) } }, rh.x, rh.z)   // over Rune Hold for the shot
  await a.evaluate('window.__builderFly.top()'); await sleep(2000)
  await a.screenshot({ path: `${out}/a-fly-top-runehold.png` })
  await a.evaluate('window.__builderFly.top()'); await sleep(1500)
  await a.screenshot({ path: `${out}/a-fly-runehold.png` })
  await press(a, 'KeyO')
  const fo = await flyOv(a)
  ok(!!fo && fo.roads === 0 && fo.outlines === 0 && fo.labels.length === 0, `A: O hides the layer in Fly (${fo?.roads}/${fo?.outlines}/${fo?.labels.length})`)
  await press(a, 'KeyO')
  const fb = await flyOv(a)
  ok(!!fb && fb.roads === f?.roads && fb.outlines === f?.outlines, `A: O again brings it back (${fb?.roads} roads, ${fb?.outlines} outlines)`)
  await a.click('[data-testid="view-2d"]'); await sleep(2500)
  const t = await tileCounts(a)
  ok(!!t && t.roads > 0 && t.rh > 0, `A: the top-down tile view draws ${t?.roads} roads + ${t?.outlines} outlines (Rune Hold ${t?.rh}) + ${t?.shops} doors`)
  await a.screenshot({ path: `${out}/a-2d-runehold.png` })
  await a.close()

  // ── B. ?nyxclear=1 ──
  const b = await open(true)
  const sb = await b.evaluate('window.__builderFly.scene()') as { tiles: number; sea: number; ring: number; other: string[] }
  const g = await flyOv(b)
  ok(sb.tiles === 9 && sb.sea === 1 && sb.ring === 1 && sb.other.length === 0, `B: scene mesh count unchanged: ${JSON.stringify(sb)}`)
  ok(!!g && g.roads > 0 && (g.byPlace['rune-hold'] ?? 0) === 0, `B nyxclear: Fly draws ${g?.roads} roads and 0 Rune Hold outlines (${g?.byPlace['rune-hold'] ?? 0}; ${g?.outlines} kept elsewhere in the ring)`)
  await b.evaluate((x: number, z: number) => { const c = (window as any).__builderFly.cam(); if (c) { c.x = x; c.z = z + 260; c.y = Math.max(c.y, 260) } }, rh.x, rh.z)
  await b.evaluate('window.__builderFly.top()'); await sleep(2000)
  await b.screenshot({ path: `${out}/b-fly-top-runehold-clear.png` })
  await b.click('[data-testid="view-2d"]'); await sleep(2500)
  const tb = await tileCounts(b)
  ok(!!tb && tb.roads > 0 && tb.rh === 0, `B nyxclear: the tile view draws ${tb?.roads} roads + 0 Rune Hold outlines (${tb?.rh})`)
  await b.screenshot({ path: `${out}/b-2d-runehold-clear.png` })
  await b.close()
} finally {
  const after = await snap()
  ok(after === before, `the Nyx draft + live unchanged (${after === before ? 'same' : 'MOVED'})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
