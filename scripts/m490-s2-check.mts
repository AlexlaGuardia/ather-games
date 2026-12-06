// BETA M490 FIX s2 (Alex 12-06 look "table realism" + 12-06 eve "the backs on the table are the HOST's sleeve"). Guest, solo table
// (you are the host), ?table3d=1, 1280x800.
//   ★ the three opponent hands are 3D: card backs in a fan at each seat (one instanced mesh), as many as that hand holds; the old 2D
//     face-down mini hands are see-through, pinned over the 3D fans (so the deal still lands there)
//   ★ your own hand floats on mana on your turn (the 2D hand's float animation + glow), and not off it
//   ★ an opponent's hand floats up (mana glow) on that opponent's turn
//   ★ a drawn card animates from the table into the hand: yours from the 3D pile's spot on screen to your choice slot (a DOM flyer seen
//     in the page), an opponent's in 3D to their fan
//   ★ the 3D backs are the host's sleeve: /api/magi/store answering `equipped: crimson` (request interception, nothing written on prod)
//     = crimson backs; the real guest answer = classic backs. (A joiner reading the host's sleeve: lib/host-sleeve.test.ts, the
//     server's own param cleaning end to end.)   0 page errors.
//   npx tsx scripts/m490-s2-check.mts [--url https://ather.games] [--out docs/looks/m490-s2-2026-12-06]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
import { sleeveOf } from '../src/app/magii/lib/store.ts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m490-s2-2026-12-06')
mkdirSync(out, { recursive: true })
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-webgl'] })
let fail = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = []
const T = (p: Page, body: string) => p.evaluate(`(() => { const t = window.__magiTable3d; return ${body} })()`) as Promise<any>   // eslint-disable-line @typescript-eslint/no-explicit-any
const near = (a: string, b: string, tol = 8) => [1, 3, 5].every(i => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= tol)
type H = { k: number; n: number; shown: number; float: number; turn: boolean; mana: boolean; x: number; y: number; instanced: boolean }
type D = { seat: number; from: string | number; ms: number; done: boolean; start?: { x: number; y: number; w: number; h: number }; end?: { x: number; y: number; w: number; h: number } }

async function open(sleeve: string | null) {
  const p = await br.newPage()
  await skipMagiTutorial(p)
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    const w = window as unknown as { __m490fly: { n: number; kinds: string[] } }; w.__m490fly = { n: 0, kinds: [] }
    new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(x => { const e = x as HTMLElement; if (e.dataset?.m490DrawFlyer) { w.__m490fly.n++; w.__m490fly.kinds.push(e.dataset.m490DrawFlyer) } }) })
      .observe(document, { childList: true, subtree: true })
  })
  p.on('pageerror', e => errs.push(`${sleeve}: ${e}`))
  if (sleeve) {
    await p.setRequestInterception(true)
    p.on('request', async rq => {
      if (rq.method() === 'GET' && new URL(rq.url()).pathname === '/api/magi/store') {
        const real = await fetch(rq.url()).then(r => r.json()).catch(() => ({}))
        return rq.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...real, equipped: sleeve }) })
      }
      rq.continue()
    })
  }
  await p.setViewport({ width: 1280, height: 800 })
  await p.goto(`${url}/magi?table3d=1`, { waitUntil: 'networkidle2', timeout: 90000 })
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(800)
  for (const el of await p.$$('button')) if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.click(); break }
  const sat = await p.waitForSelector('[data-testid="magii-draw"]', { timeout: 30000 }).then(() => true, () => false)
  await p.waitForSelector('[data-testid="magi-table3d-canvas"]', { timeout: 30000 }).catch(() => {})
  return { p, sat }
}
const myTurnReady = (p: Page, ms = 60000) => p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: ms, polling: 100 }).then(() => true, () => false)
const dealDone = (p: Page) => p.waitForFunction(() => !(window as any).__magiDealAnim?.active && !document.querySelector('[data-magi-deal]'), { timeout: 30000, polling: 100 }).catch(() => {})   // eslint-disable-line @typescript-eslint/no-explicit-any
const handAnim = (p: Page) => p.$eval('[data-testid="m387-hand"]', e => getComputedStyle(e).animationName)

try {
  console.log('── 1280x800 ?table3d=1, the store answers equipped: crimson (intercepted)')
  const { p, sat } = await open('crimson')
  ok(sat, 'seated, the board is up')
  ok(await myTurnReady(p), 'your turn comes'); await dealDone(p); await sleep(700)
  const cr = sleeveOf('crimson')
  const sl = await T(p, 't.sleeve()'), px = await T(p, 't.backPixel()')
  ok(sl === 'crimson' && near(px, cr.outer), `★ the 3D card backs are the host's sleeve (you host a solo table): ${sl}, back pixel ${px} vs crimson ${cr.outer}`)
  const H0: H[] = await T(p, 't.hands()')
  ok(H0.length === 3 && H0.every(h => h.instanced && h.n >= 8 && h.shown === h.n), `★ the 3 opponent hands are 3D backs at their seats (${H0.map(h => `k${h.k}:${h.shown}/${h.n}`).join(' ')})`)
  const stand = await p.evaluate(() => [...document.querySelectorAll('[data-magi-opps] [data-m490-opp-hand]')].map(e => { const r = e.getBoundingClientRect(); return { vis: getComputedStyle(e).visibility, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } }))
  const off = stand.map((s, i) => Math.round(Math.hypot(s.x - H0[i].x, s.y - H0[i].y)))
  ok(stand.length === 3 && stand.every(s => s.vis === 'hidden'), `★ the 2D face-down mini hands are gone (see-through: ${stand.map(s => s.vis).join(',')})`)
  ok(off.length === 3 && off.every(d => d < 30), `the 2D stand-ins sit over the 3D fans, so the deal lands on them (off by ${off.join(', ')} px)`)
  const mine = await T(p, 'document.querySelector("[data-magi-table3d]").dataset.myturn')
  ok(mine === '1' && (await handAnim(p)) === 'm490float', `★ your own turn: your hand floats on mana (myturn ${mine}, animation ${await handAnim(p)})`)
  await p.screenshot({ path: `${out}/a-overhead-your-turn-hands.png` })
  // your draw: from the 3D pile into your choice slot
  const pile = (await T(p, 't.cards()')).pile as { x: number; y: number }
  await (await p.$('[data-testid="magii-draw"]'))?.click()
  await sleep(220); await p.screenshot({ path: `${out}/b-draw-in-flight.png` })
  const dr: D | null = await p.waitForFunction(() => { const d = (window as any).__magiTable3d.draws().filter((x: D) => x.seat === 0); return d.length && d[d.length - 1].done ? d[d.length - 1] : false }, { timeout: 15000, polling: 100 }).then(h => h.jsonValue() as Promise<D>, () => null)   // eslint-disable-line @typescript-eslint/no-explicit-any
  const pend = await p.$eval('[data-testid="magii-pending-card"]', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }).catch(() => null)
  const fly = await p.evaluate(() => (window as any).__m490fly) as { n: number; kinds: string[] }   // eslint-disable-line @typescript-eslint/no-explicit-any
  const sc = dr?.start ? { x: dr.start.x + dr.start.w / 2, y: dr.start.y + dr.start.h / 2 } : null
  const fromPile = !!sc && Math.hypot(sc.x - pile.x, sc.y - pile.y) < 30
  const toSlot = !!dr?.end && !!pend && Math.abs(dr.end.x - pend.x) < 4 && Math.abs(dr.end.y - pend.y) < 4 && Math.abs(dr.end.w - pend.w) < 4
  ok(!!dr && dr.from === 'pile' && fromPile && toSlot && dr.ms >= 300 && fly.kinds.includes('pile') && !!sc && !!pend && Math.hypot(sc.x - pend.x - pend.w / 2, sc.y - pend.y - pend.h / 2) > 60,
    `★ your drawn card flies from the pile on the table up into your hand slot (start ${sc && [sc.x, sc.y].map(Math.round)} vs pile ${[pile.x, pile.y].map(Math.round)}, end ${dr?.end && [dr.end.x, dr.end.y].map(Math.round)} vs slot ${pend && [pend.x, pend.y].map(Math.round)}, ${dr?.ms} ms, flyers seen ${fly.n} ${fly.kinds})`)
  ok(await p.evaluate(() => !document.querySelector('[data-m490-draw-flyer]')), 'no flyer left in the air after it lands')
  // discard: then opponents play
  await (await p.$('[data-testid="magii-pending-card"] button'))?.click(); await sleep(250)
  const disc = await p.$('[data-testid="m388-discard"]')
  if (disc) await disc.click(); else await (await p.$('[data-testid="magii-pending-card"] button'))?.click()
  const oppFloat = await p.waitForFunction(() => { const h = (window as any).__magiTable3d.hands() as H[]; const f = h.find(x => x.turn); return f && f.float > 0.9 && f.mana ? { f, all: h } : false }, { timeout: 30000, polling: 'raf' }).then(h => h.jsonValue() as Promise<{ f: H; all: H[] }>, () => null)   // eslint-disable-line @typescript-eslint/no-explicit-any
  const offAnim = await handAnim(p)
  ok(!!oppFloat && oppFloat.all.filter(h => !h.turn).every(h => h.float < 0.1), `★ an opponent's hand floats up on mana on their turn (seat k${oppFloat?.f.k} float ${oppFloat?.f.float.toFixed(2)}, the others ${oppFloat?.all.filter(h => !h.turn).map(h => h.float.toFixed(2))})`)
  ok(offAnim === 'none', `★ not your turn: your hand rests (animation ${offAnim})`)
  await p.screenshot({ path: `${out}/c-opponent-turn-float.png` })
  const od: D | null = await p.waitForFunction(() => { const d = (window as any).__magiTable3d.draws().filter((x: D) => x.seat > 0 && x.done); return d.length ? d[0] : false }, { timeout: 60000, polling: 200 }).then(h => h.jsonValue() as Promise<D>, () => null)   // eslint-disable-line @typescript-eslint/no-explicit-any
  ok(!!od && od.ms >= 300, `★ an opponent's drawn card flies in 3D from the table to their hand (seat k${od?.seat}, from ${od?.from}, ${od?.ms} ms)`)
  await myTurnReady(p, 90000); await sleep(600)
  await p.screenshot({ path: `${out}/d-back-to-your-turn.png` })
  const H1: H[] = await T(p, 't.hands()')
  ok(H1.every(h => h.shown === h.n), `the 3D hands track the hand sizes after a round (${H1.map(h => `k${h.k}:${h.shown}/${h.n}`).join(' ')})`)
  await p.close()

  console.log('── the real guest store answer (classic)')
  const { p: q, sat: sat2 } = await open(null)
  ok(sat2, 'seated (no interception)')
  await myTurnReady(q); await dealDone(q); await sleep(500)
  const eq = await q.evaluate(() => fetch('/api/magi/store').then(r => r.json()).then(j => j.equipped as string))
  const sl2 = await T(q, 't.sleeve()'), px2 = await T(q, 't.backPixel()')
  ok(sl2 === eq && near(px2, sleeveOf(eq).outer), `★ the backs follow the store's answer: ${sl2} (store says ${eq}), back pixel ${px2} vs ${sleeveOf(eq).outer}`)
  await q.screenshot({ path: `${out}/e-classic-backs.png` })
  await q.close()
} catch (e) { ok(false, `threw: ${e}`) }
ok(errs.length === 0, `0 page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`)
await br.close()
console.log(fail ? `\n${fail} FAIL` : '\nALL PASS')
process.exit(fail ? 1 : 0)
