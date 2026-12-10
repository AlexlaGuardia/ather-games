// BETA M517 (Alex 12-09, M510 walk 1 #12): a FRESH newborn's right-side HUD chips (the clock, the 'Athernyx · 1672' chip, Marks,
// Deeds, the held gun's chip) each get ONE first-view tip ([data-hud="tip"], window.__hudTip): never during the creator or Veyra's
// opening (M432), one at a time, each once; after a reload none comes back for that keeper (open.hudTips.v1, per keeper).
// Desktop 1280x800, no owner key, never the Wilds. Waits that gate an assert count GAME time (scripts/lib/game-time.mts).
//   npx tsx scripts/m517-hud-tips-check.mts [--url https://ather.games] [--out docs/looks/m517-s1-2026-12-09]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m517-s4-2026-12-10')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']
const WANT = ['clock', 'where', 'marks', 'deeds']   // the gun chip's tip only if the newborn holds a gun

// a recorder from the first frame: every change of the shown tip, with the opening's phase and how many tip plates are drawn
const REC = `(() => { const w = window; w.__m517 = []; w.__m517max = 0
  const phase = () => { const st = w.__open && w.__open.state && w.__open.state(); if (st && st.step !== 'done') return 'open:' + st.step   // __open outlives the scene: 'done' = over
    const sp = w.__spine && w.__spine.state && w.__spine.state(); if (document.querySelector('[data-panel="birth"],[data-panel="birth-look"],[data-panel="birth-kit-gate"]')) return 'birth'
    return sp ? (sp.intro ? 'post' : 'pre') : 'none' }
  const tick = () => { const n = document.querySelectorAll('[data-hud="tip"]').length; if (n > w.__m517max) w.__m517max = n
    const el = document.querySelector('[data-hud="tip"]'), id = el ? el.getAttribute('data-tip-for') : null
    const last = w.__m517[w.__m517.length - 1]; if ((last ? last.id : null) !== id) w.__m517.push({ at: performance.now(), id, phase: phase(), text: el ? el.textContent : null, beat: w.__tutBeat && w.__tutBeat().on ? w.__tutBeat().beat : null })
    requestAnimationFrame(tick) }
  requestAnimationFrame(tick); setInterval(tick, 250) })()`

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS, protocolTimeout: 600000 })
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(REC)
  const clk = await installGameClock(p)
  const ev = (s: string) => p.evaluate(s) as Promise<any>
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(300) } return false }
  const recs = () => ev('window.__m517') as Promise<{ at: number; id: string | null; phase: string; text: string | null; beat: string | null }[]>

  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000); await sleep(800)
    await (await p.$('[data-creator-done]'))?.click()
    await passBirthKit(p)
  }
  const preHop = await recs()
  ok(preHop.every(r => r.id === null), `no tip on the Ather page / creator / kit (${JSON.stringify(preHop.filter(r => r.id))})`)
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `after creation the keeper is on the continent (${p.url()})`)
  ok(await poll(() => ev('!!(window.__open && window.__open.state())'), 240000), 'the opening runs (__open)')
  await p.mouse.click(640, 520)   // the Click to play card (M515): the first click on the game
  // M517 s3: the newborn is decided ONCE here, at continent mount, while the opening is due (act 1, Veyra not heard)
  ok(await poll(() => ev(`Object.keys(localStorage).some(k => k.includes('open.hudTips.v1') && /"newborn":true/.test(localStorage.getItem(k) || ''))`), 240000), 'decided a newborn at continent mount (open.hudTips.v1 newborn:true, owed every tip)')
  // the opening running: no tip over it (held by openingDue), for a stretch of GAME time
  const openWatch = await waitGameSeconds(clk, 8, { minRealS: 10, capRealS: 600 })
  ok(openWatch.ok && (await recs()).every(r => !r.id), `no tip while the opening is up (${openWatch.gameS.toFixed(0)} game s watched)`)
  ok(!!(await ev('window.__open && window.__open.state() && window.__open.state().step !== "done"')), 'the opening was still running through that watch')
  // M517 s3: SEED past the opening instead of playing it (the edesk runs ~0.08 game s/real s through it: s2 run 1209-214625 rc=124).
  // Exactly what the opening's end writes to the spine (heardIntro: intro true), set before any page script on the reload, so the
  // React state cannot write the old spine back. The opening's own asserts stay with m432-opening-check.
  await p.evaluateOnNewDocument(`(() => { try { for (const k of Object.keys(localStorage)) if (k.includes('open.spine.v1')) { const o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && o.act === 1 && !o.intro) { o.intro = true; localStorage.setItem(k, JSON.stringify(o)) } } } catch (e) {} })()`)
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  ok(await poll(() => ev(`!!document.querySelector('[data-hud="clock"]')`), 240000), 'seeded past the opening: reloaded, the HUD is up')
  await p.mouse.click(640, 520)
  const done = await waitFor(clk, async () => !!(await ev('window.__spine && window.__spine.state() && window.__spine.state().intro')), { gameS: 30, capRealS: 600, pollMs: 400 })
  ok(done.ok, `past the opening: Veyra heard (seeded) (${done.gameS.toFixed(0)} game s)`)
  ok(!(await ev('!!(window.__open && window.__open.state() && window.__open.state().step !== "done")')), 'the opening does not run again')
  const during = (await recs()).filter(r => r.id)
  ok(during.every(r => r.phase === 'post'), `no tip during the creator or the opening (${JSON.stringify(during.filter(r => r.phase !== 'post'))})`)

  // M517 s4 (Alex 12-10: tips AFTER the course-start guide; the guide hold kept): past the opening, the spine's trail to the start
  // line is up ('spine:course-start') and holds every tip, for a stretch of game time
  ok(await poll(() => ev(`!!(window.__tutBeat && window.__tutBeat().on && window.__tutBeat().beat === 'spine:course-start')`), 120000), 'the course-start guide is up past the opening (__tutBeat spine:course-start)')
  const csWatch = await waitGameSeconds(clk, 20, { minRealS: 15, capRealS: 600 })
  const csHeld = await ev('window.__hudTip || null') as { held: boolean } | null
  ok(csWatch.ok && (await recs()).every(r => !r.id) && !!csHeld?.held, `no tip under the course-start guide (${csWatch.gameS.toFixed(0)} game s watched, __hudTip ${JSON.stringify(csHeld)})`)
  // then SEED the guide's end the way a run ends it (spine.ts finishRun: runs 1, a slow time, the verdict owed at Veyra's desk): the
  // marker moves on to Veyra ('spine:veyra'), and the tips are free. The course run itself is m432's / the course checks' to play.
  await p.evaluateOnNewDocument(`(() => { try { for (const k of Object.keys(localStorage)) if (k.includes('open.spine.v1')) { const o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && o.act === 1 && o.intro && !o.runs && !o.verdict) { o.runs = 1; o.best = 75; o.last = 75; o.verdict = 'slow'; localStorage.setItem(k, JSON.stringify(o)) } } } catch (e) {} })()`)
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  ok(await poll(() => ev(`!!document.querySelector('[data-hud="clock"]')`), 240000), 'seeded one course run: reloaded, the HUD is up')
  await p.mouse.click(640, 520)
  const moved = await waitFor(clk, async () => !!(await ev(`(() => { const s = window.__spine && window.__spine.state && window.__spine.state(); const b = window.__tutBeat && window.__tutBeat(); return !!s && s.runs === 1 && s.verdict === 'slow' && (!b || !b.on || b.beat !== 'spine:course-start') })()`)), { gameS: 30, capRealS: 600, pollMs: 400 })
  ok(moved.ok, `the course-start guide has ended (one run seeded; guide now ${JSON.stringify(await ev('window.__tutBeat ? window.__tutBeat() : null'))})`)

  // the tips: one at a time, each once, in queue order; shot the first one up
  let shotDone = false
  let lastDiag = 0
  const allSeen = await waitFor(clk, async () => {
    if (await ev(`!!document.querySelector('[data-click-play]')`)) await p.mouse.click(640, 520)   // the Click to play card still up: the first click did not land
    if (Date.now() - lastDiag > 60000) { lastDiag = Date.now(); console.log(`  diag: ${JSON.stringify(await ev(`({ tip: window.__hudTip || null, card: !!document.querySelector('[data-click-play]'), played: sessionStorage.getItem('open.clickToPlay'), foot: window.__drive && window.__drive.foot ? window.__drive.foot().mode : null, open: window.__open && window.__open.state ? window.__open.state() : null, lock: !!document.pointerLockElement, tut: window.__tutBeat ? window.__tutBeat() : null, spine: window.__spine && window.__spine.state && window.__spine.state(), msgs: (document.querySelector('[data-hud="messages"]') || {}).textContent || null, panels: [...document.querySelectorAll('[data-panel]')].map(e => e.getAttribute('data-panel')), chips: [...document.querySelectorAll('[data-hud]')].map(e => e.getAttribute('data-hud')) })`))}`) }
    if (!shotDone && await ev(`!!document.querySelector('[data-hud="tip"]')`)) { shotDone = true; await p.screenshot({ path: `${out}/hud-tip-1280.jpg`, type: 'jpeg', quality: 88 }).catch(() => { shotDone = false }) }
    const seen = new Set((await recs()).filter(r => r.id).map(r => r.id))
    return WANT.every(w => seen.has(w)) && !(await ev(`!!document.querySelector('[data-hud="tip"]')`))
  }, { gameS: 240, capRealS: 900, pollMs: 300 })
  const r1 = (await recs()).filter(r => r.id)
  const order = r1.map(r => r.id)
  console.log(`  tips shown: ${JSON.stringify(r1.map(r => ({ id: r.id, phase: r.phase, text: r.text })))}`)
  ok(allSeen.ok, `every newborn chip got its tip (${order.join(',')}, ${allSeen.gameS.toFixed(0)} game s)`)
  ok(new Set(order).size === order.length, `each tip once (${order.join(',')})`)
  ok(order.filter(i => WANT.includes(i!)).join() === WANT.join(), `in queue order clock, where, marks, deeds (${order.join(',')})`)
  ok(await ev('window.__m517max') === 1, `never two tips at once (max plates ${await ev('window.__m517max')})`)
  ok(r1.every(r => r.phase === 'post'), 'every tip after the opening')
  ok(r1.length > 0 && r1.every(r => r.beat !== 'spine:course-start' && r.beat !== 'spine:course'), `every tip after the course-start guide (guide beats at each tip: ${JSON.stringify(r1.map(r => r.beat))})`)
  ok(shotDone, `shot of a tip at 1280 (${out}/hud-tip-1280.jpg)`)
  const saved = await ev(`Object.keys(localStorage).filter(k => k.includes('open.hudTips.v1')).map(k => localStorage.getItem(k))`) as string[]
  ok(saved.length === 1 && /"newborn":true/.test(saved[0]) && WANT.every(w => saved[0].includes(`"${w}"`)), `saved per keeper, a newborn (${JSON.stringify(saved)})`)

  // reload: none comes back for this keeper
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  ok(await poll(() => ev(`!!document.querySelector('[data-hud="clock"]')`), 240000), 'reloaded: the HUD is back')
  await p.mouse.click(640, 520)
  await waitGameSeconds(clk, 30, { minRealS: 20, capRealS: 600 })
  const r2 = (await recs()).filter(r => r.id)
  ok(r2.length === 0, `after reload: no tip again (${JSON.stringify(r2)})`)
  await p.screenshot({ path: `${out}/after-reload-1280.jpg`, type: 'jpeg', quality: 82 }).catch(() => {})
  ok(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ')})`)

  // M517 s2 (Alex 12-09: NEWBORNS ONLY): an EXISTING keeper, past the opening, who has no tips record yet (= every save made
  // before this deploy, Alex's live save included): this same keeper's whole save minus open.hudTips.v1, in a fresh browser.
  // They must see NO tip, with the HUD up and nothing holding it, and be saved as having seen them all (the migration).
  const dump = await ev(`JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => !k.includes('open.hudTips.v1')).map(k => [k, localStorage.getItem(k)])))`) as string
  const contUrl = p.url()
  const q: Page = await (await br.createBrowserContext()).newPage()
  await q.setViewport({ width: 1280, height: 800 })
  const errs2: string[] = []; q.on('pageerror', e => errs2.push(String(e).slice(0, 200)))
  await q.evaluateOnNewDocument('window.__name = (f) => f')
  await q.evaluateOnNewDocument(`(() => { try { if (location.origin === ${JSON.stringify(new URL(url).origin)} && !sessionStorage.getItem('m517seed')) { sessionStorage.setItem('m517seed', '1'); const o = JSON.parse(${JSON.stringify(dump)}); for (const k in o) localStorage.setItem(k, o[k]) } } catch (e) {} })()`)
  await q.evaluateOnNewDocument(REC)
  const clk2 = await installGameClock(q)
  const evq = (s: string) => q.evaluate(s) as Promise<any>
  await q.goto(contUrl, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(() => evq(`!!document.querySelector('[data-hud="clock"]')`), 240000), 'existing keeper: on the continent, the HUD is up')
  ok(!!(await evq('window.__spine && window.__spine.state() && window.__spine.state().intro')), 'existing keeper: past the opening (Veyra heard)')
  await q.mouse.click(640, 520)
  let freeMs = 0, lastT = 0
  const free = await waitFor(clk2, async () => {   // the HUD free (no hold) for a full tip cycle's worth of game time: a tip WOULD have shown by now
    if (await evq(`!!document.querySelector('[data-click-play]')`)) await q.mouse.click(640, 520)   // M517 s4: the Click to play card came up after the first click (s4 run: it held the HUD the whole leg)
    const h = await evq('window.__hudTip || null') as { held: boolean } | null, t = Date.now()
    if (h && !h.held && lastT) freeMs += t - lastT
    lastT = t
    return false
  }, { gameS: 45, capRealS: 600, pollMs: 400 })
  void free
  ok(freeMs > 5000, `existing keeper: the HUD sat unheld (tips free to show) for ${(freeMs / 1000).toFixed(1)} s real`)
  const rq = ((await evq('window.__m517')) as { id: string | null }[]).filter(r => r.id)
  ok(rq.length === 0 && (await evq('window.__m517max')) === 0, `existing keeper: NO tip (${JSON.stringify(rq)})`)
  const saved2 = await evq(`Object.keys(localStorage).filter(k => k.includes('open.hudTips.v1')).map(k => localStorage.getItem(k))`) as string[]
  ok(saved2.length === 1 && /"newborn":false/.test(saved2[0]) && WANT.every(w => saved2[0].includes(`"${w}"`)), `existing keeper: saved as all seen, not a newborn (${JSON.stringify(saved2)})`)
  await q.screenshot({ path: `${out}/existing-keeper-1280.jpg`, type: 'jpeg', quality: 82 }).catch(() => {})
  ok(errs2.length === 0, `existing keeper: no page errors (${errs2.slice(0, 3).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
