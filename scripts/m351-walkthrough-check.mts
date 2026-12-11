// BETA M351 s1: the guided walkthrough's first block (W1-W5, ather/walkthrough.ts), on the live Ather page at 1280x800, a fresh
// keyless newborn (tutorial save seeded at Greg's Wilds ask, walkthrough.ts' beat sheet docs/tutorial/m351-walkthrough-beats.md):
//   Greg's send (wilds.4) closes -> the 'Press I' card; W / M / E / J / a click do nothing (no move, no panel, still W1) ->
//   I opens the pack on the Bag (still locked: I again does nothing) -> Morel W2 exact -> the Journal tab glows (a click on another
//   tab does nothing) -> its click opens the Journal (exactly one open line) -> Morel W4 exact, the line glows -> E -> Morel W5 exact
//   -> the click on the quest line unlocks: pack shut, block saved done, the director on Bonn by a TRAIL with its '!'.
//   Leg 2 (Alex 12-01 KEEP THE LOCK, MEANING MOVED from 'Esc ends it'): Esc at W1 and W2 is swallowed (same step, pack stays); the
//   asked keys / clicks finish it (saved done, unlocked, on to Bonn).
// s3: leg 4 opens with the SAFETY leg: the big one's fight is on, W11 is owed, no lock until the fight is over (then W11 shows).
// s2: leg 3 W6 (Bonn's pruner dial), leg 4 the Wilds (W9/W10 map, W11 draw, W12 dry clip as far as headless drives it); W1 shows
// no 'Click to play' overlay; the lit Journal tab is full strength.
// Lines = lark batch 12-01d MAIN (athernyx 8bb05b3), literals HERE so prod is read against canon, not against the build.
//   npx tsx scripts/m351-walkthrough-check.mts [--url https://ather.games] [--out docs/looks/m351-2026-12-01]
import puppeteer, { type Page } from 'puppeteer-core'
import { veilDown, gladeAtVeil } from './lib/veil.mts'   // gladeAt = a full arrival (veil <= 6 s, keys ignored): wait it out, never a fixed settle
import { completeWalk } from './lib/walk.mts'   // M351 s3: past a walkthrough block with its own keys (the lock holds Esc)
import { mkdirSync } from 'node:fs'
import { seedTutAt } from '../src/app/shimmer/open/ather/tutorial-script'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { gladeNewbornSpot, GLADE_TILE } from '../src/app/shimmer/open/ather/glade-cluster'
import { SPOT_KEY } from '../src/app/shimmer/open/ather/last-spot'
import { gateToWilds } from './lib/glade-gate.mts'
import { pickTarget } from '../src/app/shimmer/open/ather/first-settlement'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m351-2026-12-01')
mkdirSync(out, { recursive: true })
// the exact canon text; walkthrough.test.ts reads the canon file and holds WALK_LINES (these, with the default keys) to it
const CANON = {
  W1: 'Press "I" to open your pack',   // lark 12-01d cards redone (athernyx 8b1cc15): key in quotes + what it does (default binds)
  W2: 'Your pack keeps what you pick up, and what you find out along the way.',
  W4: 'This is where you keep track of what you are doing.',
  W5: 'Follow a quest and a trail lights the way. Try the one that is here.',
  W6: 'Click the glowing dial and you will see what your pruner is for.',
  W9: 'Press "M" to open your map',
  W10: 'See that on your map? Hollow ground. It creeps if nobody pushes it back.',
  W11card: 'Press "R" to draw your gun',   // canon 'Press "{key}" to draw your gun' with the default binding
  W11: 'R draws your gun, and the number beside it counts your rounds.',
  Fcard: 'Hold "F" for your mana skin',
  F: 'F raises your mana skin while you hold it, and it takes the hits before you do.',   // lark bd0500a Morel MAIN, {key} = F by default
  W12card: 'Press "E" to reload', W12: 'Empty. Reload when you can.',
}
const overlay = (p: Page) => J(p, `/Click to (play|resume)/.test(document.body.innerText)`)
const L = (id: string) => GLADE_LINES[id]?.text ?? `<${id}>`
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = [], errs: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const poll = async (f: () => Promise<unknown>, ms = 20000) => { for (let t = 0; t < ms; t += 250) { if (await f().catch(() => false)) return true; await sleep(250) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })

async function open(seedAt: string) {
  const ctx = await br.createBrowserContext(), p: Page = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  // s3: the frame loop must run (the fight pause / resume, a champion that hits): a page in its own context is not focused, and headless
  // throttles its rAF to ~0 (edesk 144054: the sim stepped only on screenshots). Same as m348's checks.
  { const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {}) }
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // the keeper wakes in the Glade: a saved spot on GLADE_TILE at the newborn spot (last-spot.ts, M67 s1a), as a newborn left off there
  const nb = gladeNewbornSpot(), spot = JSON.stringify({ v: 1, zone: 'wilds', tile: GLADE_TILE, x: nb.x, z: nb.z, yaw: nb.yaw, at: Date.now() })
  await p.evaluateOnNewDocument((tut: string, sk: string, sp: string) => {
    if (sessionStorage.getItem('m351')) return; sessionStorage.setItem('m351', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', tut); localStorage.setItem(sk, sp)
  }, JSON.stringify(seedTutAt(seedAt)), SPOT_KEY, spot)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__chain, { timeout: 240000 }); await sleep(3000)
  return p
}
const J = (p: Page, f: string) => p.evaluate(f) as Promise<any>
const walk = (p: Page) => J(p, `(window.__walk?.() ?? {}).step ?? null`)
// M510 walk 7: the M515 'Click to play' card (a fresh keeper's first unlocked screen, data-panel=click-to-play since M515 s3) is not a panel
// the walkthrough opened; its own asserts (W1 / W6 'no Click to play under the lock') read it directly
const panel = (p: Page) => J(p, `(() => { const e = document.querySelector('[data-panel]:not([data-panel="click-to-play"])'); return e ? e.getAttribute('data-panel') : null })()`)
const line = (p: Page) => J(p, `document.querySelector('[data-walk-line]')?.textContent ?? null`)
// M552 N6: the card draws its key as a cap (no quote marks); re-quote the cap to compare the signed words
const card = (p: Page) => J(p, `((e) => { if (!e) return null; const c = e.cloneNode(true); c.querySelectorAll('kbd[data-cap]').forEach(k => { k.textContent = '"' + k.textContent + '"' }); return c.textContent.trim() })(document.querySelector('[data-walk-card]'))   /* walk 7: walk-layer.tsx renders 3 stray JSX spaces after the card's span */`)
const pos = (p: Page) => J(p, `(() => { const s = window.__ather.state(); return { x: s.px, z: s.pz } })()`)
const tut = (p: Page) => J(p, `JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith('open.tutorial.v1'))) ?? 'null')`)
const tb = (p: Page) => J(p, `window.__tutBeat?.() ?? null`)
const opts = (p: Page) => J(p, `[...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').trim())`) as Promise<string[]>
const talkLine = (p: Page) => J(p, `(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return ''; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) })()`) as Promise<string>
async function talk(p: Page, want: string[], max = 20) {
  const ls: string[] = []
  for (let i = 0; i < max && (await opts(p)).length; i++) {
    await poll(async () => !!(await talkLine(p)), 4000); ls.push(await talkLine(p))
    const o = await opts(p), w = want.find(x => o.some(y => y.includes(x)))
    await p.evaluate((l: string | null) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => !l || (e.textContent ?? '').includes(l)); b?.click() }, w ?? null); await sleep(700)
  }
  return ls
}
const shot = (p: Page, n: string) => p.screenshot({ path: `${out}/${n}.png` as `${string}.png` })
const clickSel = async (p: Page, sel: string) => { const h = await p.$(sel); if (!h) return false; await h.click(); await sleep(500); return true }

// ── leg 1: Greg's send -> W1..W5 ──
{
  const p = await open('wilds-ask')
  ok(await J(p, `window.__ather.zone?.()`) === 'glade', `a fresh newborn in the Glade (${await J(p, `window.__ather.zone?.()`)})`)
  await J(p, `window.__ather.open('greg')`); await poll(async () => (await opts(p)).length > 0, 10000)
  const cC = L('greg.b1.choice.c')
  await talk(p, [cC, ANSWERS.more], 2)
  await poll(() => J(p, `!!document.querySelector('[data-cutscene]')`), 8000)
  await p.waitForFunction(() => !document.querySelector('[data-cutscene]'), { timeout: 40000 }).catch(() => null)
  await poll(async () => (await opts(p)).length > 0, 8000)
  const ls = await talk(p, [ANSWERS.more, ANSWERS.bye])
  ok(ls[ls.length - 1] === L('greg.b1.wilds.4'), `Greg's send line was the last read (wilds.4: "${(ls[ls.length - 1] ?? '').slice(0, 50)}")`)
  ok(await poll(async () => (await walk(p)) === 'W1', 8000), `W1: the walkthrough starts once his talk closes (${await walk(p)}, beat ${(await tb(p))?.beat})`)
  ok(await card(p) === CANON.W1, `W1: the card reads "${await card(p)}"`)
  ok(!(await overlay(p)), "W1 (s2 polish): no 'Click to play' overlay under the lock")
  await shot(p, 'w1-press-i')
  // nothing else registers: a bubble-phase recorder on window stands where the page's own key handlers (walker, page, pack) listen
  await J(p, `(() => { window.__keysSeen = []; window.addEventListener('keydown', e => window.__keysSeen.push(e.code)) })()`)
  const seen = () => J(p, `window.__keysSeen.splice(0)`) as Promise<string[]>
  const p0 = await pos(p)
  await p.keyboard.down('KeyW'); await sleep(900); await p.keyboard.up('KeyW')
  for (const k of ['KeyM', 'KeyE', 'KeyJ', 'KeyU', 'KeyP', 'KeyO']) { await p.keyboard.press(k as any); await sleep(300) }
  await p.mouse.click(640, 300); await sleep(500)
  const p1 = await pos(p)
  const s1 = await seen()
  ok(s1.length === 0, `W1: W / M / E / J / U / P / O never reached the page's key handlers (${JSON.stringify(s1)}; moved ${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(3)} m)`)
  ok(await panel(p) === null && !(await J(p, `!!document.pointerLockElement`)), `W1: M / E / J / U / P / O / a click opened nothing (panel ${await panel(p)})`)
  ok(await walk(p) === 'W1' && await card(p) === CANON.W1, 'W1: still on the card')
  // I
  await p.keyboard.press('KeyI'); await sleep(800)
  ok(await panel(p) === 'pack-bag', `W2: I opened the pack on the Bag (${await panel(p)})`)
  ok(await walk(p) === 'W2' && await line(p) === CANON.W2 && await J(p, `document.querySelector('[data-walk-speaker]')?.textContent`) === 'Morel', `W2: Morel "${await line(p)}"`)
  await shot(p, 'w2-pack-morel')
  await p.keyboard.press('KeyI'); await sleep(500); await p.keyboard.press('KeyD'); await sleep(300)
  ok(await panel(p) === 'pack-bag' && await walk(p) === 'W2', `W2: I again / D do nothing, the pack stays (${await panel(p)})`)
  await clickSel(p, '[data-walk-advance]')
  ok(await walk(p) === 'W3', `W3: a click on Morel's line goes on (${await walk(p)})`)
  ok(await poll(() => J(p, `!!document.querySelector('[data-pack-tab="journal"][data-walk-glow]') && document.querySelectorAll('[data-walk-glow]').length === 1`), 3000), 'W3: the Journal tab glows, nothing else')
  await sleep(700)   // the tab's own transition-all (opacity / size) settles first
  const jt = await J(p, `(() => { const e = document.querySelector('[data-pack-tab="journal"]'); const c = getComputedStyle(e); return { op: c.opacity, w: e.getBoundingClientRect().width } })()`)
  ok(jt.op === '1' && jt.w >= 34, `W3 (s2 polish): the lit Journal tab is full strength and bigger (opacity ${jt.op}, ${jt.w.toFixed(0)} px)`)
  await shot(p, 'w3-journal-glow')
  await clickSel(p, '[data-pack-tab="character"]'); await p.keyboard.press('KeyE'); await sleep(300)
  ok(await panel(p) === 'pack-bag' && await walk(p) === 'W3', `W3: the Character tab / E do nothing (${await panel(p)})`)
  await clickSel(p, '[data-pack-tab="journal"]')
  ok(await panel(p) === 'pack-journal', `W4: the tab click opened the Journal (${await panel(p)})`)
  const jr = await J(p, `(() => { const j = window.__journal?.(); return j ? j.entries.filter(e => !e.struck).map(e => e.id) : null })()`)
  ok(Array.isArray(jr) && jr.length === 1 && jr[0] === 'first-steps', `W4: the Journal holds exactly one open line (${JSON.stringify(jr)})`)
  ok(await walk(p) === 'W4' && await line(p) === CANON.W4, `W4: Morel "${await line(p)}"`)
  ok(await J(p, `!!document.querySelector('[data-entry="first-steps"][data-walk-glow]')`), 'W4: the quest line glows')
  await shot(p, 'w4-journal-morel')
  await p.keyboard.press('KeyE'); await sleep(500)
  ok(await walk(p) === 'W5' && await line(p) === CANON.W5, `W5: Morel "${await line(p)}"`)
  await shot(p, 'w5-follow')
  await clickSel(p, '[data-entry="first-steps"] button'); await sleep(1200)
  ok(await walk(p) === null && !(await J(p, `!!document.querySelector('[data-walk]')`)) && await panel(p) === null, `unlock: the lock is gone and the pack shut (panel ${await panel(p)})`)
  ok((await tut(p))?.walk?.pack === 'done', 'unlock: the block is saved done')
  ok(await poll(async () => { const b = await tb(p); return b?.beat === 'bonn' && b.kind === 'trail' && b.guides.includes('trail') && b.guides.includes('bang') }, 8000), `W5: the director leads to Bonn by a trail with its '!' (${JSON.stringify(await tb(p))})`)
  await seen(); const p2 = await pos(p); await p.keyboard.down('KeyW'); await sleep(900); await p.keyboard.up('KeyW'); const p3 = await pos(p)
  const s3 = await seen()
  ok(s3.includes('KeyW'), `unlocked: W reaches the page again (${JSON.stringify(s3)}; moved ${Math.hypot(p3.x - p2.x, p3.z - p2.z).toFixed(2)} m, headless)`)
  await J(p, `window.__ather.look?.(window.__ather.state().yaw, -0.25)`); await sleep(800)
  await shot(p, 'w5-trail')
  await p.close()
}
// ── leg 2: the lock holds Esc (Alex 12-01) ──
{
  const p = await open('walk')
  ok(await poll(async () => (await walk(p)) === 'W1', 10000), `Esc leg: a keeper at the block sees W1 (${await walk(p)})`)
  await p.keyboard.press('Escape'); await sleep(800)
  ok(await walk(p) === 'W1' && (await tut(p))?.walk?.pack !== 'done', `Esc at W1 is swallowed: still W1, not saved done (${await walk(p)})`)
  await p.keyboard.press('KeyI'); await sleep(800)
  ok(await walk(p) === 'W2', 'Esc leg: W2')
  await p.keyboard.press('Escape'); await sleep(1000)
  ok(await walk(p) === 'W2' && await panel(p) === 'pack-bag', `Esc at W2 is swallowed: still W2, the pack stays open (${await walk(p)}, ${await panel(p)})`)
  const drove = await completeWalk(p)
  ok(await walk(p) === null && await panel(p) === null && (await tut(p))?.walk?.pack === 'done', `the asked keys / clicks finish it: unlocked, pack shut, saved done (${drove.join(' ')}; panel ${await panel(p)})`)
  ok(await poll(async () => (await tb(p))?.beat === 'bonn', 5000), 'Esc leg: on to Bonn')
  await p.close()
}

// ── leg 3 (s2): W6, Bonn's pruner dial ──
{
  const p = await open('dial')
  ok(await poll(async () => (await walk(p)) === 'W6', 12000), `W6: with Bonn's pruner in its socket the dial block is up (${await walk(p)}, beat ${(await tb(p))?.beat})`)
  ok(await line(p) === CANON.W6 && await J(p, `document.querySelector('[data-walk-speaker]')?.textContent`) === 'Bonn', `W6: Bonn "${await line(p)}"`)
  ok(await J(p, `!!document.querySelector('[data-dial-btn="forestry"][data-walk-glow]')`), 'W6: the pruner\'s dial glows')
  ok(!(await J(p, `!!document.querySelector('[data-tool-beat]')`)), 'W6: M194\'s prompt line steps aside (Bonn says it)')
  ok(!(await overlay(p)), "W6: no 'Click to play' under the lock")
  await shot(p, 'w6-dial-bonn')
  for (const k of ['KeyE', 'KeyI', 'KeyU', 'KeyM']) { await p.keyboard.press(k as any); await sleep(250) }
  await p.mouse.click(640, 300); await sleep(500)
  ok(await walk(p) === 'W6' && await panel(p) === null, `W6: E / I / U / M / a world click do nothing (panel ${await panel(p)})`)
  await clickSel(p, '[data-dial-btn="forestry"]'); await sleep(1000)
  const tp = await J(p, `document.querySelector('[data-tool-panel]')?.getAttribute('data-tool-panel') ?? null`)
  ok(tp === 'forestry', `W6: the dial click opened the pruner's panel (${tp})`)
  const t6 = await tut(p)
  ok(await walk(p) === null && t6?.walk?.dial === 'done' && t6?.dial === 'done', `W6: unlocked, saved done, M194 cleared (walk ${JSON.stringify(t6?.walk)}, dial ${t6?.dial})`)
  await shot(p, 'w6-panel')
  await p.close()
}
// ── leg 4 (s2): the Wilds, at the big one (W11 -> W9/W10 -> W12) ──
{
  const p = await open('bigone')
  const A = (k: string, ...a: unknown[]) => p.evaluate((k: string, a: unknown[]) => (window as any).__ather[k](...a), k, a)
  const g = { x: -212, z: 212 }, sx = g.x + 2.4, sz = g.z - 0.4
  // edesk 165x (and m146 162024): the page's own set-down on load can land after this gladeAt (no gate prompt, E into nothing):
  // stand at the gate again until its prompt is up
  for (let t = 0; t < 4; t++) { await gladeAtVeil(p, A, sx, sz, Math.atan2(-(g.x - sx), -(g.z - sz)), 1500); if (await poll(() => p.evaluate(() => /E · the gate/.test(document.body.innerText)), 8000)) break
    console.log(`INFO gate try ${t}: no gate prompt (${JSON.stringify(await p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s?.px, z: s?.pz } }))})`) }
  await p.keyboard.press('KeyE'); await gateToWilds(p)
  ok(await poll(async () => (await A('zone')) === 'wilds', 180000), `W9-W12 leg: through the gate into the Wilds (${await A('zone')})`)
  await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500)
  // the map block comes first on arrival (W11 waits for the big one in reach)
  ok(await poll(async () => (await walk(p)) === 'W9', 15000), `W9: in the Wilds after Chamomile's ask, the Press M card (${await walk(p)})`)
  ok(await card(p) === CANON.W9 && !(await overlay(p)), `W9: "${await card(p)}", no overlay`)
  await shot(p, 'w9-press-m')
  await p.keyboard.press('KeyI'); await sleep(400)
  ok(await walk(p) === 'W9' && await panel(p) === null, 'W9: I does nothing')
  await p.keyboard.press('KeyM'); await sleep(1500)
  ok(await panel(p) === 'fold-map' && await walk(p) === 'W10', `W10: M opened the map (${await panel(p)}, ${await walk(p)})`)
  ok(await line(p) === CANON.W10 && await J(p, `document.querySelector('[data-walk-speaker]')?.textContent`) === 'Chamomile', `W10: Chamomile "${await line(p)}"`)
  ok(await J(p, `!!document.querySelector('[data-legend-state="hollow"][data-walk-glow]')`), 'W10: the hollow ground (legend) glows')
  await shot(p, 'w10-map-chamomile')
  await p.keyboard.press('KeyE'); await sleep(1200)
  ok(await walk(p) === null && await panel(p) === null && (await tut(p))?.walk?.map === 'done', `W10: E ends it, map shut, saved done (panel ${await panel(p)})`)
  // in reach of the big one, hands free
  // the seed has no m70node (Chamomile's ask picks it in play): pick it as acceptM70 does, written into the save
  const all = ((await A('nodes').catch(() => [])) as any[]) ?? [], big = pickTarget(all.filter((n: any) => n.infected !== false))
  const setBig = (id: string) => p.evaluate((id: string) => { const k = Object.keys(localStorage).find(k => k.endsWith('open.tutorial.v1'))!; const t = JSON.parse(localStorage.getItem(k)!); t.m70node = t.m70node ?? id; localStorage.setItem(k, JSON.stringify(t)) }, id)
  if (big) {
    // s3 (Alex 12-01, athernyx 67f6063): W11 fires on the FIRST DAMAGE taken and PAUSES the fight; the card names the bound key and
    // sits just above Morel's ammo counter; R draws and the fight resumes; Morel's line is said after in the HUD. The F mana skin card
    // comes on a LATER hit, and (no lock in a fight) only once that fight is over.
    await setBig(big.id)
    await p.evaluate(() => { const w = window as any; w.__said = []; new MutationObserver(() => document.querySelectorAll('[data-say]').forEach(e => { const t = (e.textContent ?? '').trim(); if (t && !w.__said.includes(t)) w.__said.push(t) })).observe(document.body, { childList: true, subtree: true, characterData: true }) })
    ok(await walk(p) === null, `W11: no card before any damage (${await walk(p)})`)
    await A('tp', big.x, big.z + 18, 0).catch(() => null)
    const woke = await poll(() => p.evaluate(() => !!(window as any).__ather.combat().champ), 60000)
    ok(woke, 'W11 leg: the big one\'s champion wakes (a fight is on)')
    const hp0 = await J(p, `window.__ather.combat().keeper.hp`)
    // a headless keeper is not reliably hit by the champion (edesk 1201-142819: 90 s, hp 100 -> 100): one blow is landed through the
    // sim's own path (the next step's event list gets a 'hurt', hp drops 5), exactly what a real hit hands the combat HUD
    const hurtOnce = () => p.evaluate(() => { const c = (window as any).__ather.combat(); let arr = c.events, pend = true
      // every list set within that one frame gets it (a zone-book frame resets the list before the step does); hp drops once
      c.keeper.hp = Math.max(1, c.keeper.hp - 5); let armed = false
      Object.defineProperty(c, 'events', { configurable: true, get: () => arr, set: (v: any[]) => { arr = v; if (pend) { v.push({ kind: 'hurt', amount: 5 }); if (!armed) { armed = true; requestAnimationFrame(() => { pend = false }) } } } }) })
    if (!(await poll(async () => (await walk(p)) === 'W11', 8000))) await hurtOnce()
    ok(await poll(async () => (await walk(p)) === 'W11', 90000), `W11: the first damage taken brings the card (${await walk(p)}; keeper hp ${hp0} -> ${await J(p, 'window.__ather.combat().keeper.hp')})`)
    if ((await walk(p)) === 'W11') {
      ok(await card(p) === CANON.W11card && !(await overlay(p)), `W11: "${await card(p)}" (the bound draw key, R by default)`)
      const r = await J(p, `(() => { const c = document.querySelector('[data-walk-card]').getBoundingClientRect(); return { b: c.bottom, r: c.right, H: innerHeight, W: innerWidth } })()`)
      const bubbleTop = r.H - Math.max(150, 0.27 * r.H), bubbleRight = r.W - Math.max(14, 0.17 * r.W)
      ok(r.b <= bubbleTop - 40 && r.b >= bubbleTop - 140 && Math.abs(r.r - bubbleRight) < 4, `W11: the card sits just above Morel's ammo counter (card bottom ${r.b.toFixed(0)}, right ${r.r.toFixed(0)}; counter top ${bubbleTop.toFixed(0)}, right ${bubbleRight.toFixed(0)})`)
      await shot(p, 'w11-press-r')
      const snap = () => J(p, `(() => { const c = window.__ather.combat(), ch = c.champ; return { kh: c.keeper.hp, ch: ch ? [ch.x.toFixed(2), ch.z.toFixed(2), ch.state, ch.t.toFixed(3), ch.hp] .join() : null, ho: c.hollows.map(h => h.x.toFixed(2) + ',' + h.z.toFixed(2) + ',' + h.t.toFixed(3)).join('|') } })()`)
      const s0 = await snap(); await sleep(2000); const s1 = await snap()
      ok(JSON.stringify(s0) === JSON.stringify(s1), `W11: the fight is PAUSED under the card (2 s apart: keeper hp ${s0.kh} -> ${s1.kh}, champion ${s0.ch} -> ${s1.ch})`)
      await p.keyboard.press('KeyR'); await sleep(900)
      ok(await walk(p) === null && (await tut(p))?.walk?.gun === 'done', `W11: R ends it, saved done (${await walk(p)})`)
      ok(await J(p, `window.__ather.stance?.()?.kind ?? null`) === 'weapon', `W11: the gun is out (${JSON.stringify(await J(p, 'window.__ather.stance?.() ?? null'))})`)
      // resumed = the sim moves on from where the pause held it (s1); on a loaded edesk frames come ~1/s (12-01 144054: 0.1 s of sim
      // in the first 1.5 s), so the reading polls up to 8 s for any change instead of comparing two fixed instants
      let s3 = await snap(); await poll(async () => { s3 = await snap(); return JSON.stringify(s3) !== JSON.stringify(s1) }, 8000)
      ok(JSON.stringify(s1) !== JSON.stringify(s3), `W11: the fight resumes on R (champion ${s1.ch} -> ${s3.ch})`)
      ok(await poll(() => J(p, `window.__said.some(t => t.includes(${JSON.stringify(CANON.W11)}))`), 4000), `W11: Morel's line is said after, in the HUD (${JSON.stringify(await J(p, 'window.__said.slice(-3)'))})`)
      await shot(p, 'w11-morel')
      // the F card: a later hit, in the same fight -> no lock while it is on; end the fight, then it shows
      await hurtOnce(); await sleep(600)
      let locked = 0; for (let i = 0; i < 8; i++) { if ((await walk(p)) !== null) locked++; await sleep(500) }
      ok(locked === 0, `F: a later hit mid-fight: no lock while the fight is on (${locked}/8 samples locked)`)
      // 12-02 (port of m251's a30217d5): M357's champ2 is the DEFAULT since 2c0af3f0. Its body is up at bodyY 3.0 (rooted) / 2.65 (torn
      // free), forward of its feet, so a round at feet + 1.7 m passed UNDER it; and a bar break is a stagger, not a submerge. Each round
      // starts INSIDE the body, hp is held at 1 until the bar it was on breaks, the wait ends on a bar change / submerge / champion gone.
      const breakIt = async () => {
        await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.hp = c.keeper.maxHp })
        const bar0 = await p.evaluate(() => (window as any).__ather.combat().champ?.bar ?? -1)
        await p.waitForFunction((b0: number) => {
          const c = (window as any).__ather.combat(), ch = c.champ
          if (!ch || ch.state === 'submerge' || ch.bar !== b0) return true
          c.keeper.hp = c.keeper.maxHp; c.keeper.sinceShot = 99; c.keeper.ammo = 12; c.keeper.reloading = 0; c.keeper.bloom = 0
          if (ch.state !== 'rise' && ch.state !== 'home') { ch.hp = Math.min(ch.hp, 1); if (!ch.tearing && ch.state !== 'recover') { ch.state = 'recover'; ch.t = 30 } }
          const big = ch.root !== undefined, by = !big ? 1.7 : ch.root === 0 ? 2.65 : 3.0, bz = !big ? 0 : ch.root === 0 ? 1.25 : 0.75
          const x = ch.x + Math.sin(ch.yaw) * bz, z = ch.z + Math.cos(ch.yaw) * bz
          c.rounds.push({ x, y: ch.y + by, z: z + 0.3, vx: 0, vy: 0, vz: -2, life: 1, dmg: 10, crit: 16 })
          return false
        }, { timeout: 150000, polling: 400 }, bar0).catch(async (e) => { console.log('  breakIt stuck:', JSON.stringify(await p.evaluate(() => { const c = (window as any).__ather.combat(), ch = c.champ; return { champ: ch && { state: ch.state, hp: ch.hp, bar: ch.bar, t: ch.t, root: ch.root, tearing: ch.tearing }, walk: (window as any).__walk?.() ?? null, keeperHp: c.keeper?.hp } }).catch(() => null))); throw e })
      }
      /** hittable again (or gone): the old champion rises out of its submerge; the reworked one only staggers */
      const back = (bar: number) => p.waitForFunction((b: number) => { const ch = (window as any).__ather.combat().champ; return !ch || (ch.bar === b && ch.state !== 'submerge' && ch.state !== 'rise') }, { timeout: 90000 }, bar)
      try {
        await breakIt(); await back(1); await breakIt(); await back(2); await breakIt()
      } catch (e) { console.log(`INFO F leg: breaking the champion: ${String(e).slice(0, 120)}`) }
      ok(await poll(() => p.evaluate(() => !(window as any).__ather.combat().champ), 60000), 'F: the big one is down (the fight is over)')
      ok(await poll(async () => (await walk(p)) === 'F1', 30000), `F: the mana skin card shows once the fight is over (${await walk(p)})`)
      if ((await walk(p)) === 'F1') {
        ok(await card(p) === CANON.Fcard, `F: "${await card(p)}"`)
        await shot(p, 'f-mana-skin')
        // Alex 12-02: the card completes ONLY when F is held until the skin is FULL (the full-charge cue); a tap / short hold leaves it
        await p.evaluate(() => { const A = (window as any).__ather; A.setMana?.(100); const c = A.combat(); if (c?.skin) c.skin.cur = 0 })
        await p.keyboard.down('KeyF'); await sleep(600); await p.keyboard.up('KeyF'); await sleep(1500)
        ok(await walk(p) === 'F1', `F: a tap / short hold of F leaves the card up (${await walk(p)})`)
        const asked0 = await p.evaluate(() => (window as any).__sfx?.asked?.()['mana-skin-full'] ?? 0)
        await p.keyboard.down('KeyF')
        const closed = await poll(async () => (await walk(p)) === null, 150000)   // game time: 1 s stall + 5 s fill (edesk ~3 fps, dt clamped 0.1)
        const at = await p.evaluate(() => ({ skin: (window as any).__skin?.cur?.() ?? null, full: (window as any).__sfx?.asked?.()['mana-skin-full'] ?? 0 }))
        await p.keyboard.up('KeyF'); await sleep(600)
        ok(closed && (await tut(p))?.walk?.skin === 'done', `F: held to FULL closes it, saved done (${JSON.stringify(at)})`)
        ok(at.skin !== null && at.skin >= 99.9 && at.full > asked0, `F: it closed at full charge, with the mana-skin-full cue asked (${JSON.stringify(at)}, before ${asked0})`)
        ok(await poll(() => J(p, `window.__said.some(t => t.includes(${JSON.stringify(CANON.F)}))`), 4000), `F: Morel's line is said after, in the HUD (${JSON.stringify(await J(p, 'window.__said.slice(-3)'))})`)
      }
    }
    // W12: empty the clip (clicks fire)
    for (let i = 0; i < 40 && (await walk(p)) !== 'W12'; i++) { await p.mouse.click(640, 400); await sleep(260) }
    if ((await walk(p)) === 'W12') {
      ok(await card(p) === CANON.W12card && await line(p) === CANON.W12, `W12: the dry clip: "${await card(p)}" + Morel "${await line(p)}"`)
      await shot(p, 'w12-press-e')
      await p.keyboard.press('KeyE'); await sleep(1200)
      ok(await walk(p) === null && (await tut(p))?.walk?.reload === 'done', 'W12: E reloads and ends it, saved done')
    } else console.log('INFO W12 not reached headless (the clip did not run dry from clicks without pointer lock): unverified on prod')
  } else console.log('INFO W11/W12: no big one spot headless: unverified on prod')
  await p.close()
}
ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails.length ? `M351 walkthrough check FAILED (${fails.length})` : 'M351 walkthrough check ALL PASS')
process.exit(fails.length ? 1 : 0)
