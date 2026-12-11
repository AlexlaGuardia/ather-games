// ── BETA M542 s1-s5: THE GRIMOIRE BY BED (s5: normal-width panel, big bed orbs floating OUTSIDE it in a real zigzag, the tablet inside), played at 1280x800 as a NON-OWNER behind ?grimoire=2 ───────────────────────────────
// SETUP (stated): 3 spirit beds pa, pb, pc on the start ground + a Grimoire Pedestal. Bed pa holds a Vulnyx 'pa' (first bloom)
// and a Manalotl 'pa#2'; bed pb holds a Bat 'pb' (later bloom); bed pc stands empty. Party empty.
//  1. E at the pedestal opens the by-bed grimoire: the centre shows BED 1 = pa (its two spirits), the rail holds the tablet on
//     top and 3 numbered orbs in a zigzag, orb 1 lit; bed pa is lit in the world (window.__bedLit, set by the mounted light).
//  2. Click orb 2: the centre shows bed pb (the Bat only), orb 2 lit and orb 1 not; the world light moves to pb.
//  3. Click the Bat: the party panel (the roster) opens on her: her row focused and on screen.
//  4. Orb 3: the empty bed (no spirit cells). 5. The tablet takes over the centre (s1 placeholder = the book's pages).
//  6. Esc closes: no bed lit in the world. 0 page errors. Screens: a-bed1, b-bed2, c-party (+ d-tablet).
//   npx tsx scripts/m542-grimoire-beds-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m542-grimoire')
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
    if (sessionStorage.getItem('m542')) return; sessionStorage.setItem('m542', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: s.pieces }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: s.pots, met: [] }))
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
  // 1. bed 1 first
  ok(await openPanel('[data-grimoire-v2]', PED.x, PED.z, 0.95), '1. E at the pedestal opens the by-bed grimoire (?grimoire=2)')
  let s = await state(); console.log('   ', JSON.stringify(s))
  ok(s.view === 'bed' && s.bed === 'pa' && s.n === '1', `1. the centre shows bed 1 = pa (${s.bed} n=${s.n})`)
  ok(s.spirits.join() === 'pa,pa#2', `1. bed 1's spirits: the Vulnyx + the Manalotl (${s.spirits.join()})`)
  ok(s.orbs.join() === '1:pa*,2:pb,3:pc', `1. 3 numbered orbs, bed 1 lit (${s.orbs.join()})`)
  ok(s.orbX.length === 3 && s.orbX[0] !== s.orbX[1] && s.orbX[0] === s.orbX[2] && s.orbY[0] < s.orbY[1] && s.orbY[1] < s.orbY[2], `1. the orbs zigzag down the rail (x ${s.orbX.join()} y ${s.orbY.join()})`)
  // s5 (Alex 12-11, replaces s4's 'tablet on top of the orb column' + 'all INSIDE the panel'): the panel is back to 510, the bed
  // orbs float OUTSIDE it beside its right edge (on screen), >= 64 px, a real zigzag (alternate x >= 24 px apart); the tablet stays
  // INSIDE the panel, top; no tab background on any of them; each still >= 44 px to hit
  ok(s.tabletY >= 0 && s.tabletY <= s.orbY[0] + 40, `1. s5: the grimoire tablet sits at the top, level with the first orb or above (${s.tabletY} vs ${s.orbY[0]})`)
  ok(s.panelW >= 490 && s.panelW <= 530, `1. s5: the panel is back to its normal width (~510: ${s.panelW})`)
  const orbTabs = s.tabs.filter(t => !t.tablet), tabletTab = s.tabs.find(t => t.tablet)
  ok(orbTabs.length === 3 && orbTabs.every(t => t.out), `1. s5: the 3 bed orbs float OUTSIDE the panel, right of it, on screen (${orbTabs.map(t => t.out ? 'out' : 'IN/OFFSCREEN').join(' ')})`)
  ok(!!tabletTab && tabletTab.in, `1. s5: the tablet stays INSIDE the panel (${tabletTab?.in})`)
  ok(s.orbLook.length === 3 && s.orbLook.every(o => o.size >= 64), `1. s5: every bed orb >= 64 px (${s.orbLook.map(o => o.size).join()})`)
  ok(s.orbX.length === 3 && Math.abs(s.orbX[1] - s.orbX[0]) >= 24 && Math.abs(s.orbX[1] - s.orbX[2]) >= 24, `1. s5: a real zigzag, alternate orbs >= 24 px apart in x (${s.orbX.join()})`)
  const lit = (l: { w: number; glow: number; gold: boolean }[], k: number) => l.length === 3 && l[k].gold && l.every((o, j) => j === k || (!o.gold && o.w < l[k].w && o.glow < l[k].glow))
  ok(s.tabs.length === 4 && s.tabs.every(t => t.bg), `1. s4: no tab background (transparent, no shadow, no border) on any nav button (${s.tabs.map(t => t.bg).join()})`)
  ok(s.tabs.length === 4 && s.tabs.every(t => t.w >= 44 && t.h >= 44), `1. every nav button's hit area >= 44 px (${s.tabs.map(t => `${t.w}x${t.h}`).join(' ')})`)
  ok(lit(s.orbLook, 0), `1. s4: the selected orb 1 is distinct: gold, bigger, more glow than the rest (${JSON.stringify(s.orbLook)})`)
  ok(await poll(async () => (await state()).world === 'pa', 8000), `1. bed pa is lit in the world (${(await state()).world})`)
  await shot('a-bed1'); await railShot('f-orbs-bed1-2x')
  // 2. bed 2
  ok(await click('[data-bed-orb="pb"]'), '2. clicked orb 2')
  s = await state()
  ok(s.bed === 'pb' && s.n === '2' && s.spirits.join() === 'pb', `2. the centre shows bed 2 = pb, the Bat only (${s.bed}: ${s.spirits.join()})`)
  ok(s.orbs.join() === '1:pa,2:pb*,3:pc', `2. orb 2 lit, orb 1 not (${s.orbs.join()})`)
  ok(await poll(async () => lit((await state()).orbLook, 1), 8000), `2. s4: now orb 2 is the distinct lit one (${JSON.stringify((await state()).orbLook)})`)
  ok(await poll(async () => (await state()).world === 'pb', 8000), `2. the world light moved to bed pb (${(await state()).world})`)
  await shot('b-bed2')
  // 3. a spirit opens the party panel on her
  ok(await click('[data-bed-spirit="pb"]'), '3. clicked the Bat on the bed grid')
  s = await state()
  const focus = await p.evaluate(() => { const e = document.querySelector('[data-roster-focus="1"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { id: e.getAttribute('data-roster-spirit'), seen: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight, rows: document.querySelectorAll('[data-roster-spirit]').length } })
  ok(s.view === 'party' && !!focus && focus.id === 'pb' && focus.seen, `3. the party panel opened focused on her (${s.view}, ${JSON.stringify(focus)})`)
  ok(focus?.rows === 3, `3. the party panel lists every spirit (${focus?.rows})`)
  await shot('c-party')
  // s3 (review 12-11): no stray rule above 'Party' in the grimoire's party view
  const rule = await p.evaluate(() => { const e = document.querySelector('[data-grimoire-v2] [data-roster]'); return e ? getComputedStyle(e).borderTopWidth + ' ' + getComputedStyle(e).borderTopStyle : 'none' })
  ok(rule === 'none' || parseFloat(rule) === 0 || rule.endsWith(' none'),   // a 0 px border is no line (preflight sets 'border: 0 solid')
     `3. s3: no divider line above 'Party' in the party view (border-top: ${rule})`)
  // 4. the empty bed
  ok(await click('[data-bed-orb="pc"]'), '4. clicked orb 3')
  s = await state()
  ok(s.view === 'bed' && s.bed === 'pc' && s.spirits.length === 0 && s.orbs[2] === '3:pc*', `4. bed 3 = pc, empty (${s.bed}: ${s.spirits.length}, ${s.orbs.join()})`)
  // 5. the tablet
  ok(await click('[data-act="grimoire-tablet"]'), '5. clicked the grimoire tablet')
  s = await state()
  ok(s.view === 'journal' && !!(await centre('[data-journal-placeholder]')), `5. the tablet takes over the centre (${s.view})`)
  const tab = await p.evaluate(() => { const e = document.querySelector('[data-tablet-icon]'); return e ? { on: e.getAttribute('data-tablet-on'), glow: getComputedStyle(e).filter, gold: [...document.querySelectorAll('[data-orb-on="1"]')].length } : null })
  ok(!!tab && tab.on === '1' && /drop-shadow/.test(tab.glow) && /255, 180, 60/.test(tab.glow) && tab.gold === 0, `5. s4: the tablet is the lit one (gold glow) and no bed orb is lit (${JSON.stringify(tab)})`)
  await shot('d-tablet'); await railShot('g-orbs-tablet-2x')
  // s3 (review 12-11): the tablet icon = a carved slab, not an ID card: no circle (avatar), wider than tall, rune marks drawn
  const icon = await p.evaluate(() => { const e = document.querySelector('[data-act="grimoire-tablet"] svg'); if (!e) return null; const r = e.getBoundingClientRect()
    return { circles: e.querySelectorAll('circle, ellipse').length, w: Math.round(r.width), h: Math.round(r.height), slab: !!e.matches('[data-tablet-icon]'), marks: e.querySelectorAll('g path').length, x: r.x, y: r.y } })
  ok(!!icon && icon.slab && icon.circles === 0 && icon.w > icon.h && icon.marks >= 6, `5. s3: tablet icon = a squat carved slab (no circle, w > h, rune marks): ${JSON.stringify(icon)}`)
  if (icon) { try { await p.screenshot({ path: `${out}/e-tablet-icon-1x.png`, type: 'png', clip: { x: icon.x - 14, y: icon.y - 10, width: icon.w + 28, height: icon.h + 20 } }) } catch { /* slow frame */ } }
  // 6. close
  await p.keyboard.press('Escape'); await sleep(800)
  ok(!(await centre('[data-grimoire-v2]')), '6. Esc closes the grimoire')
  ok(await poll(async () => (await state()).world === null, 8000), `6. no bed lit in the world once closed (${(await state()).world})`)
  ok(errs.length === 0, `0 page errors (${errs.join(' | ')})`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS: M542 s1-s5 grimoire by bed at 1280 (non-owner, ?grimoire=2): bed 1 first, big orbs zigzag OUTSIDE the panel, tablet inside, bed switching lights the bed in the world, a spirit opens the party on her, the tablet takes the centre')
process.exit(fails ? 1 : 0)
