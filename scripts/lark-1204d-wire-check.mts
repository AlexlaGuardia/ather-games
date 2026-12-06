// lark 12-04d wire (sprites, 12-04): the batch (athernyx 2b4c9d3, UNSIGNED, built on MAIN) in the Ather game.
//   A. Part B: an awakened form page #001-040 shows ITS 12-04d Seen line (Vulnarok #001, word for word); an awakened form
//      past #040 (Lumixok, #045) keeps the pending line; 0 page errors. NON-OWNER, throwaway context, garden only (edesk-safe).
//   B. --owner (needs OWNER_KEY: this box or the EliteDesk owner.env): the owner Options > Dev > Reset Wilds DRY RUN on test keeper dummy_fern (in a
//      cluster; --keeper) shows the 12-04d A4 line '<n> parts to reset, and the cluster'. A real (non-dry) reset is blocked in-page.
//   npx tsx scripts/lark-1204d-wire-check.mts [--url https://ather.games] [--owner] [--out docs/looks/lark-1204d-2026-12-04]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { mkdirSync } from 'fs'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { aimAt } from './lib/aim.mts'
import { AWAKENED_SEEN, FORM_PAGE_UI } from '../src/app/shimmer/open/ather/grimoire-form-pages'
import { RESET_WILDS_TEXT } from '../src/app/shimmer/open/reset-wilds-text'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/lark-1204d-2026-12-04'), OWNER = process.argv.includes('--owner'), KEEPER = flag('--keeper', 'dummy_fern')
const OWNER_KEY = process.env.OWNER_KEY
if (OWNER && !OWNER_KEY) { console.log('FAIL --owner needs OWNER_KEY'); process.exit(1) }
mkdirSync(out, { recursive: true })
const PEDESTAL = { id: 'gp-check', item: 'grimoire_pedestal', x: -126, z: 102.5, q: 0, placedAt: 1 }
const REC = { form: 'base', g: { grd: 5 }, plays: 5, xp: 0, grown: 30 }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true, b2: 'accepted', baitDay: null }
const BASE9 = ['fox', 'owl', 'axolotl', 'water-bear', 'turtle', 'frog', 'firefly', 'rabbit', 'bat']
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const br: Browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS })
const click = async (p: Page, sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
const load = async (p: Page) => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500); await dismissStartCard(p).catch(() => {}) }

async function partB() {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((pieces: unknown, at: number, rec: unknown, tut: unknown, base: string[]) => {
    if (location.protocol === 'https:') { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner|grimoire|spirit/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('l1204d')) return; sessionStorage.setItem('l1204d', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
    const pages = base.map((species, i) => ({ species, stage: 'seen', at: i + 1 }))
    // two bloomed + awakened Champions: a fox on Mana (Vulnara > Vulnarok, #001) and a firefly on Water (Luminix > Lumixok, #045)
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages, pots: {
      'vx-a': { seed: 'mana_seed_fox', at, bloomed: true, element: 'mana', awakened: 'champion' },
      'vx-b': { seed: 'mana_seed_firefly', at, bloomed: true, element: 'water', awakened: 'champion' } }, met: [] }))
    localStorage.setItem('ather.spiritStats.v1', JSON.stringify({ 'vx-a': rec, 'vx-b': rec }))
  }, [PEDESTAL], Date.now() - BLOOM_MS - 60000, REC, TUT, BASE9)
  await load(p)
  let open = false
  for (let k = 0; k < 4 && !open; k++) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), PEDESTAL.x, PEDESTAL.z + 1.3); await sleep(1500); await aimAt(p, PEDESTAL.x, PEDESTAL.z, 0.9); await p.keyboard.press('e'); await sleep(1200)
    open = await p.evaluate(() => !!document.querySelector('[data-panel="grimoire"]'))
    if (!open) { await p.keyboard.press('Escape'); await sleep(400) }
  }
  ok(open, 'A the grimoire opens at the pedestal')
  const aw = await p.evaluate(() => [...document.querySelectorAll('[data-panel="grimoire"] [data-page]')].filter(b => b.getAttribute('data-aw')).map(b => ({ n: Number(b.getAttribute('data-page')), sp: b.getAttribute('data-species') })))
  const want: Record<string, [string, string]> = { fox: ['Vulnarok', AWAKENED_SEEN.vulnarok], firefly: ['Lumixok', FORM_PAGE_UI.description] }
  ok(aw.length === 2, `A two awakened pages (${JSON.stringify(aw)})`)
  for (const t of aw) {
    const w = want[t.sp ?? '']; if (!w) { ok(false, `A unexpected awakened page ${t.sp}`); continue }
    await click(p, `[data-page="${t.n}"]`); await sleep(700)
    const o = await p.evaluate(n => { const e = document.querySelector(`[data-page-open="${n}"]`); return e ? { t: e.textContent ?? '', desc: e.querySelector('[data-form-desc]')?.textContent ?? null } : null }, t.n)
    ok(!!o && o.t.includes(w[0]) && o.desc === w[1], `A page ${t.n} ${w[0]}: '${w[1].slice(0, 60)}' (got '${o?.desc?.slice(0, 60)}')`)
    try { await p.screenshot({ path: `${out}/a-${w[0].toLowerCase()}.png` }) } catch { /* slow frame */ }
  }
  ok(errs.length === 0, `A 0 page errors ${errs.join(' | ')}`)
  await p.browserContext().close()
}

async function partOwner() {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setCookie({ name: 'ather_owner', value: OWNER_KEY!, domain: new URL(url).hostname, path: '/', secure: url.startsWith('https'), sameSite: 'Lax' })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {   // only ever a DRY run reaches the server; every save write is stubbed
    const f = window.fetch.bind(window)
    window.fetch = (u, i) => {
      const m = (i?.method ?? 'GET').toUpperCase(), s = String(u)
      if (m !== 'GET' && /reset-wilds/.test(s) && !/"dry":true/.test(String(i?.body ?? ''))) return Promise.resolve(new Response('{"error":"check: real reset blocked"}', { status: 403 }))
      if (m !== 'GET' && /save|garden|grimoire|spirit|cluster/.test(s)) return Promise.resolve(new Response('{}', { status: 200 }))
      return f(u, i)
    }
  })
  await p.evaluateOnNewDocument((tut: unknown) => {   // a settled keeper (no tutorial talk holding the page busy, so O opens Options)
    if (sessionStorage.getItem('l1204d-o')) return; sessionStorage.setItem('l1204d-o', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  }, TUT)
  await load(p)
  await p.keyboard.press('o'); await sleep(1200)
  const tab = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.textContent?.trim() === 'Dev'); if (!b) return false; (b as HTMLElement).click(); return true })
  await sleep(800)
  ok(tab, `B the owner Options shows a Dev tab (owner ${await p.evaluate(() => fetch('/api/owner').then(r => r.json()).then(j => j.owner).catch(() => '?'))}, tabs: ${await p.evaluate(() => [...document.querySelectorAll('button')].map(b => b.textContent?.trim()).filter(t => t && t.length < 12).slice(0, 12).join('|'))})`)
  await click(p, '[data-reset-wilds-name]'); await p.keyboard.type(KEEPER); await sleep(300)
  const row = await p.evaluate(() => { const r = document.querySelector('[data-owner-tool="reset-wilds"] button, [data-owner-tool="reset-wilds"] [role="button"]') as HTMLElement | null; if (!r) return false; r.click(); return true })
  let said = ''
  for (let k = 0; k < 20; k++) { await sleep(500); said = await p.evaluate(() => document.querySelector('[data-owner-tool="reset-wilds"]')?.textContent ?? ''); if (/parts to reset|nothing to reset|failed|error/i.test(said)) break }
  const m = said.match(/(\d+) parts to reset(, and the cluster)?/)
  ok(row && !!m && said.includes(RESET_WILDS_TEXT.dry(Number(m[1]), true)) && !said.includes('+ cluster'), `B dry run shows the 12-04d line '${m ? RESET_WILDS_TEXT.dry(Number(m[1]), true) : '?'}' (panel: '${said.slice(0, 120)}')`)
  try { await p.screenshot({ path: `${out}/b-owner-reset-dry.png` }) } catch { /* slow frame */ }
  ok(errs.length === 0, `B 0 page errors ${errs.join(' | ')}`)
  await ctx.close()
}

try {
  await partB()
  if (OWNER) await partOwner()
} catch (x) { ok(false, `error: ${String(x).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
