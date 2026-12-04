// BETA M424 (Alex 12-04): the SPINE TIMELINE dev tool. As OWNER at 1280x800: a live keeper is born (the "live save"), its
// localStorage is snapshotted; Options › Dev › Spine timeline › act 2 lands on the continent on act 2 in the TEST KEEPER
// sandbox; the timeline again › act 6 lands in Ather on act 6; the bar's "Exit to my keeper" brings the live keeper back.
//   ★ the live keeper's keys are byte-identical at every step (every localStorage key outside `u:sbx_spine:`)
//   ★ no write to /api left the browser while in the sandbox (owner + auth routes aside)
//   ★ after exit: no sandbox record, no sandbox keys, the spine flag as it was
// Run (box, owner): OWNER_KEY=... npx tsx scripts/m424-spine-timeline-check.mts [--url https://ather.games] [--out docs/looks/m424-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { dismissStartCard } from './lib/start-card.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m424-2026-12-04'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const SBX = 'u:sbx_spine:'
// the load screen's last tip + fruit: DEVICE keys (keeper-local.test.ts DEVICE_KEYS), rotated by EVERY page load on this
// browser, so not the keeper's save. Everything else outside the sandbox is compared byte for byte.
const DEVICE = ['ather:shimmer:loadTipLast', 'ather:shimmer:loadFruitLast']
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => console.log('PAGEERROR', String((e as Error).stack ?? e).slice(0, 400)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // ★ THE LIVE KEEPER AS ITS OWN PAGE LEFT IT, and as the next page finds it BEFORE any game code runs. The live game writes
  // its own keys as it plays and as it leaves (open.lastspot.v1, open.village.v1: the keeper's own position, not the tool),
  // so the 'before' is the moment the live page is gone, and the 'after' is document start of the page exit lands on.
  await p.evaluateOnNewDocument((pre: string, DEVICE: string[]) => {
    const snap = () => { const o: Record<string, string> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (!k.startsWith(pre) && !k.startsWith('ph_') && !DEVICE.includes(k)) o[k] = localStorage.getItem(k)! } return JSON.stringify(o) }
    try { if (sessionStorage.getItem('m424.exit') === '1' && sessionStorage.getItem('m424.l3') === null) sessionStorage.setItem('m424.l3', snap()) } catch { /* fine */ }
    ;(window as any).__m424arm = () => {   // on the live page, just before the jump: every write from here is recorded, and the live state kept
      const set = Storage.prototype.setItem, rm = Storage.prototype.removeItem, w: string[] = []
      const after = (k: string) => { if (!k.startsWith(pre) && !k.startsWith('ph_') && !DEVICE.includes(k) && !k.startsWith('m424.') && !k.startsWith('ather.spine-sandbox')) w.push(k); try { set.call(sessionStorage, 'm424.l0', snap()); set.call(sessionStorage, 'm424.w', JSON.stringify(w)) } catch { /* fine */ } }
      Storage.prototype.setItem = function (k: string, v: string) { set.call(this, k, v); if (this === localStorage) after(k) }
      Storage.prototype.removeItem = function (k: string) { rm.call(this, k); if (this === localStorage) after(k) }
      set.call(sessionStorage, 'm424.l0', snap())
    }
  }, SBX, DEVICE)
  // every request that LEFT the browser: a write to /api while sandboxed is the account being touched
  const wire: { url: string; method: string; sbx: boolean }[] = []
  let inSbx = false
  p.on('request', r => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) wire.push({ url: u.pathname, method: r.method(), sbx: inSbx }) })
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  const S = (fn: string) => p.evaluate((f: string) => (window as any).__spine?.[f]?.(), fn) as Promise<any>
  const live = () => p.evaluate((pre: string, DEVICE: string[]) => { const o: Record<string, string> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (!k.startsWith(pre) && !k.startsWith('ph_') && !DEVICE.includes(k)) o[k] = localStorage.getItem(k)! } return o }, SBX, DEVICE) as Promise<Record<string, string>>
  const sbxKeys = () => p.evaluate((pre: string) => Object.keys(localStorage).filter(k => k.startsWith(pre)).length, SBX) as Promise<number>
  const diff = (a: Record<string, string>, b: Record<string, string>) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k])
  const rec = () => p.evaluate(() => sessionStorage.getItem('ather.spine-sandbox.v1')) as Promise<string | null>
  const openTimeline = async () => {
    await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock() })
    for (let i = 0; i < 4 && !(await p.$('[data-panel="options"]')); i++) { await p.keyboard.press('KeyO'); await sleep(900) }
    await p.evaluate(() => { for (const b of document.querySelectorAll<HTMLElement>('[data-panel="options"] button')) if ((b.textContent ?? '').trim() === 'Dev') { b.click(); break } })
    return poll(() => p.evaluate(() => !!document.querySelector('[data-owner-tool="spine-timeline"]')), 15000)
  }
  const jump = async (act: number) => p.evaluate((a: number) => (document.querySelector(`[data-spine-act="${a}"] button`) as HTMLElement | null)?.click(), act)

  // ── the live keeper: born on the old flow (no spine flag), the way Alex's live save is not on the spine ──
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 })
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 60000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  await sleep(1500); await dismissStartCard(p).catch(() => {})
  await sleep(4000)
  // reload once so the live page's own leave-flush has already run when the snapshot is taken
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 })
  await sleep(5000)
  const birthKey = await p.evaluate(() => Object.keys(localStorage).find(k => k.endsWith('ather:shimmer:birthRune')) ?? null)
  ok(!!birthKey, `the live keeper is born (${birthKey})`)
  ok(!(await S('flag')), 'the live keeper is off the spine (flag off)')

  // ── the tool, act 2 ──
  ok(await openTimeline(), 'Options › Dev shows the spine timeline')
  const rows = await p.evaluate(() => [...document.querySelectorAll('[data-spine-act]')].map(e => (e.textContent ?? '').trim()))
  ok(rows.length === 7, `7 act rows (${rows.map(r => r.slice(0, 24)).join(' | ')})`)
  await p.screenshot({ path: `${out}/a-timeline.png` })
  // what the live page writes on its own (idle 8 s, the game saving the keeper as it plays)
  const own = await p.evaluate(async () => { const set = Storage.prototype.setItem, w = new Set<string>(); Storage.prototype.setItem = function (k: string, v: string) { set.call(this, k, v); if (this === localStorage) w.add(k) }
    await new Promise(r => setTimeout(r, 8000)); Storage.prototype.setItem = set; return [...w] }) as string[]
  await p.evaluate(() => (window as any).__m424arm())
  inSbx = true
  await jump(2)
  ok(await poll(async () => p.url().includes('/continent') && (await S('state'))?.act === 2 && !!(await p.$('[data-spine-sandbox="2"]')), 180000), `act 2 lands on the continent (${p.url().replace(url, '')}, act ${(await S('state'))?.act})`)
  await sleep(4000); await dismissStartCard(p).catch(() => {})
  await p.screenshot({ path: `${out}/b-act2.png` })
  const L0 = JSON.parse((await p.evaluate(() => sessionStorage.getItem('m424.l0'))) ?? '{}') as Record<string, string>
  const leftW = JSON.parse((await p.evaluate(() => sessionStorage.getItem('m424.w'))) ?? '[]') as string[]
  const odd = [...new Set(leftW)].filter(k => !own.includes(k) && !k.endsWith('open.lastspot.v1') && !k.endsWith('open.village.v1'))
  ok(odd.length === 0, `the live page's last writes were its own saves (${[...new Set(leftW)].join(', ') || 'none'}; idle saves: ${own.join(', ') || 'none'})`)
  const L1 = await live(), d1 = diff(L0, L1)
  ok(d1.length === 0, `★ live keeper byte-identical in act 2 (${Object.keys(L0).length} keys; changed: ${d1.join(', ') || 'none'})`)
  ok((await sbxKeys()) > 0, `the act plays on the sandbox keys (${await sbxKeys()})`)

  // ── the tool again, act 6 ──
  ok(await openTimeline(), 'the timeline opens inside the sandbox')
  await jump(6)
  ok(await poll(async () => p.url().includes('/ather') && !p.url().includes('spinejump') && (await S('state'))?.act === 6 && !!(await p.$('[data-spine-sandbox="6"]')), 180000), `act 6 lands in Ather (${p.url().replace(url, '')}, act ${(await S('state'))?.act})`)
  await sleep(5000); await dismissStartCard(p).catch(() => {})
  await p.screenshot({ path: `${out}/c-act6.png` })
  ok(await p.evaluate(() => !!document.querySelector('[data-spine-restart]') && !!document.querySelector('[data-spine-next]') && !!document.querySelector('[data-spine-exit]')), 'the bar holds restart / next / exit')
  const L2 = await live(), d2 = diff(L0, L2)
  ok(d2.length === 0, `★ live keeper byte-identical in act 6 (changed: ${d2.join(', ') || 'none'})`)

  // ── exit ──
  await p.evaluate(() => sessionStorage.setItem('m424.exit', '1'))
  await p.evaluate(() => (document.querySelector('[data-spine-sandbox] [data-spine-exit]') as HTMLElement | null)?.click())
  ok(await poll(async () => !(await p.$('[data-spine-sandbox]')) && (await rec()) === null && !!(await p.evaluate(() => (window as any).__ather?.zone)), 180000), `exit: back on the live keeper (${p.url().replace(url, '')})`)
  inSbx = false
  const L3 = JSON.parse((await p.evaluate(() => sessionStorage.getItem('m424.l3'))) ?? 'null') as Record<string, string> | null, d3 = L3 ? diff(L0, L3) : ['(no snapshot)']
  ok(d3.length === 0, `★ live keeper byte-identical when exit lands, before the game runs (changed: ${d3.join(', ') || 'none'})`)
  ok(!!(await p.evaluate(() => Object.keys(localStorage).find(k => k.endsWith('ather:shimmer:birthRune') && !k.startsWith('u:sbx_spine:')))), 'exit: the live keeper plays (its birth rune, no gate)')
  await sleep(3000)
  ok((await sbxKeys()) === 0, `exit: the sandbox keys are gone (${await sbxKeys()})`)
  ok(!(await S('flag')), 'exit: the spine flag is as it was (off)')
  await p.screenshot({ path: `${out}/d-exit.png` })
  const leaked = wire.filter(w => w.sbx && w.method !== 'GET' && w.method !== 'HEAD' && w.url !== '/api/owner' && !w.url.startsWith('/api/auth/'))
  ok(leaked.length === 0, `★ no write to the account left the sandbox (${wire.filter(w => w.sbx).length} /api requests in it; writes: ${leaked.map(w => `${w.method} ${w.url}`).join(', ') || 'none'})`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
