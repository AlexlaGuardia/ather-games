// BETA M537 (play, 12-10): the paused-game 'Click to resume' pill ([data-resume-pill]) hangs at the top centre under the compass, never
// over a talking NPC's bubble / nameplate, the quest line (bottom centre) or the compass. Desktop 1280x800, non-owner, never the Wilds.
// (A) the continent, a throwaway keeper seeded at act 4 (as m402-s4-gate-check: the quest line points at the Rune Hold gate): first click,
//     then Esc -> the pill; clear of the quest line + compass. (s1b: was an act-1 newborn at the rune hold, which has no quest line up.)
// (B) the Ather Glade, no flag: a click, Esc -> the pill; then Greg's talk open -> the pill is HIDDEN (ather/page.tsx draws it only with
//     no panel open, so it can never sit on a talk). (s1b: was 'pill clears the bubble', which assumed the pill stays up in a talk.)
//   npx tsx scripts/m537-resume-pill-check.mts [--url https://ather.games] [--out docs/looks/m537-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m537-2026-12-10')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']
type R = { x: number; y: number; w: number; h: number } | null
const rect = (p: Page, sel: string) => p.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.x, y: r.y, w: r.width, h: r.height } : null })()`) as Promise<R>
const clear = (a: R, b: R) => !a || !b || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
async function born(p: Page) {
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000); await sleep(800)
    await (await p.$('[data-creator-done]'))?.click(); await passBirthKit(p)
  }
}
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS, protocolTimeout: 600000 })
try {
  // ── (A) the continent, the quest line up ──
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await born(p)
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  // SEED (this throwaway profile only): act 4, Hollis asked, the gate next (m402-s4-gate-check's seed): the quest line is up
  const seeded = await p.evaluate(() => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.spine.v1', JSON.stringify({ v: 1, act: 4, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: true, gifted: false, told: false, piece: 0, glade: false, split: null }))
    localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash'); return true })
  ok(seeded, 'seeded the throwaway keeper at act 4 (the quest line points at the gate)')
  await p.goto(`${url}/shimmer/open/continent?at=rune-hold&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spineGate, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  const clk = await installGameClock(p)
  await waitFor(clk, async () => !!(await p.$('[data-click-play]')), { gameS: 60, capRealS: 400 })
  await p.mouse.click(640, 520); await waitGameSeconds(clk, 2, { minRealS: 1 })
  await p.evaluate('document.exitPointerLock && document.exitPointerLock()')
  await waitFor(clk, async () => !!(await rect(p, '[data-resume-pill]')), { gameS: 5, capRealS: 120 })
  const pillA = await rect(p, '[data-resume-pill]'), obj = await rect(p, '[data-hud="objective"]'), comp = await rect(p, '[data-hud="compass"]')
  ok(!!pillA && pillA.y + pillA.h < 800 * 0.35, `continent: the pill is up, high on the screen, out of the centre/talk band (${JSON.stringify(pillA)})`)
  ok(!!obj, `continent: the quest line is up for the shot (${JSON.stringify(obj)})`)
  ok(!!pillA && !!obj && clear(pillA, obj) && clear(pillA, comp), `continent: the pill clears the quest line + the compass (obj ${JSON.stringify(obj)}, compass ${JSON.stringify(comp)})`)
  await p.screenshot({ path: `${out}/a-continent-pill-quest-1280.jpg`, type: 'jpeg', quality: 85 })
  ok(errs.length === 0, `continent: 0 page errors ${errs.join(' | ')}`)

  // ── (B) the Ather Glade, Greg talking ──
  const q: Page = await (await br.createBrowserContext()).newPage(); await q.setViewport({ width: 1280, height: 800 })
  const errs2: string[] = []; q.on('pageerror', e => errs2.push(String(e).slice(0, 200)))
  await q.evaluateOnNewDocument('window.__name = (f) => f')
  await q.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await q.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 })
  await born(q)
  ok(await poll(async () => (await q.evaluate(() => (window as any).__ather?.zone?.())) === 'glade', 90000), 'no flag: born in the Glade')
  const clk2 = await installGameClock(q)
  await waitGameSeconds(clk2, 2, { minRealS: 1 }); await dismissStartCard(q).catch(() => false)
  await q.mouse.click(640, 520); await waitGameSeconds(clk2, 2, { minRealS: 1 })
  await q.evaluate('document.exitPointerLock && document.exitPointerLock()')
  await waitFor(clk2, async () => !!(await rect(q, '[data-resume-pill]')), { gameS: 5, capRealS: 120 })
  const pillB = await rect(q, '[data-resume-pill]')
  ok(!!pillB && pillB.y + pillB.h < 800 * 0.35, `glade: paused, the pill is up, high, out of the centre/talk band (${JSON.stringify(pillB)})`)
  await q.evaluate(() => (window as any).__ather?.open?.('greg'))
  await waitFor(clk2, async () => !!(await rect(q, '[data-talk-bubble]')), { gameS: 10, capRealS: 180 })
  await waitGameSeconds(clk2, 1, { minRealS: 1 })
  const pillT = await rect(q, '[data-resume-pill]'), bub = await rect(q, '[data-talk-bubble]')
  ok(!!bub, `glade: Greg's talk bubble is up (${JSON.stringify(bub)})`)
  ok(!pillT, `glade: the pill is hidden while Greg talks, so it can never cover the talk (${JSON.stringify(pillT)})`)
  await q.screenshot({ path: `${out}/b-glade-pill-greg-talk-1280.jpg`, type: 'jpeg', quality: 85 })
  ok(errs2.length === 0, `glade: 0 page errors ${errs2.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
