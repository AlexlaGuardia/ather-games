// BETA M351 s1: the guided walkthrough's first block (W1-W5, ather/walkthrough.ts), on the live Ather page at 1280x800, a fresh
// keyless newborn (tutorial save seeded at Greg's Wilds ask, walkthrough.ts' beat sheet docs/tutorial/m351-walkthrough-beats.md):
//   Greg's send (wilds.4) closes -> the 'Press I' card; W / M / E / J / a click do nothing (no move, no panel, still W1) ->
//   I opens the pack on the Bag (still locked: I again does nothing) -> Morel W2 exact -> the Journal tab glows (a click on another
//   tab does nothing) -> its click opens the Journal (exactly one open line) -> Morel W4 exact, the line glows -> E -> Morel W5 exact
//   -> the click on the quest line unlocks: pack shut, block saved done, the director on Bonn by a TRAIL with its '!'.
//   Leg 2: a keeper at the block presses Esc -> it ends (saved done, unlocked, on to Bonn).
// Lines = lark batch 12-01d MAIN (athernyx 8bb05b3), literals HERE so prod is read against canon, not against the build.
//   npx tsx scripts/m351-walkthrough-check.mts [--url https://ather.games] [--out docs/looks/m351-2026-12-01]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { seedTutAt } from '../src/app/shimmer/open/ather/tutorial-script'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { gladeNewbornSpot, GLADE_TILE } from '../src/app/shimmer/open/ather/glade-cluster'
import { SPOT_KEY } from '../src/app/shimmer/open/ather/last-spot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m351-2026-12-01')
mkdirSync(out, { recursive: true })
const CANON = {
  W1: 'Press I',
  W2: 'Your pack keeps what you pick up, and what you find out along the way.',
  W4: 'This is where you keep track of what you are doing.',
  W5: 'Follow a quest and a trail lights the way. Try the one that is here.',
}
const L = (id: string) => GLADE_LINES[id]?.text ?? `<${id}>`
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = [], errs: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const poll = async (f: () => Promise<unknown>, ms = 20000) => { for (let t = 0; t < ms; t += 250) { if (await f().catch(() => false)) return true; await sleep(250) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })

async function open(seedAt: string) {
  const ctx = await br.createBrowserContext(), p: Page = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // the keeper wakes in the Glade: a saved spot on GLADE_TILE at the newborn spot (last-spot.ts, M67 s1a), as a newborn left off there
  const nb = gladeNewbornSpot(), spot = JSON.stringify({ v: 1, zone: 'wilds', tile: GLADE_TILE, x: nb.x, z: nb.z, yaw: nb.yaw, at: Date.now() })
  await p.evaluateOnNewDocument((tut: string, sk: string, sp: string) => {
    if (sessionStorage.getItem('m351')) return; sessionStorage.setItem('m351', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', tut); localStorage.setItem(sk, sp)
  }, JSON.stringify(seedTutAt(seedAt)), SPOT_KEY, spot)
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__chain, { timeout: 240000 }); await sleep(3000)
  return p
}
const J = (p: Page, f: string) => p.evaluate(f) as Promise<any>
const walk = (p: Page) => J(p, `(window.__walk?.() ?? {}).step ?? null`)
const panel = (p: Page) => J(p, `(() => { const e = document.querySelector('[data-panel]'); return e ? e.getAttribute('data-panel') : null })()`)
const line = (p: Page) => J(p, `document.querySelector('[data-walk-line]')?.textContent ?? null`)
const card = (p: Page) => J(p, `document.querySelector('[data-walk-card]')?.textContent ?? null`)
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
// ── leg 2: Esc ends the block ──
{
  const p = await open('walk')
  ok(await poll(async () => (await walk(p)) === 'W1', 10000), `Esc leg: a keeper at the block sees W1 (${await walk(p)})`)
  await p.keyboard.press('KeyI'); await sleep(800)
  ok(await walk(p) === 'W2', 'Esc leg: W2')
  await p.keyboard.press('Escape'); await sleep(1000)
  ok(await walk(p) === null && await panel(p) === null && (await tut(p))?.walk?.pack === 'done', `Esc ends the block: unlocked, pack shut, saved done (panel ${await panel(p)})`)
  ok(await poll(async () => (await tb(p))?.beat === 'bonn', 5000), 'Esc leg: on to Bonn')
  await p.close()
}
ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails.length ? `M351 walkthrough check FAILED (${fails.length})` : 'M351 walkthrough check ALL PASS')
process.exit(fails.length ? 1 : 0)
