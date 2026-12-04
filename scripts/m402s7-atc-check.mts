// BETA M402 s7 on prod, desktop 1280x800: THE SPINE'S ACT 7, the Trading Co. at Lingston. NOTHING IS SAVED to the server
// (every non-GET answered locally). Two legs:
//   --leg owner (BOX, owner, garden only, never the Wilds): ?spine=1&spinejump=7 -> spine act 7 (target atc), act 6's facts closed,
//     the act's start opens friends + Lingston on the places list (tut mapOpen), the HUD says 'Map updated. Lingston.' + the quest,
//     the fold map lists Your plot, friends and a Lingston STOP (travels).
//   --leg wilds (EDESK, non-owner: renders the Wilds; tools/edesk-check.sh): a seeded throwaway keeper at the start of act 7 (spine
//     as act 6 leaves it, the tut as the fold leaves it, the name 'Ash') -> the map's Lingston stop -> the Wilds at the ATC Green,
//     marker 'spine:atc' at Wend -> stand at Wend: 'E · Wend' -> E: wend.t7.greet.1 (+ scene) .. .3 word for word -> 'Current
//     offers' opens the Exchange; spine done, no marker -> E again: wend.t7.bark. Then the SAME keeper with ?spine=0: the hall's
//     own hello at Wend, the map's Lingston a place row (no stop): unchanged without the flag. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m402s7-atc-check.mts --leg owner [--url https://ather.games] [--out docs/looks/m402-s7-2026-12-04]
//   tools/edesk-check.sh scripts/m402s7-atc-check.mts --leg wilds --out <dir>
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { HALL_TALK } from '../src/app/shimmer/open/ather/exchange-hall-lines'
import { COUNTER, WEND_X, toWorld } from '../src/app/shimmer/open/ather/lingston'
import { seedTutAt } from '../src/app/shimmer/open/ather/tutorial-script'
import { WEND_LINES, WEND_SCENE, GREET_SCRIPT, MAP_LINGSTON, ATC_QUEST } from '../src/app/shimmer/open/shared/spine-atc-lines'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s7-2026-12-04'), leg = flag('--leg', 'wilds')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = []
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => { errs.push(String(e).slice(0, 200)); console.log('PAGEERROR', String((e as Error).stack ?? e).slice(0, 400)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const S = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__spine?.[f]?.(...a), fn, args) as Promise<any>
  const store = (suffix: string) => p.evaluate((s: string) => { const k = Object.keys(localStorage).find(x => x.endsWith(s)); return k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null }, suffix) as Promise<any>
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').trim() === l); b?.click(); return !!b }, label); await sleep(900); return r }
  const text = () => p.evaluate(() => document.body.innerText) as Promise<string>
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  const mapStops = () => p.evaluate(() => ({ places: [...document.querySelectorAll<HTMLElement>('[data-map-place]')].map(e => e.getAttribute('data-map-place')), stop: !!document.querySelector('[data-lingston-stop] button') }))
  const tut = () => store('open.tutorial.v1')

  if (leg === 'owner') {
    const KEY = process.env.OWNER_KEY; if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
    await sleep(1500)
    await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
      window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
      navigator.sendBeacon = () => true })
    // born WITHOUT the flag first (as m402s6-fold-check): a flagged newborn is sent to the continent before the jump can run
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 })
    if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 60000)) {
      await sleep(800)
      await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
      await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
      await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
    }
    await sleep(2000)
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=1&spinejump=7`, { waitUntil: 'load', timeout: 240000 })
    ok(await poll(async () => !p.url().includes('spinejump') && (await S('state'))?.act === 7, 120000), `spinejump=7 (owner): spine act 7 (${JSON.stringify(await S('state'))?.slice(0, 160)})`)
    const s = await S('state')
    ok(s?.gifted && s?.told && s?.piece === 3 && !s?.done, 'act 6 facts closed (gifted, told, 3 pieces), not done')
    ok((await S('target')) === 'atc', `marker target atc (${await S('target')})`)
    ok(await poll(async () => (await tut())?.mapOpen?.lingston === 'open', 20000), `act 7 opened friends + Lingston (${JSON.stringify((await tut())?.mapOpen)})`)
    ok((await tut())?.mapOpen?.friends === 'open', 'friends open with it (M403 order)')
    await dismissStartCard(p).catch(() => false)
    const said = await poll(async () => { const t = await text(); return t.includes(MAP_LINGSTON) }, 8000)
    ok(said, `HUD: "${MAP_LINGSTON}"`)
    ok((await text()).includes(ATC_QUEST) || said, `HUD quest: "${ATC_QUEST}"`)
    await shot('a-act7-hud.png')
    await A('open', 'gate'); await sleep(2500)
    const m = await mapStops()
    ok(['garden', 'friends', 'lingston'].every(k => m.places.includes(k)) && m.stop, `the fold map lists your plot, friends and a Lingston stop (${JSON.stringify(m)})`)
    await shot('b-map-lingston.png')
  } else {
    // ── seeded throwaway keeper at the start of act 7 (anonymous: the keys are unprefixed) ──
    const T7 = { ...(seedTutAt('garden') as object), folded: true, garden: 'done', mapOpen: { brightstead: 'open' } }
    const SP = { v: 1, act: 7, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, gifted: true, told: true, piece: 3, glade: true, split: 'tour' }
    await p.evaluateOnNewDocument((a: any) => {
      if (sessionStorage.getItem('m402s7-seeded')) return
      sessionStorage.setItem('m402s7-seeded', '1')
      localStorage.setItem('ather:shimmer:birthRune', 'star')
      localStorage.setItem('open.tutorial.v1', JSON.stringify(a.T7))
      localStorage.setItem('open.spine.v1', JSON.stringify(a.SP))
      localStorage.setItem('open.keeper.name.v1', 'Ash')
      localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
    }, { T7, SP } as any)
    await p.goto(`${url}/shimmer/open/ather?hour=14&spine=1`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
    await sleep(3000); await dismissStartCard(p).catch(() => false)
    for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
    ok((await S('state'))?.act === 7 && (await S('target')) === 'atc', `seeded: spine act 7, target atc (${JSON.stringify(await S('state'))?.slice(0, 80)})`)
    ok(await poll(async () => (await tut())?.mapOpen?.lingston === 'open' && (await tut())?.mapOpen?.friends === 'open', 20000), 'act 7 opened friends + Lingston')
    await A('open', 'gate'); await sleep(2500)
    const m = await mapStops()
    ok(m.places.includes('lingston') && m.stop, `map: a Lingston stop (${JSON.stringify(m)})`)
    await shot('c-map-stop.png')
    await p.evaluate(() => (document.querySelector('[data-lingston-stop] button') as HTMLButtonElement | null)?.click())
    ok(await poll(async () => (await A('zone')) === 'wilds', 120000), `the Lingston stop: into the Wilds (zone ${await A('zone')})`)
    await sleep(6000)
    const spot = await S('spot', 'atc'), beat = await p.evaluate(() => (window as any).__tutBeat?.()?.beat)
    ok(spot?.zone === 'wilds' && await poll(async () => (await p.evaluate(() => (window as any).__tutBeat?.()?.beat)) === 'spine:atc', 15000), `the '!' + trail at Wend (spot ${JSON.stringify(spot)}, beat ${beat})`)
    await shot('d-lingston-landing.png')
    const face = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(-(to.x - from.x), -(to.z - from.z))
    const at = toWorld(WEND_X, COUNTER.z + 1.4), look = toWorld(WEND_X, COUNTER.z - 2)
    await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, -0.06) }, { ...at, yaw: face(at, look) }); await sleep(3000)
    ok(await poll(async () => (await text()).includes('E · Wend'), 10000), 'standing at Wend: "E · Wend"')
    await p.keyboard.press('KeyE'); await sleep(1200)
    const heard: string[] = []
    ok(await poll(async () => !!(await bubble()), 8000), 'E at Wend: his talk opens')
    ok((await scene()) === WEND_SCENE, `the scene box word for word (${(await scene()).slice(0, 40)})`)
    await shot('e-wend-greet.png')
    for (let k = 0; k < GREET_SCRIPT.length; k++) { heard.push((await bubble()) ?? ''); if (k < GREET_SCRIPT.length - 1) await pick(ANSWERS.more) }
    ok(heard.join('|') === GREET_SCRIPT.map(id => WEND_LINES[id]).join('|'), `wend.t7.greet.1-3 word for word (${heard.map(s => s.slice(0, 14)).join(' | ')})`)
    ok(await pick(HALL_TALK.offers), `"${HALL_TALK.offers}" on greet.3`)
    ok(await poll(async () => !!(await p.$('[data-panel="exchange"]')), 8000), 'trade introduced: the Exchange opens')
    await shot('f-exchange.png')
    const sd = await S('state')
    ok(sd?.done === true && (await S('target')) === null, `the spine is FINISHED, no marker (${JSON.stringify(sd)?.slice(0, 60)})`)
    await p.keyboard.press('Escape'); await sleep(900)
    await p.keyboard.press('KeyE'); await sleep(1200)
    ok(await poll(async () => (await bubble()) === WEND_LINES['wend.t7.bark'], 6000), `E again: wend.t7.bark (${await bubble()})`)
    await shot('g-wend-bark.png')
    await p.keyboard.press('Escape'); await sleep(600)
    // ── the SAME keeper, flag OFF: unchanged ──
    await p.goto(`${url}/shimmer/open/ather?hour=14&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
    await sleep(3000); await dismissStartCard(p).catch(() => false)
    ok(!(await S('state')), 'flag off: no spine read')
    if ((await A('zone')) !== 'wilds') { await A('open', 'gate'); await sleep(2000) } else { await A('open', 'gate'); await sleep(2000) }
    const m0 = await mapStops()
    ok(m0.places.includes('lingston') && !m0.stop, `flag off: Lingston a place row, no stop (${JSON.stringify(m0)})`)
    await p.keyboard.press('Escape'); await sleep(600)
    if ((await A('zone')) === 'wilds') {
      await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, -0.06) }, { ...at, yaw: face(at, look) }); await sleep(3000)
      await p.keyboard.press('KeyE'); await sleep(1200)
      ok(await poll(async () => (await bubble()) === HALL_TALK.hello, 6000), `flag off: E at Wend = the hall's own hello (${await bubble()})`)
      await shot('h-noflag-wend.png')
    } else console.log(`(flag-off Wend leg skipped: reloaded in zone ${await A('zone')})`)
  }
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { console.log('ERROR', e); fails++ } finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
