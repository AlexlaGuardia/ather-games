// BETA M457: a BRAND-NEW anonymous player (a clean browser profile: no cookies, no localStorage, no ?spine flag, not owner) lands
// on the front door, clicks Play, makes a keeper, and must wake in the Station course on Nyx with Veyra beside them and the M432
// opening's first line up. Not in Greg's garden (Alex 12-05, incognito on prod). Desktop 1280x800, never the Wilds.
//   N. newborn: ather.games/ -> Play -> BE BORN -> look + kit -> the continent; no device flag was ever set; keeper at
//      course.spawn, Veyra within ~2 m, open-1 shows (lark 12-05c word for word); 0 page errors
//   R. returning: a keeper made on the OLD flow (?spine=0, Greg's garden), then their device flag dropped (a keeper from before
//      M457 has none): a bare reload of /shimmer/open/ather keeps them where they were (no redirect, no spine written)
//   npx tsx scripts/m457-newborn-route-check.mts [--url https://ather.games] [--out docs/looks/m457-2026-12-05] [--only N|R]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import * as L from '../src/app/shimmer/open/shared/station-open-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m457-2026-12-05'), only = flag('--only', '')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']

async function open(br: Awaited<ReturnType<typeof puppeteer.launch>>) {
  const ctx = await br.createBrowserContext()   // a fresh incognito-like context: no cookies, no storage
  const p: Page = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // every opening step + line as it is drawn, from the document's first frame (open-1 can come and go before a late read)
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__seen = []
    try { w.__clean0 = { ls: localStorage.length, ck: document.cookie } } catch { w.__clean0 = null }   // the profile as the document starts, before the page's own scripts write
    const rec = () => { const el = document.querySelector('[data-open]'); if (!el) return; const s = el.getAttribute('data-open')!, t = el.querySelector('[data-open-text]')?.textContent ?? ''
      const last = w.__seen[w.__seen.length - 1]; if (!last || last.s !== s || last.t !== t) w.__seen.push({ s, t }) }
    const go = () => new MutationObserver(rec).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-open'] })
    if (document.documentElement) go(); else document.addEventListener('DOMContentLoaded', go)
  })
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  const ev = <T,>(f: () => T) => p.evaluate(f) as Promise<T>
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}`, type: 'jpeg', quality: 82 }) } catch { /* slow frame */ } }
  const born = async (tag: string) => {
    const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
    ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 120000), `${tag}. the birth gate shows for a keeper with nothing saved`)
    await tapText(/^BE BORN/)
    ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 90000), `${tag}. the look creator opens`)   // the box runs ~3 fps
    ok(/\/shimmer\/open\/ather/.test(p.url()), `${tag}. the look creator opens on the page the keeper was born on, before any redirect (${p.url()})`)
    await (await p.$('[data-creator-done]'))?.click()
    ok(await passBirthKit(p, 30000), `${tag}. the kit opens and Ready closes it`)
  }
  return { ctx, p, errs, poll, ev, shot, born }
}

async function newborn(br: Awaited<ReturnType<typeof puppeteer.launch>>) {
  const { ctx, p, errs, poll, ev, shot, born } = await open(br)
  await p.goto(`${url}/`, { waitUntil: 'load', timeout: 120000 })
  { const c0 = await ev(() => (window as any).__clean0); ok(!!c0 && c0.ls === 0 && c0.ck === '', `N. a clean profile: no storage, no cookies as the front door starts (${JSON.stringify(c0)})`) }
  // the front door's Play (the hero's link to the game), clicked as a player would
  const play = await p.$$eval('a', as => (as as HTMLAnchorElement[]).filter(a => /^\s*Play\s*$/i.test(a.innerText) && a.getAttribute('href')?.startsWith('/shimmer/')).map(a => a.getAttribute('href')))
  ok(play.length > 0, `N. the front door has a Play link into the game (${play.join(', ')})`)
  await Promise.all([p.waitForNavigation({ waitUntil: 'load', timeout: 240000 }), p.evaluate(() => { const a = [...document.querySelectorAll('a')].find(a => /^\s*Play\s*$/i.test(a.innerText) && a.getAttribute('href')?.startsWith('/shimmer/')); (a as HTMLElement).click() })])
  await dismissStartCard(p).catch(() => false)
  console.log(`  N. after Play: ${p.url()}`)
  await born('N')
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `N. after creation the keeper is sent to the continent, not Greg's garden (${p.url()})`)
  ok(await ev(() => localStorage.getItem('open.spine.flag')) === null, 'N. no device flag was ever set (the plain first-visit path)')
  ok(await poll(() => ev(() => !!(window as any).__open?.state()), 240000), 'N. the opening runs (__open)')
  const sp = await ev(() => JSON.parse(localStorage.getItem('open.spine.v1') ?? 'null'))
  ok(sp?.act === 1, `N. the keeper is on spine act 1 (${JSON.stringify(sp && { act: sp.act, intro: sp.intro })})`)
  const course = await ev(() => (window as any).__course.course())
  ok(await poll(async () => { const f = await ev(() => (window as any).__drive.foot()); return Math.hypot(f.px - course.spawn.x, f.pz - course.spawn.z) < 1.5 }, 30000),
    `N. the keeper stands at course.spawn (${JSON.stringify(course.spawn)}; ${JSON.stringify(await ev(() => { const f = (window as any).__drive.foot(); return { x: f.px, z: f.pz } }))})`)
  { const v = await ev(() => (window as any).__open.veyra()), f = await ev(() => (window as any).__drive.foot())
    ok(!!v && Math.hypot(v.x - f.px, v.z - f.pz) <= 2.1, `N. Veyra within ~2 m (${v ? Math.hypot(v.x - f.px, v.z - f.pz).toFixed(2) : '?'} m)`) }
  ok(await poll(() => ev(() => ((window as any).__seen as { s: string; t: string }[]).some(l => l.s === 'open-1')), 60000), 'N. opening line 1 comes up')
  const l1 = await poll(() => p.evaluate((w: string) => ((window as any).__seen as { s: string; t: string }[]).some(l => l.s === 'open-1' && l.t === w), L.OPEN_1), 30000)
  ok(l1, `N. line 1 word for word ("${L.OPEN_1}"; seen ${JSON.stringify(await ev(() => ((window as any).__seen as { s: string; t: string }[]).filter(l => l.s === 'open-1').map(l => l.t).slice(-1)))})`)
  await sleep(800); await shot('N-newborn-station-veyra.jpg')
  ok(errs.length === 0, `N. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await ctx.close()
}

async function returning(br: Awaited<ReturnType<typeof puppeteer.launch>>) {
  const { ctx, p, errs, poll, ev, shot, born } = await open(br)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  await born('R')
  await sleep(12000)
  ok(/\/shimmer\/open\/ather/.test(p.url()) && await ev(() => localStorage.getItem('open.spine.v1')) === null, `R. an old-flow keeper (?spine=0) is born in the Ather, no spine (${p.url()})`)
  // the keeper from before M457 who has PLAYED (met Greg: spine.ts isSpineNewborn's own line; a keeper born and gone with no
  // progress at all is still a newborn by M402's rule and is moved, on purpose), and no device flag on their browser at all
  await p.goto(`${url}/`, { waitUntil: 'load', timeout: 120000 })   // off the game page first: its pagehide save would put the old tutorial save back
  await ev(() => { const k = 'open.tutorial.v1', t = JSON.parse(localStorage.getItem(k) ?? 'null'); if (t) localStorage.setItem(k, JSON.stringify({ ...t, greg: { ...t.greg, welcome: true } })); localStorage.removeItem('open.spine.flag') })
  ok(await ev(() => JSON.parse(localStorage.getItem('open.tutorial.v1') ?? 'null')?.greg?.welcome === true), 'R. the returning keeper has met Greg (their tutorial save)')
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  ok(await poll(() => ev(() => !!document.querySelector('canvas')), 120000), 'R. the Ather page loads the keeper back (the world canvas)')
  ok(!(await ev(() => !!document.querySelector('[data-panel="birth"]'))), 'R. no birth gate (the save is theirs)')
  await sleep(15000)   // a wrong redirect fires the moment the birth gate is down
  ok(/\/shimmer\/open\/ather/.test(p.url()), `R. a bare reload keeps the returning keeper where they were (${p.url()})`)
  ok(await ev(() => localStorage.getItem('open.spine.v1')) === null, 'R. no spine written for the returning keeper')
  await shot('R-returning-stays.jpg')
  ok(errs.length === 0, `R. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await ctx.close()
}

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS })
try {
  if (only !== 'R') await newborn(br)
  if (only !== 'N') await returning(br)
} catch (e) { ok(false, `crashed: ${String((e as Error)?.stack ?? e).slice(0, 600)}`) } finally { await br.close() }
console.log(fails ? `M457 newborn route: ${fails} FAIL` : 'M457 newborn route: ALL PASS')
process.exit(fails ? 1 : 0)
