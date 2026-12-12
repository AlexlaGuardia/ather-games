// ── BETA M564 s2: SPIRIT ICONS FROM THE MODELS, at 1280x800 as a NON-OWNER. The same save as m542-grimoire-beds-check (3 beds:
//  pa = a Vulnyx + a Manalotl, pb = a Noctyx, pc empty; a Vulnyx page). Asserts every spirit icon is her MODEL render
//  (/open/spirits/icons/<rig>-<px>.png, loaded), not the concept art (/grimoire/<name>.png):
//  1. ?grimoire=2 bed grid: Vulnyx -> vulnyx-36, Manalotl -> manalotl-36.   2. the party view: one model icon per row.
//  3. the book face (no flag): the Vulnyx page's grid icon -> vulnyx-48.  0 page errors. Screens a-bed-grid, b-party, c-book (+ 2x zooms).
//  4. M564 s3 (Alex 12-12): FORM pages = the form's MODEL icon, drawn GREY (M203: Seen only), not the 2D form art: a Noctara page
//     (public form) -> noctara-48 grey; an awakened Vulnarkor page (public line) -> vulnarkor-48 grey, opened -> vulnarkor-96 grey;
//     a Vulnara page (form NOT public: owner preview) keeps its grey 2D art for a player (the gate holds). Screens d-forms(-2x), e-form-open.
//   npx tsx scripts/m564-spirit-icons-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m564-icons')
mkdirSync(out, { recursive: true })
const BEDS = ['pa', 'pb', 'pc'].map((id, k) => ({ id, item: 'spirit_planter', x: -134 - k * 2.6, z: 98.5, q: 0, placedAt: 1 }))
const PED = { id: 'ped-m542', item: 'grimoire_pedestal', x: -126, z: 102.5, q: 0, placedAt: 1 }
const at0 = Date.now() - 20 * 86400000
const POTS = {
  pb: { seed: 'mana_seed_bat', at: at0 + 3, v: 2, tends: [], bloomed: true },
  pa: { seed: 'mana_seed_fox', at: at0, v: 2, tends: [], bloomed: true },
  'pa#2': { seed: 'mana_seed_axolotl', at: at0 + 1, v: 2, tends: [], bloomed: true },
}
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 20000) => { for (let t = 0; t < ms; t += 400) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  ok(!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner)), '0. a NON-owner keeper')
  await p.evaluateOnNewDocument((s: { pieces: unknown[]; pots: unknown; tut: unknown }) => {
    if (sessionStorage.getItem('m564')) return; sessionStorage.setItem('m564', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: s.pieces }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }, { species: 'bat', stage: 'seen', at: 2, form: 'mana' }, { species: 'fox', stage: 'seen', at: 3, form: 'storm', aw: 'champion' }, { species: 'fox', stage: 'seen', at: 4, form: 'mana' }], pots: s.pots, met: [] }))
    for (const k of ['ather.spiritFollow.v1', 'ather.spiritFed.v1', 'ather.trainAssign.v1', 'open.bank.v1', 'ather.spiritParty.v1']) localStorage.removeItem(k)
  }, { pieces: [...BEDS, PED], pots: POTS, tut: TUT })
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const centre = (sel: string) => p.evaluate((s: string) => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null }, sel)
  const click = async (sel: string) => { const b = await centre(sel); if (b) { await p.mouse.click(b.x, b.y); await sleep(700) } return !!b }
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 }) } catch { /* slow frame */ } }
  // s5: the close-up spans the panel's right part (the tablet) and the orbs floating beside it over the world
  const railShot = async (n: string) => { const r = await p.evaluate(() => { const e = document.querySelector('[data-grimoire-rail]'), pe = document.querySelector('[data-panel="grimoire"]'); if (!e || !pe) return null; const b = e.getBoundingClientRect(), pb = pe.getBoundingClientRect(); return { x: pb.right - 200, y: Math.min(b.y, pb.y), r: b.right + 60, b: Math.max(b.bottom, pb.y + 260) } }); if (!r) return
    try { const x = Math.max(0, r.x), y = Math.max(0, r.y - 20); await p.screenshot({ path: `${out}/${n}.png`, type: 'png', clip: { x, y, width: Math.min(1280, r.r) - x, height: Math.min(800, r.b + 30) - y, scale: 2 } }) } catch { /* slow frame */ } }
  const tp = async (x: number, z: number, yaw: number) => { await A('tp', x, z, yaw); await sleep(1500) }
  const eAt = async (x: number, z: number, ty: number) => { await tp(x, z + 1.3, 0); await aimAt(p, x, z, ty); await p.keyboard.press('e'); await sleep(1200) }
  const openPanel = async (sel: string, x: number, z: number, ty: number) => { for (let k = 0; k < 3; k++) { await eAt(x, z, ty); if (await poll(async () => !!(await centre(sel)), 6000)) return true; await p.keyboard.press('Escape'); await sleep(500) } return false }
  const state = () => p.evaluate(() => {
    const v = document.querySelector('[data-bed-view]')
    return {
      view: document.querySelector('[data-grimoire-v2]')?.getAttribute('data-view') ?? null,
      bed: v?.getAttribute('data-bed-view') ?? null, n: v?.getAttribute('data-bed-n') ?? null,
      spirits: [...document.querySelectorAll('[data-bed-spirit]')].map(e => e.getAttribute('data-bed-spirit')),
      orbs: [...document.querySelectorAll('[data-bed-orb]')].map(e => `${e.getAttribute('data-bed-n')}:${e.getAttribute('data-bed-orb')}${e.getAttribute('data-lit') === '1' ? '*' : ''}`),
      orbX: [...document.querySelectorAll<HTMLElement>('[data-bed-orb]')].map(e => Math.round(e.getBoundingClientRect().x)),   // s5: the orb button's x on screen (the zigzag = its margin; the lit orb's scale is on the orb, not the button)
      // s5: every nav button vs the panel rect (in = inside it, out = wholly right of it and still on screen); bg = its computed fill
      panelW: Math.round(document.querySelector('[data-panel="grimoire"]')?.getBoundingClientRect().width ?? 0),
      tabs: (() => { const pr = document.querySelector('[data-panel="grimoire"]')?.getBoundingClientRect()
        return [...document.querySelectorAll('[data-grimoire-tab]')].map(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e)
          return { tablet: e.getAttribute('data-act') === 'grimoire-tablet', in: !!pr && r.left >= pr.left && r.right <= pr.right && r.top >= pr.top && r.bottom <= pr.bottom,
            out: !!pr && r.left >= pr.right && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, w: Math.round(r.width), h: Math.round(r.height),
            bg: cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.backgroundImage === 'none' && cs.boxShadow === 'none' && parseFloat(cs.borderTopWidth) === 0 && parseFloat(cs.borderRightWidth) === 0 } }) })(),
      // s4: the selected orb must stand apart: the lit orb's scale + glow vs the others
      orbLook: [...document.querySelectorAll<HTMLElement>('[data-bed-orb] [data-orb]')].map(e => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return { w: Math.round(r.width), size: e.offsetWidth, glow: (cs.boxShadow.match(/rgba?\(/g) ?? []).length, gold: cs.backgroundImage.includes('242, 197, 90') } }),
      orbY: [...document.querySelectorAll('[data-bed-orb]')].map(e => Math.round(e.getBoundingClientRect().y)),
      tabletY: Math.round(document.querySelector('[data-act="grimoire-tablet"]')?.getBoundingClientRect().y ?? -1),
      world: (window as any).__bedLit ?? null,
    }
  }) as Promise<{ view: string | null; bed: string | null; n: string | null; spirits: string[]; orbs: string[]; orbX: number[]; orbY: number[]; tabletY: number; world: string | null; panelW: number; tabs: { tablet: boolean; in: boolean; out: boolean; w: number; h: number; bg: boolean }[]; orbLook: { w: number; size: number; glow: number; gold: boolean }[] }>

  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&grimoire=2`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(5000); await dismissStartCard(p)

  const imgs = (sel: string) => p.evaluate((s: string) => [...document.querySelectorAll<HTMLImageElement>(s)].map(e => ({ src: e.getAttribute('src') ?? '', w: e.naturalWidth })), sel)
  const zoom = async (n: string, sel: string) => { const r = await p.evaluate((s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } }, sel)
    if (r) try { await p.screenshot({ path: `${out}/${n}.png`, type: 'png', clip: { x: Math.max(0, r.x - 8), y: Math.max(0, r.y - 8), width: Math.min(r.w + 16, 1280 - r.x), height: Math.min(r.h + 16, 800 - r.y), scale: 2 } }) } catch { /* slow frame */ } }
  const ICON = (rig: string, px: number) => (i: { src: string; w: number }) => i.src.startsWith(`/open/spirits/icons/${rig}-${px}.png`) && i.w === px
  // 1. the bed grid
  ok(await openPanel('[data-grimoire-v2]', PED.x, PED.z, 0.95), '1. E at the pedestal opens the by-bed grimoire (?grimoire=2)')
  await poll(async () => (await imgs('[data-bed-spirit] img')).every(i => i.w > 0), 10000)
  const bed = await imgs('[data-bed-spirit] img'); console.log('   bed', JSON.stringify(bed))
  ok(bed.length === 2 && ICON('vulnyx', 36)(bed[0]) && ICON('manalotl', 36)(bed[1]), `1. bed 1's grid = the Vulnyx + Manalotl MODEL icons, 36 px, loaded (${bed.map(i => `${i.src}@${i.w}`).join(' ')})`)
  ok(bed.every(i => !i.src.startsWith('/grimoire/')), '1. no concept art on the bed grid')
  await shot('a-bed-grid'); await zoom('a-bed-grid-2x', '[data-bed-view]')
  const grid = await p.evaluate(() => { const e = document.querySelector('[data-bed-spirit]')?.parentElement; if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: 120 } })
  if (grid) try { await p.screenshot({ path: `${out}/a-bed-cells-3x.png`, type: 'png', clip: { x: grid.x - 6, y: grid.y - 6, width: 200, height: grid.h, scale: 3 } }) } catch { /* slow frame */ }
  // 2. the party view: a model icon on every row
  ok(await click('[data-bed-orb="pb"]'), '2. clicked bed orb 2 (the Bat\'s bed)')
  ok(await click('[data-bed-spirit="pb"]'), '2. clicked the Bat on the bed grid -> the party view')
  await poll(async () => (await imgs('[data-roster-icon]')).length === 3 && (await imgs('[data-roster-icon]')).every(i => i.w > 0), 10000)
  const ros = await imgs('[data-roster-icon]'); console.log('   party', JSON.stringify(ros))
  ok(ros.length === 3 && ros.every(i => i.src.startsWith('/open/spirits/icons/') && i.w === 36), `2. every party row shows her model icon (${ros.map(i => `${i.src}@${i.w}`).join(' ')})`)
  ok(ros.some(ICON('noctyx', 36)), '2. the Noctyx row = the noctyx model icon')
  await shot('b-party'); await zoom('b-party-2x', '[data-roster]')
  await p.keyboard.press('Escape'); await sleep(800)
  // 3. the book face (no ?grimoire=2 for a non-owner): the page grid
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(5000); await dismissStartCard(p)
  ok(await openPanel('[data-page="1"]', PED.x, PED.z, 0.95), '3. E at the pedestal opens the grimoire book face')
  await poll(async () => (await imgs('[data-page="1"] img')).every(i => i.w > 0), 10000)
  const pg = await imgs('[data-page="1"] img'); console.log('   page', JSON.stringify(pg))
  ok(pg.length === 1 && ICON('vulnyx', 48)(pg[0]), `3. the Vulnyx page's grid icon = her model icon, 48 px, loaded (${pg.map(i => `${i.src}@${i.w}`).join(' ')})`)
  await shot('c-book'); await zoom('c-book-2x', '[data-page="1"]')
  // 4. M564 s3: the form pages
  const grey = (sel: string) => p.evaluate((s: string) => [...document.querySelectorAll<HTMLImageElement>(s)].map(e => ({ src: e.getAttribute('src') ?? '', w: e.naturalWidth, grey: e.getAttribute('data-grey') === '1' && getComputedStyle(e).filter.includes('grayscale(1)') })), sel)
  await poll(async () => (await imgs('[data-page] img')).length >= 4 && (await imgs('[data-page] img')).every(i => i.w > 0), 10000)
  const f2 = await grey('[data-page="2"] img'), f3 = await grey('[data-page="3"] img'), f4 = await grey('[data-page="4"] img')
  console.log('   forms', JSON.stringify({ f2, f3, f4 }))
  ok(f2.length === 1 && ICON('noctara', 48)(f2[0]) && f2[0].grey, `4. the Noctara form page = her MODEL icon, 48 px, grey (${f2.map(i => `${i.src}@${i.w} grey=${i.grey}`).join(' ')})`)
  ok(f3.length === 1 && ICON('vulnarkor', 48)(f3[0]) && f3[0].grey, `4. the awakened Vulnarkor page = her MODEL icon, 48 px, grey (${f3.map(i => `${i.src}@${i.w} grey=${i.grey}`).join(' ')})`)
  ok([...f2, ...f3].every(i => !i.src.includes('/spirits/grimoire/') && !i.src.includes('/spirits/art/') && i.src.startsWith('/open/spirits/icons/')), '4. no 2D form art on the earned-visible form pages')
  ok(f4.length === 1 && f4[0].w > 0 && !f4[0].src.startsWith('/open/spirits/icons/') && f4[0].grey, `4. a form a player may not see drawn (Vulnara, owner preview) keeps its grey 2D art (${f4.map(i => `${i.src}@${i.w}`).join(' ')})`)
  await zoom('d-forms-2x', '[data-page="1"]'); await shot('d-forms')
  ok(await click('[data-page="3"]'), '4. opened the Vulnarkor page')
  await poll(async () => (await imgs('[data-form-pic]')).every(i => i.w > 0) && (await imgs('[data-form-pic]')).length === 1, 10000)
  const fp = await grey('[data-form-pic]'); console.log('   open', JSON.stringify(fp))
  ok(fp.length === 1 && ICON('vulnarkor', 96)(fp[0]) && fp[0].grey, `4. the open form page's picture = her MODEL icon, 96 px, grey (${fp.map(i => `${i.src}@${i.w} grey=${i.grey}`).join(' ')})`)
  await shot('e-form-open'); await zoom('e-form-open-2x', '[data-page-open]')
  ok(errs.length === 0, `0 page errors (${errs.join(' | ')})`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS: M564 s2+s3 spirit icons are the model renders (bed grid, party view, book page grid, form pages grey) at 1280, non-owner')
process.exit(fails ? 1 : 0)
