// ── BETA M203 s3: FORM PAGES + AWAKENED PAGES (play-M203s3, 2026-12-04; C moved to SEEN ONLY by s5, Alex RULED 12-04) ───────────────────────────────────────
// Alex 12-04: awakened forms get their own pages too. Seat lean (Alex owes the word): a FORM page (second or awakened) is
// SEEN when you met it on another keeper's spirit, BONDED when your own spirit becomes it. Desktop 1280x800, prod.
// LEG 1 (OWNER, throwaway context, never Alex's save): book = 9 base pages; a bloomed fox (party, following) whose Earth bar
//   is met; a pedestal; 3 Earth Meals.
//   A. before: 9 base pages.  B. feed 3 Earth Meals: she takes Earth (Vulnore); the owner Force awakens her Champion (Orethar).
//   C. RELOAD, the pedestal: page 10 = fox/earth BONDED, page 11 = fox/earth/champion BONDED (Orethar, its painted portrait,
//      the ribbon, the entry slot); pages 1-9 unchanged.
// LEG 2 (NON-OWNER, two throwaway keepers in one throwaway party): H follows an Athowl in Storm (Voltowl, a public form);
//   N (9 base pages, a pedestal, no spirits of her own in Storm) visits H's plot.
//   D. N's book gains owl/storm SEEN (met), base pages unchanged.  E. N reloads on her own plot: the pedestal shows it Seen.
//   npx tsx scripts/m203-s3-form-pages-check.mts [--url https://ather.games] [--out docs/looks/m203-2026-12-04]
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
const load = async () => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d`, { waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500) }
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
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, 'owner cookie took'); process.exit(1) }
  await p.evaluateOnNewDocument((pieces: unknown, at: number, rec: unknown) => {
    if (sessionStorage.getItem('m203s3')) return; sessionStorage.setItem('m203s3', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    slots[0] = { id: 'waymark', n: 12 }; slots[1] = { id: 'earth_meal', n: 3 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: ['fox', 'owl', 'axolotl', 'water-bear', 'turtle', 'frog', 'firefly', 'rabbit', 'bat'].map((species, i) => ({ species, stage: 'seen', at: i + 1 })), pots: { 'vx-check': { seed: 'mana_seed_fox', at, bloomed: true } }, met: [] }))
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['vx-check']))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['vx-check']))
    localStorage.setItem('ather.spiritStats.v1', JSON.stringify({ 'vx-check': rec }))
  }, [PLANTER, PEDESTAL], Date.now() - BLOOM_MS - 60000, REC)

  const BASE9 = 'fox,owl,axolotl,water-bear,turtle,frog,firefly,rabbit,bat'
  const baseOk = (d: Ped) => d.pages.filter(x => x.n <= 9).map(x => `${x.sp}${x.form}:${x.stage}`).join() === BASE9.split(',').map(s => `${s}:seen`).join()
  // ── A. before
  await load()
  const a = await pedestal()
  ok(a.open && a.pages.length === 9 && a.count === '9' && a.forms === '0' && baseOk(a), `A before: 9 base pages, no form page (${filled(a)})`)
  await p.keyboard.press('Escape'); await sleep(500)
  // ── B. evolve her (3 Earth Meals), then the owner Force: Champion
  await tp(KEEP.x, KEEP.z)
  for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => !!(window as any).__spiritModel?.trots?.fox)) break }
  let formEl: string | null = null, awk: string | null = null
  for (let k = 0; k < 10 && !awk; k++) {
    await sleep(3000)
    const t = await p.evaluate(() => { const q = (window as any).__spiritModel?.trots?.fox; return q ? { x: q.x, z: q.z, y: q.y, h: q.h } : null }) as { x: number; z: number; y: number; h: number } | null
    if (!t) continue
    await aimAt(p, t.x, t.z, t.y - (await p.evaluate((x, z) => (window as any).__ather.ground(x, z), t.x, t.z) as number) + t.h * 0.5, 4)
    await p.keyboard.press('e'); await sleep(900)
    const picked = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-talk-option]')].find(x => (x.textContent ?? '').replace('›', '').trim().startsWith('Open')) as HTMLButtonElement | undefined; b?.click(); return !!b })
    if (!picked) { await p.keyboard.press('Escape'); await sleep(400); continue }
    await sleep(2000)
    if (!formEl) { for (let m = 0; m < 3; m++) { await click('[data-feed-meal="earth_meal"]'); await sleep(1000) } }
    formEl = await p.evaluate(() => document.querySelector('[data-panel="spirit"] [data-form-element]')?.getAttribute('data-form-element') ?? null)
    if (formEl === 'earth') {
      await click('[data-awaken-branch="champion"]'); await sleep(500); await click('[data-awaken-force="champion"]'); await sleep(2500)
      awk = await p.evaluate(() => document.querySelector('[data-awaken-dev]')?.getAttribute('data-awakened') || null)
      await shot('b-awakened')
    }
    await p.keyboard.press('Escape'); await sleep(600)
  }
  ok(formEl === 'earth', `B three Earth Meals fed: she takes her Earth form (${formEl})`)
  ok(awk === 'champion', `B the owner Force awakens her Champion (${awk})`)
  // ── C. reload: both pages Bonded
  await load()
  const c = await pedestal()
  const p10 = c.pages.find(x => x.n === 10), p11 = c.pages.find(x => x.n === 11)
  ok(c.pages.length === 11 && c.count === '11' && c.forms === '2', `C after a reload: 11 pages, 2 form pages (${filled(c)})`)
  ok(p10?.sp === 'fox' && p10.form === 'earth' && !p10.aw && p10.stage === 'seen', `C page 10 = her Earth form, SEEN (s5: form pages Seen only) (${JSON.stringify(p10)})`)
  ok(p11?.sp === 'fox' && p11.form === 'earth' && p11.aw === 'champion' && p11.stage === 'seen', `C page 11 = her awakened Champion form, SEEN (s5) (${JSON.stringify(p11)})`)
  ok(!!p11?.img && p11.img.startsWith('/spirits/grimoire/fox-earth-alpha.webp?v='), `C page 11's picture is the painted awakened portrait, hashed (${p11?.img})`)
  ok(!!p10?.img && p10.img.startsWith('/spirits/grimoire/fox-earth.webp'), `C page 10's picture is the form portrait (${p10?.img})`)
  ok(baseOk(c), 'C pages 1-9 unchanged (the same 9 base pages, Seen)')
  await click('[data-page="11"]'); await sleep(700)
  const o11 = await p.evaluate(() => { const e = document.querySelector('[data-page-open="11"]'); return e ? { t: e.textContent ?? '', entry: !!e.querySelector('[data-form-entry]'), desc: !!e.querySelector('[data-form-desc]'), type: e.querySelector('[data-form-type]')?.getAttribute('data-form-type') } : null })
  ok(!!o11 && o11.t.includes('Orethar') && o11.t.includes('Seen') && !o11.t.includes('Bonded') && !o11.entry && o11.desc && o11.type === 'awakened', `C page 11 opens: Orethar, Seen, the description, no entry (s5) (${o11?.t.slice(0, 120)})`)
  const ribbons = await p.evaluate(() => [10, 11].map(n => [...document.querySelectorAll(`[data-page="${n}"] span`)].some(e => getComputedStyle(e).backgroundColor === 'rgb(192, 57, 43)')))
  ok(!ribbons.some(Boolean), `C no form tile carries the Bonded ribbon (s5) (${ribbons})`)
  await shot('c-awakened-bonded')
  await click('[data-page="10"]'); await sleep(600)
  const o10 = await p.evaluate(() => document.querySelector('[data-page-open="10"]')?.textContent ?? '')
  ok(o10.includes('Vulnore') && o10.includes('Seen') && !o10.includes('Bonded'), `C page 10 opens: Vulnore, Seen (s5) (${o10.slice(0, 100)})`)
  await shot('c-form-bonded')
  ok(errs.length === 0, `leg 1: 0 page errors ${errs.join(' | ')}`)
} finally { await br.close() }

// ── LEG 2: a form met on another keeper (non-owner, prod socket) ───────────────────────────────────────────────────────
{
const CODE = 'GF' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (x: string) => x + Math.random().toString(36).slice(2, 8), IDH = rid('p_zz'), IDN = rid('p_mm')
const at = Date.now() - 20 * 86400000
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true, b2: 'accepted', baitDay: null }
const H = { pots: { h0: { seed: 'mana_seed_owl', at, v: 2, tends: [], bloomed: true, element: 'storm', meals: ['storm', 'storm', 'storm'] } }, pages: [{ species: 'owl', stage: 'seen', at: 1 }], ped: false }
const N9 = ['fox', 'owl', 'axolotl', 'water-bear', 'turtle', 'frog', 'firefly', 'rabbit', 'bat']
const N = { pots: { n0: { seed: 'mana_seed_bat', at, v: 2, tends: [], bloomed: true } }, pages: N9.map((species, i) => ({ species, stage: 'seen', at: i + 1 })), ped: true }
const br2 = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs2: string[] = []
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(500) } return false }
async function open2(tag: string, id: string, s: typeof H): Promise<Page> {
  const q = await (await br2.createBrowserContext()).newPage()
  await q.setViewport({ width: 1280, height: 800, deviceScaleFactor: tag === 'N' ? 1 : 0.4 })
  q.on('pageerror', e => errs2.push(`${tag}: ${String(e).slice(0, 180)}`))
  await q.evaluateOnNewDocument('window.__name = (f) => f')
  await q.evaluateOnNewDocument((c: string, id: string, s: any, tut: any, ped: any) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner|grimoire|spirit/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m203s3')) return; sessionStorage.setItem('m203s3', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    const ids = Object.keys(s.pots)
    const pieces = [...ids.map((k, i) => ({ id: k, item: 'spirit_planter', x: -134 + i * 3, z: 100, q: 0, placedAt: 1 })), ...(s.ped ? [ped] : [])]
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: s.pages, pots: s.pots, met: [] }))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(ids)); localStorage.setItem('ather.spiritParty.v1', JSON.stringify(ids))
  }, CODE, id, s, TUT, PEDESTAL)
  return q
}
const load2 = async (q: Page, extra = '') => {
  await q.goto(`${url}/shimmer/open/ather?spine=0&hour=13${extra}`, { waitUntil: 'load', timeout: 240000 })
  await q.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__mp && !!(window as any).__mpSpirits, { timeout: 240000, polling: 1000 })
  await sleep(2500); await dismissStartCard(q).catch(() => {})
}
// N's book as saved (any garden-key prefix: the one holding her bat)
const nBook = (q: Page) => q.evaluate(() => { const k = Object.keys(localStorage).filter(x => x.endsWith('ather.grimoire.v1')).find(k => !!JSON.parse(localStorage.getItem(k)!)?.pots?.n0); return k ? JSON.parse(localStorage.getItem(k)!) : null }) as Promise<{ pages: { species: string; stage: string; form?: string; aw?: string }[] } | null>
try {
  const h = await open2('H', IDH, H); await load2(h)
  const n = await open2('N', IDN, N); await load2(n, `&visit=${IDH}&vn=Host`)
  const heard = await poll(async () => ((await n.evaluate(() => (window as any).__mpSpirits.heard())) as Record<string, { sp: string; el?: string }[]>)[IDH]?.some(e => e.sp === 'owl' && e.el === 'storm'), 120000)
  ok(heard, `D N hears H's Voltowl (owl/storm) walking with her`)
  const met = await poll(async () => (await nBook(n))?.pages.some(x => x.species === 'owl' && x.form === 'storm'), 30000)
  const bk = await nBook(n), pg = bk?.pages.find(x => x.species === 'owl' && x.form === 'storm')
  ok(met && pg?.stage === 'seen' && !pg.aw, `D N's book gains owl/storm SEEN, met on H (${JSON.stringify(pg)})`)
  ok(!!bk && bk.pages.length === 10 && bk.pages.slice(0, 9).map(x => `${x.species}${x.form ?? ''}:${x.stage}`).join() === N9.map(s => `${s}:seen`).join(), `D N's base pages unchanged, the met form is page 10 (${bk?.pages.map(x => x.species + (x.form ? '/' + x.form : '')).join(' ')})`)
  await h.close()
  // E. N home (no visit), the pedestal
  await load2(n); p = n
  const e = await pedestal()
  const e10 = e.pages.find(x => x.n === 10)
  ok(e10?.sp === 'owl' && e10.form === 'storm' && e10.stage === 'seen' && !e10.aw, `E N's pedestal after a reload: page 10 = Voltowl, SEEN (${filled(e)})`)
  await click('[data-page="10"]'); await sleep(700)
  const o = await n.evaluate(() => { const x = document.querySelector('[data-page-open="10"]'); return x ? { t: x.textContent ?? '', entry: !!x.querySelector('[data-form-entry]'), desc: !!x.querySelector('[data-form-desc]') } : null })
  ok(!!o && o.t.includes('Voltowl') && o.t.includes('Seen') && o.desc && !o.entry, `E page 10 opens: Voltowl, Seen, the description slot, no entry (${o?.t.slice(0, 100)})`)
  ok(!(await n.evaluate(() => [...document.querySelectorAll('[data-page="10"] span')].some(e => getComputedStyle(e).backgroundColor === 'rgb(192, 57, 43)'))), 'E no Bonded ribbon on a Seen page')
  await shot('e-met-seen')
  ok(errs2.length === 0, `leg 2: 0 page errors ${errs2.join(' | ')}`)
} catch (x) { ok(false, `leg 2 error: ${String(x).slice(0, 300)}`) } finally { await br2.close() }
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
