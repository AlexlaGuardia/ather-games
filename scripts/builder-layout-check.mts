// M324 (audit C3): the World Builder's layout at 1280x800 on Nyx. OWNER, READ-ONLY: never Save / Publish / Delete / Roll back;
// the Roll back confirm is OPENED and CANCELLED only, and the live version is read before and after to prove it.
//   1. the 3D (Fly) view is the default canvas and fills >= 70% of the window; the empty Inspector is gone
//   2. a tool rail on the left (every tool carries a tooltip with its key), properties on the right
//   3. history: the last 5 + "show all"; with --ask, Roll back's confirm is opened and cancelled (live read before + after)
//   4. fullscreen: Void / Nodes / Settle are not on the bar on Nyx; the cost meter covers no button (Exit, Undo)
// npx tsx scripts/builder-layout-check.mts [--url https://ather.games] [--out docs/looks/m324-2026-11-30]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/builder-layout-check')
const ASK = process.argv.includes('--ask')   // opt-in: OPEN the Roll back confirm and CANCEL it (never on Alex's live save by default)
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
type R = { x: number; y: number; w: number; h: number }
const overlap = (a: R, b: R) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })   // /owner 307s to the absolute prod origin
const liveV = () => op.evaluate(async () => { const r = await fetch('/shimmer/save-builder?map=nyx', { cache: 'no-store' }); return r.ok ? ((await r.json()) as { index: { live: number | null; versions: unknown[] } }).index : null })
const idx0 = await liveV()
ok(!!idx0, `owner: Nyx builder answers (live v${idx0?.live}, ${idx0?.versions.length} versions)`)

try {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('dialog', d => { errs.push(`a native dialog: ${d.message()}`); d.dismiss().catch(() => {}) })   // a native confirm is DISMISSED, never accepted
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/dev?mode=builder&map=nyx`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  await p.waitForSelector('[data-testid="fly-frame"] canvas', { timeout: 120000 }).catch(() => {})
  await sleep(4000)

  // 1. the big canvas, no empty Inspector
  const L = await p.evaluate(() => {
    const f = document.querySelector('[data-testid="fly-frame"]') as HTMLElement | null, r = f?.getBoundingClientRect()
    return { has: !!f, full: f?.dataset.full, w: r?.width ?? 0, h: r?.height ?? 0, vw: innerWidth, vh: innerHeight, sx: document.documentElement.scrollWidth,
      empty: document.body.innerText.includes('No details available') }
  })
  const share = (L.w * L.h) / (L.vw * L.vh)
  ok(L.has && L.full === '0', `the 3D (Fly) view opens by default (fly-frame ${L.has ? 'there' : 'missing'}, full ${L.full})`)
  ok(share >= 0.7, `the 3D view fills ${(share * 100).toFixed(1)}% of ${L.vw}x${L.vh} (${Math.round(L.w)}x${Math.round(L.h)}; want >= 70%, audit 11-30: ~11%)`)
  ok(!L.empty, 'no empty "No details available" Inspector')
  ok(L.sx <= L.vw + 1, `no horizontal page scroll (${L.sx} <= ${L.vw})`)
  await p.screenshot({ path: `${out}/a-builder-nyx-1280.png` })

  // 2. rail on the left, properties on the right, a tooltip on every tool
  const T = await p.evaluate(() => {
    const rail = document.querySelector('[data-testid="tool-rail"]')?.getBoundingClientRect(), props = document.querySelector('[data-testid="builder-props"]')?.getBoundingClientRect()
    const view = document.querySelector('[data-testid="fly-frame"]')!.getBoundingClientRect()
    const tools = [...document.querySelectorAll('[data-testid^="brush-"]')].map(b => ({ id: (b as HTMLElement).dataset.testid!.slice(6), title: b.getAttribute('title') ?? '', off: (b as HTMLButtonElement).disabled, inRail: !!b.closest('[data-testid="tool-rail"]') }))
    return { rail: rail && { r: rail.right, l: rail.left }, props: props && { l: props.left }, view: { l: view.left, r: view.right }, tools }
  })
  ok(!!T.rail && !!T.props && T.rail.r <= T.view.l + 1 && T.props.l >= T.view.r - 1, `rail left of the view, properties right of it (${JSON.stringify({ rail: T.rail, view: T.view, props: T.props })})`)
  ok(T.tools.length >= 11 && T.tools.every(t => t.inRail), `${T.tools.length} tools, all in the rail`)
  ok(T.tools.every(t => t.title.length > 8), `every tool has a tooltip (${T.tools.filter(t => t.title.length <= 8).map(t => t.id).join(',') || 'none missing'})`)
  ok(T.tools.slice(0, 9).every((t, i) => t.title.includes(`key ${i + 1}`)), 'tools 1-9 name their key in the tooltip')
  const offNyx = T.tools.filter(t => t.off).map(t => t.id).sort().join(',')
  ok(offNyx === 'nodes,settle,void', `on Nyx the rail greys exactly void, nodes, settle (${offNyx})`)
  console.log(`  tooltips: ${T.tools.map(t => `${t.id}="${t.title}"`).join(' | ')}`)

  // 3. history: short, and Roll back asks
  const H = await p.evaluate(() => ({ rows: document.querySelectorAll('[data-testid^="history-v"]').length, all: !!document.querySelector('[data-testid="history-all"]'),
    rb: [...document.querySelectorAll('[data-testid^="rollback-v"]')].map(b => (b as HTMLElement).dataset.testid!) }))
  ok(H.rows >= 1 && H.rows <= 5, `history shows ${H.rows} versions (<= 5)`)
  ok((idx0?.versions.length ?? 0) <= 5 || H.all, `"show all" is there (${idx0?.versions.length} versions on the server)`)
  if (!ASK) console.log('  (the Roll back confirm leg is off: --ask opens and cancels it; builder-layout.test.ts pins it in source)')
  else if (H.rb.length) {
    await p.click(`[data-testid="${H.rb[0]}"]`); await sleep(400)
    const ask = await p.evaluate(() => ({ ask: !!document.querySelector('[data-testid="rollback-ask"]'), yes: !!document.querySelector('[data-testid="rollback-confirm"]'), no: !!document.querySelector('[data-testid="rollback-cancel"]') }))
    ok(ask.ask && ask.yes && ask.no, `Roll back opens a confirm (Yes + Cancel), it does not roll back on one click (${JSON.stringify(ask)})`)
    await p.evaluate(() => document.querySelector('[data-testid="history"]')?.scrollIntoView())
    await p.screenshot({ path: `${out}/b-rollback-ask.png` })
    await p.click('[data-testid="rollback-cancel"]'); await sleep(400)
    ok(!(await p.$('[data-testid="rollback-ask"]')), 'Cancel closes it')
  } else ok(false, 'no Roll back button to test (one version only?)')
  if (H.all) {
    await p.click('[data-testid="history-all"]'); await sleep(300)
    const n2 = await p.evaluate(() => document.querySelectorAll('[data-testid^="history-v"]').length)
    ok(n2 > H.rows, `show all: ${H.rows} -> ${n2} rows`)
    await p.click('[data-testid="history-all"]'); await sleep(200)
  }
  const idx1 = await liveV()
  ok(idx1?.live === idx0?.live && idx1?.versions.length === idx0?.versions.length, `live unchanged: v${idx0?.live} -> v${idx1?.live}, ${idx0?.versions.length} -> ${idx1?.versions.length} versions`)

  // 4. fullscreen
  await p.click('[data-testid="fly-full"]'); await sleep(1500)
  const F = await p.evaluate(() => {
    const rr = (e: Element) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }
    const meter = document.querySelector('[data-testid="cost-meter"]'), bar = document.querySelector('[data-testid="fly-bar"]')
    const btns = bar ? [...bar.querySelectorAll('button')].filter(b => (b as HTMLElement).offsetParent).map(b => ({ t: (b.textContent ?? '').trim(), r: rr(b), title: b.getAttribute('title') ?? '', off: (b as HTMLButtonElement).disabled })) : []
    const tools = [...document.querySelectorAll('[data-testid^="fly-tool-"]')].map(b => ({ id: (b as HTMLElement).dataset.testid!.slice(9), title: b.getAttribute('title') ?? '', off: (b as HTMLButtonElement).disabled }))
    return { full: (document.querySelector('[data-testid="fly-frame"]') as HTMLElement).dataset.full, meter: meter ? rr(meter) : null, exit: document.querySelector('[data-testid="fly-exit"]') ? rr(document.querySelector('[data-testid="fly-exit"]')!) : null, btns, tools }
  })
  ok(F.full === '1', 'F: fullscreen')
  const usable = F.tools.filter(t => !t.off).map(t => t.id)
  ok(F.tools.length > 0 && !['void', 'nodes', 'settle'].some(t => usable.includes(t)), `fullscreen bar on Nyx: no Void / Nodes / Settle (bar: ${usable.join(',')})`)
  ok(F.tools.every(t => t.title.length > 8), 'every fullscreen tool has a tooltip')
  ok(!!F.meter && !!F.exit && !overlap(F.meter, F.exit), `the cost meter does not cover Exit (meter ${JSON.stringify(F.meter)}, exit ${JSON.stringify(F.exit)})`)
  const hit = F.btns.filter(b => F.meter && overlap(F.meter, b.r)).map(b => b.t)
  ok(hit.length === 0, `the cost meter covers no fullscreen button (${hit.join(',') || 'none'})`)
  await p.screenshot({ path: `${out}/c-fullscreen-nyx.png` })
  await p.keyboard.press('Escape'); await sleep(800)
  ok(await p.$eval('[data-testid="fly-frame"]', e => (e as HTMLElement).dataset.full) === '0', 'Esc: back to the workspace')
  await p.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
const idx2 = await liveV()
ok(idx2?.live === idx0?.live, `READ-ONLY: Nyx live still v${idx2?.live}`)
await br.close()
ok(errs.length === 0, `0 page errors / dialogs${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
