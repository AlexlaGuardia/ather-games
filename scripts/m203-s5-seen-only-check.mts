// M203 s5 (sprites, 12-04): Alex RULED 12-04 (CANON_GAPS 3ff08dd): a grimoire FORM page (second + awakened) is SEEN ONLY,
// its picture GREY; BONDED is for blooms (base pages) alone. Seen lines = lark 12-04c (UNSIGNED, built on MAIN).
// NON-OWNER, throwaway context (edesk-safe): book = 9 base pages (fox BONDED = a bloom page), page 10 = owl/storm saved
// BONDED by s3 (must load Seen), a bloomed fox seeded Earth + awakened Champion (syncForms writes Vulnore + Orethar, Seen).
//   A. unseen forms are locked (empty, disabled slots; no page for a form never seen).
//   B. every form page: Seen, grey tile, opens with a grey picture + its form.<id>.seen line (Orethar: its 12-04d awakened line), no Bonded.
//   C. the bloom page (fox) still shows Bonded + its ribbon.  D. roster names the awakened fox 'Orethar' (s4).  E. reload: same.
//   F. the play3d party panel's bundle carries no 'signature move at 50'.  0 page errors.
//   npx tsx scripts/m203-s5-seen-only-check.mts [--url https://ather.games] [--out docs/looks/m203-s5-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { mkdirSync } from 'fs'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { aimAt } from './lib/aim.mts'
import { FORM_SEEN, AWAKENED_SEEN } from '../src/app/shimmer/open/ather/grimoire-form-pages'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m203-s5-2026-12-04')
mkdirSync(out, { recursive: true })
const PLANTER = { id: 'vx-check', item: 'spirit_planter', x: -130, z: 102.5, q: 0, placedAt: 1 }
const PEDESTAL = { id: 'gp-check', item: 'grimoire_pedestal', x: -126, z: 102.5, q: 0, placedAt: 1 }
const REC = { form: 'base', g: { grd: 5 }, plays: 5, xp: 0, grown: 30 }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true, b2: 'accepted', baitDay: null }
const BASE9 = ['fox', 'owl', 'axolotl', 'water-bear', 'turtle', 'frog', 'firefly', 'rabbit', 'bat']
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
let p!: Page
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }

// F first (no browser): the play3d route's JS, crawled chunk to chunk (the party panel is a lazy chunk), must not carry the
// stale hint; the same crawl must find 'Infusions' (a party-panel word), or it is blind
{
  const origin = new URL(url).origin, RX = /static\/chunks\/[\w\-./]+?\.js/g
  const html = await fetch(`${origin}/shimmer/play3d`).then(r => r.text()).catch(() => '')
  const q = [...new Set([...html.matchAll(RX)].map(m => m[0]))], seen = new Set(q)
  let sig = 0, inf = 0, read = 0
  while (q.length) {
    const t = await fetch(`${origin}/_next/${q.shift()}`).then(r => r.ok ? r.text() : '').catch(() => ''); if (t) read++
    if (t.includes('signature move at 50')) sig++; if (t.includes('Infusions')) inf++
    for (const m of t.matchAll(RX)) if (!seen.has(m[0])) { seen.add(m[0]); q.push(m[0]) }
    for (const m of t.matchAll(/"([\w\-]+\.js)"/g)) { const k = 'static/chunks/' + m[1]; if (!seen.has(k)) { seen.add(k); q.push(k) } }
  }
  ok(inf > 0, `F the crawl sees the party panel ('Infusions' in ${inf} of ${read} chunks)`)
  ok(read > 3 && sig === 0, `F no 'signature move at 50' in the play3d JS (${sig} hits)`)
}

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
const load = async () => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500); await dismissStartCard(p).catch(() => {}) }
const tp = (x: number, z: number) => p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), x, z)
type Tile = { n: number; sp: string; form: string; aw: string; stage: string; dis: boolean; grey: boolean; ribbon: boolean }
async function pedestal(): Promise<Tile[] | null> {
  for (let k = 0; k < 4; k++) {
    await tp(PEDESTAL.x, PEDESTAL.z + 1.3); await sleep(1500); await aimAt(p, PEDESTAL.x, PEDESTAL.z, 0.9); await p.keyboard.press('e'); await sleep(1200)
    if (await p.evaluate(() => !!document.querySelector('[data-panel="grimoire"]'))) break
    await p.keyboard.press('Escape'); await sleep(400)
  }
  return p.evaluate(() => {
    const g = document.querySelector('[data-panel="grimoire"]'); if (!g) return null
    return [...g.querySelectorAll('[data-page]')].map(b => { const img = b.querySelector('img'); return { n: Number(b.getAttribute('data-page')), sp: b.getAttribute('data-species') ?? '', form: b.getAttribute('data-form') ?? '', aw: b.getAttribute('data-aw') ?? '', stage: b.getAttribute('data-stage') ?? '', dis: (b as HTMLButtonElement).disabled,
      grey: !!img && getComputedStyle(img).filter.includes('grayscale(1)'), ribbon: [...b.querySelectorAll('span')].some(e => getComputedStyle(e).backgroundColor === 'rgb(192, 57, 43)') } })
  }) as Promise<Tile[] | null>
}
const openPage = async (n: number) => { await click(`[data-page="${n}"]`); await sleep(700); return p.evaluate(n => { const e = document.querySelector(`[data-page-open="${n}"]`); if (!e) return null; const pic = e.querySelector('[data-form-pic]'); return { t: e.textContent ?? '', desc: e.querySelector('[data-form-desc]')?.textContent ?? null, entry: !!e.querySelector('[data-form-entry]'), pic: !!pic, picGrey: !!pic && getComputedStyle(pic).filter.includes('grayscale(1)') } }, n) }
const fmt = (ts: Tile[]) => ts.filter(t => t.stage !== 'empty').map(t => `${t.n}:${t.sp}${t.form ? '/' + t.form : ''}${t.aw ? '/' + t.aw : ''}:${t.stage}${t.grey ? ':grey' : ''}`).join(' ')
async function verify(tag: string) {
  const ts = await pedestal()
  ok(!!ts, `${tag} the grimoire opens at the pedestal`)
  if (!ts) return
  const filled = ts.filter(t => t.stage !== 'empty'), forms = filled.filter(t => t.form)
  ok(filled.length === 12 && forms.length === 3, `${tag} 9 base + 3 form pages (${fmt(ts)})`)
  const p10 = ts.find(t => t.n === 10), p11 = ts.find(t => t.n === 11), p12 = ts.find(t => t.n === 12)
  ok(p10?.sp === 'owl' && p10.form === 'storm' && p11?.sp === 'fox' && p11.form === 'earth' && !p11.aw && p12?.aw === 'champion', `${tag} pages 10-12 = Voltowl, Vulnore, Orethar in discovery order`)
  // A: unseen = locked
  const empty = ts.filter(t => t.stage === 'empty')
  ok(empty.length > 0 && empty.every(t => t.dis && !t.sp && !t.grey), `${tag} A unseen slots are locked: empty + disabled (${empty.length})`)
  ok(!forms.some(t => t.form === 'mana' || t.form === 'water'), `${tag} A a form never seen has no page`)
  // B: Seen only, grey
  ok(forms.every(t => t.stage === 'seen' && t.grey && !t.ribbon), `${tag} B every form page Seen, grey tile, no ribbon (incl. page 10 saved Bonded by s3)`)
  ok(filled.filter(t => !t.form).every(t => !t.grey), `${tag} B base tiles keep their colour`)
  const want: Record<number, [string, string]> = { 10: ['Voltowl', FORM_SEEN.voltowl], 11: ['Vulnore', FORM_SEEN.vulnore], 12: ['Orethar', AWAKENED_SEEN.orethar] }   // lark 12-04d (sprites-wire1204d): Orethar #009 has its own awakened line now (was the pending line)
  for (const n of [10, 11, 12]) {
    const o = await openPage(n)
    ok(!!o && o.t.includes(want[n][0]) && o.t.includes('Seen') && !o.t.includes('Bonded') && o.pic && o.picGrey && o.desc === want[n][1] && !o.entry,
      `${tag} B page ${n} opens: ${want[n][0]}, Seen, grey picture, its line '${want[n][1].slice(0, 40)}', no Bonded (${o?.t.slice(0, 140)})`)
    if (n === 11 && tag === 'pre') await shot('a-vulnore-seen-grey')
  }
  // C: the bloom page keeps Bonded
  const p1 = ts.find(t => t.n === 1)
  const o1 = await openPage(1)
  ok(p1?.sp === 'fox' && !p1.form && p1.stage === 'bonded' && p1.ribbon && !!o1?.t.includes('Bonded'), `${tag} C the bloom page (fox) still Bonded + ribbon (${o1?.t.slice(0, 60)})`)
  // D: roster name (s4)
  const rn = await p.evaluate(() => document.querySelector('[data-roster-spirit="vx-check"]')?.getAttribute('data-roster-name') ?? null)
  ok(rn === 'Orethar', `${tag} D roster names the awakened fox 'Orethar' (${rn})`)
  await openPage(12); if (tag === 'pre') await shot('b-orethar-seen-grey')
  await p.keyboard.press('Escape'); await sleep(500)
}
try {
  p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((pieces: unknown, at: number, rec: unknown, tut: unknown, base: string[]) => {
    if (location.protocol === 'https:') { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner|grimoire|spirit/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m203s5')) return; sessionStorage.setItem('m203s5', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
    const pages = [...base.map((species, i) => ({ species, stage: i === 0 ? 'bonded' : 'seen', at: i + 1 })), { species: 'owl', stage: 'bonded', at: 10, form: 'storm' }]
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages, pots: { 'vx-check': { seed: 'mana_seed_fox', at, bloomed: true, element: 'earth', awakened: 'champion' } }, met: [] }))
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['vx-check']))
    localStorage.setItem('ather.spiritStats.v1', JSON.stringify({ 'vx-check': rec }))
  }, [PLANTER, PEDESTAL], Date.now() - BLOOM_MS - 60000, REC, TUT, BASE9)
  await load(); await verify('pre')
  await load(); await verify('reload')
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} catch (x) { ok(false, `error: ${String(x).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
