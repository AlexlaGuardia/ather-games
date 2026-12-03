// ── M405 s1 THE MAILBOX (play-M405s1, 12-03) ─────────────────────────────────────────────────────────────────────────────────
// prod, OWNER, 1280x800 desktop. Two fresh keepers (each its own browser context = its own save):
//   A: ?maildebug=1 delivers the 2 placeholder entries; walk to the mailbox inside Kael's gate (__mailbox.at); in reach the prompt
//      reads 'E · Mailbox'; E opens the panel (data-panel=mailbox) listing both; Take one -> its items land in the bag, it leaves the
//      list; Take the other -> bag again; the mailbox reads empty (__mail.box() = []), walking off closes the panel.
//   B: same delivery, 'Take all' -> both land in the bag at once, box empty; a reload does not deliver them again (idempotent).
//   npx tsx scripts/m405-mailbox-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m405-mailbox-check')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type W = any
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(1) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

const bag = (p: Page) => p.evaluate(() => { const n: Record<string, number> = {}
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (!k.endsWith('open.inv.v1')) continue
    try { for (const s of JSON.parse(localStorage.getItem(k)!).slots) if (s) n[s.id] = (n[s.id] ?? 0) + s.n } catch { /* */ } }
  return n }) as Promise<Record<string, number>>
const box = (p: Page) => p.evaluate(() => (window as W).__mail?.box() ?? null) as Promise<{ mid: string }[] | null>

async function keeper(tag: string) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument('window.__name = (f) => f')
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/continent?hour=13&maildebug=1`, { waitUntil: 'load', timeout: 300000 })
  ok(await poll(async () => p.evaluate(() => !!(window as W).__drive?.footTp && !!(window as W).__drive?.foot && !!(window as W).__mailbox?.at()), 300000), `${tag}: the continent is up, the mailbox stands (__mailbox)`)
  await sleep(2000); await p.keyboard.press('KeyW'); await sleep(800)
  return p
}

async function walkUp(p: Page, tag: string) {
  const at = await p.evaluate(() => (window as W).__mailbox.at()) as { x: number; z: number; stand: { x: number; z: number; yaw: number } }
  ok(await poll(async () => ((await box(p)) ?? []).length === 2, 20000), `${tag}: owner debug delivered 2 entries (${JSON.stringify(await box(p))})`)
  // outside the fence, below the retaining wall, flat-close: NOT in reach (the wall is between)
  await p.evaluate((x: number, z: number) => (window as W).__drive.footTp(x + 1.5, z + 1.5, 0, -0.2), at.x, at.z); await sleep(2500)   // 12-03 probe: 3 m below the yard floor
  const below = await p.evaluate(() => { const f = (window as W).__drive.foot(); return { py: f.py, reach: (window as W).__mailbox.reach() } }) as { py: number; reach: boolean }
  const floor = (await p.evaluate(() => (window as W).__mailbox.at().y)) as number
  ok(floor - below.py > 1.2 && !below.reach, `${tag}: 2 m away but outside, below the yard wall (feet ${below.py?.toFixed(1)}, floor ${floor.toFixed(1)}): not in reach`)
  await p.evaluate((s: { x: number; z: number; yaw: number }) => (window as W).__drive.footTp(s.x, s.z, s.yaw, -0.3), at.stand)   // in the yard, facing the box
  ok(await poll(async () => p.evaluate(() => (window as W).__mailbox.reach() === true), 20000), `${tag}: walking up puts the mailbox in reach (at ${Math.round(at.x)}, ${Math.round(at.z)})`)
  ok(await p.evaluate(() => document.body.innerText.includes('E · Mailbox')), `${tag}: the prompt reads 'E · Mailbox'`)
  await sleep(1500); try { await p.screenshot({ path: `${out}/${tag.toLowerCase()}-0-box.png` }) } catch { /* slow frame */ }
  await p.keyboard.press('KeyE')
  ok(await poll(async () => p.evaluate(() => document.querySelectorAll('[data-panel="mailbox"] [data-mail]').length === 2), 15000), `${tag}: E opens the mailbox panel listing both`)
  return at
}

// ── A: take one, then the other ──
{
  const p = await keeper('A')
  const b0 = await bag(p)
  const at = await walkUp(p, 'A')
  ok(await p.evaluate(() => document.querySelectorAll('[data-panel="mailbox"] [data-mail-lark]').length === 2), 'A: both are marked placeholder (@lark)')
  try { await p.screenshot({ path: `${out}/a-panel.png` }) } catch { /* slow frame */ }
  await p.click('[data-mail-take="debug:letter"] button'); await sleep(800)
  const b1 = await bag(p)
  ok((b1.bait ?? 0) === (b0.bait ?? 0) + 3, `A: Take the letter -> bait ${b0.bait ?? 0} -> ${b1.bait ?? 0} (+3) in the bag`)
  ok(JSON.stringify((await box(p))?.map(m => m.mid)) === '["debug:parcel"]' && await p.evaluate(() => document.querySelectorAll('[data-panel="mailbox"] [data-mail]').length === 1), 'A: it leaves the box, the parcel stays')
  await p.click('[data-mail-take="debug:parcel"] button'); await sleep(800)
  const b2 = await bag(p)
  ok((b2.sigil_blank ?? 0) === (b0.sigil_blank ?? 0) + 1, `A: Take the parcel -> Unattuned sigil ${b0.sigil_blank ?? 0} -> ${b2.sigil_blank ?? 0} (+1)`)
  ok(((await box(p)) ?? [1]).length === 0 && await p.evaluate(() => !!document.querySelector('[data-panel="mailbox"] [data-mail-empty]')), 'A: the mailbox is empty')
  try { await p.screenshot({ path: `${out}/a-empty.png` }) } catch { /* slow frame */ }
  await p.evaluate((x: number, z: number) => (window as W).__drive.footTp(x + 9, z + 9, 0, -0.1), at.x, at.z)
  ok(await poll(async () => p.evaluate(() => !document.querySelector('[data-panel="mailbox"]')), 15000), 'A: walking off closes the panel')
  await p.browserContext().close()
}
// ── B: take all; a reload does not deliver again ──
{
  const p = await keeper('B')
  const b0 = await bag(p)
  await walkUp(p, 'B')
  await p.click('[data-mail-take-all] button'); await sleep(800)
  const b1 = await bag(p)
  ok((b1.bait ?? 0) === (b0.bait ?? 0) + 3 && (b1.sigil_blank ?? 0) === (b0.sigil_blank ?? 0) + 1, `B: Take all -> bait +${(b1.bait ?? 0) - (b0.bait ?? 0)}, sigil +${(b1.sigil_blank ?? 0) - (b0.sigil_blank ?? 0)}`)
  ok(((await box(p)) ?? [1]).length === 0, 'B: the mailbox is empty')
  try { await p.screenshot({ path: `${out}/b-take-all.png` }) } catch { /* slow frame */ }
  await p.reload({ waitUntil: 'load', timeout: 300000 })
  await poll(async () => p.evaluate(() => !!(window as W).__mailbox?.at()), 300000); await sleep(3000)
  ok(((await box(p)) ?? [1]).length === 0, 'B: a reload with ?maildebug=1 does not deliver them again')
  const b2 = await bag(p)
  ok((b2.bait ?? 0) === (b1.bait ?? 0), 'B: and the bag kept them across the reload')
  await p.browserContext().close()
}

await br.close()
if (errs.length) { console.log(`page errors:\n  ${errs.slice(0, 8).join('\n  ')}`); fails += errs.length }
console.log(fails ? `\nRESULT FAIL (${fails})` : '\nRESULT PASS')
process.exit(fails ? 1 : 0)
