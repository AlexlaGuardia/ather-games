// BETA M350 (Alex 12-01: "the markers arent showing up so the player doesnt know where to go.. we need the '!' and the compass to
// mark them"). A FRESH keeper born on prod at desktop 1280x800: at beat 1 (wake) the 3D '!' (window.__questBang) stands over Greg AND
// the compass carries ONE glaring mark (the quest glare, [data-hud=compass] [data-glare]) titled First Steps that points at him;
// complete the step (Greg's Beat 1, to its end) -> the director's beat moves on (bonn) and the '!' + the compass mark move with it.
// M350 s3 (Alex 12-01 21:57): the '!' is DRAWN only within 50 m of the keeper (__questBang.shown); from the next garden (~224 m) it is
// armed but hidden and only the compass points; walk in to 35 m -> drawn, full, over the target, compass still on it.
// 0 page errors. Shots: --out (default docs/looks/m350-2026-12-01). Harness = m145-m212-check.mts.
//   npx tsx scripts/m350-tutorial-markers-check.mts [--url https://ather.games] [--out docs/looks/m350-2026-12-01]
import puppeteer, { type Page } from 'puppeteer-core'
import { veilDown, gladeAtVeil } from './lib/veil.mts'   // gladeAt = a full arrival (veil <= 6 s, keys ignored): wait it out, never a fixed settle
import { completeWalk } from './lib/walk.mts'   // M351: the walkthrough's lock-step block (W1-W5) comes up after Greg's Beat 1
import { pickWilds } from './lib/glade-gate.mts'   // M172: E at the Glade's gate opens the fold map; the Wilds is a stop on it
import { mkdirSync } from 'node:fs'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { SETTLERS, SETTLEMENT, pickTarget } from '../src/app/shimmer/open/ather/first-settlement'
import { FIRST_STEPS_TITLE } from '../src/app/shimmer/open/ather/first-steps'
import { FOLD_TEXT } from '../src/app/shimmer/open/ather/garden-fold'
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
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m350-s3-2026-12-02')
let desk = true
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), L = (id: string) => GLADE_LINES[id].text
let fails = 0, nodes = gladeNodes([], () => 0)
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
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
  const gate = async () => { const g = { x: -212, z: 212 }, sx = g.x + 2.4, sz = g.z - 0.4; await veilDown(p); await A('gladeAt', sx, sz, Math.atan2(-(g.x - sx), -(g.z - sz))); await poll(() => p.evaluate(() => /the gate \(fold map\)/.test(document.body.innerText)), 15000); await p.keyboard.press('KeyE'); await pickWilds(p); ok(await zone('wilds'), 'through the gate: the Wilds'); await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500) }
  const settler = async (id: string) => { const s = SETTLERS.find(x => x.id === id)!, px = s.x + Math.sin(s.yaw) * 2.2, pz = s.z + Math.cos(s.yaw) * 2.2
    for (let k = 0; k < 4; k++) { await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1800); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 6000)) return read() }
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
      await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 5000)) { const r = await read(); await p.keyboard.press('Escape'); await sleep(300); const t = await tut(), want = id === 'fennel' ? fennelScript(fennelStart(t0, !!q0 && hasStick(q0), 0)) : friendStart(t0, id as Talker, nodeBeside(id as Talker, f, nodes)).script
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
const d2 = (a: any, b: any) => (a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 1e9)
const face = async (k: K, t: { x: number; z: number }) => { const s = await k.p.evaluate(() => { const q = (window as any).__ather.state(); return { x: q.px, z: q.pz } }); await k.A('look', Math.atan2(-(t.x - s.x), -(t.z - s.z)), 0.12); await sleep(1200) }
const tb = (k: K) => k.p.evaluate(() => (window as any).__tutBeat?.() ?? null) as Promise<{ on: boolean; beat: string | null; kind: string; spot: { zone: string; x: number; z: number } | null; guides: string[] } | null>
/** the compass's quest glare (hearth-hud.tsx HearthCompass): its title and its bearing off the notch (deg) */
const glare = (k: K) => k.p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-hud="compass"] [data-glare="1"]')].filter(e => e.style.display !== 'none')
  .map(e => ({ title: e.title, rel: Number(e.dataset.rel), bright: Number(e.dataset.bright) }))) as Promise<{ title: string; rel: number; bright: number }[]>
/** SHOT ONLY: the headless page never holds pointer lock, so the 'Click to play' card covers the centre (where the '!' is). Hide it for the shot. */
const unveil = (k: K) => k.p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('div')) if (/^Click to play/.test(e.innerText?.trim() ?? '') || /^ATHER · YOUR PLOT/i.test(e.innerText?.trim() ?? '')) { let x: HTMLElement | null = e; while (x && x.getBoundingClientRect().width < 400) x = x.parentElement; if (x && x.getBoundingClientRect().width < 1000) x.style.visibility = 'hidden' } })
try {
  { const layer = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(layer.props); nodes = gladeNodes(layer.props ?? [], () => 0) }
  const k = await open(undefined, true), { p } = k
  const g = gregInGlade()
  // ── 1: the first target (Greg) ──
  ok(await poll(async () => (await tb(k))?.beat === 'wake', 20000), `1. the director is on beat 1 'wake' (${JSON.stringify(await tb(k))})`)
  ok(await poll(async () => (await bang(k))?.on === true, 10000), `1. the '!' is up (${JSON.stringify(await bang(k))})`)
  let b = await bang(k)
  ok(b?.zone === 'glade' && d2(b, g) < 3, `1. the '!' stands over Greg (${b?.x?.toFixed?.(1)},${b?.z?.toFixed?.(1)}; Greg ${g.x.toFixed(1)},${g.z.toFixed(1)})`)
  ok(b?.dist > 50 ? b?.shown === false : b?.dist <= 42 ? b?.shown === true && b?.alpha === 1 : true, `1. s3 rule: shown only within 50 m (${b?.dist} m, shown ${b?.shown}, alpha ${b?.alpha})`)
  await face(k, g)
  let c: { title: string; rel: number; bright: number }[] = []
  ok(await poll(async () => { c = await glare(k); return c.length === 1 && c[0].title === FIRST_STEPS_TITLE && Math.abs(c[0].rel) < 12 }, 8000), `1. the compass marks Greg: one glare "${FIRST_STEPS_TITLE}" at the notch (${JSON.stringify(c)})`)
  await unveil(k); await sleep(400); await p.screenshot({ path: `${out}/1-wake-greg.png` })
  // turn away: the glare stays on Greg's bearing (it is a mark, not a decoration of the notch)
  // (gladeAt sets the body's yaw; 'look' alone was eased back onto the body on the edesk, 11:33 run read rel 0)
  { const s = await p.evaluate(() => { const q = (window as any).__ather.state(); return { x: q.px, z: q.pz } }); await k.A('gladeAt', s.x, s.z, Math.atan2(-(g.x - s.x), -(g.z - s.z)) + 0.7) }
  await poll(async () => { c = await glare(k); return c.length === 1 && Math.abs(Math.abs(c[0].rel) - 40) < 10 }, 8000)
  ok(c.length === 1 && Math.abs(Math.abs(c[0].rel) - 40) < 10, `1. turned 40 deg off Greg: the glare sits ~40 deg off the notch (${JSON.stringify(c)})`)
  // ── 2: complete the step (Greg's Beat 1 to its end) -> the next target ──
  let t = await k.tut()
  for (let n = 0; n < 6 && !t.greg.wilds; n++) { await k.greg([L('greg.b1.choice.c'), L('greg.b1.choice.a'), L('greg.b1.choice.b')]); t = await k.tut() }
  ok(t.greg.wilds, `2. Greg's Beat 1 heard to its end`)
  if (await p.evaluate(() => !!document.querySelector('[data-panel="options"]'))) { await p.keyboard.press('Escape'); await sleep(800) }
  // M351 s1 (bd084db7): the walkthrough's W1-W5 block (beat 6.5 'walk', no pointer) runs first; complete it with its own keys (lib/walk.mts)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-walk]')), 8000)) await completeWalk(p, { closeAfter: true })
  let r = await tb(k)
  // M351 s1: Bonn's beat is a TRAIL beat now (its head still carries the '!'); a bang or trail beat both draw the '!'
  ok(await poll(async () => { r = await tb(k); return !!r && r.beat !== 'wake' && r.beat !== 'walk' && (r.kind === 'bang' || r.kind === 'trail') && !!r.spot }, 20000), `2. the director moved on to a '!' beat (${JSON.stringify(r)})`)
  await poll(async () => { b = await bang(k); return !!b?.on && !!r?.spot && d2(b, r.spot) < 0.5 }, 10000)   // the '!' follows on its next frame
  if (!b?.on) console.log('  (no bang yet:', JSON.stringify(await p.evaluate(() => ({ tb: (window as any).__tutBeat?.(), qb: (window as any).__questBang, vis: document.visibilityState, panel: document.querySelector('[data-panel]')?.getAttribute('data-panel') ?? null, walk: (window as any).__walk?.()?.step ?? null }))), ')')
  ok(b?.on && r?.spot && d2(b, r.spot) < 0.5 && d2(b, g) > 4, `2. the '!' moved off Greg to beat ${r?.beat}'s target (${b?.x?.toFixed?.(1)},${b?.z?.toFixed?.(1)}; ${d2(b, g).toFixed(1)} m from Greg)`)
  // M350 s3 (Alex 12-01 21:57 /looks): the '!' is NOT drawn from far off (the next garden is ~224 m from Greg's); only the compass points
  const me2 = await p.evaluate(() => { const q = (window as any).__ather.state(); return { x: q.px, z: q.pz } }), far2 = d2(me2, b)
  ok(far2 > 60, `2. the next target is far off (${far2.toFixed(0)} m; the leg needs > 60 m)`)
  await sleep(600); b = await bang(k)
  ok(b?.on && b?.shown === false && b?.alpha === 0, `2. from ${far2.toFixed(0)} m the '!' is armed but NOT drawn (shown ${b?.shown}, alpha ${b?.alpha}, dist ${b?.dist})`)
  if (r?.beat === 'bonn') { const bn = await k.at('bonn'); ok(bn && d2(b, bn) < 3, `2. beat bonn: the '!' stands over Bonn (${bn?.x?.toFixed?.(1)},${bn?.z?.toFixed?.(1)})`) }
  if (b?.on) {
    await face(k, b)
    ok(await poll(async () => { c = await glare(k); return c.length === 1 && c[0].title === FIRST_STEPS_TITLE && Math.abs(c[0].rel) < 12 }, 8000), `2. the compass mark moved with it: one glare at the notch facing the new '!' (${JSON.stringify(c)})`)
    await unveil(k); await sleep(400); await p.screenshot({ path: `${out}/2-next-${r?.beat}-far.png` })
    // walk in to 35 m of it (on the line from here): the '!' is drawn over the target's head, full, and the compass still points
    const me = await p.evaluate(() => { const q = (window as any).__ather.state(); return { x: q.px, z: q.pz } }), dd = d2(me, b)
    const nx = b.x + (me.x - b.x) / dd * 35, nz = b.z + (me.z - b.z) / dd * 35
    await gladeAtVeil(p, k.A, nx, nz, Math.atan2(-(b.x - nx), -(b.z - nz)), 1500); await face(k, b)
    let bn: any = null
    ok(await poll(async () => { bn = await bang(k); return bn?.on && bn?.shown === true && bn?.alpha === 1 }, 8000), `3. within 50 m (${bn?.dist} m) the '!' is drawn, full (shown ${bn?.shown}, alpha ${bn?.alpha}, scale ${bn?.scale})`)
    ok(bn && d2(bn, r!.spot) < 0.5, `3. ...over the same target (${bn?.x?.toFixed?.(1)},${bn?.z?.toFixed?.(1)})`)
    ok(await poll(async () => { c = await glare(k); return c.length === 1 && c[0].title === FIRST_STEPS_TITLE && Math.abs(c[0].rel) < 12 }, 8000), `3. the compass mark is still there near (${JSON.stringify(c)})`)
    await unveil(k); await sleep(400); await p.screenshot({ path: `${out}/3-near-${r?.beat}.png` })
  }
  ok(errs.length === 0, `page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `m350-tutorial-markers-check: ${fails} FAIL` : 'm350-tutorial-markers-check: PASS'); process.exit(fails ? 1 : 0)
