// BETA M241 s2 (assets-M241s2, 11-29): the Planter Box takes a sapling OR ANY FRUIT, the cap is 10 / 20 / 30 by plot stage (the spirit
// bed not counted), and the SIGNED lines are on screen. A FRESH keeper (seeded bag, no owner key); 390 x 844 by touch, or --desk.
//   A. a seeded garden stands 9 Planter Boxes (stage 0 cap 10); the empty box says exactly 'A sapling or fruit would grow here.'
//      and 'Planter Boxes 9 / 10'; it offers a Sunfruit (not a Moonberry), planting it reads 'Sunfruit · growing'; aged -> 'Sunfruit · ready to pick' + 'Pick' (M241 s3 SIGNED fruit-neutral: no bush / berries)
//      gives Sunfruit (+2); a sapling goes into a second box.
//   B. the 10th box sets (10 / 10); the 11th is refused with the cap line; a Spirit Bed still sets beside the full cap.
//   C. Pick up a planted box: 'What grows in it goes with it.'
//   D. 0 page errors.
//   npx tsx scripts/m241s2-planter-cap-check.mts [--desk] [--url https://ather.games] [--out docs/looks/m241s2-2026-11-29]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { punchOff } from './lib/punch.mts'   // M541: a planter has no Pick up; it is punched
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const desk = true /* M305 desktop only (was process.argv.includes('--desk')) */
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m241s2-2026-11-29') + (desk ? '/desk' : '/390')
mkdirSync(out, { recursive: true })
const W = desk ? 1280 : 390, H = desk ? 800 : 844, KEY = 'ather.planterBox.v1'
const BOX = { id: 'pb-a', item: 'planter_box', x: -130, z: 102.5, q: 0, placedAt: 1 }
const ROW = Array.from({ length: 8 }, (_, i) => ({ id: `pb-r${i}`, item: 'planter_box', x: -140 + i * 2.5, z: 120, q: 0, placedAt: 2 + i }))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage()
await p.setViewport(desk ? { width: W, height: H } : { width: W, height: H })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((box: unknown, row: unknown[], empty: boolean) => {
  if (sessionStorage.getItem('m241s2')) return; sessionStorage.setItem('m241s2', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null); slots[0] = { id: 'planter_box', n: 4 }; slots[1] = { id: 'spirit_planter', n: 1 }; if (!empty) { slots[2] = { id: 'goldwood_sapling', n: 1 }; slots[3] = { id: 'sunfruit', n: 1 }; slots[4] = { id: 'moonberry', n: 1 } }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [box, ...row] }))
  localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [], pots: {}, met: [] }))
  localStorage.removeItem('ather.planterBox.v1'); localStorage.removeItem('ather.forage.v1')
}, BOX, ROW, process.argv.includes('--empty'))
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const bagN = async (id: string) => (((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, s) => a + (s?.id === id ? s.n : 0), 0)
const hideCard = () => dismissStartCard(p)
const shot = async (n: string) => { await hideCard(); try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const poll = async (fn: () => Promise<boolean>, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
const centre = (sel: string) => p.evaluate((s: string) => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null }, sel)
const tap = async (sel: string) => { const b = await centre(sel); if (b) { if (desk) await p.mouse.click(b.x, b.y); else await p.mouse.click(b.x, b.y); await sleep(700) } return !!b }
const A = (k: string, ...a: unknown[]) => p.evaluate((k: string, a: unknown[]) => { const f = (window as any).__ather?.[k]; return typeof f === 'function' ? f(...a) : null }, k, a)
const tp = async (x: number, z: number) => { await A('tp', x, z, 0); await sleep(1500) }
const aim = async (x: number, z: number, ty: number) => {
  await p.evaluate((c: number, d: number, e: number) => { const g = (window as any).__ather, s = g.state(), sx = s.px ?? s.x, sz = s.pz ?? s.z, dx = c - sx, dz = d - sz
    g.look(Math.atan2(-dx, -dz), Math.atan2(g.ground(c, d) + e - (g.ground(sx, sz) + 1.6), Math.hypot(dx, dz))) }, x, z, ty)
  await sleep(900)
}
const USE = '[data-touch="use"][data-touch-near]'
/** stand 1.7 m off (x, z), aim, then E (desk) or the phone 'use' chip; returns whether the near-thing was offered */
const useAt = async (x: number, z: number, ty: number, kind?: string) => {
  const st = await A('state') as any, sx = st.px ?? st.x, sz = st.pz ?? st.z, d = Math.hypot(x - sx, z - sz)
  if (d > 2.2 || d < 1.2) { const ux = (sx - x) / (d || 1), uz = (sz - z) / (d || 1); await tp(x + ux * 1.7, z + uz * 1.7) }
  await aim(x, z, ty)
  const near = await poll(async () => { const n = await A('near') as any; return kind ? n?.kind === kind : !!n }, 8000)
  if (desk) { await p.keyboard.press('e'); await sleep(800); return near }
  const chip = await poll(async () => !!(await centre(USE)), 8000)
  if (chip) await tap(USE)
  return near && chip
}
const say = (t: string) => p.evaluate((s: string) => document.body.innerText.includes(s), t)
const sayPoll = (t: string) => poll(() => say(t), 6000)
const pieces = async () => ((await read('open.works.v1'))?.pieces ?? []) as { id: string; item: string; x: number; z: number }[]
const card = () => p.evaluate(() => { const e = document.querySelector('[data-panel="piece"]'), g = e?.querySelector('[data-sapling-box]')
  return { open: !!e, box: g?.getAttribute('data-sapling-box') ?? '', sap: g?.getAttribute('data-sapling') ?? '', stage: Number(g?.getAttribute('data-stage') ?? -1), ripe: g?.getAttribute('data-ripe') ?? '', text: g?.textContent?.trim() ?? '', count: e?.querySelector('[data-planter-count]')?.textContent ?? '' } })
// M446 s6: an Esc with NOTHING open opens Options (shared/esc-options.ts) and it eats the next E. Esc only when a card is up,
// and close an Options that did open.
const closeCard = async () => { if (await p.evaluate(() => !!document.querySelector('[data-panel="piece"]'))) { await p.keyboard.press('Escape'); await sleep(600) }
  if (await p.evaluate(() => !!document.querySelector('[data-panel="options"]'))) { await p.keyboard.press('Escape'); await sleep(500) } }
const openBox = async (x: number, z: number) => { await useAt(x, z, 0.3); return poll(async () => p.evaluate(() => !!document.querySelector('[data-panel="piece"]')), 6000) }
const slotOf = async (id: string) => (((await read('open.inv.v1'))?.slots ?? []) as ({ id: string } | null)[]).findIndex(x => x?.id === id)
/** hold `id` from its hotbar slot, stand at (px, 104.2), and Place; returns the new piece (or null) */
const setDown = async (id: string, px: number) => {
  const slot = await slotOf(id), before = (await pieces()).length
  if (slot < 0 || slot > 7) return null
  await tp(px, 104.2)
  if (desk) { await p.keyboard.press(String(slot + 1)); await sleep(800) } else { await tap(`[data-hud="hotbar"] button[aria-label="slot ${slot + 1}"]`); await poll(async () => !!(await centre('[data-act="place"]')), 8000) }
  for (let t = 0; t < 4; t++) {
    if (desk) { await p.keyboard.press('e'); await sleep(1200) } else { await tap('[data-act="place"]'); await sleep(900) }
    const now = await pieces(); if (now.length > before) return now.find(x => !(ROW.concat([BOX] as never)).some(o => o.id === x.id) && x.item === id && !known.has(x.id)) ?? null
    if (await say('already stand')) return null
  }
  return null
}
const known = new Set<string>()
const boot = async () => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500); await hideCard(); await dismissStartCard(p)
  if (!desk) { await p.mouse.click(W / 2, H - 200); await sleep(600) }
}


await boot()
if ((await A('zone')) !== 'plot') await A('travel', { kind: 'plot' }).catch(() => null); await poll(async () => (await A('zone')) === 'plot', 60000); await sleep(3000)

// ── A: fruit + sapling in a box; the signed empty line; the count ──
let opened = false
for (let t = 0; t < 4 && !opened; t++) { await tp(-130, 104.2); await sleep(1500); opened = await openBox(BOX.x, BOX.z); if (!opened) { await closeCard(); await sleep(2000) } }
ok(opened, `A the Planter Box card opens (zone ${await A('zone')})`)
const c0 = await card()
if (process.argv.includes('--empty')) {   // a bag with no sapling and no fruit: the signed empty-slot line, exactly
  const t = await p.evaluate(() => document.querySelector('[data-sapling-box="empty"]')?.textContent ?? null)
  ok(t === 'A sapling or fruit would grow here.', `A empty slot reads exactly "${t}"`); await shot('a-0-empty')
  ok(errs.length === 0, 'D 0 page errors'); await br.close(); console.log(fails ? `FAIL (${fails})` : 'PASS: M241 s2 empty'); process.exit(fails ? 1 : 0)
}
ok(c0.count === 'Planter Boxes 9 / 10', `A the cap shows on the box card: "${c0.count}"`)
ok(!!(await centre('[data-act="plant-sapling"][data-sapling="sunfruit"]')) && !!(await centre('[data-act="plant-sapling"][data-sapling="moonberry"]')) && !!(await centre('[data-act="plant-sapling"][data-sapling="goldwood_sapling"]')), 'A the card offers a Sunfruit, a Moonberry and a sapling')
ok(await p.evaluate(() => [...document.querySelectorAll('[data-sapling-box="pick"] div')].some(d => d.textContent === 'Plant')), 'A the prompt reads exactly "Plant"')
await shot('a-1-offers')
await tap('[data-act="plant-sapling"][data-sapling="sunfruit"] button'); await sleep(900)
const c1 = await card()
ok(c1.box === 'bush' && c1.sap === 'sunfruit' && c1.stage === 0 && c1.text.includes('Sunfruit · growing') && !/bush|berr/i.test(c1.text), `A Sunfruit planted: reads "Sunfruit · growing", no bush / berries ("${c1.text}")`)
await shot('a-2-planted'); await closeCard()
await p.evaluate(() => (window as any).__boxes.age(4 * 64 * 60 * 1000)); await sleep(1500)
await openBox(BOX.x, BOX.z)
const c1r = await card()
ok(c1r.ripe === '1' && c1r.text.includes('Sunfruit · ready to pick') && !/bush|berr/i.test(c1r.text), `A aged: reads "Sunfruit · ready to pick" ("${c1r.text}")`)
ok(await p.evaluate(() => document.querySelector('[data-act="pick-bush"] button')?.textContent?.trim() === 'Pick'), 'A the button reads exactly "Pick"')
const m0 = await bagN('sunfruit')
await tap('[data-act="pick-bush"] button'); await sleep(900)
ok((await bagN('sunfruit')) === m0 + 2, `A Pick gives Sunfruit: ${m0} -> ${await bagN('sunfruit')}`)
{ const c1p = await card(); ok(c1p.text.includes('Sunfruit · growing') && !/bush|berr/i.test(c1p.text), `A after the pick it regrows: "Sunfruit · growing" ("${c1p.text}")`) }
await shot('a-3-picked')

// ── B: the cap ──
await closeCard()
for (const p of await pieces()) known.add(p.id)
const tenth = await setDown('planter_box', -124)
ok(!!tenth && (await pieces()).filter(x => x.item === 'planter_box').length === 10, `B the 10th box sets (${(await pieces()).filter(x => x.item === 'planter_box').length} standing)`)
if (tenth) {   // a sapling in the new box, and its empty line first
  for (const x of await pieces()) known.add(x.id)
  // desk (M305): setDown left the rest of the Planter Boxes IN HAND, and E with a piece in hand SETS it (here: the cap refusal),
  // it does not open the box (the old 390 leg used the 'use' chip). Hold R until stowed, like a keeper does, then E opens the card.
  { const kind = async () => ((await A('stance')) as { kind?: string } | null)?.kind; const k0 = await kind()
    if (k0 !== 'stowed') { await p.keyboard.down('KeyR'); for (let t = 0; t < 5000 && (await kind()) !== 'stowed'; t += 200) await sleep(200); await p.keyboard.up('KeyR'); await sleep(400) }
    console.log(`  (stance before the 10th box's card: ${k0} -> ${await kind()})`) }
  let o = false; for (let t = 0; t < 3 && !o; t++) o = await openBox(tenth.x, tenth.z)
  const e = await p.evaluate(() => document.querySelector('[data-sapling-box="empty"]')?.textContent ?? document.querySelector('[data-sapling-box="pick"]') ? 'has-items' : '')
  ok(o && (await card()).count === 'Planter Boxes 10 / 10', `B the 10th box's card reads 10 / 10`)
  await tap('[data-act="plant-sapling"][data-sapling="goldwood_sapling"] button'); await sleep(900)
  const c2 = await card()
  ok(c2.box === 'growing' && c2.sap === 'goldwood_sapling', `B a sapling planted in the new box ("${c2.text}")`)
  await shot('b-1-sapling'); await closeCard(); void e
}
const before11 = (await pieces()).length
const eleventh = await setDown('planter_box', -114)
ok(!eleventh && (await pieces()).length === before11, `B the 11th box is refused (${(await pieces()).length} pieces)`)
ok(await sayPoll('10 Planter Boxes already stand in this garden.'), 'B the refusal line is on screen')
await shot('b-2-refused')
const bed = await setDown('spirit_planter', -104)
ok(!!bed && (await pieces()).some(x => x.item === 'spirit_planter'), 'B a Spirit Bed still sets beside the full cap')
await shot('b-3-bed')

// ── C: the lift line ──
let o2 = false; for (let t = 0; t < 3 && !o2; t++) { await tp(-130, 104.2); o2 = await openBox(BOX.x, BOX.z) }
ok(await p.evaluate(() => !!document.querySelector('[data-panel="piece"]') && !document.querySelector('[data-act="pickup-piece"]')), 'M541: the planter card has no Pick up')
const punched = await punchOff(p, BOX.x, BOX.z, BOX.id); await sleep(900)   // M541: three punches lift it (the card's Pick up is gone)
ok(punched.broke && await sayPoll('What grows in it goes with it.'), 'C punched x3: "What grows in it goes with it." on screen')
await shot('c-lift')
ok(errs.length === 0, `D 0 page errors${errs.length ? `: ${errs.join(' | ')}` : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : `PASS: M241 s2 ${desk ? 'desk' : '390'}`)
process.exit(fails ? 1 : 0)
