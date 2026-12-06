// BETA M422 FIX (Alex 12-06): "in the shipyard there will be an area to manage stored vehicles and here the player equips keys maybe in the
// character tab of the inventory we can have an icon that indicates what courser is equip but lets not clutter the hotbar".
//   (A) an OLD save with the courser keys on the HOTBAR (none worn) loads: keys move to the bag, once, and go into the Keys slot (worn)
//   (B) a second reload: still worn, still in the bag, hotbar clean (persists, migration ran once)
//   (C) P · Character: the Keys slot shows the worn courser (its swatch: data-keys-courser) + its name
//   (D) Kael's Shipyard panel (E at its door) lists the keeper's coursers (the Darter + a bought one); 'Wear the keys' on the bought
//       one puts its keys in the BAG (not the hotbar) and wears them; the Character slot follows; back to the Darter the same way
//   (E) a reload keeps the pick; 0 page errors
//   npx tsx scripts/m422fix-check.mts [--url https://ather.games] [--out docs/looks/m422-fix-2026-12-06]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { MODELS } from '../src/app/shimmer/open/business/courser-lot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m422-fix-2026-12-06'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const plan = doorsCached(R, 'rune-hold').find(d => d.key === 'front:shipyard')!
const BOUGHT = MODELS[0], BK = `courser_keys:${BOUGHT.id}`
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    if (await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)) await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
  await sleep(4000)
  const load = async () => {
    await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market, { timeout: 240000 }).catch(() => {})
    await sleep(4000); await dismissStartCard(p).catch(() => false)
  }
  await load()
  const keyOf = (sfx: string) => p.evaluate((s: string) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith(s)) return k } return null }, sfx)
  const invKey = await keyOf('open.inv.v1'), loKey = await keyOf('open.loadout.v1')
  ok(!!invKey && !!loKey, `a keeper bag + loadout exist (${invKey}, ${loKey})`)
  const read = () => p.evaluate((ik: string, lk: string) => {
    const inv = JSON.parse(localStorage.getItem(ik) ?? 'null'), lo = JSON.parse(localStorage.getItem(lk) ?? 'null')
    // no named inner function here: tsx's keepNames wraps it in __name, which the page does not have
    return { hot: inv.slots.slice(0, 8).filter((s: any) => s && String(s.id).startsWith('courser_keys')).map((s: any) => s.id), bag: inv.slots.slice(8).filter((s: any) => s && String(s.id).startsWith('courser_keys')).map((s: any) => s.id), worn: lo?.keys ?? null }
  }, invKey!, loKey!)
  // ── (A) the old save: keys on hotbar slot 3, none worn ──
  await p.evaluate((ik: string, lk: string) => {
    const inv = JSON.parse(localStorage.getItem(ik)!); inv.slots[2] = { id: 'courser_keys', n: 1 }; localStorage.setItem(ik, JSON.stringify(inv))
    const lo = JSON.parse(localStorage.getItem(lk)!); lo.keys = null; localStorage.setItem(lk, JSON.stringify(lo))
  }, invKey!, loKey!)
  ok(JSON.stringify((await read()).hot) === '["courser_keys"]', `(A) the old save holds the keys on the hotbar (${JSON.stringify(await read())})`)
  await load()
  { const r = await read(); ok(r.hot.length === 0 && JSON.stringify(r.bag) === '["courser_keys"]' && r.worn === 'courser_keys', `(A) loaded: keys off the hotbar, in the bag, worn in the Keys slot (${JSON.stringify(r)})`) }
  await shot('a-hotbar-no-keys.png')
  // ── (B) reload again: persists ──
  await load()
  { const r = await read(); ok(r.hot.length === 0 && r.bag.length === 1 && r.worn === 'courser_keys', `(B) a second reload: still worn, one pair, hotbar clean (${JSON.stringify(r)})`) }
  // ── (C) the Character tab's Keys slot ──
  await p.keyboard.press('KeyP')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-slot-id="keys"]')), 10000), '(C) P: the Character tab shows the Keys slot')
  { const c = await p.evaluate(() => { const s = document.querySelector('[data-slot-id="keys"]') as HTMLElement | null; return { worn: s?.dataset.keysWorn, courser: (s?.querySelector('[data-keys-courser]') as HTMLElement | null)?.dataset.keysCourser, img: !!s?.querySelector('[data-keys-courser] img'), text: s?.innerText.replace(/\s+/g, ' ') } })
    ok(c.worn === 'courser_keys' && c.courser === 'darter' && c.img && /Darter/.test(c.text ?? ''), `(C) the slot shows the worn courser's icon + name (${JSON.stringify(c)})`) }
  await p.evaluate(() => document.querySelector('[data-slot-id="keys"]')?.scrollIntoView({ block: 'center' })); await sleep(400)
  await shot('b-character-keys-darter.png')
  await p.keyboard.press('KeyP'); await sleep(600)
  // ── (D) Kael's Shipyard: the stored coursers ──
  await p.evaluate((ik: string, BOUGHT: string) => { const k = ik.replace('open.inv.v1', 'open.fleet.v1'); localStorage.setItem(k, JSON.stringify({ v: 1, owned: ['darter', BOUGHT], active: 'darter' })) }, invKey!, BOUGHT.id)
  await load()
  await p.evaluate((x: number, z: number) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), plan.at.x, plan.at.z); await sleep(6000)
  await p.keyboard.press('KeyW'); await sleep(300)
  const live = await poll(async () => !!(await p.evaluate(() => (window as any).__market.doors().find((d: any) => d.key === 'front:shipyard'))), 20000)
  ok(live, '(D) the Shipyard door is up near Rune Hold')
  const d = await p.evaluate(() => (window as any).__market.doors().find((d: any) => d.key === 'front:shipyard'))
  let reach = false
  for (const [s, flip] of [[0.8, 0], [0.8, Math.PI], [1.4, 0], [1.4, Math.PI]] as const) {
    const fx = Math.cos(d.yaw + flip), fz = Math.sin(d.yaw + flip)
    await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y, -0.08), d.at.x + fx * s, d.at.z + fz * s, Math.atan2(fx, fz)); await sleep(2500)
    if (await poll(async () => await p.evaluate(() => (window as any).__market.reach()) === 'front:shipyard', 5000)) { reach = true; break }
  }
  ok(reach, '(D) the Shipyard door is in reach')
  await p.keyboard.press('KeyE')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="shipyard"] [data-stored-coursers]')), 15000), '(D) E: the Shipyard panel lists the stored coursers')
  { const rows = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-courser-row]')].map(e => ({ id: e.dataset.courserRow, worn: e.dataset.worn, img: !!e.querySelector('img') })))
    ok(rows.length === 2 && rows[0].id === 'darter' && rows[0].worn === '1' && rows[1].id === BOUGHT.id && rows[1].worn === '0' && rows.every(r => r.img), `(D) the Darter (worn) + the ${BOUGHT.name}, each with its icon (${JSON.stringify(rows)})`) }
  await shot('c-shipyard-coursers-darter-worn.png')
  await p.click(`[data-wear-keys="${BOUGHT.id}"] button`).catch(async () => { await p.click(`[data-wear-keys="${BOUGHT.id}"] *`) }); await sleep(700)
  { const r = await read(); ok(r.worn === BK && r.hot.length === 0 && r.bag.includes(BK) && r.bag.includes('courser_keys'), `(D) wear the ${BOUGHT.name}'s keys: worn, in the bag (not the hotbar), the Darter's kept (${JSON.stringify(r)})`) }
  ok(await p.evaluate((id: string) => (document.querySelector(`[data-courser-row="${id}"]`) as HTMLElement | null)?.dataset.worn === '1', BOUGHT.id), `(D) the ${BOUGHT.name}'s row reads worn`)
  await shot('d-shipyard-wear-bought.png')
  await p.click('[data-panel="shipyard"] button[aria-label="close"]').catch(() => p.keyboard.press('Escape')); await sleep(600)
  await p.keyboard.press('KeyP')
  ok(await poll(() => p.evaluate((id: string) => (document.querySelector('[data-slot-id="keys"] [data-keys-courser]') as HTMLElement | null)?.dataset.keysCourser === id, BOUGHT.id), 8000), `(D) the Character slot follows: the ${BOUGHT.name}`)
  await p.evaluate(() => document.querySelector('[data-slot-id="keys"]')?.scrollIntoView({ block: 'center' })); await sleep(400)
  await shot('e-character-keys-bought.png')
  await p.keyboard.press('KeyP'); await sleep(600)
  // ── (E) reload keeps it ──
  await load()
  { const r = await read(); ok(r.worn === BK && r.hot.length === 0, `(E) a reload keeps the pick (${JSON.stringify(r)})`) }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
