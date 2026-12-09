// BETA M521 (play, 12-09): the M510 walk-2 fixes on prod, a fresh anonymous keeper (no owner key: runs on the EliteDesk).
//   (A) the opening: E at the Station's front door while it runs opens NO talk (it held the look / X / O cards under Veyra's talk)
//   (B) act 2 before the yard (the save as ?spinejump=2 writes it, spineAt(2)): the quest line is up (was blank) and its distance
//       reads km / m, not '· here'
//   (C) the yard: Take all opens Kael's note; its first line sits clear of the title plaque; Esc closes the note (read) and does
//       NOT open Options under it
//   npx tsx scripts/m521-walk2-check.mts [--url https://ather.games] [--out docs/looks/m521-2026-12-09]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { spineAt } from '../src/app/shimmer/open/shared/spine'
import { ACT2_QUEST_YARD } from '../src/app/shimmer/open/shared/act2-quest-lines'
import { T7_QUEST } from '../src/app/shimmer/open/shared/spine-yard-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m521-2026-12-09'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
const sfx = Math.cos(station.b.yaw), sfz = Math.sin(station.b.yaw), syaw = Math.atan2(sfx, sfz)
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const tp = (x: number, z: number, yaw = 0, dy?: number) => p.evaluate((a: number, b: number, c: number, d: number | null) => d === null ? (window as any).__drive.footTp(a, b, c) : (window as any).__drive.footTp(a, b, c, d), x, z, yaw, dy ?? null)
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}`, type: 'jpeg', quality: 82 }) } catch { /* slow frame */ } }
  const objective = () => p.evaluate(() => document.querySelector('[data-hud="objective"]')?.textContent ?? null) as Promise<string | null>
  const optionsUp = () => p.evaluate(() => !!document.querySelector('[data-panel="options"]'))

  // ── (A) E at the Station door during the opening ──
  ok(await poll(() => p.evaluate(() => !!(window as any).__open?.state()), 240000), '(A) the opening runs (__open)')
  await poll(async () => (await p.evaluate(() => (window as any).__open.state().step)) !== 'open-1', 60000)   // she is placed + the first line is up
  const stepA = await p.evaluate(() => (window as any).__open.state().step)
  await tp(station.at.x + sfx * 0.8, station.at.z + sfz * 0.8, syaw); await sleep(2500)
  const reachA = await p.evaluate(() => (window as any).__market?.reach?.() ?? null)
  await shot('a-door-during-opening.jpg')
  await p.keyboard.press('KeyE'); await sleep(2500)
  const talkA = await p.evaluate(() => !!document.querySelector('[data-talk-option],[data-talk-choices]'))
  const sA = await S(), stA = await p.evaluate(() => (window as any).__open?.state()?.step ?? null)
  ok(!talkA && sA?.intro === false && !!stA && stA !== 'done', `(A) E at the door during the opening (step ${stepA} -> ${stA}): no talk opened, intro not heard (reach ${reachA})`)
  ok(reachA !== 'front:station', `(A) no door prompt during the opening (reach ${reachA})`)
  await shot('a-after-e.jpg')

  /** write the spine save (the keeper's own key) and reload the continent */
  const writeAndReload = async (spine: unknown) => {
    const k = await p.evaluate((sp: string) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) { localStorage.setItem(k, sp); return k } } return null }, JSON.stringify(spine))
    await p.evaluate(() => sessionStorage.removeItem('open.spine.wheel'))
    await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
    await sleep(4000)
    return k
  }
  // ── (B) act 2, before the yard: the quest line ──
  ok(!!(await writeAndReload(spineAt(2))), '(B) the spine save key found + written (spineAt(2))')
  const sB = await S()
  ok(sB?.act === 2 && !sB.arrived && (await p.evaluate(() => (window as any).__spine.target())) === 'yard', `(B) act 2, not at the yard, marker on the yard (${JSON.stringify({ act: sB?.act, arrived: sB?.arrived })})`)
  ok(await poll(async () => (await objective() ?? '').includes(ACT2_QUEST_YARD), 15000), `(B) the quest line is up: "${await objective()}"`)
  const oB = await objective() ?? ''
  ok(/· \d+(\.\d)? km$|· \d+ m$/.test(oB.trim()) && !/here$/.test(oB.trim()), `(B) its distance reads km / m, not 'here' ("${oB}")`)
  await shot('b-act2-quest-yard.jpg')

  // ── (C) the yard: Kael's note, Esc ──
  await p.waitForFunction(() => !!(window as any).__spineYard && !!(window as any).__mailbox?.at(), { timeout: 60000 }).catch(() => {})
  const at = await p.evaluate(() => (window as any).__mailbox.at()) as { stand: { x: number; z: number; yaw: number } }
  const standAt = async (x: number, z: number, yaw: number, until: () => Promise<boolean>, ms = 90000) => { const t0 = Date.now()
    while (Date.now() - t0 < ms) { await tp(x, z, yaw, -0.3); if (await poll(until, 8000)) return true } return false }
  ok(await standAt(at.stand.x, at.stand.z, at.stand.yaw, async () => (await S())?.arrived === true), '(C) walking into the yard arrives')
  ok(await standAt(at.stand.x, at.stand.z, at.stand.yaw, () => p.evaluate(() => (window as any).__mailbox.reach() === true), 30000), '(C) in reach of the box')
  await sleep(600); await p.keyboard.press('KeyE')
  ok(await poll(() => p.evaluate(() => document.querySelectorAll('[data-panel="mailbox"] [data-mail]').length === 3), 15000), '(C) E opens the mailbox')
  await p.click('[data-mail-take-all] button').catch(() => {})
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="kael-note"]')), 15000), '(C) Take all: the note opens')
  await sleep(1200)
  const clip = await p.evaluate(() => {
    const panel = document.querySelector('[data-panel="kael-note"]')!
    const plaque = [...panel.querySelectorAll('div')].find(d => d.className.includes('-top-4') || d.hasAttribute('data-kit-plaque')) as HTMLElement | undefined
    const first = panel.querySelector('p') as HTMLElement | null
    return { plaqueBottom: plaque?.getBoundingClientRect().bottom ?? null, firstTop: first?.getBoundingClientRect().top ?? null, text: first?.innerText ?? null }
  })
  ok(clip.plaqueBottom !== null && clip.firstTop !== null && clip.firstTop >= clip.plaqueBottom, `(C) the note's top line sits clear of the title plaque (${JSON.stringify(clip)})`)
  await shot('c-kael-note.jpg')
  await p.keyboard.press('Escape')
  ok(await poll(async () => (await S())?.noteRead === true && !(await p.evaluate(() => !!document.querySelector('[data-panel="kael-note"]'))), 8000), '(C) Esc closes the note (read)')
  await sleep(900)
  ok(!(await optionsUp()), '(C) ...and does NOT open Options under it')
  ok(await poll(async () => (await objective() ?? '').includes(T7_QUEST), 8000), `(C) the quest moves on: "${await objective()}"`)
  await shot('c-after-esc.jpg')
  // a control: with nothing open, Esc still opens Options (the rule is not 'Esc never opens it')
  await sleep(1500); await p.keyboard.press('Escape')
  ok(await poll(optionsUp, 5000), '(C) control: with nothing open, Esc opens Options')
  await shot('c-control-options.jpg')
  await p.keyboard.press('Escape')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `crashed: ${String((e as Error)?.stack ?? e).slice(0, 600)}`) } finally { await br.close() }
console.log(fails ? `M521 walk-2: ${fails} FAIL` : 'M521 walk-2: ALL PASS')
process.exit(fails ? 1 : 0)
