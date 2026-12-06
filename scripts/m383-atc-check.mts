// M383 s1 prod check: LINGSTON = THE ATC'S GARDEN at spot 2 (Brambledelve's roads), and the ATC IS THE EXCHANGE.
//   default (BROWSER, run it on the EliteDesk: tools/edesk-check.sh scripts/m383-atc-check.mts; never render the Wilds on the box):
//     a guest keeper travels to the ATC, sees the Green (gold kerb), the 40 always-lit lanterns, Benji at the counter and the clock
//     RUNNING (its minute hand turns), the compass + map carry the Lingston mark, E at Benji's counter speaks to Benji and opens
//     the Exchange (the one book), 0 page errors. 1280x800 desktop.
//   --api (on THIS box: it mints sessions + writes the LIVE accounts db for dummy_m383_a / _b only, wiped at start and end; no browser):
//     A posts a sell on the Exchange, B's crossing buy fills it once, the claims land (selling = posting on the Exchange).
//   npx tsx scripts/m383-atc-check.mts [--api] [--url https://ather.games] [--out /tmp/m383]
import { mkdirSync, readFileSync } from 'fs'
import { ATC, COUNTER, BENJI, BENJI_X, LINGSTON, toWorld, atcWorld } from '../src/app/shimmer/open/ather/lingston'
import { tileOf, TILE_M } from '../src/app/shimmer/open/ather/wilds-world'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m383'), API = process.argv.includes('--api')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }

if (API) {
  if (!process.env.ATHER_SESSION_SECRET) { const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m); if (m) process.env.ATHER_SESSION_SECRET = m[1].trim() }
  const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
  const { mintSession } = await import('../src/lib/accounts/session')
  const { CLAIM_MARKS } = await import('../src/app/shimmer/open/ather/exchange-market')
  const { wipeKeeperSaves } = await import('./lib/keeper-save.mts')
  const K = ['dummy_m383_a', 'dummy_m383_b'].map(n => {
    const a = upsertGoogleAccount(`dummy-m383-${n}`, null, null)
    if (!a.username) { const c = claimUsername(a.user_id, n); if (!c.ok) throw new Error(`claim ${n}: ${JSON.stringify(c)}`) }
    return { id: a.user_id, name: n, cookie: `ather_session=${mintSession(a.user_id, n)}` }
  })
  const [KA, KB] = K
  const wipe = () => { const d = accountsDb(); d.prepare('DELETE FROM exchange_orders WHERE user_id IN (?, ?)').run(KA.id, KB.id); d.prepare('DELETE FROM exchange_claims WHERE user_id IN (?, ?)').run(KA.id, KB.id); d.prepare('DELETE FROM exchange_fills WHERE buyer IN (?, ?) OR seller IN (?, ?)').run(KA.id, KB.id, KA.id, KB.id); wipeKeeperSaves(d, KA.id, KB.id) }
  const api = async (k: { cookie: string } | null, body?: object) => { const r = await fetch(`${url}/api/exchange`, body ? { method: 'POST', headers: { 'content-type': 'application/json', ...(k ? { cookie: k.cookie } : {}) }, body: JSON.stringify(body) } : { headers: k ? { cookie: k.cookie } : {} }); return { status: r.status, j: await r.json() as any } }
  wipe()
  const P = await import('../src/lib/accounts/purse')
  try {
    // M374/M375: a buy debits the server purse, refused until the keeper ledger has poured: pour both (0), fund B with the price
    P.migrate(KA.id, 'keeper:ledger', 0); P.migrate(KB.id, 'keeper:ledger', 0)
    if (P.getPurse(KB.id).marks < 2) P.migrate(KB.id, 'keeper:m383check', 2 - P.getPurse(KB.id).marks)
    const sA = await api(KA, { action: 'place', side: 'sell', item: 'moonkoi', n: 2, price: 1 })
    ok(sA.status === 200 && (sA.j.order?.fills ?? []).length === 0, `A1. keeper A SELLS by posting on the Exchange (2 Moonkoi at 1, below any other sell so the buy can only meet A's: ${sA.status})`)
    const seen = (await api(KB)).j.book.filter((r: any) => r.who === KA.name && r.side === 'sell' && r.item === 'moonkoi')
    ok(seen.length === 1 && seen[0].n === 2, 'A2. keeper B sees it on the one book')
    const bB = await api(KB, { action: 'place', side: 'buy', item: 'moonkoi', n: 2, price: 1 })
    if (process.env.M383_DEBUG) console.log(JSON.stringify(bB.j).slice(0, 600))
    const f = (bB.j.order?.fills ?? []).filter((x: any) => x.seller === KA.id)
    ok(bB.status === 200 && f.length === 1 && f[0].n === 2 && f[0].price === 1, `A3. B's crossing buy FILLS A's sell (${JSON.stringify(f)})`)
    const ca = (await api(KA)).j.claims, cb = (await api(KB)).j.claims
    ok(ca[CLAIM_MARKS] >= 1 && ca[CLAIM_MARKS] <= 2 && cb.moonkoi === 2, `A4. the claims land: A ${JSON.stringify(ca)} (2 Marks less the fee), B ${JSON.stringify(cb)}`)
  } finally { wipe() }
} else {
  const puppeteer = (await import('puppeteer-core')).default
  const { dismissStartCard } = await import('./lib/start-card.mts')
  const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const p = await (await br.createBrowserContext()).newPage()
    await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument((s: any) => {
      if (sessionStorage.getItem('m383-seeded')) return
      sessionStorage.setItem('m383-seeded', '1')
      localStorage.setItem('ather:shimmer:birthRune', 'star')
      localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT))
      localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
    }, { TUT } as any)
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
    await sleep(3000); await dismissStartCard(p)
    for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
    const A = (fn: string, ...a: unknown[]) => p.evaluate((f: string, x: unknown[]) => (window as any).__ather?.[f]?.(...x), fn, a)
    const face = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(-(to.x - from.x), -(to.z - from.z))
    const tp = async (at: { x: number; z: number }, look: { x: number; z: number }, pitch = -0.05) => { await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, a.pitch) }, { ...at, yaw: face(at, look), pitch }); await sleep(2500) }
    // travel: a waymark on the tile under the Green (waymark x/z are the tile's local metres)
    const land = atcWorld(0, 9), { tx, ty } = tileOf(land.x, land.z), tile = `w${tx}_${ty}`
    for (let i = 0; i < 6 && (await A('zone')) !== 'wilds'; i++) { await A('travel', { kind: 'waymark', w: { id: 'm383', tile, x: land.x - tx * TILE_M, y: 0, z: land.z - ty * TILE_M, biome: 2, made: 0 } }); for (let k = 0; k < 30 && (await A('zone')) !== 'wilds'; k++) await sleep(1000) }
    ok((await A('zone')) === 'wilds', `1. travelled to the ATC (tile ${tile})`)
    await sleep(5000)
    await tp(land, ATC)
    let atc: any = null
    for (let i = 0; i < 60 && !atc; i++) { atc = await A('lingstonAtc'); if (!atc) await sleep(1000) }
    const v = await A('voidAt', land.x, land.z)
    ok(!!atc && (await A('zone')) === 'wilds' && (v?.w ?? 0) <= 0, `2. at the Green, on solid Wilds ground (void ${JSON.stringify(v)})`)
    ok(atc?.green && atc.kerb > 30, `3. the Green stands, its kerb laid (${atc?.kerb} pieces)`)
    ok(atc?.lanterns === 40, `4. the always-lit lanterns ring the 300 m edge (${atc?.lanterns})`)
    ok(atc?.benji, '5. Benji stands at his counter')
    const m1 = atc?.minute; await sleep(5000); const m2 = (await A('lingstonAtc'))?.minute
    ok(typeof m1 === 'number' && typeof m2 === 'number' && Math.abs(m2 - m1) > 0.05, `6. the clock RUNS: the minute hand turned ${typeof m1 === 'number' && typeof m2 === 'number' ? (m1 - m2).toFixed(3) : '?'} rad in 5 s`)
    const marks: { x: number; z: number; title: string }[] = (await A('marks')) ?? []
    const lm = marks.find(m => /Lingston/.test(m.title))
    ok(!!lm && Math.hypot(lm.x - LINGSTON.x, lm.z - LINGSTON.z) < 1, `7. the compass + map carry the Lingston mark at the ATC (${lm ? `${lm.title} @ ${lm.x.toFixed(0)},${lm.z.toFixed(0)}` : 'none'})`)
    const hud = await p.evaluate(() => document.body.innerText)
    ok(/Lingston/.test(hud), '8. the HUD names Lingston on its ground')
    await tp(atcWorld(6, 26), atcWorld(0, -28), -0.12)
    await p.screenshot({ path: `${out}/a-green.jpg`, type: 'jpeg', quality: 78 })
    // Benji's counter
    const front = toWorld(BENJI_X, COUNTER.z + 1.5), ahead = toWorld(BENJI_X, COUNTER.z - 2)
    await tp(front, ahead)
    let prompt = ''
    for (let i = 0; i < 20 && !/E · Benji/.test(prompt); i++) { await sleep(500); prompt = await p.evaluate(() => document.body.innerText) }
    ok(/E · Benji/.test(prompt), '9. at his counter the prompt reads "E · Benji"')
    const sight = (await A('lingstonSight')) ?? []
    const bs = sight.find((s: any) => s.i === BENJI)
    ok(bs?.head?.onScreen, `10. Benji is on screen at the counter (${JSON.stringify(bs?.head)})`)
    await p.screenshot({ path: `${out}/b-benji.jpg`, type: 'jpeg', quality: 78 })
    await p.keyboard.press('KeyE'); await sleep(1500)
    const bubble = await p.evaluate(() => document.querySelector('[data-talk-bubble]')?.textContent ?? '')
    ok(/Benji/.test(bubble), `11. E speaks to Benji (bubble: "${bubble.slice(0, 70)}")`)
    await p.keyboard.press('Enter'); await sleep(2500)
    let panel = false
    for (let i = 0; i < 20 && !panel; i++) { panel = !!(await p.$('[data-panel="exchange"]')); if (!panel) await sleep(500) }
    const rows = await p.evaluate(() => document.querySelectorAll('[data-panel="exchange"] [data-x-row]').length)
    ok(panel, `12. the Exchange opens from Benji's counter (the one book: ${rows} offers shown)`)
    await p.screenshot({ path: `${out}/c-exchange.jpg`, type: 'jpeg', quality: 78 })
    ok(errs.length === 0, `13. no page errors (${errs.slice(0, 2).join(' | ')})`)
  } finally { await br.close() }
}
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS', `· ${API ? 'api' : `shots ${out}`}`)
process.exit(fails.length ? 1 : 0)
