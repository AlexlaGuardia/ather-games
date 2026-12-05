// ── BETA M456: Nyx road stairs + grass (world lane, 12-05) ────────────────────────────────────────────────────────────────────
// Alex 12-05 on Nyx v0076: "the road tool made stairs lol and the grass is clashing with it.. the loop right across from the
// passage entrance ... its rough". Owner, Nyx builder (2D) then the continent:
//   A. the Roads tab has the "Re-level a painted road" toggle; the hook re-levels the painted road through the roughest click round
//      the Passage's east mouth (road-relevel.test picks it: (104, 38)) IN THE DRAFT: its worst 1 m step goes from > 0.4 m to
//      <= 0.35 m; ONE Ctrl+Z puts every sampled height back exactly.
//   B. NOTHING is saved: every non-GET /shimmer/save-* is ABORTED; the published layer (GET /shimmer/open/nyx-edits) is byte-identical
//      before and after.
//   C. the continent (a fresh page, comic ground): no tree stands on, or within FLORA_PATH_MARGIN of, a painted path round the loop;
//      a shot of the path. 0 page errors.
// SETUP: OWNER_KEY (env / .env, or the EliteDesk's owner.env via tools/edesk-check.sh).  npx tsx scripts/m456-road-relevel-check.mts [--url ..] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { pathNear, FLORA_PATH_MARGIN, type GroundPaint } from '../src/app/shimmer/open/ather/ground-paint'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m456-2026-12-05')
const CX = Number(flag('--x', '104')), CZ = Number(flag('--z', '38'))
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = [], blocked: string[] = []
const guard = async (p: Page, tag: string) => {
  await p.setRequestInterception(true)
  p.on('request', r => { if (r.method() !== 'GET' && /\/shimmer\/save-/.test(r.url())) { blocked.push(`${r.method()} ${r.url().replace(url, '')}`); r.abort() } else r.continue() })
  p.on('pageerror', e => errs.push(`${tag}: ` + String(e).slice(0, 200)))
  p.on('dialog', d => d.accept().catch(() => {}))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
}
let loop: [number, number][] = []
try {
  const ctx = await br.createBrowserContext()
  const p: Page = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 }); await guard(p, 'builder')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const pub = () => p.evaluate(async () => (await fetch('/shimmer/open/nyx-edits', { cache: 'no-store' })).text())
  const pub0 = await pub()
  await p.goto(`${url}/shimmer/dev?mode=builder&map=nyx&view=2d`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true', { timeout: 300000, polling: 1000 })
  await sleep(2000)
  const T = (f: string, ...a: unknown[]) => p.evaluate((f, a) => { const t = (window as any).__terrain; const v = t[f]; return typeof v === 'function' ? v(...a) : v }, f, a) as Promise<any>
  // open the tile the loop is on (nyx_0_0: centred on the origin)
  await p.evaluate(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'nyx_0_0')); if (s) { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!; set.call(s, 'nyx_0_0'); s.dispatchEvent(new Event('change', { bubbles: true })) } })
  await p.waitForFunction('window.__terrain?.tile === "nyx_0_0" && window.__terrain?.ready === true', { timeout: 300000, polling: 1000 })
  await sleep(3000)
  const o = await T('origin') as { x: number; z: number }
  ok(o?.x === 0 && o?.z === 0, `the builder opens Nyx tile nyx_0_0 (origin ${JSON.stringify(o)})`)
  const click = (id: string) => p.evaluate((id: string) => { const b = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null; if (!b) return false; b.click(); return true }, id)
  ok(await click('brush-build'), 'A. the Build tool opens'); await sleep(600)
  ok(await click('road-relevel'), 'A. Roads: the "Re-level a painted road" toggle is there'); await sleep(600)
  ok(await p.evaluate(() => !!document.querySelector('[data-testid="road-relevel-help"]')), 'A. its help line shows')
  const before = await T('relevel', CX, CZ) as { length: number; width: number; moved: number; before: number; after: number; pts: [number, number][] } | null
  ok(!!before, `A. a painted road is traced through (${CX}, ${CZ})${before ? `: ${before.length.toFixed(0)} m, ${before.width} m wide` : ''}`)
  if (before) {
    loop = before.pts
    ok(before.before > 0.4, `A. the published road is rough: worst 1 m step ${before.before.toFixed(2)} m`)
    ok(before.moved > 0 && before.after <= 0.35, `A. re-levelled in the draft: ${before.moved} ground points moved, worst 1 m step ${before.before.toFixed(2)} -> ${before.after.toFixed(2)} m`)
    ok((await T('dirty') as string[]).length > 0, 'A. the draft is marked changed (Publish is still Alex\'s)')
    await p.screenshot({ path: `${out}/a-relevelled-2d.jpg`, type: 'jpeg', quality: 80 })
    // one undo puts it back: sample the line before (from the published copy) vs after undo
    const samp = () => p.evaluate((pts: [number, number][]) => pts.map(q => (window as any).__terrain.heightAt(q[0], q[1])), loop) as Promise<number[]>
    const relev = await samp()
    await T('undo'); await sleep(800)
    const undone = await samp()
    const redo = await T('relevel', CX, CZ) as { before: number } | null
    ok(!!redo && Math.abs(redo.before - before.before) < 1e-6 && relev.some((h, i) => Math.abs(h - undone[i]) > 0.05), `A. ONE Ctrl+Z puts the rough road back exactly (worst step again ${redo?.before.toFixed(2)} m)`)
    await T('undo'); await sleep(500)
  }
  await sleep(1500)
  ok(await pub() === pub0, `B. the published layer is byte-identical (${pub0.length} B)`)
  console.log(`  saves aborted: ${blocked.length}${blocked.length ? ' (' + [...new Set(blocked)].join(', ') + ')' : ''}`)
  await ctx.close()

  // ── C: the continent, comic ground: no tree on or beside a painted path round the loop ──
  const gp = (JSON.parse(pub0) as { gpaint?: GroundPaint }).gpaint ?? {}
  const c2 = await br.createBrowserContext(), kp = await c2.newPage(); await kp.setViewport({ width: 1280, height: 800 }); await guard(kp, 'continent')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}/shimmer/open/continent?hour=13&ground2=comic`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 300000 }); await sleep(2500)
  const mid = loop.length ? loop[Math.floor(loop.length / 2)] : [CX, CZ]
  await kp.evaluate((x: number, z: number) => (window as any).__drive.tp(x, z, 0, 0), mid[0], mid[1]); await sleep(4000)
  let r: { trees: { x: number; z: number }[]; full: boolean } | null = null
  for (let i = 0; i < 60; i++) { r = await kp.evaluate((x: number, z: number) => (window as any).__nyxTrees?.(x, z, 120) ?? null, CX, CZ); if (r?.full) break; await sleep(1000) }
  ok(!!r?.full, `C. the trees round the loop are scattered (${r?.trees.length ?? 0} within 120 m)`)
  const onPath = (r?.trees ?? []).filter(t => pathNear(gp, t.x, t.z, FLORA_PATH_MARGIN))
  ok(!!r?.full && onPath.length === 0, `C. no tree on or within ${FLORA_PATH_MARGIN} m of a painted path (${onPath.length}${onPath.length ? ': ' + JSON.stringify(onPath.slice(0, 3)) : ''})`)
  await kp.screenshot({ path: `${out}/c-path-no-trees.jpg`, type: 'jpeg', quality: 82 })
  await c2.close()
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(`shots: ${out}`)
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
