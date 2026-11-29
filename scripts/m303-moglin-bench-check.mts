// BETA M303 s1 (assets, 2026-11-29): THE MOGLIN BENCH = ONE Moglin + live dials, saved server-side (open/shared/moglin-dials.json).
// OWNER, 390x844, box browser. The bench shows one Moglin style (no plush / chibi), every look + coat draws, a joint dial (head) moves
// the live joint, a shape dial (muzzle) rebuilds without changing the triangle count, Save writes the file, a reload keeps it, the
// route 403s without the owner cookie, 0 page errors. --keep leaves the saved head dial in the file (the game proof needs it built);
// without it the file is put back as it was.
//   OWNER_KEY=... npx tsx scripts/m303-moglin-bench-check.mts [--url https://ather.games] [--head 1.12] [--keep] [--out docs/looks/m303-2026-11-29]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { MOGLIN_LOOKS } from '../src/app/shimmer/open/shared/moglin-figure'
import { FUR_TONES } from '../src/app/shimmer/open/shared/moglin-model'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), KEY = process.env.OWNER_KEY, HEAD = Number(flag('--head', '1.12')), KEEP = process.argv.includes('--keep')
const out = flag('--out', 'docs/looks/m303-2026-11-29'); mkdirSync(out, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let restore: (() => Promise<unknown>) | null = null
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1500); errs.length = 0
  const api = (method: string, body?: unknown) => p.evaluate(async (m: string, b: unknown) => {
    const r = await fetch('/shimmer/save-moglin-dials', { method: m, cache: 'no-store', headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined })
    return { status: r.status, json: await r.json().catch(() => ({})) as { dials?: Record<string, number>; stored?: Record<string, number>; error?: string } }
  }, method, body)
  const g0 = await api('GET'), before = g0.json.dials ?? {}
  ok(g0.status === 200 && typeof before.head === 'number', `owner GET reads the file (head ${before.head})`)
  restore = () => api('POST', { dials: before })

  // non-owner: a fresh context has no cookie -> 403 both ways
  const anon = await (await br.createBrowserContext()).newPage()
  await anon.goto(`${url}/`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  const r403 = await anon.evaluate(async () => (await fetch('/shimmer/save-moglin-dials', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dials: { head: 1.4 } }) })).status)
  const g403 = await anon.evaluate(async () => (await fetch('/shimmer/save-moglin-dials')).status)
  ok(r403 === 403 && g403 === 403, `non-owner: POST ${r403}, GET ${g403}`)
  await anon.close()
  ok((await api('POST', { dials: 'x' })).status === 400, 'owner: a bad body is refused (400)')

  const B = (fn: string, ...a: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__moglinBench?.[f]?.(...a), fn, a)
  const open = async () => {
    await p.goto(`${url}/shimmer/dev/moglins`, { waitUntil: 'load', timeout: 240000 }); await dismissStartCard(p).catch(() => false)
    await p.waitForFunction(() => !!(window as any).__moglinBench && !!(window as any).__moglinBench.joint('head'), { timeout: 180000, polling: 500 })
    await p.waitForFunction(() => /saved dials loaded|owner only|failed/.test(document.querySelector('[data-status]')?.textContent ?? ''), { timeout: 60000, polling: 500 }).catch(() => {})
    await sleep(1500)
  }
  const click = (sel: string) => p.evaluate((s: string) => (document.querySelector(s) as HTMLElement | null)?.click(), sel)
  const setDial = (k: string, v: number) => p.evaluate((k: string, v: number) => { const el = document.querySelector(`[data-dial="${k}"]`) as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })) }, k, v)
  await open()
  const text = await p.evaluate(() => document.body.innerText)
  ok(!/plush|chibi/i.test(text), 'one Moglin style: no plush / chibi anywhere on the bench')
  const chips = await p.evaluate(() => [...document.querySelectorAll('[data-who]')].map(e => (e as HTMLElement).dataset.who))
  ok(MOGLIN_LOOKS.every(k => chips.includes(`look:${k}`)) && FUR_TONES.every(t => chips.includes(`coat:${t.id}`)) && chips.length === 10, `every look + coat selectable (${chips.length})`)
  ok(await p.evaluate(() => document.querySelectorAll('[data-dial]').length) >= 14, 'the dials are on the bench')
  ok((await p.evaluate(() => document.querySelector('[data-status]')?.textContent ?? '')).includes('saved dials loaded'), 'the saved dials load (owner)')
  await p.screenshot({ path: `${out}/a-bench-closeup-390.png` })
  // every look + coat draws (its head joint is in the scene)
  for (const w of chips) { await click(`[data-who="${w}"]`); await sleep(900); ok(Array.isArray(await B('joint', 'head')), `${w}: draws`) }
  await click('[data-who="look:hazel"]'); await sleep(1200); await p.screenshot({ path: `${out}/b-bench-hazel-390.png` })
  await click('[data-view="play distance"]'); await sleep(1200); await p.screenshot({ path: `${out}/c-bench-play-distance-390.png` })
  await click('[data-view="close-up"]'); await click('[data-who="coat:honey"]'); await sleep(1500)

  // a joint dial moves the live joint
  await click('[data-reset]'); await sleep(800)
  const h0 = await B('joint', 'head') as number[]
  await setDial('head', HEAD); await sleep(800)
  const h1 = await B('joint', 'head') as number[]
  ok(Math.abs(h0[0] - 1) < 1e-6 && Math.abs(h1[0] - HEAD) < 1e-6, `head dial live: the head joint ${h0[0]} -> ${h1[0]}`)
  await setDial('earAngle', 0.4); await sleep(600)
  const e1 = await B('joint', 'earL') as number[]
  ok(e1[2] > 0.78 + 0.35, `ear spread live: the left ear turns to ${e1[2].toFixed(3)}`)
  await setDial('earAngle', 0); await sleep(400)
  // a shape dial rebuilds the body; the triangle count holds
  const t0 = await B('tris') as number
  await setDial('muzzle', 2.5); await setDial('ink', 2); await sleep(1500)
  const t1 = await B('tris') as number
  ok(t0 > 5000 && t0 === t1, `shape dials rebuild without density: ${t0} -> ${t1} triangles a frame`)
  await p.screenshot({ path: `${out}/d-bench-dialed-390.png` })
  await setDial('muzzle', 1); await setDial('ink', 1); await sleep(800)

  // Save -> the file; reload -> kept
  await click('[data-save]'); await sleep(2000)
  const g1 = await api('GET')
  ok(Math.abs((g1.json.dials?.head ?? 0) - HEAD) < 1e-9 && g1.json.dials?.muzzle === 1, `Save: the file has head ${g1.json.dials?.head} (muzzle back at ${g1.json.dials?.muzzle})`)
  await open()
  const d2 = await B('dials') as Record<string, number>, h2 = await B('joint', 'head') as number[]
  ok(Math.abs(d2.head - HEAD) < 1e-9 && Math.abs(h2[0] - HEAD) < 1e-6, `reload keeps it: dials head ${d2.head}, the head joint ${h2[0]}`)
  await p.evaluate(() => document.querySelector('section')?.scrollIntoView())
  await p.screenshot({ path: `${out}/e-bench-saved-reload-390.png` })
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  if (KEEP) { restore = null; console.log(`kept: head ${HEAD} stays in moglin-dials.json (commit it + build for the game proof)`) }
} finally {
  if (restore) { const r = await restore().catch(e => String(e)); console.log('restored the file:', JSON.stringify(r).slice(0, 160)) }
  await br.close()
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
