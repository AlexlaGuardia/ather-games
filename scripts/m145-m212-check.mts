// BETA M145 + M212: the tutorial's guidance, played on prod (desktop 1280x800 AND 390x844 phone, both in one run).
// A FRESH keeper: the 3D '!' (window.__questBang) stands over Greg at step 1, then the tour's stops; the fold (M282 s2, was Beat 1) hands the grimoire -> the first-time
//   arrow (window.__arrow, [data-hud="first-arrow"]) points at the hotbar slot it landed in, hidden while a talk box is up; the '!'
//   has moved to the tour's first stop; picking the slot retires the arrow; a reload never brings it back; the next stop wears the '!'.
// D a VETERAN (old save, First Steps long done): neither the '!' nor an arrow, nothing armed.  0 page errors.
// Harness = m146-first-steps-check.mts (same hooks: __ather, __journal, __glade; READ only).  npx tsx scripts/m145-m212-check.mts [--url] [--out] [--sizes desk,phone]
import puppeteer, { type Page } from 'puppeteer-core'
import { veilDown, gladeAtVeil } from './lib/veil.mts'   // gladeAt = a full arrival (veil <= 6 s, keys ignored): wait it out, never a fixed settle
import { pickWilds } from './lib/glade-gate.mts'   // M172: E at the Glade's gate opens the fold map; the Wilds is a stop on it
import { mkdirSync } from 'node:fs'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { SETTLERS, SETTLEMENT, pickTarget } from '../src/app/shimmer/open/ather/first-settlement'
import { FIRST_STEPS_TITLE } from '../src/app/shimmer/open/ather/first-steps'
import { FOLD_TEXT } from '../src/app/shimmer/open/ather/garden-fold'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { KAEL_INVITE } from '../src/app/shimmer/open/shared/opening-chain'
import { gladeKeepers, gladeNewbornSpot, gregInGlade } from '../src/app/shimmer/open/ather/glade-cluster'
import { setGladePeople } from '../src/app/shimmer/open/ather/glade-people'   // M153 s1c-1: people stand where the site's layer puts them
import { parseTut, TOUR, GUIDES, type Stop } from '../src/app/shimmer/open/ather/glade-tutorial'
import { friendStart, nodeBeside, type Talker } from '../src/app/shimmer/open/ather/glade-friend-talk'
import { fennelStart, fennelScript } from '../src/app/shimmer/open/ather/glade-fennel-talk'
import { hasStick } from '../src/app/shimmer/open/ather/rinquest'
import { gladeNodes } from '../src/app/shimmer/open/ather/glade-nodes'
import { parseGladeLayer } from '../src/app/shimmer/open/ather/glade-layer'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { completeWalk } from './lib/walk.mts'   // M351 s3: a walkthrough block holds every key (E, digits too) until its own input finishes it
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m145-m212'), sizes = flag('--sizes', 'desk,phone').split(',')
let desk = true
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), L = (id: string) => GLADE_LINES[id].text
let fails = 0, nodes = gladeNodes([], () => 0)
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
// M351 (Alex 12-01, KEEP THE LOCK): the walkthrough block after Greg's Wilds talk (W1-W5) and the later ones swallow E by design; finish
// one with its own keys before any E (same as m72 / m251-cutscene, cc6d6856)
const unwalk = async (p: Page, why: string) => { if (await p.evaluate(() => !!(window as any).__walk?.()?.step).catch(() => false)) console.log(`   ${why}: walkthrough finished with its own input [${(await completeWalk(p, { closeAfter: true })).join(',')}]`) }
const poll = async (f: () => Promise<unknown>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }

async function open(seed?: Record<string, unknown>, born = false) {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport(desk ? { width: 1280, height: 800 } : { width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (seed) await p.evaluateOnNewDocument((s: string) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star'); for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v as string) }, JSON.stringify(Object.fromEntries(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]))))
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const store = (suffix: string) => p.evaluate((s: string) => { const k = Object.keys(localStorage).find(x => x.endsWith(s)); return k ? localStorage.getItem(k) : null }, suffix) as Promise<string | null>
  const tut = async () => JSON.parse(await store('open.tutorial.v1') ?? 'null') as any
  const chain = () => p.evaluate(() => (window as any).__chain?.state?.() ?? null) as Promise<any>
  const said = () => p.evaluate(() => (window as any).__chain?.said?.() ?? []) as Promise<string[]>
  const line = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return ''; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim())) as Promise<string[]>
  const pick = async (l?: string) => { await p.evaluate((l: string | null) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => !l || (e.textContent ?? '').includes(l)); b?.click() }, l ?? null); await sleep(700) }
  /** read the talk: the answer named in `want` if it is there, else the first; returns the lines */
  // M251 s3a (6ca50ff5): Greg's Wilds line plays the map CUTSCENE (timed overlay, Greg's talk closed under it); Skip hands the talk back at wilds.2.
  // The talk reader skips it so Beat 1 still runs to its end (greg.wilds) - this check is about the arrow + the '!', not the cutscene (m251-cutscene-check owns that).
  const skipCut = async () => { if (!(await poll(() => p.evaluate(() => !!document.querySelector('[data-cutscene]')), 2500))) return; await p.evaluate(() => document.querySelector<HTMLButtonElement>('[data-cutscene-skip]')?.click()); await poll(() => p.evaluate(() => !document.querySelector('[data-cutscene]')), 8000); await poll(async () => (await opts()).length > 0, 5000) }
  const read = async (want: string[] = [], max = 16) => { const ls: string[] = [], all: string[] = []; for (let k = 0; k < max && (await opts()).length; k++) { await poll(async () => !!(await line()), 4000); ls.push(await line()); const o = await opts(); all.push(...o); await pick(want.find(w => o.includes(w))); await skipCut() } return { ls, all } }
  const greg = async (want: string[] = []) => { await A('open', 'greg'); await poll(async () => (await opts()).length > 0, 10000); const r = await read(want); await p.keyboard.press('Escape'); await sleep(400); return r }
  const journal = () => p.evaluate(() => { const j = (window as any).__journal?.(); return j ? { ids: j.entries.filter((e: any) => !e.struck).map((e: any) => e.id), fs: j.entries.find((e: any) => e.id === 'first-steps') ?? null, active: j.prefs.active } : null }) as Promise<any>
  const invHas = async (id: string) => ((JSON.parse(await store('open.inv.v1') ?? 'null')?.slots ?? []) as any[]).some(s => s?.id === id)
  const zone = (z: string, ms = 120000) => poll(async () => (await A('zone')) === z, ms)
  const load = async (q = '') => { await p.goto(`${url}/shimmer/open/ather?hour=13${q}`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__chain, { timeout: 240000 }); await sleep(2500) }
  if (born) {
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)
    for (let k = 0; k < 3 && !(await p.$('[data-creator-done]')); k++) { await p.evaluate(() => { let b: HTMLElement | null = null; for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"]')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) b = e; b?.click() }); await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 30000) }
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
    ok(await zone('glade', 60000), 'born in the Glade'); await sleep(2500)
    const s = await p.evaluate(() => { const q = (window as any).__ather.state(); return { x: q.px, z: q.pz, yaw: q.yaw as number } }), nb = gladeNewbornSpot(), off = Math.hypot(s.x - nb.x, s.z - nb.z)
    ok(off < 1, `born on the newborn spot (${off.toFixed(2)} m off; ${nb.x.toFixed(1)}, ${nb.z.toFixed(1)})`)
  }
  /** the gate: no flip pulse, no Rune Hold pulse, no errand goal */
  const map = async () => { await A('open', 'gate'); await sleep(1500); const ath = await p.evaluate(() => ({ flip: !!document.querySelector('[data-flip-pulse]'), stop: !!document.querySelector('[data-quest-stop]'), pin: !!document.querySelector('[data-quest-pin]') })); await p.evaluate(() => { [...document.querySelectorAll('[data-panel="fold-map"] button')].find(b => b.textContent === 'Flip map')?.dispatchEvent(new MouseEvent('click', { bubbles: true })) }); await sleep(900); const nyx = await p.evaluate(() => ({ dig: !!document.querySelector('[data-dig-door]'), goal: !!document.querySelector('[data-goal]') })); await p.keyboard.press('Escape'); await sleep(600); return { ...ath, ...nyx } }
  const step = async (tag: string, note: string, glade: number, wilds: number) => {
    await poll(async () => (await journal())?.fs?.note === note, 8000)
    const j = await journal(), s = j?.fs ? [j.fs.where, ...(j.fs.also ?? [])] : []
    ok(j?.fs?.title === FIRST_STEPS_TITLE && j.fs.note === note, `${tag}: "${j?.fs?.title}" · "${j?.fs?.note}"`)
    ok(j?.active === 'first-steps' && s.filter((w: any) => w?.zone === 'glade').length === glade && s.filter((w: any) => w?.zone === 'wilds').length === wilds, `${tag}: marks Glade ${glade} / Wilds ${wilds} (${JSON.stringify(s)})`)
    ok(!j?.ids.includes('errand') && !j?.ids.includes('m70'), `${tag}: no errand line, no second quest (${j?.ids})`)
  }
  const gate = async () => { const g = { x: -212, z: 212 }, sx = g.x + 2.4, sz = g.z - 0.4; await veilDown(p); await A('gladeAt', sx, sz, Math.atan2(-(g.x - sx), -(g.z - sz))); await poll(() => p.evaluate(() => /the gate \(fold map\)/.test(document.body.innerText)), 15000); await unwalk(p, 'before E at the gate'); await p.keyboard.press('KeyE'); await pickWilds(p); ok(await zone('wilds'), 'through the gate: the Wilds'); await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500) }
  const settler = async (id: string) => { const s = SETTLERS.find(x => x.id === id)!, px = s.x + Math.sin(s.yaw) * 2.2, pz = s.z + Math.cos(s.yaw) * 2.2
    for (let k = 0; k < 4; k++) { await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1800); await unwalk(p, 'before E at a settler'); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 6000)) return read() }
    return { ls: [] as string[], all: [] as string[] } }
  const kill = async (n: { x: number; z: number }) => {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 18, 0), n.x, n.z)
    ok(await poll(() => p.evaluate(() => !!(window as any).__ather.combat().champ), 60000), 'its champion wakes')
    await poll(() => p.evaluate(() => (window as any).__ather.combat().champ?.state !== 'rise'), 90000)
    const breakIt = async () => {
      await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.hp = c.keeper.maxHp; const ch = c.champ; ch.hp = 1; ch.state = 'recover'; ch.t = 30 })
      await p.waitForFunction(() => {
        const c = (window as any).__ather.combat(), ch = c.champ
        if (!ch || ch.state === 'submerge') return true
        c.keeper.hp = c.keeper.maxHp; c.keeper.sinceShot = 99; c.keeper.ammo = 12; c.keeper.reloading = 0; c.keeper.bloom = 0
        c.rounds.push({ x: ch.x, y: ch.y + 1.7, z: ch.z + 6, vx: 0, vy: 0, vz: -40, life: 1, dmg: 10, crit: 16 })
        return false
      }, { timeout: 60000, polling: 400 })
    }
    await breakIt()
    await p.waitForFunction(() => { const ch = (window as any).__ather.combat().champ; return ch && ch.state !== 'submerge' }, { timeout: 90000 })
    await breakIt()
    await p.waitForFunction(() => { const ch = (window as any).__ather.combat().champ; return ch && ch.state !== 'submerge' && ch.bar === 2 }, { timeout: 90000 })
    await breakIt()
    ok(await poll(() => p.evaluate(() => !(window as any).__ather.combat().champ), 60000), 'the big one is down')
  }
  const at = async (id: string) => gladeKeepers().find(x => x.id === id) ?? ((await p.evaluate(() => (window as any).__glade?.folk ?? [])) as any[]).find(x => x.id.endsWith(`:${id}`))
  const friend = async (id: string) => {
    for (let k = 0; k < 4; k++) {
      const f = await at(id), t0 = parseTut(await tut())!, q0 = await p.evaluate(() => (window as any).__rinquest?.quest?.() ?? null) as any
      if (!f) { await sleep(1500); continue }
      const x = f.x + Math.sin(f.yaw) * 1.8, z = f.z + Math.cos(f.yaw) * 1.8, yaw = Math.atan2(-(f.x - x), -(f.z - z))
      await gladeAtVeil(p, A, x, z, yaw, 1500); await A('look', yaw, gladeKeepers().some(x => x.id === id) ? -0.15 : -0.55); await sleep(1200)
      await unwalk(p, `before E at ${id}`); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 5000)) { const r = await read(); await p.keyboard.press('Escape'); await sleep(300); const t = await tut(), want = id === 'fennel' ? fennelScript(fennelStart(t0, !!q0 && hasStick(q0), 0)) : friendStart(t0, id as Talker, nodeBeside(id as Talker, f, nodes)).script
        if (t?.heard.includes(id) || t?.met?.includes(id)) { ok(r.ls.join('|') === want.map(L).join('|'), `${id}: the signed lines in order (${r.ls.length}/${want.length})${r.ls.join('|') === want.map(L).join('|') ? '' : ' ' + r.ls.join(' | ')}`); return true } }
    }
    return false
  }
  return { p, A, store, tut, chain, said, line, opts, read, greg, journal, invHas, zone, load, map, step, gate, settler, kill, friend, at }
}
type K = Awaited<ReturnType<typeof open>>
const bang = (k: K) => k.p.evaluate(() => (window as any).__questBang ?? null) as Promise<any>
const arrow = (k: K) => k.p.evaluate(() => { const a = (window as any).__arrow ?? null, el = document.querySelector('[data-hud="first-arrow"]'), r = el?.getBoundingClientRect(); return { a, el: r ? { x: r.left + r.width / 2, top: r.top, bottom: r.bottom } : null } }) as Promise<any>
const arrowsSave = async (k: K) => JSON.parse(await k.store('open.arrows.v1') ?? 'null')
const pick = (k: K, l: string) => k.p.evaluate((l: string) => { [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').includes(l))?.click() }, l).then(() => sleep(700))
const d2 = (a: any, b: any) => (a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 1e9)
const face = async (k: K, t: { x: number; z: number }) => { const s = await k.p.evaluate(() => { const q = (window as any).__ather.state(); return { x: q.px, z: q.pz } }); await k.A('look', Math.atan2(-(t.x - s.x), -(t.z - s.z)), 0.12); await sleep(1200) }
try {
  { const layer = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(layer.props); nodes = gladeNodes(layer.props ?? [], () => 0) }
  for (const sz of sizes) {
    desk = sz === 'desk'; const T = desk ? 'desk' : '390'
    // ── A: a fresh keeper ──
    const k = await open(undefined, true), { p } = k
    await k.step(`${T} A step 1`, L('quest.b1.step.greg'), 1, 1)
    const g = gregInGlade(), j1 = await k.journal()
    ok(await poll(async () => (await bang(k))?.on === true, 10000), `${T}: the '!' is up at step 1`)
    let b = await bang(k)
    ok(b?.zone === 'glade' && d2(b, j1.fs.where) < 0.5 && d2(b, g) < 3, `${T}: the '!' stands over Greg (${b?.x?.toFixed(1)},${b?.z?.toFixed(1)}; Greg ${g.x.toFixed(1)},${g.z.toFixed(1)}; y ${b?.y?.toFixed(1)})`)
    ok(!(await arrow(k)).el && (await arrowsSave(k)) === null, `${T}: no arrow before anything is given`)
    await face(k, g); await p.screenshot({ path: `${out}/${T}-a-bang-greg.png` })
    let t = await k.tut()
    for (let n = 0; n < 6 && !t.greg.wilds; n++) { await k.greg([L('greg.b1.choice.c'), L('greg.b1.choice.a'), L('greg.b1.choice.b')]); t = await k.tut() }
    // M446 s4 (12-06): M282 s2 (11-29, signed shimmer-quest-glade-tutorial-m282.md) MOVED the grimoire out of Beat 1: Greg hands it
    // right after the fold ('open your garden'), greg.grimoire.1-4, the arrow pinned on .2 (grimoireOwed = live && folded). So Beat 1
    // hands nothing and the '!' goes straight to the tour; the arrow legs (same asserts) run after the fold, the save walked to it the
    // m282-glade-check way (the tour heard, the fold beat reached, grey granted).
    ok(t.greg.wilds && !t.gifts.includes('grimoire'), `${T}: Greg's Beat 1 heard, no grimoire yet (M282 s2: it comes with the fold)`)
    await poll(() => p.evaluate(() => !!(window as any).__walk?.()?.step), 8000); await unwalk(p, `${T} after greg.wilds (M351 W1-W5)`)
    if (await p.evaluate(() => !!document.querySelector('[data-panel="options"]'))) { await p.keyboard.press('Escape'); await sleep(800) }
    ok(!(await arrow(k)).el && (await arrowsSave(k)) === null, `${T}: no arrow after Beat 1 (nothing handed)`)
    // the '!' has moved to the tour's first stop
    const j2 = await k.journal(); await poll(async () => { b = await bang(k); return b?.on && d2(b, j2.fs.where) < 0.5 }, 10000)   // M446 s4: read once the director moves on (the arrow leg used to give it time)
    const tb = await p.evaluate(() => (window as any).__tutBeat?.() ?? null)
    ok(b?.on && d2(b, j2.fs.where) < 0.5 && d2(b, g) > 1, `${T}: step done -> the '!' moved to the tour's first stop (${TOUR[0]}: ${b?.x?.toFixed(1)},${b?.z?.toFixed(1)}; director ${JSON.stringify(tb)})`)
    const f0 = await k.at(TOUR[0]); if (f0) { await face(k, f0); await p.screenshot({ path: `${out}/${T}-c-bang-${TOUR[0]}.png` }) }
    await p.keyboard.press('Escape'); await sleep(500)
    // the next stop: the '!' moves again
    ok(await k.friend(TOUR[0]), `${T}: ${TOUR[0]} heard`)
    await k.step(`${T} A ${TOUR[1]}`, L(`quest.b1.step.${TOUR[1]}`), 1, 1)
    // M251 s2 (17bccc5c): Bonn's pruner lights the dial = director beat 8, where the '!' waits (one guide per beat). Press the dial as a keeper
    // would (the save's dial 'done', m194-tool-beat-check owns the dial itself) so the next beat, the tour's next stop, is current.
    await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('open.tutorial.v1') ?? 'null'); if (t && t.dial !== 'done') { t.dial = 'done'; localStorage.setItem('open.tutorial.v1', JSON.stringify(t)); window.dispatchEvent(new Event('ather-tutorial')) } })
    const j3 = await k.journal(); ok(await poll(async () => d2(await bang(k), j3.fs.where) < 0.5, 6000), `${T}: the '!' moved on to ${TOUR[1]}`)
    // ── A2: the fold, then Greg's grimoire beat ──
    await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1'))!; const o = JSON.parse(localStorage.getItem(k)!); Object.assign(o, { greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], b2: 'accepted', m70: 'thanked', fs: 'done' }); localStorage.setItem(k, JSON.stringify(o)); window.dispatchEvent(new Event('ather-tutorial')) })
    await k.A('resetGarden'); await sleep(300); await k.A('grant', process.argv.includes('--mut-grey') ? 10 : 130)   /* M446 s19 mutation: --mut-grey grants 10 grey, the fold goes 'short' and its legs must go RED */; await sleep(500)
    if (process.argv.includes('--mut-grey')) { let g: number | null = null; for (let i = 0; i < 20 && g !== 10; i++) { g = await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('ather.garden.v1')); try { return k ? JSON.parse(localStorage.getItem(k)!)?.grey ?? null : null } catch { return null } }); if (g !== 10) await sleep(500) }   /* the garden SAVE's grey (state() has no grey) */ console.log(`   MUTATION --mut-grey: garden grey after grant = ${g}`); if (g !== 10) { console.log(`MUTATION NOT APPLIED: --mut-grey wanted grey 10, read ${g}`); await br.close().catch(() => {}); process.exit(3) } }   /* M446 s22: the mutator dies if its anchor misses */
    // M446 s5: s5's diag run found the Options menu up here (panel 'options': the earlier talk had closed itself, so the leg's Escape opened the
    // menu) and the fold answer did nothing under it. A keeper closes the menu before walking up to Greg: so does the check.
    // s5b (1206-213423): a one-shot probe missed it: the stray Escape opens the menu on a 120 ms timer and the edesk (~3 fps) mounts the panel
    // late, so the probe read 'no menu' and the menu came up after. Let the UI settle, then close it until it is really gone.
    // M446 s5c (edesk 1207-031844, asserts unchanged): the check marks the dial 'done' in the save, but M351's walkthrough still owed its
    // 'dial' block (W6: click the Forestry dial), so its input lock was up when the check opened Greg and swallowed the fold click (trace:
    // the offer line 30 s, unfolded, grey 130). A keeper cannot open a talk under the lock: finish the owed block with its own input first
    // (walk-layer.tsx: checks complete a block with its step's input, never Esc).
    for (let i = 0; i < 12; i++) {
      const w = await p.evaluate(() => (window as any).__walk?.() ?? null) as { block: string | null; step: string | null; need: { key: string | null; click: string | null } | null } | null
      if (!w?.block || !w.need) break
      console.log(`   ${T}: walkthrough block ${w.block} step ${w.step} owed before the fold: ${w.need.click ?? w.need.key}`)
      if (w.need.click) await p.evaluate((sel: string) => { (document.querySelector(sel) as HTMLElement | null)?.click() }, w.need.click)
      else if (w.need.key) await p.keyboard.press(w.need.key as never)
      await sleep(1200)
    }
    const optsOn = () => p.evaluate(() => !!document.querySelector('[data-panel="options"]'))
    await sleep(2500)
    for (let i = 0; i < 4 && await optsOn(); i++) { await p.keyboard.press('Escape'); await poll(async () => !(await optsOn()), 5000) }
    await k.A('open', 'greg'); await poll(async () => (await k.opts()).some(o => o.includes(FOLD_TEXT.ask)), 10000)
    const heardG: string[] = []
    const foldAt: any = { line: await k.line(), opts: await k.opts(), tut: await k.tut() }   // M446 s4 diag: what Greg offers at the fold
    // M446 s5 diag (asserts unchanged): s4's run showed the click left Greg on the offer line, unfolded. Name what the click met.
    const dom = () => k.p.evaluate(() => ({ choices: document.querySelectorAll('[data-talk-choices]').length, bubbles: document.querySelectorAll('[data-talk-bubble]').length,
      btns: [...document.querySelectorAll('[data-talk-option]')].map(e => `${(e.textContent ?? '').slice(0, 24)}${e.hasAttribute('data-talk-disabled') ? '[dis]' : ''}`),
      say: [...document.querySelectorAll('[data-say]')].map(e => (e.textContent ?? '').slice(0, 60)), panel: document.querySelector('[data-panel]')?.getAttribute('data-panel') ?? null, url: location.pathname + location.search,
      grey: (() => { try { return (window as any).__ather?.state?.()?.grey ?? null } catch { return 'err' } })() }))
    foldAt.dom = await dom(); foldAt.tutPre = { m70: foldAt.tut?.m70, folded: foldAt.tut?.folded, fs: foldAt.tut?.fs }
    // M446 s5c diag (hub, asserts unchanged): the walkthrough layer locks input until its step is done (walk-layer.tsx); name the step at the fold
    const walk = () => k.p.evaluate(() => { try { return (window as any).__walk?.() ?? null } catch { return 'err' } })
    foldAt.walk0 = await walk()
    // M446 s5c diag (asserts unchanged): run 1206-233333 had the menu loop done yet panel 'options' up again and the line still the offer 20 s after the
    // click. Trace every 50 ms what the page shows and saves (line, answers, menu, tut folded, garden grey) and every __ather.open call, from just before
    // the click, so the fail line names whether the answer ran (a 'short'/'done' flash, grey spent) or never did.
    await k.p.evaluate(`(() => { const w = window; const L = w.__foldTrace = []; const t0 = performance.now(); let last = '';
      const gk = () => Object.keys(localStorage).find(x => x.endsWith('ather.garden.v1')); const tk = () => Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1'));
      const snap = () => { const b = document.querySelector('[data-talk-bubble]'); const line = b ? (b.firstElementChild?.textContent ?? '').slice(0, 30) : '-';
        const o = [...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').slice(1, 12)).join('/');
        let fo = null, gr = null; try { fo = JSON.parse(localStorage.getItem(tk()) ?? 'null')?.folded ?? null } catch {} try { gr = JSON.parse(localStorage.getItem(gk()) ?? 'null')?.grey ?? null } catch {}
        const s = line + '|' + o + '|' + (document.querySelector('[data-panel="options"]') ? 'M' : '-') + '|f' + fo + '|g' + gr; if (s !== last) { last = s; if (L.length < 40) L.push(Math.round(performance.now() - t0) + ':' + s) } };
      snap(); w.__foldTraceId = setInterval(snap, 50);
      const A = w.__ather; if (A && A.open && !A.__traced) { const o0 = A.open; A.open = (...a) => { if (L.length < 40) L.push(Math.round(performance.now() - t0) + ':open ' + a.join(',')); return o0(...a) }; A.__traced = true } })()`)
    if ((await k.opts()).some(o => o.includes(FOLD_TEXT.ask))) { await pick(k, FOLD_TEXT.ask); foldAt.dom1 = await dom(); await poll(async () => (await k.line()) === FOLD_TEXT.done, 20000); await poll(async () => (await k.opts()).includes(ANSWERS.more), 8000)
      foldAt.after = { line: await k.line(), opts: await k.opts(), folded: (await k.tut())?.folded, dom: await dom(), walk: await walk() }
      foldAt.trace = await k.p.evaluate(`(() => { clearInterval(window.__foldTraceId); return window.__foldTrace ?? null })()`)
      for (let i = 0; i < 6 && !heardG.includes(L('greg.grimoire.4')); i++) { if (!(await poll(async () => (await k.opts()).includes(ANSWERS.more), 6000))) break; const l0 = await k.line(); await pick(k, ANSWERS.more); await poll(async () => !!(await k.line()) && (await k.line()) !== l0, 6000); heardG.push(await k.line()) }
      // M446 s5d: since M282 s3/s4 (11-29) grimoire.4 runs on into Greg's seed bag (beat 23.15) and his spirit bed (23.17), both before the
      // arrow's beat (23.2); a keeper who walks off owes the bag and the director holds there (no arrow). Hear them through like a player
      // (m282-seeds-check owns their lines): And then? -> seeds.1 -> seeds.2 -> the pick panel -> a seed + confirm -> react -> bed.1 -> bed.2.
      const runOn: string[] = []
      if (heardG.includes(L('greg.grimoire.4')) && (await k.opts()).includes(ANSWERS.more)) {
        for (let i = 0; i < 8 && (await k.line()) !== L('greg.bed.2'); i++) {
          const l0 = await k.line()
          if (l0 === L('greg.seeds.2')) {
            await pick(k, ANSWERS.more)
            if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="seed-pick"] button[data-seed]')), 15000)) {
              await p.evaluate(() => (document.querySelector('[data-panel="seed-pick"] button[data-seed]') as HTMLButtonElement)?.click()); await sleep(900)
              await p.evaluate(() => (document.querySelector('[data-seed-confirm] button') as HTMLButtonElement)?.click())
            }
          } else { if (!(await poll(async () => (await k.opts()).includes(ANSWERS.more), 6000))) break; await pick(k, ANSWERS.more) }
          await poll(async () => !!(await k.line()) && (await k.line()) !== l0, 10000); runOn.push(await k.line())
        }
      }
      foldAt.runOn = runOn.map(s => s.slice(0, 30)); foldAt.runOnTut = { bag: (await k.tut())?.bag, bed: (await k.tut())?.bed } }
    await p.keyboard.press('Escape'); await sleep(800)
    t = await k.tut()
    console.log(`   ${T}: run-on after grimoire.4 (M282 s3/s4): ${JSON.stringify({ lines: foldAt.runOn, save: foldAt.runOnTut })}`)
    ok(t.folded && t.gifts.includes('grimoire') && [1, 2, 3, 4].every(i => heardG.includes(L(`greg.grimoire.${i}`))), `${T}: the fold, then greg.grimoire.1-4: the grimoire handed (${heardG.length} lines)${heardG.length >= 4 ? '' : ' fold talk: ' + JSON.stringify({ line: foldAt.line.slice(0, 60), opts: foldAt.opts, folded: foldAt.tut?.folded, fs: foldAt.tut?.fs, live: foldAt.tut?.live, tutPre: foldAt.tutPre, dom: foldAt.dom, dom1: foldAt.dom1, after: foldAt.after, trace: foldAt.trace })}`)
    // the talk helper ends on an Escape; a talk that had already closed itself turns that Escape into the Options menu (which, rightly, hides the arrow too)
    await sleep(2500)   // s5b: the menu mounts late on the edesk (see the fold leg)
    const optsUp = await optsOn()
    for (let i = 0; i < 4 && await optsOn(); i++) { await p.keyboard.press('Escape'); await poll(async () => !(await optsOn()), 5000) }
    ok(await poll(async () => (await arrow(k)).a?.shown === true, 10000), `${T}: the arrow is up after the talk box closes${optsUp ? ' (the Options menu had it hidden: closed first)' : ''} ${JSON.stringify((await arrow(k)).a)} guide ${JSON.stringify(await p.evaluate(() => { try { return { beat: (window as any).__tutBeat?.() ?? null, walk: (window as any).__walk?.() ?? null } } catch { return 'err' } }))}`)   // M446 s5c diag: which guide / walk step holds the arrow back
    const ar = await arrow(k), slot = ar.a?.slot as number
    const inv = (JSON.parse(await k.store('open.inv.v1') ?? 'null')?.slots ?? []) as any[]
    ok(ar.a?.id === 'grimoire' && inv[slot]?.id === 'grimoire_pedestal', `${T}: it points at the slot the grimoire landed in (slot ${slot + 1}: ${inv[slot]?.id})`)
    const sr = await p.evaluate((i: number) => { const r = document.querySelector(`[data-hud="hotbar"] [aria-label="slot ${i + 1}"]`)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, top: r.top, bottom: r.bottom } : null }, slot)
    const low = !!sr && sr.top > (desk ? 800 : 844) / 2   // a bar on the bottom edge (touch layout) is pointed at from above
    ok(!!sr && !!ar.el && Math.abs(sr.x - ar.el.x) < 4 && (low ? ar.el.bottom <= sr.top && sr.top - ar.el.bottom < 30 : ar.el.top >= sr.bottom && ar.el.top - sr.bottom < 30), `${T}: drawn on that slot, ${low ? 'over the bottom bar pointing down' : 'under the top bar pointing up'} (${JSON.stringify(sr)} vs ${JSON.stringify(ar.el)})`)
    ok(ar.el && ar.el.top >= 0 && ar.el.bottom <= (desk ? 800 : 844), `${T}: the arrow is on screen`)
    ok(JSON.stringify((await arrowsSave(k))?.armed) === '["grimoire"]', `${T}: armed, saved with the keeper`)
    await p.screenshot({ path: `${out}/${T}-b-arrow.png` })
    // a talk box hides it
    await k.A('open', 'greg'); await poll(async () => (await k.opts()).length > 0, 10000)
    ok(!(await arrow(k)).el, `${T}: never over a talk box`)
    await p.keyboard.press('Escape'); await sleep(800)
    ok(await poll(async () => !!(await arrow(k)).el, 6000), `${T}: back once the talk box closes`)
    // reload before use: still armed, still shown
    await k.load(); if ((await k.A('zone')) !== 'glade') { await k.A('travel', { kind: 'glade' }); await k.zone('glade') }
    ok(await poll(async () => (await arrow(k)).a?.shown === true, 15000), `${T}: unused, a reload keeps it`)
    // use it: pick the slot
    if (desk) await p.keyboard.press(`Digit${slot + 1}`)
    else await p.click(`[data-hud="hotbar"] [aria-label="slot ${slot + 1}"]`)   // the phone path: the slot itself, by pointer
    ok(await poll(async () => !(await arrow(k)).el, 6000), `${T}: picked -> the arrow is gone`)
    ok((await arrowsSave(k))?.done?.includes('grimoire') && !(await arrowsSave(k))?.armed?.includes('grimoire'), `${T}: retired in the save`)
    await p.screenshot({ path: `${out}/${T}-d-used.png` })
    await k.load(); if ((await k.A('zone')) !== 'glade') { await k.A('travel', { kind: 'glade' }); await k.zone('glade') }
    await sleep(3000); ok(!(await arrow(k)).el && (await arrow(k)).a?.shown !== true, `${T}: a reload never brings it back`)
    await p.browserContext().close()
    // ── D: a veteran ──
    const all = { welcome: true, moglins: true, spirits: true, wilds: true }
    const old = { v: 1, live: false, greg: all, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'thanked', m70node: null, m70side: 'none', folded: true }
    const v = await open({ 'open.tutorial.v1': old }); await v.load()
    await sleep(2000); ok((await bang(v))?.on !== true && !(await arrow(v)).el, `${T} veteran on the plot: no '!', no arrow`)
    await v.A('travel', { kind: 'glade' }); await v.zone('glade'); await sleep(3000)
    ok((await bang(v))?.on === false, `${T} veteran in the Glade: no '!' (${JSON.stringify(await bang(v))})`)
    ok(!(await arrow(v)).el && (await arrowsSave(v)) === null, `${T} veteran: no arrow, nothing armed`)
    await v.p.screenshot({ path: `${out}/${T}-e-veteran.png` })
    await v.p.browserContext().close()
  }
  ok(errs.length === 0, `page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `m145-m212-check: ${fails} FAIL` : 'm145-m212-check: PASS'); process.exit(fails ? 1 : 0)
