// ── BETA M498 s3 (+M108): KAEL'S SHIP REPAIR CHAIN, OPEN TO EVERY KEEPER (Alex RULED 12-07 ~10:0x) ──────────────────────────
// Until s3 the whole repair (Hollis's door front:manatech, Kael's ledger, fitting + charging the cells) stood for the owner +
// ?ship=gate only. Now a PUBLIC keeper walks it on the normal path, end to end, and ends with Franky's ship menu.
// SETUP (stated): a fresh PUBLIC keeper (no OWNER_KEY, no ?ship flag) in its own browser context. Seeded in localStorage ONLY what
// the game itself hands a keeper by then: M73's ship-repair flag (open.chain.v1 step 'repair' = Veyra's send line played;
// m73-chain-check proves that path), the purse (10,000 Marks), the birth rune, and later 3 Raw Mana Shards (the Digger
// Moglin's trade output in the Ather; that trade is public and proven by m108-repair-check T). Every talk answer is a real click,
// every E is the real key. 1280x800.
//   0 · the browser is NOT the owner; no ?ship= in the URL.
//   L · Kael's ledger shows stage 1 (word for word) + the keeper's "Take Kael's page..." entry.
//   H · Hollis's manatech door is dressed + in reach; E plays shop:first + shop:quote; Pay (enabled) -> purse -price, housing in
//       the bag, record MADE.
//   F · at Franky with the housing: E verb + "E · Fit the cell housing"; E -> record stage1, housing used up; no ship panel.
//   C · 3 Raw Mana Shards in the bag: at Franky "E · Charge the cells"; E -> record charged, shards used up.
//   M · E at Franky again -> the ship panel with the ship menu's three columns (Expedition | Starforge | Season Crucible).
// s4 (Alex SIGNED lark 12-07d, all MAIN; LITERALS below, copied from athernyx CANON/game/shimmer-lines-batch-2026-12-07d.md, so
// the check fails on a build that still shows the placeholders): F HUD "fitted", E at Franky with no shards = "empty", C the
// keeper's ready entry + "E · Charge the cells" + HUD "charged", G Kael's ledger after the charge: the charge line struck with
// the margin "Full. Good." and beneath it the gift "She's yours when she flies." (open, the last line of his page).
// PASS = all + 0 page errors.   npx tsx scripts/m498s3-keeper-repair-chain-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { shopDoorPoint } from '../src/app/shimmer/open/towns/shop-door'
import { NEW_LEDGER } from '../src/app/shimmer/open/trade'
import { newChain } from '../src/app/shimmer/open/shared/opening-chain'
import { CELL_HOUSING_PRICE, CELL_HOUSING, LABEL, RAW_SHARD, FIRST_CHARGE_SHARDS } from '../src/app/shimmer/open/shared/ship-repair'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'
import { HOLLIS_FIRST, HOLLIS_QUOTE, LEDGER_CELL_LINE, ENTRY_TAKE_PAGE } from '../src/app/shimmer/open/shared/hollis-lines'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m498s3')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const door = doorsCached(R, 'rune-hold').find(d => d.key === 'front:manatech')
if (!door) { console.log('FAIL: no manatech door in Rune Hold'); process.exit(1) }
const at = shopDoorPoint(door.b)
const LEDGER_KEY = 'ather:trade:trial-ledger', CHAIN_KEY = 'open.chain.v1', REPAIR_KEY = 'open.repair.v1'
const FLAG_CHAIN = { ...newChain(), step: 'repair', read: true, page: true, pageRead: true }
const KAEL = 'front:shipyard', ORDER = ['expedition', 'starforge', 'season-crucible']
const SIGNED = { fitted: 'Cell housing fitted · the cells are next', chargePrompt: 'E · Charge the cells', charged: 'Cells charged · Franky is ready',
  empty: `Franky can't fly yet · the cells need ${FIRST_CHARGE_SHARDS} Raw Mana Shards`, chargeEntryReady: "Charge the cells at Kael's yard.",
  chargedMargin: 'Full. Good.', gift: "She's yours when she flies." }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 })
  const own = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner).catch(() => null))
  ok(own === false, `0. the browser is a PUBLIC keeper (/api/owner = ${own})`)
  await p.evaluate((ck, c, lk, l) => { localStorage.setItem(ck, JSON.stringify(c)); localStorage.setItem(lk, JSON.stringify(l)) }, CHAIN_KEY, FLAG_CHAIN, LEDGER_KEY, { ...NEW_LEDGER, marks: 10_000 })
  const marks = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null')?.marks ?? null, LEDGER_KEY) as Promise<number | null>
  const record = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), REPAIR_KEY) as Promise<{ quoted?: boolean; made?: boolean; stage1?: boolean; charged?: boolean } | null>
  const countIn = (id: string) => p.evaluate((k, i) => ((JSON.parse(localStorage.getItem(k) ?? 'null')?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, x) => a + (x?.id === i ? x.n : 0), 0), INV_KEY, id) as Promise<number>
  const hudHas = (t: string, ms = 5000) => poll(async () => (await p.evaluate(() => document.body.innerText)).includes(t), ms)
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return { scene: sc, line: (b.firstElementChild?.textContent ?? '').slice(sc.length), name: b.querySelector('[data-talk-name]')?.textContent ?? '' } }) as Promise<{ scene: string; line: string; name: string } | null>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => ({ t: (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim(), off: e.hasAttribute('data-talk-disabled') }))) as Promise<{ t: string; off: boolean }[]>
  const pick = (label: string) => p.evaluate(l => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim() === l); b?.click(); return !!b }, label)
  const tapE = async () => { await p.keyboard.down('KeyE'); await sleep(80); await p.keyboard.up('KeyE'); await sleep(1500) }
  const entries = async () => { await p.keyboard.press('KeyJ'); await sleep(1200)
    const e = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-entry]')].map(x => ({ id: x.dataset.entry, title: (x.querySelector('button span:nth-child(2)') as HTMLElement | null)?.innerText.trim() ?? '', struck: ((x.querySelector('button span:nth-child(2)') as HTMLElement | null)?.style.textDecoration ?? '').includes('line-through') })))
    await p.keyboard.press('KeyJ'); await sleep(600); return e }
  async function continent() {
    await p.goto(`${url}/shimmer/open/continent?hour=12&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market, { timeout: 240000 }); await sleep(2500)
    await p.keyboard.press('ShiftLeft'); await sleep(400); await p.keyboard.press('KeyW'); await sleep(500)
    if (/click to resume/i.test(await p.evaluate(() => document.body.innerText))) { await p.mouse.click(640, 400); await sleep(800) }
  }
  async function toDoor() {
    const b = door!.b, fx = Math.cos(b.yaw), fz = Math.sin(b.yaw), yaw = Math.atan2(fx, fz)
    await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), door!.at.x, door!.at.z); await sleep(6000)
    await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), at.x + fx * 0.8, at.z + fz * 0.8, yaw); await sleep(5000)
    return poll(async () => await p.evaluate(() => (window as any).__market.reach()) === 'front:manatech', 30000)
  }
  const toW = (s: any, lx: number, lz: number) => ({ x: s.x + s.ax[0] * lx + s.az[0] * lz, z: s.z + s.ax[1] * lx + s.az[1] * lz })
  async function besideFranky() {
    await p.waitForFunction(() => !!(window as any).__shipyards?.sites, { timeout: 120000 })
    const s = (await p.evaluate(() => (window as any).__shipyards.sites()) as any[]).find(q => q.key === KAEL)
    if (!s) return { verb: null, text: null }
    const g = toW(s, 3 + s.ramp.L + 2.5, -52)
    await p.evaluate((a, b) => { (window as any).__drive.footTp(a, b, 0, -0.2) }, g.x, g.z)
    if (!await poll(async () => !!(await p.evaluate((k: string) => (window as any).__shipyards?.[k]?.ship?.(), KAEL)), 240000)) return { verb: null, text: null }
    const ship = await p.evaluate((k: string) => (window as any).__shipyards[k].ship(), KAEL)
    const a = toW(s, ship.lx + 3.5 + 1.5, ship.lz), mid = toW(s, ship.lx, ship.lz), yaw = Math.atan2(-(mid.x - a.x), -(mid.z - a.z))
    await p.evaluate((x, z, w) => { (window as any).__drive.footTp(x, z, w, -0.1); (window as any).__drive.look(w, -0.1) }, a.x, a.z, yaw)
    await poll(async () => !!(await p.evaluate(() => document.querySelector('[data-yard-prompt]'))), 8000)
    return p.evaluate(() => { const e = document.querySelector('[data-yard-prompt]'); return { verb: e?.getAttribute('data-yard-prompt') ?? null, text: e?.textContent ?? null } })
  }
  const panelOpen = () => p.evaluate(() => !!document.querySelector('[data-panel="destination-map"]'))

  // ── L · the ledger ──
  await continent()
  ok(!/[?&]ship=/.test(await p.evaluate(() => location.search)), '0b. no ?ship= flag in the URL')
  const eL = await entries()
  const kael = eL.find(e => e.id === 'repair-cell-housing'), mine = eL.find(e => e.id === 'repair-cell-entry')
  ok(kael?.title === LEDGER_CELL_LINE && !kael.struck, `L1. Kael's ledger shows stage 1, word for word ("${kael?.title}")`)
  ok(mine?.title === ENTRY_TAKE_PAGE, `L2. the keeper's entry: "${mine?.title}"`)

  // ── H · Hollis: first, quote, pay ──
  ok(await toDoor(), 'H1. the manatech door is in reach')
  // read once AT Rune Hold (the market dresses the doors of the town the keeper stands in; at spawn it lists another town's)
  const keys = await p.evaluate(() => (window as any).__market.doors().map((d: any) => d.key)) as string[]
  ok(keys.includes('front:manatech'), `H0. Hollis's door is dressed for a public keeper (${keys.length} doors)`)
  await p.keyboard.press('KeyE')
  ok(await poll(async () => !!(await bubble()), 10000), 'H2. E at the door opens a talk')
  for (let i = 0; i < HOLLIS_FIRST.length; i++) {
    const b = await bubble()
    ok(b?.name === 'Hollis' && b?.line === HOLLIS_FIRST[i].line, `H3.${i} Hollis, shop:first line ${i} word for word ("${b?.line}")`)
    await pick('…'); await sleep(500)
  }
  for (let i = 0; i < HOLLIS_QUOTE.length; i++) {
    const b = await bubble(), chip = await p.evaluate(() => document.querySelector('[data-repair-price]')?.textContent ?? null)
    ok(b?.line === HOLLIS_QUOTE[i].line && chip === LABEL.price, `H4.${i} shop:quote line ${i} + price chip ("${b?.line}" · ${chip})`)
    if (i + 1 < HOLLIS_QUOTE.length) { await pick('…'); await sleep(500) }
  }
  await p.screenshot({ path: `${out}/a-hollis-quote.png` })
  const oH = await opts()
  ok(oH.some(o => o.t === LABEL.pay && !o.off), `H5. Pay offered, enabled (${JSON.stringify(oH)})`)
  ok(await pick(LABEL.pay), 'H6. clicked Pay')
  ok(await poll(async () => (await marks()) === 10_000 - CELL_HOUSING_PRICE, 8000), `H7. purse 10,000 -> ${await marks()} (-${CELL_HOUSING_PRICE})`)
  ok(await poll(async () => (await countIn(CELL_HOUSING)) === 1 && (await record())?.made === true, 8000), `H8. the housing in the bag, record MADE (${JSON.stringify(await record())})`)
  await p.keyboard.press('Escape'); await sleep(600)

  // ── F · fit at Franky ──
  await continent()
  const fF = await besideFranky()
  ok(!!fF.verb && fF.text === LABEL.fitPrompt, `F1. at Franky with the housing: "${LABEL.fitPrompt}" (${JSON.stringify(fF)})`)
  await tapE()
  ok(await poll(async () => (await record())?.stage1 === true, 8000) && (await countIn(CELL_HOUSING)) === 0, `F2. E fits it: record stage1, housing used up (${JSON.stringify(await record())})`)
  ok(!(await panelOpen()), 'F3. no ship panel on the fit (the cells are empty)')
  ok(await hudHas(SIGNED.fitted), `F4. (s4 SIGNED) the HUD says "${SIGNED.fitted}"`)
  await p.screenshot({ path: `${out}/b-fitted.png` })
  await sleep(6500)   // the fit's toast runs 6 s; the next one must be the empty cells'
  await tapE()
  ok(await hudHas(SIGNED.empty) && !(await panelOpen()), `F5. (s4 SIGNED) E at Franky with no shards = "${SIGNED.empty}", no ship panel`)

  // ── C · charge (3 Raw Mana Shards: the Digger trade's output) ──
  await p.evaluate((k, id, n) => { const inv = JSON.parse(localStorage.getItem(k)!); const i = inv.slots.findIndex((x: unknown) => !x); inv.slots[i] = { id, n }; localStorage.setItem(k, JSON.stringify(inv)) }, INV_KEY, RAW_SHARD, FIRST_CHARGE_SHARDS)
  await continent()
  const eC = await entries()
  ok(eC.find(e => e.id === 'repair-charge-entry')?.title === SIGNED.chargeEntryReady, `C0. (s4 SIGNED) the keeper's entry with the shards: "${eC.find(e => e.id === 'repair-charge-entry')?.title}"`)
  const fC = await besideFranky()
  ok(!!fC.verb && fC.text === SIGNED.chargePrompt, `C1. at Franky with ${FIRST_CHARGE_SHARDS} shards: "${SIGNED.chargePrompt}" (${JSON.stringify(fC)})`)
  await tapE()
  ok(await poll(async () => (await record())?.charged === true, 8000) && (await countIn(RAW_SHARD)) === 0, `C2. E charges the cells: record charged, shards used up (${JSON.stringify(await record())})`)
  ok(await hudHas(SIGNED.charged), `C3. (s4 SIGNED) the HUD says "${SIGNED.charged}"`)

  // ── G · Kael's ledger after the first charge: the struck charge line's margin, then the gift beneath it ──
  await p.keyboard.press('KeyJ'); await sleep(1200)
  const page = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-entry]')].map(x => { const t = x.querySelector('button span:nth-child(2)') as HTMLElement | null; return { id: x.dataset.entry, title: t?.innerText.trim() ?? '', struck: (t?.style.textDecoration ?? '').includes('line-through') } }))
  const iCharge = page.findIndex(e => e.id === 'repair-cell-charge'), iGift = page.findIndex(e => e.id === 'repair-gift'), iHousing = page.findIndex(e => e.id === 'repair-cell-housing')
  ok(iCharge >= 0 && page[iCharge].struck, `G1. the charge line is struck (${JSON.stringify(page[iCharge])})`)
  await p.evaluate(() => (document.querySelector('[data-entry="repair-cell-charge"] button') as HTMLButtonElement | null)?.click()); await sleep(700)
  const margin = await p.evaluate(() => document.querySelector('[data-entry="repair-cell-charge"] p')?.textContent?.trim() ?? null)
  ok(margin === SIGNED.chargedMargin, `G2. (s4 SIGNED) its margin: "${margin}"`)
  ok(iGift >= 0 && page[iGift].title === SIGNED.gift && !page[iGift].struck, `G3. (s4 SIGNED) the gift, open, word for word ("${page[iGift]?.title}")`)
  ok(iGift > iCharge && iGift > iHousing && page.slice(iGift + 1).every(e => !['repair-cell-housing', 'repair-cell-charge'].includes(e.id ?? '')), `G4. the gift stands beneath the struck lines, the last of Kael's page (order ${JSON.stringify(page.map(e => e.id))})`)
  await p.evaluate(() => (document.querySelector('[data-entry="repair-gift"] button') as HTMLButtonElement | null)?.click()); await sleep(700)
  await p.screenshot({ path: `${out}/d-ledger-gift.png` })
  // M498 s5 (Alex 12-07): the gift is not a waypoint, so the opened line does not say 'Nowhere to point yet.'
  const giftOpen = await p.evaluate(() => document.querySelector('[data-entry="repair-gift"]')?.textContent ?? null)
  ok(giftOpen !== null && giftOpen.includes("She's yours") && giftOpen.includes('Set active') && !giftOpen.includes('Nowhere to point yet.'), `G5. the opened gift line shows no 'Nowhere to point yet.' (${JSON.stringify(giftOpen)})`)
  await p.keyboard.press('KeyJ'); await sleep(600)

  // ── M · board: the ship menu ──
  await continent()
  const fM = await besideFranky()
  ok(fM.verb === 'board', `M1. at Franky, repaired: the E verb is board (${JSON.stringify(fM)})`)
  await tapE()
  ok(await poll(panelOpen, 15000), 'M2. E at Franky opens the ship panel')
  await sleep(1500)
  const m = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-panel="destination-map"] [data-ship-menu] > [data-col]')].map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.col, l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width) } }))
  const side = m.length === 3 && m[0].l < m[1].l && m[1].l < m[2].l && m.every(c => c.w > 150)
  ok(JSON.stringify(m.map(c => c.id)) === JSON.stringify(ORDER) && side, `M3. Franky's menu = three columns, Expedition | Starforge | Season Crucible (${JSON.stringify(m)})`)
  await p.screenshot({ path: `${out}/c-keeper-ship-menu.png` })
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `m498s3-keeper-repair-chain-check: FAIL (${fails})` : 'm498s3-keeper-repair-chain-check: ALL PASS'); process.exit(fails ? 1 : 0)
