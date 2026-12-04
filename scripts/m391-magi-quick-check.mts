// BETA M391: Magi QUICK MATCH on prod, two legs per viewport (390 phone + 1280 desktop), signed-out guests only
// (no accounts touched, nothing written but the in-memory line).
//   1. ★ two separate browser contexts tap Quick match within the window and land at the SAME table code, different
//      chairs, 2 real players at the table (the regulars hold the other 2)
//   2. ★ a lone player waits, then is seated alone after the wait (1 real player, 3 regulars) and the deal starts
//   0 page errors.     npx tsx scripts/m391-magi-quick-check.mts [--leg phone|desk|both] [--url ..] [--out dir]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const leg = flag('--leg', 'both')
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m391-2026-12-04')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 30000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
type Probe = { code: string; seat: number | null; players: number; dealer: number | null } | null

const br: Browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })

async function open(phone: boolean, tag: string) {
  const ctx = await br.createBrowserContext()
  const p: Page = await ctx.newPage()
  await skipMagiTutorial(p)
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${e}`))
  await p.goto(`${url}/magii`, { waitUntil: 'networkidle2', timeout: 60000 })
  return { ctx, p }
}
const tapQuick = async (p: Page, phone: boolean) => {
  const el = await p.waitForSelector('[data-magi-quick]', { visible: true, timeout: 20000 })
  await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150)
  if (phone) await el!.tap(); else await el!.click()
}
const probe = (p: Page) => p.evaluate(() => (window as unknown as { __magiTable?: unknown }).__magiTable ?? null) as Promise<Probe>
const seated = (p: Page) => poll(async () => { const t = await probe(p); return !!t && t.seat !== null }, 40000)

async function run(phone: boolean) {
  const L = phone ? '390' : '1280'
  console.log(`── leg ${L}`)
  // 1. two players, same table
  const A = await open(phone, `A${L}`), B = await open(phone, `B${L}`)
  const t0 = Date.now()
  await Promise.all([tapQuick(A.p, phone), tapQuick(B.p, phone)])
  ok(await poll(async () => !!(await A.p.$('[data-magi-quick-wait]'))), `${L} A: the waiting card shows`)
  ok(await poll(async () => (await A.p.$eval('[data-quick-inline]', e => e.getAttribute('data-quick-inline')).catch(() => '0')) === '2', 10000), `${L} A: the line counts 2`)
  await A.p.screenshot({ path: `${out}/${L}-a-waiting-two.png` })
  ok(await seated(A.p) && await seated(B.p), `${L} both seated`)
  const secs = (Date.now() - t0) / 1000
  ok(secs >= 10 && secs < 30, `${L} seated after the wait (${secs.toFixed(1)} s)`)
  await poll(async () => (await probe(A.p))?.players === 2 && (await probe(B.p))?.players === 2, 15000)
  const pa = await probe(A.p), pb = await probe(B.p)
  console.log(`   A=${JSON.stringify(pa)} B=${JSON.stringify(pb)}`)
  ok(pa && pb && pa.code === pb.code && /^QM/.test(pa.code), `${L} ★ two contexts at the SAME table (${pa?.code})`)
  ok(pa && pb && pa.seat !== pb.seat, `${L} different chairs`)
  ok(pa?.players === 2 && pb?.players === 2, `${L} ★ 2 real players at the table, regulars hold the rest`)
  await sleep(2500)
  await A.p.screenshot({ path: `${out}/${L}-b-table-A.png` })
  await B.p.screenshot({ path: `${out}/${L}-b-table-B.png` })
  await A.ctx.close(); await B.ctx.close()

  // 2. a lone player: NPC fill after the wait
  const C = await open(phone, `C${L}`)
  const t1 = Date.now()
  await tapQuick(C.p, phone)
  ok(await poll(async () => !!(await C.p.$('[data-magi-quick-wait]'))), `${L} C: the waiting card shows`)
  await sleep(3000)
  await C.p.screenshot({ path: `${out}/${L}-c-waiting-alone.png` })
  ok(await seated(C.p), `${L} lone player seated`)
  const s1 = (Date.now() - t1) / 1000
  ok(s1 >= 12 && s1 < 30, `${L} lone player seated after the wait (${s1.toFixed(1)} s)`)
  await poll(async () => (await probe(C.p))?.players === 1, 10000)
  const pc = await probe(C.p)
  ok(pc?.players === 1 && pc.dealer === pc.seat, `${L} ★ alone at the table, regulars in 3 chairs, this player drives them (${JSON.stringify(pc)})`)
  ok(await poll(async () => (await C.p.$$('button')).length > 0 && !(await C.p.$('[data-magi-quick-wait]')), 10000), `${L} the board replaced the waiting card`)
  await sleep(4000)
  await C.p.screenshot({ path: `${out}/${L}-d-npc-filled.png` })
  await C.ctx.close()
}

if (leg === 'phone' || leg === 'both') await run(true)
if (leg === 'desk' || leg === 'both') await run(false)
await br.close()
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails.length ? `FAIL (${fails.length}): ${fails.join(' · ')}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
