// BETA M490 FIX s1 (Alex 12-06 look "table realism": less UI, a BIGGER table, discards lie face up on it and the draw pile face down,
// hold TAB = overhead, your own turn goes overhead by itself, back to your seat after the discard). Guest, solo table, ?table3d=1, 1280x800.
//   ★ the table grew (half-width >= 1.4x the kit's); ★ the draw pile is a 3D mesh in the scene (face down, its count = the deck) and the
//   2D draw button sits over it; ★ each discard pile is a 3D mesh, face up, under its 2D click target; ★ your own turn = overhead
//   (camera high over the table, looking down); ★ after your discard the camera comes back to your seat; ★ TAB held (not your turn) =
//   overhead, let go = back; shots overhead / seated / mid-turn. Phone 390 + flag: still 2D (no canvas).   0 page errors.
//   npx tsx scripts/m490-fix-check.mts [--url https://ather.games] [--out docs/looks/m490-fix-2026-12-06]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m490-fix-2026-12-06')
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-webgl'] })
let fail = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = []
type V = { ov: number; want: number; tab: boolean; myTurn: boolean }
type C = { pile: { mesh: boolean; visible: boolean; n: number; parent: boolean; x: number; y: number }; discards: { k: number; mesh: boolean; visible: boolean; n: number; faceUp: boolean; glow: boolean; x: number; y: number }[] }
const T = (p: Page, body: string) => p.evaluate(`(() => { const t = window.__magiTable3d; return ${body} })()`) as Promise<any>   // eslint-disable-line @typescript-eslint/no-explicit-any
/** wait (polling every frame) for the view blend to settle at `ov`; returns the camera at that moment, or null */
const viewAt = (p: Page, ov: number, ms: number) => p.waitForFunction((o: number) => { const t = (window as any).__magiTable3d; const v = t?.view?.(); return v && v.ov === o ? { v, cam: t.cam() } : false }, { timeout: ms, polling: 'raf' }, ov).then(h => h.jsonValue() as Promise<{ v: V; cam: { x: number; y: number; z: number; fx: number; fy: number; fz: number } }>, () => null)   // eslint-disable-line @typescript-eslint/no-explicit-any

async function sitDown(p: Page, phone: boolean) {
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(1000)
  for (const el of await p.$$('button')) {
    if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await el.tap() : await el.click(); break }
  }
  return p.waitForSelector('[data-testid="magii-draw"]', { timeout: 30000 }).then(() => true, () => false)
}
async function open(w: number, h: number, phone: boolean, q: string) {
  const p = await br.newPage()
  await skipMagiTutorial(p)
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  p.on('pageerror', e => errs.push(`${w}${q}: ${e}`))
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: w, height: h })
  await p.goto(`${url}/magi${q}`, { waitUntil: 'networkidle2', timeout: 90000 })
  return p
}
/** one of your turns: draw from the deck, discard the drawn card (or call when complete) */
async function playTurn(p: Page) {
  await (await p.$('[data-testid="magii-draw"]'))?.click()
  await p.waitForSelector('[data-testid="magii-pending-card"] button', { timeout: 10000 }).catch(() => {})
  await sleep(400)
  const complete = await p.$eval('[data-testid="m376-call"]', e => e.className.includes('bg-gold')).catch(() => false)
  if (complete) { await (await p.$('[data-testid="m376-call"]'))?.click(); return 'called' }
  await (await p.$('[data-testid="magii-pending-card"] button'))?.click(); await sleep(250)
  const disc = await p.$('[data-testid="m388-discard"]')
  if (disc) await disc.click(); else await (await p.$('[data-testid="magii-pending-card"] button'))?.click()
  return 'discarded'
}
const myTurnReady = (p: Page, ms = 60000) => p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: ms, polling: 100 }).then(() => true, () => false)

try {
  console.log('── desk 1280x800, ?table3d=1')
  const p = await open(1280, 800, false, '?table3d=1')
  ok(await sitDown(p, false), 'seated, the board is up')
  ok(await p.waitForSelector('[data-testid="magi-table3d-canvas"]', { timeout: 30000 }).then(() => true, () => false), 'the 3D canvas mounts')
  const g = await T(p, '({ half: t.tableHalf, grow: t.tableGrow })')
  ok(g.half >= 0.77 * 1.4 && g.grow >= 1.4, `★ the table grew: half-width ${g.half} m (${(+g.grow).toFixed(2)}x the kit's 0.77 m)`)
  // your turn at the start: overhead
  ok(await myTurnReady(p), 'your turn comes')
  const o = await viewAt(p, 1, 15000)
  ok(!!o && o.v.myTurn && o.cam.y > g.half + 2.5 && o.cam.fy < -0.75, `★ your own turn = the OVERHEAD view (ov ${o?.v.ov}, cam y ${o?.cam.y.toFixed(2)}, looking down ${o?.cam.fy.toFixed(2)})`)
  await sleep(1500)
  const deck = await p.$eval('[data-testid="magii-draw"]', e => e.textContent ?? '')
  const c: C = await T(p, 't.cards()')
  const dr = await p.$eval('[data-testid="magii-draw"]', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } })
  ok(c.pile.mesh && c.pile.parent && c.pile.visible && c.pile.n >= 20, `★ the draw pile is a 3D mesh on the table, face down (${c.pile.n} cards, 2D count "${deck.trim()}")`)
  ok(Math.hypot(c.pile.x - dr.x, c.pile.y - dr.y) < 24, `★ the 2D draw button sits over the 3D pile (pile top ${Math.round(c.pile.x)},${Math.round(c.pile.y)} vs button ${Math.round(dr.x)},${Math.round(dr.y)})`)
  const vis2d = await p.$eval('[data-testid="magii-draw"]', e => [...e.querySelectorAll('*')].filter(x => getComputedStyle(x).visibility === 'visible' && !/^\d+$/.test((x.textContent ?? '').trim())).length)
  ok(vis2d === 0, `the 2D pile art is gone (only its count shows; ${vis2d} other visible parts)`)
  await p.screenshot({ path: `${out}/a-overhead-your-turn.png` })
  // a turn: draw, discard; the camera comes back to your seat after the discard
  let seated: Awaited<ReturnType<typeof viewAt>> = null, discardsSeen: C | null = null, tabOk: string | null = null, midShot = false, turns = 0
  for (let round = 0; round < 8 && (!seated || !tabOk || !discardsSeen); round++) {
    if (!(await myTurnReady(p))) break
    turns++
    const r = await playTurn(p)
    if (r === 'called') break
    if (!midShot) { await sleep(150); await p.screenshot({ path: `${out}/c-mid-turn.png` }); midShot = true }
    const s = await viewAt(p, 0, 8000)
    if (s && !s.v.myTurn && !seated) { seated = s; await p.screenshot({ path: `${out}/b-seated.png` }) }
    if (s && !tabOk) {   // not your turn: hold TAB = overhead, let go = back
      await p.keyboard.down('Tab'); const up = await viewAt(p, 1, 4000); const st = await T(p, 't.view()') as V
      await p.keyboard.up('Tab'); const down = await viewAt(p, 0, 4000)
      if (up && up.v.tab && !up.v.myTurn && down && !down.v.myTurn) tabOk = `TAB held: ov 1 (cam y ${up.cam.y.toFixed(2)}), let go: ov 0`
      else console.log(`   (TAB round inconclusive: up ${JSON.stringify(up?.v)} mid ${JSON.stringify(st)} down ${JSON.stringify(down?.v)})`)
    }
    const cc: C = await T(p, 't.cards()')
    if (!discardsSeen && cc.discards.filter(d => d.visible && d.n > 0).length >= 3) discardsSeen = cc
  }
  ok(!!seated && seated.cam.fz < -0.8 && seated.cam.y < g.half + 1, `★ after your discard the camera comes back to your seat (ov 0, cam y ${seated?.cam.y.toFixed(2)}, fwd z ${seated?.cam.fz.toFixed(2)})`)
  ok(!!tabOk, `★ hold TAB (not your turn) = overhead; let go = your seat (${tabOk})`)
  const ds = discardsSeen?.discards.filter(d => d.visible && d.n > 0) ?? []
  ok(ds.length >= 3 && ds.every(d => d.mesh && d.faceUp), `★ the discards lie FACE UP on the table as 3D meshes (${ds.map(d => `k${d.k}:${d.n}`).join(' ')}; ${turns} turns)`)
  // each opponent's 2D discard target is pinned over its 3D pile (in whatever view now)
  const pin = await p.evaluate(() => {
    const t = (window as any).__magiTable3d, c = t.cards()   // eslint-disable-line @typescript-eslint/no-explicit-any
    return [...document.querySelectorAll('[data-magi-opps] [data-testid="m376-seat-discard"]')].map((e, i) => { const r = e.getBoundingClientRect(), d = c.discards[i + 1]; return Math.round(Math.hypot(r.left + r.width / 2 - d.x, r.top + r.height / 2 - d.y)) })
  })
  ok(pin.length === 3 && pin.every(d => d < 30), `★ each opponent's 2D discard target sits over its 3D pile (off by ${pin.join(', ')} px)`)
  await p.close()
  console.log('── phone 390, ?table3d=1')
  const q = await open(390, 844, true, '?table3d=1')
  ok(await sitDown(q, true), 'seated (phone table)')
  ok(await q.waitForSelector('[data-testid="m376-phone-table"]', { timeout: 15000 }).then(() => true, () => false), '★ 390: still the 2D phone table')
  await sleep(1500)
  ok(!(await q.$('canvas')) && !(await q.$('[data-magi-table3d]')), '390 + flag: no canvas, no 3D host')
  await q.close()
  ok(errs.length === 0, `0 page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
