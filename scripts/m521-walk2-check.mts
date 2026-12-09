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
import { ACT2_QUEST_DRIVE } from '../src/app/shimmer/open/shared/act2-courser-lines'   // M522: act 2 = 'Drive to the yard.' (was M521's 'Go to the yard.')
import { T7_QUEST, T5_NARRATION, T6_PROMPT } from '../src/app/shimmer/open/shared/spine-yard-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m521-2026-12-09'); mkdirSync(out, { recursive: true })
const re = `${out}/reshoot`; mkdirSync(re, { recursive: true })   // the M521 reviewer's evidence frames (12-09, play-M516s1)
const s2dir = 'docs/looks/m521-s2-2026-12-09'; mkdirSync(s2dir, { recursive: true })   // M521 s2 (one yard box)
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
  // reshoot (a): the door + the counter in view, from 3 m out, then in reach, E, after
  await tp(station.at.x + sfx * 3, station.at.z + sfz * 3, syaw); await sleep(3000)
  await shot('reshoot/a1-door-in-view-opening.jpg')
  await tp(station.at.x + sfx * 1.6, station.at.z + sfz * 1.6, syaw); await sleep(2500)
  await shot('reshoot/a2-before-e-opening.jpg')
  { const n0 = await p.evaluate(() => (window as any).__open.state().step); await p.keyboard.press('KeyE'); await sleep(2500)
    const talk = await p.evaluate(() => !!document.querySelector('[data-talk-option],[data-talk-choices]'))
    ok(!talk, `reshoot (a): E 1.6 m from the door during the opening (${n0}): no talk`) }
  await shot('reshoot/a3-after-e-opening.jpg')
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
  ok(await poll(async () => (await objective() ?? '').includes(ACT2_QUEST_DRIVE), 15000), `(B) the quest line is up: "${await objective()}"`)
  const oB = await objective() ?? ''
  ok(/· \d+(\.\d)? km$|· \d+ m$/.test(oB.trim()) && !/here$/.test(oB.trim()), `(B) its distance reads km / m, not 'here' ("${oB}")`)
  await shot('b-act2-quest-yard.jpg')
  // reshoot (c): over 1 km from the yard the distance reads km (step 1.2 km out along whichever axis takes the keeper farther)
  { const f0 = await p.evaluate(() => { const f = (window as any).__drive.foot(); return { x: f.px, z: f.pz } }) as { x: number; z: number }
    const dist = () => objective().then(o => { const m = (o ?? '').match(/· (\d+(?:\.\d)?) (km|m)$/); return m ? (m[2] === 'km' ? +m[1] * 1000 : +m[1]) : null })
    const d0 = await dist(); let best: { o: string | null; d: number | null } = { o: null, d: null }
    for (const [dx, dz] of [[1200, 0], [-1200, 0], [0, 1200], [0, -1200]]) {
      await tp(f0.x + dx, f0.z + dz, 0); await sleep(3500)
      const d = await dist(); if (d !== null && (best.d === null || d > best.d)) best = { o: await objective(), d }
      if (d !== null && d > 1000) { await shot('reshoot/c-quest-km.jpg'); break }
    }
    ok(best.d !== null && best.d > 1000 && /· \d+(\.\d)? km$/.test((best.o ?? '').trim()), `reshoot (c): over 1 km out the quest reads km ("${best.o}", from ${d0} m)`)
    await tp(f0.x, f0.z, 0); await sleep(2500) }

  // ── (C) the yard: Kael's note, Esc ──
  await p.waitForFunction(() => !!(window as any).__spineYard && !!(window as any).__mailbox?.at(), { timeout: 60000 }).catch(() => {})
  const at = await p.evaluate(() => (window as any).__mailbox.at()) as { stand: { x: number; z: number; yaw: number } }
  const standAt = async (x: number, z: number, yaw: number, until: () => Promise<boolean>, ms = 90000) => { const t0 = Date.now()
    while (Date.now() - t0 < ms) { await tp(x, z, yaw, -0.3); if (await poll(until, 8000)) return true } return false }
  // M521 s2: sample the message line from before arrival (every DOM change + every frame): the most boxes up at once while T5
  // shows, and whether T6's prompt ever shared the screen with it (a slow box can outlive T5's 10 s between two reads)
  // (a string, not a function: tsx names inner arrows with __name, which the page has not got)
  await p.evaluate(`(() => { const t5 = ${JSON.stringify(T5_NARRATION)}, t6 = ${JSON.stringify(T6_PROMPT)}
    window.__yb = { maxT5: 0, t5: false, t6: false, both: false, t6Alone: false, all: [] }
    // a BOX = a plated line; the E prompt ('E · Mailbox', data-say=item) is bare text under the hotbar, not a box
    function look() { const all = [...document.querySelectorAll('[data-say]:not([data-say="item"])')].map(e => (e.textContent || '').trim()), y = window.__yb; y.now = all
      const h5 = all.some(x => x.includes(t5)), h6 = all.some(x => x.includes(t6))
      if (h5) { y.t5 = true; if (all.length > y.maxT5) { y.maxT5 = all.length; y.all = all } }
      if (h6) { y.t6 = true; if (h5) y.both = true; else if (all.length === 1) y.t6Alone = true } }
    new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true, characterData: true })
    function raf() { look(); requestAnimationFrame(raf) } raf() })()`)
  ok(await standAt(at.stand.x, at.stand.z, at.stand.yaw, async () => (await S())?.arrived === true), '(C) walking into the yard arrives')
  await p.screenshot({ path: `${s2dir}/yard-one-box-t5.jpg`, type: 'jpeg', quality: 82 }).catch(() => {})   // M521 s2: T5 up, keeper at the box
  // reshoot (e): the yard's T5 = ONE narrator box (signed text)
  await sleep(1200)
  { const n = await p.evaluate((t: string) => [...document.querySelectorAll('div,p,span')].filter(e => e.children.length === 0 && (e.textContent ?? '').includes(t)).length, T5_NARRATION.slice(0, 40))
    ok(n === 1, `reshoot (e): one narrator box carries the yard's T5 text (${n})`) }
  await shot('reshoot/e-yard-narrator.jpg')
  // M521 s2: ONE box while T5 shows: the keeper stands in reach of the mailbox, and T6's prompt waits for T5 to clear
  { const yb = () => p.evaluate(() => (window as any).__yb)
    const y0 = await yb(); ok(y0.t5 && y0.maxT5 === 1, `s2: one box on screen while T5 shows, the keeper at the mailbox (max ${y0.maxT5}: ${JSON.stringify(y0.all)})`)
    ok(await poll(async () => ((await yb()).now ?? []).some((x: string) => x.includes(T6_PROMPT)), 30000) || (await yb()).t6, `s2: T6 'Mailbox' prompt rises once T5 clears (keeper still at the box)`)
    await p.screenshot({ path: `${s2dir}/yard-one-box-t6-after.jpg`, type: 'jpeg', quality: 82 }).catch(() => {})
    const y1 = await yb(); ok(!y1.both && y1.t6Alone && y1.maxT5 === 1, `s2: T6 never shared the screen with T5, and showed alone (${JSON.stringify({ both: y1.both, alone: y1.t6Alone, maxT5: y1.maxT5 })})`) }
  ok(await standAt(at.stand.x, at.stand.z, at.stand.yaw, () => p.evaluate(() => (window as any).__mailbox.reach() === true), 30000), '(C) in reach of the box')
  await sleep(600); await p.keyboard.press('KeyE')
  ok(await poll(() => p.evaluate(() => document.querySelectorAll('[data-panel="mailbox"] [data-mail]').length === 2), 15000), '(C) E opens the mailbox: 2 entries (M522: rifle + note; the keys came at the Station)')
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
