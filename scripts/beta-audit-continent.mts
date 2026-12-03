// ── BETA M2/M3 on the CONTINENT page (/shimmer/open/continent), DESKTOP 1280x800, fresh profile ──────────────────────
// Born 2026-11-17 (world lane) as a phone audit; rewritten 2026-11-30 (M329) for DESKTOP ONLY (M305: phones get a
// not-compatible screen, so the 390 touch legs could never run again). Fresh profile: BE BORN + Looks good by mouse,
// then the "Press any key to drive" card, then asserts:
//   M2  no two HUD elements overlap ([data-hud], [data-hud-box] boxes) and every one is on screen, driving and on foot
//   M3  desktop reach: no touch controls ([data-touch]) render on desktop; every clickable HUD control is topmost under
//       its own centre (elementFromPoint); W drives the courser; E gets out, E gets back in; W walks the keeper;
//       the M / O / I keys open map / options / pack, and each panel closes by a click on its close button
// Phone-era legs removed in M329 (desktop only): the "Tap to drive" card (desktop: "Press any key to drive"), the
// touch-button topmost check (desktop: no [data-touch] at all + HUD controls topmost), the MENU chip fold/unfold
// (no chip on desktop: panels open by key), the thumb-zone hint (touch only), left-thumb drag (desktop: hold W),
// footTp() to get out (desktop: the real E key).
//   npx tsx scripts/beta-audit-continent.mts [--url https://ather.games] [--phase drive|foot|all] [--out /tmp/beta-cont]
//   EliteDesk: tools/edesk-check.sh scripts/beta-audit-continent.mts
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/beta-cont')
const phase = flag('--phase', 'all') // drive | foot | all
const W = Number(flag('--w', '1280')), H = Number(flag('--h', '800'))
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const b = await puppeteer.launch({ protocolTimeout: 240000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const ctx = await b.createBrowserContext()
const p = await ctx.newPage()
await p.setViewport({ width: W, height: H })
await p.evaluateOnNewDocument('window.__name = (f) => f')
const errs: string[] = []
p.on('pageerror', e => errs.push('pageerror ' + String(e).slice(0, 200)))
p.on('console', m => { if (m.type() === 'error') errs.push('console.error ' + m.text().slice(0, 200)) })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++ }
const D = () => p.evaluate(() => !!(window as any).__drive?.state).catch(() => false)
const car = () => p.evaluate(() => { const s = (window as any).__drive?.state?.(); return s ? { x: s.x as number, z: s.z as number, v: Math.hypot(s.vx, s.vz) as number } : null }).catch(() => null)
const foot = () => p.evaluate(() => { const s = (window as any).__drive?.foot?.(); return s ? { mode: s.mode as string, x: s.px as number | undefined, z: s.pz as number | undefined } : null }).catch(() => null)
const shot = (n: string) => p.screenshot({ path: `${out}/${W}x${H}-${n}.png` }).catch(() => {})
const hold = async (code: any, ms: number) => { await p.keyboard.down(code); await sleep(ms); await p.keyboard.up(code) }
// hold a key until the subject has moved `need` metres (or `cap` ms): swiftshader at 1280 draws a few fps and the game clamps
// its frame step, so a fixed real-time hold measures the renderer, not the input. The distance bar is unchanged.
const holdUntil = async (code: any, need: number, cap: number, at: () => Promise<{ x?: number; z?: number } | null>) => {
  const a = await at(), t0 = Date.now(); let d = 0
  await p.keyboard.down(code)
  while (Date.now() - t0 < cap) { await sleep(400); const c = await at(); d = a?.x != null && c?.x != null ? Math.hypot(c.x - a.x, c.z! - a.z!) : 0; if (d > need) break }
  await p.keyboard.up(code)
  const fps = await p.evaluate(() => new Promise<number>(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 1000) requestAnimationFrame(f); else r(n) }; requestAnimationFrame(f) }))
  return { d, ms: Date.now() - t0, fps }
}
const press = async (code: any) => { await p.keyboard.down(code); await sleep(120); await p.keyboard.up(code) }
console.log(`continent audit ${url} at ${W}x${H} (desktop)`)
await p.goto(`${url}/shimmer/open/continent`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__drive?.state, { timeout: 180000 }).catch(() => {})
await sleep(3000)
const clickText = async (re: RegExp) => {
  const box = await p.evaluate((src: string) => {
    const rx = new RegExp(src, 'i'); let best: DOMRect | null = null, area = Infinity
    for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) {
      const t = (e.innerText ?? '').trim(); if (!t || !rx.test(t) || t.length > 40) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue
      if (r.width * r.height < area) { area = r.width * r.height; best = r }
    }
    return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 }
  }, re.source)
  if (!box) return false
  await p.mouse.click(box.x, box.y); return true
}
// birth gate (fresh profile), then the keeper creator's Looks good (M29), both by mouse
await clickText(/^BE BORN/); await sleep(6000)
for (let i = 0; i < 20; i++) { const c = await p.evaluate(() => { const e = document.querySelector('[data-creator-done]'); const r = e?.getBoundingClientRect(); return r && r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null }); if (c) { await p.mouse.click(c.x, c.y); await sleep(2500); await passBirthKit(p); break } await sleep(500) }
ok(await D(), 'window.__drive is up (the continent loaded on desktop, not a not-compatible screen)')
// desktop start card: "Press any key to drive" (the phone card said "Tap to drive"); a key dismisses it
const cardUp = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('div')].some(e => e.children.length === 0 && /^Press any key to drive$/i.test((e.innerText ?? '').trim())))
const cardWas = await cardUp()
ok(cardWas, 'start card says "Press any key to drive"')
await press('ShiftLeft'); await sleep(2500)
ok(!(await cardUp()), 'a key press dismissed the start card'); await shot('start')

// ── M2 + M3 layout, run once driving and once on foot ──
const layout = async (mode: string) => {
const boxes = await p.evaluate(() => {
  const vis = (e: Element) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 }
  const sels: [string, string][] = [['hud', '[data-hud]'], ['hudbox', '[data-hud-box]']]
  const out: { id: string; x: number; y: number; w: number; h: number }[] = []
  for (const [k, s] of sels) document.querySelectorAll<HTMLElement>(s).forEach((e, i) => { if (vis(e)) { const r = e.getBoundingClientRect(); out.push({ id: `${k}:${e.dataset.hud ?? e.dataset.hudBox ?? i}`, x: r.x, y: r.y, w: r.width, h: r.height }) } })
  return out
})
console.log('  HUD boxes:', boxes.map(b => `${b.id}[${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}]`).join(' '))
const hit: string[] = []
for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
  const a = boxes[i], c = boxes[j]
  const ox = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), oy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y)
  if (ox > 2 && oy > 2) hit.push(`${a.id} x ${c.id} (${Math.round(ox)}x${Math.round(oy)})`)
}
ok(boxes.length > 0 && hit.length === 0, hit.length ? `M2[${mode}] overlaps: ${hit.join('; ')}` : `M2[${mode}] no overlap among ${boxes.length} HUD boxes`)
const offs = boxes.filter(b => b.x < -4 || b.y < -4 || b.x + b.w > W + 4 || b.y + b.h > H + 4)
ok(offs.length === 0, offs.length ? `M2[${mode}] off-screen: ${offs.map(o => o.id).join(', ')}` : `M2[${mode}] every HUD box on screen`)
// ── M3: reach (desktop) ──
const touch = await p.evaluate(() => document.querySelectorAll('[data-touch]').length)
ok(touch === 0, `M3[${mode}] no touch controls on desktop ([data-touch] x${touch})`)
const reach = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-hud] button, [data-hud] [aria-label^="slot"], button[data-hud]')].filter(e => {
  const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && Number(s.opacity) > 0.05
}).map(e => {
  const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
  return { b: e.getAttribute('aria-label') ?? e.textContent?.trim().slice(0, 20), ok: !!top && e.contains(top), on: top && !e.contains(top) ? (top.textContent ?? top.tagName).trim().slice(0, 30) : undefined }
}))
const covered = reach.filter(r => !r.ok)
ok(covered.length === 0, covered.length ? `M3[${mode}] covered: ${JSON.stringify(covered)}` : `M3[${mode}] all ${reach.length} clickable HUD controls topmost under their centre`)
}
const panelUp = () => p.evaluate(() => !!document.querySelector('[data-panel], [aria-label="close"], [role="dialog"]'))
// M3 (desktop): the key opens its panel, the panel closes by a click on its close button
const KEY: Record<string, string> = { map: 'KeyM', options: 'KeyO', pack: 'KeyI' }
const panel = async (l: string, mode: string) => {
  await press(KEY[l] as any); await sleep(1800)
  const opened = await panelUp(); await shot(`${mode}-panel-${l}`)
  ok(opened, `M3[${mode}] ${KEY[l].slice(3)} opens the ${l} panel`)
  if (!opened) return
  const x = await p.$('[aria-label="close"]')
  let closed = false
  if (x) { await x.click().catch(() => {}); await sleep(900); closed = !(await panelUp()) }
  ok(closed, `M3[${mode}] ${l} panel closes by click${x ? '' : ' (no [aria-label=close] found)'}`)
  if (!closed) { await press('Escape'); await sleep(500) }
}
// ── M331: a fresh keeper starts ON the road out of Ashfeld (the card says so); half a 12 m road = 6 m ──
const st = await p.evaluate(() => { const s = (window as any).__drive.state(); return { x: +s.x.toFixed(1), z: +s.z.toFixed(1), road: +s.road.toFixed(1) } })
ok(st.road < 6, `M331 the fresh start is on the road (${JSON.stringify(st)})`)
if (phase !== 'foot') {
await layout('drive')
// ── M3: holding W drives the courser ──
const dv = await holdUntil('KeyW', 3, 15000, car)
ok(dv.d > 3, `M3 W drives the car (${dv.d.toFixed(1)} m in ${(dv.ms / 1000).toFixed(1)} s held, ${dv.fps} fps)`)
await shot('after-drive')
for (const l of ['map', 'options', 'pack']) await panel(l, 'drive')
}
if (phase !== 'drive') {
// ── on foot: brake to a stop, E gets out, E gets back in, E out again; same layout checks; W walks the keeper ──
for (let i = 0; i < 20; i++) { const c = await car(); if (c && c.v < 1) break; await hold('KeyS', 500) }
// M331: no R before the foot legs any more. The old start (71 m off the road) aimed W into Ashfeld's houses and the car
// stopped inside one, where no exit spot fits a body; the start is now on the road, facing down it.
console.log('    foot legs from:', JSON.stringify(await p.evaluate(() => { const s = (window as any).__drive.state(); return { x: +s.x.toFixed(1), z: +s.z.toFixed(1), road: +s.road.toFixed(1) } })))
// E, then wait for the mode to flip (at 1-2 fps a frame is 0.5-1 s: a fixed sleep raced the third E)
const seatTo = async (want: string) => { await press('KeyE'); const t0 = Date.now(); while (Date.now() - t0 < 20000) { if ((await foot())?.mode === want) return true; await sleep(500) }
  console.log('    seat diag:', JSON.stringify(await p.evaluate(() => { const d = (window as any).__drive, s = d.state(), f = d.foot(); return { v: Math.hypot(s.vx, s.vz).toFixed(2), air: s.airborne, y: s.y?.toFixed(1), road: s.road?.toFixed(1), foot: { mode: f.mode, px: f.px?.toFixed(1), pz: f.pz?.toFixed(1) } } })))
  return false }
ok(await seatTo('foot'), 'M3 E gets out (on foot)')
await sleep(1500)
ok(await seatTo('drive'), 'M3 E gets back in (driving)')
await sleep(1500)
ok(await seatTo('foot'), 'M3 E gets out again (on foot, for the foot legs)')
await sleep(3000); await shot('foot')
await layout('foot')
const fw = await holdUntil('KeyW', 1, 15000, async () => { const f = await foot(); return f?.mode === 'foot' ? f : null })
if (fw.d <= 1) console.log('    walk diag:', JSON.stringify(await p.evaluate(() => { const f = (window as any).__drive.foot(); return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])) })))
ok(fw.d > 1, `M3 W walks the keeper (${fw.d.toFixed(1)} m in ${(fw.ms / 1000).toFixed(1)} s held, ${fw.fps} fps)`)
for (const l of ['map', 'options', 'pack']) await panel(l, 'foot')
}
const real = errs.filter(e => !/favicon|Failed to load resource/.test(e))
ok(real.length === 0, real.length ? `errors: ${real.slice(0, 4).join(' | ')}` : 'no page/console errors')
console.log(fails ? `RESULT ${W}x${H}: ${fails} FAIL` : `RESULT ${W}x${H}: PASS`)
await b.close()
process.exit(fails ? 1 : 0)
