// M203 s4 (play, 12-04): the Party roster names an AWAKENED spirit by her awakened name (Orethar), not her second form (Vulnore).
// OWNER, throwaway context (never Alex's save): a bloomed fox seeded as Earth + awakened Champion; the grimoire pedestal's roster
// row reads 'Orethar'; RELOAD; still 'Orethar'. Run: npx tsx scripts/m203-s4-awakened-roster-check.mts [--url ...]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { secondFormName } from '../src/app/shimmer/spirits/evolution'
import { aimAt } from './lib/aim.mts'
import { RING_PAGES } from '../src/app/shimmer/open/ather/plot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m203-2026-12-04')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const P = { x: -130, z: 102.5 }, KEEP = { x: P.x - 1.5, z: P.z + 2.5 }
const PLANTER = { id: 'vx-check', item: 'spirit_planter', x: P.x, z: P.z, q: 0, placedAt: 1 }
const PEDESTAL = { id: 'gp-check', item: 'grimoire_pedestal', x: -126, z: 102.5, q: 0, placedAt: 1 }
const REC = { form: 'base', g: { grd: 5 }, plays: 5, xp: 0, grown: 30 }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
let p!: Page
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
const load = async () => { await p.goto(`${url}/shimmer/open/ather?hour=14&spirits=3d`, { waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500) }
const tp = (x: number, z: number) => p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), x, z)
// the grimoire key on this profile (a garden key may be prefixed): the one holding her pot
const bookKey = () => p.evaluate(() => Object.keys(localStorage).filter(x => x.endsWith('ather.grimoire.v1')).find(k => !!JSON.parse(localStorage.getItem(k)!)?.pots?.['vx-check']) ?? null)
type Ped = { open: boolean; count: string | null; forms: string | null; pages: { n: number; sp: string; form: string; aw: string; stage: string; img: string | null }[] }
async function pedestal(): Promise<Ped> {
  for (let k = 0; k < 4; k++) {
    await tp(PEDESTAL.x, PEDESTAL.z + 1.3); await sleep(1500); await aimAt(p, PEDESTAL.x, PEDESTAL.z, 0.9); await p.keyboard.press('e'); await sleep(1200)
    if (await p.evaluate(() => !!document.querySelector('[data-panel="grimoire"]'))) break
    await p.keyboard.press('Escape'); await sleep(400)
  }
  return p.evaluate(() => {
    const g = document.querySelector('[data-panel="grimoire"]'), c = g?.querySelector('[data-grimoire-count]')
    return { open: !!g, count: c?.getAttribute('data-grimoire-count') ?? null, forms: c?.getAttribute('data-grimoire-forms') ?? null,
      pages: [...(g?.querySelectorAll('[data-page]') ?? [])].map(b => ({ n: Number(b.getAttribute('data-page')), sp: b.getAttribute('data-species') ?? '', form: b.getAttribute('data-form') ?? '', aw: b.getAttribute('data-aw') ?? '', stage: b.getAttribute('data-stage') ?? '', img: b.querySelector('img')?.getAttribute('src') ?? null })).filter(x => x.stage !== 'empty') }
  }) as Promise<Ped>
}
// M203 s2: the ring tier as the page reads it: the HUD's Grimoire chip = pagesNow, the number Greg's canBuy and the
// ground panel are handed (garden grants + every grimoire page, base and form)
async function ground(): Promise<{ pages: number; ring: number }> {
  const t = await p.evaluate(() => document.querySelector('[data-hud="status"]')?.textContent ?? '')
  const pages = Number(/Grimoire\s*(\d+)/.exec(t)?.[1] ?? -1)
  return { pages, ring: RING_PAGES.filter(r => pages >= r).length - 1 }
}
const filled = (d: Ped) => d.pages.map(x => `${x.n}:${x.sp}${x.form ? '/' + x.form : ''}${x.aw ? '/' + x.aw : ''}:${x.stage}`).join(' ')
try {
  p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
const rosterName = () => p.evaluate(() => document.querySelector('[data-roster-spirit="vx-check"]')?.getAttribute('data-roster-name') ?? null)
try {
  p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, 'owner cookie took'); process.exit(1) }
  await p.evaluateOnNewDocument((pieces: unknown, at: number, rec: unknown) => {
    if (sessionStorage.getItem('m203s4')) return; sessionStorage.setItem('m203s4', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: ['fox'].map((species, i) => ({ species, stage: 'seen', at: i + 1 })), pots: { 'vx-check': { seed: 'mana_seed_fox', at, bloomed: true, element: 'earth', awakened: 'champion' } }, met: [] }))
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['vx-check']))
    localStorage.setItem('ather.spiritStats.v1', JSON.stringify({ 'vx-check': rec }))
  }, [PLANTER, PEDESTAL], Date.now() - BLOOM_MS - 60000, REC)
  await load()
  const a = await pedestal(); const n1 = await rosterName()
  ok(a.open && n1 === 'Orethar', `A roster names the awakened Vulnore (Champion) 'Orethar' (got ${n1})`)
  await shot('s4-a-roster-orethar')
  await p.keyboard.press('Escape'); await sleep(500)
  await load()
  const b = await pedestal(); const n2 = await rosterName()
  ok(b.open && n2 === 'Orethar', `B after a reload: still 'Orethar' (got ${n2})`)
  await shot('s4-b-reload-orethar')
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} catch (x) { ok(false, `error: ${String(x).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
