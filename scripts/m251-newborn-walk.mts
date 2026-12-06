// BETA M251 s1: ONE fresh-newborn walk of the tutorial AS IT RUNS on prod (1280x800 desktop since M305, anonymous, keyless). Not a pass/fail
// check: a RECORD. At each beat: a shot docs/looks/m251-2026-11-28/NN-<beat>.png + one JSON line (tut save, journal step, and a
// census of every guide visible: the '!' (__questBang), quest-guide trail/glare/pillars (__questGuide), Greg's diamond
// (__glade.marker), the first-time arrow (__arrow + [data-hud=first-arrow]), the M194 tool beat ([data-tool-beat] / dial hint),
// HUD says ([data-say]), the prompt slot, the fold map / Greg's map ([data-greg-map]), the open panel). Harness = m145-m212-check.mts.
//   npx tsx scripts/m251-newborn-walk.mts [--url https://ather.games] [--out docs/looks/m251-2026-11-28]
import puppeteer, { type Page } from 'puppeteer-core'
import { veilDown, gladeAtVeil } from './lib/veil.mts'   // gladeAt = a full arrival (veil <= 6 s, keys ignored): wait it out, never a fixed settle
import { pickWilds, gateToWilds } from './lib/glade-gate.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { SETTLERS, SETTLEMENT } from '../src/app/shimmer/open/ather/first-settlement'
import { FIRST_STEPS_TITLE } from '../src/app/shimmer/open/ather/first-steps'
import { FOLD_TEXT } from '../src/app/shimmer/open/ather/garden-fold'
import { gladeKeepers, gladeNewbornSpot, gregInGlade } from '../src/app/shimmer/open/ather/glade-cluster'
import { setGladePeople } from '../src/app/shimmer/open/ather/glade-people'
import { parseTut, TOUR, type Stop } from '../src/app/shimmer/open/ather/glade-tutorial'
import { friendStart, nodeBeside, type Talker } from '../src/app/shimmer/open/ather/glade-friend-talk'
import { fennelStart, fennelScript } from '../src/app/shimmer/open/ather/glade-fennel-talk'
import { hasStick } from '../src/app/shimmer/open/ather/rinquest'
import { gladeNodes } from '../src/app/shimmer/open/ather/glade-nodes'
import { parseGladeLayer } from '../src/app/shimmer/open/ather/glade-layer'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { completeWalk } from './lib/walk.mts'   // M351 s3: a walkthrough block holds every key (E too) until its own input finishes it
const KEEP = { FIRST_STEPS_TITLE, FOLD_TEXT, ANSWERS }
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m251-2026-11-28')
const desk = false
mkdirSync(out, { recursive: true })
const LOG = `${out}/walk.jsonl`; writeFileSync(LOG, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), L = (id: string) => GLADE_LINES[id]?.text ?? (console.log(`(no line ${id})`), `<${id}>`)
let fails = 0, nodes = gladeNodes([], () => 0)
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
// M351 (Alex 12-01, KEEP THE LOCK): the walkthrough block after Greg's Wilds talk (W1-W5) and the later ones swallow E by design; every E
// here first finishes a block that is up with its own keys (same as m72 / m251-cutscene, cc6d6856)
const unwalk = async (p: Page, why: string) => { if (await p.evaluate(() => !!(window as any).__walk?.()?.step).catch(() => false)) console.log(`   ${why}: walkthrough finished with its own input [${(await completeWalk(p, { closeAfter: true })).join(',')}]`) }
const poll = async (f: () => Promise<unknown>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const T0 = Date.now(), late = () => Date.now() - T0 > 430000
async function open(seed?: Record<string, unknown>, born = false) {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })   // M446 s4: M305 (11-30) the game is DESKTOP ONLY: a 390 touch page gets the 'not compatible' screen, no __ather (12-06 edesk: 240 s timeout at 'start')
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
  const read = async (want: string[] = [], max = 16) => { const ls: string[] = [], all: string[] = []; for (let k = 0; k < max && (await opts()).length; k++) { await poll(async () => !!(await line()), 4000); ls.push(await line()); const o = await opts(); all.push(...o); await pick(want.find(w => o.includes(w))) } return { ls, all } }
  const greg = async (want: string[] = []) => { await A('open', 'greg'); await poll(async () => (await opts()).length > 0, 10000); const r = await read(want); await p.keyboard.press('Escape'); await sleep(400); return r }
  const journal = () => p.evaluate(() => { const j = (window as any).__journal?.(); return j ? { ids: j.entries.filter((e: any) => !e.struck).map((e: any) => e.id), fs: j.entries.find((e: any) => e.id === 'first-steps') ?? null, active: j.prefs.active } : null }) as Promise<any>
  const invHas = async (id: string) => ((JSON.parse(await store('open.inv.v1') ?? 'null')?.slots ?? []) as any[]).some(s => s?.id === id)
  const zone = (z: string, ms = 120000) => poll(async () => (await A('zone')) === z, ms)
  const load = async (q = '') => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__chain, { timeout: 240000 }); await sleep(2500) }
  if (born) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)
    for (let k = 0; k < 3 && !(await p.$('[data-creator-done]')); k++) { await p.evaluate(() => { let b: HTMLElement | null = null; for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"]')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) b = e; b?.click() }); await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 30000) }
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
    await sleep(1500); try { await dismissStartCard(p) } catch (e) { console.log('start card:', String(e).slice(0, 120)) }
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
  const gate = async () => { const g = { x: -212, z: 212 }, sx = g.x + 2.4, sz = g.z - 0.4; await veilDown(p); await A('gladeAt', sx, sz, Math.atan2(-(g.x - sx), -(g.z - sz))); await poll(() => p.evaluate(() => /the gate \(fold map\)/.test(document.body.innerText)), 15000); await unwalk(p, 'before E'); await p.keyboard.press('KeyE'); await pickWilds(p); ok(await zone('wilds'), 'through the gate: the Wilds'); await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500) }
  const settler = async (id: string) => { const s = SETTLERS.find(x => x.id === id)!, px = s.x + Math.sin(s.yaw) * 2.2, pz = s.z + Math.cos(s.yaw) * 2.2
    for (let k = 0; k < 4; k++) { await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1800); await unwalk(p, 'before E'); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 6000)) return read() }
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
      await unwalk(p, 'before E'); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 5000)) { const r = await read(); await p.keyboard.press('Escape'); await sleep(300); const t = await tut(), want = id === 'fennel' ? fennelScript(fennelStart(t0, !!q0 && hasStick(q0), 0)) : friendStart(t0, id as Talker, nodeBeside(id as Talker, f, nodes)).script
        if (t?.heard.includes(id) || t?.met?.includes(id)) { ok(r.ls.join('|') === want.map(L).join('|'), `${id}: the signed lines in order (${r.ls.length}/${want.length})${r.ls.join('|') === want.map(L).join('|') ? '' : ' ' + r.ls.join(' | ')}`); return true } }
    }
    return false
  }
  return { p, A, store, tut, chain, said, line, opts, read, greg, journal, invHas, zone, load, map, step, gate, settler, kill, friend, at }
}

type K = Awaited<ReturnType<typeof open>>
let n = 0
const census = (k: K) => k.p.evaluate(() => {
  const w = window as any, vis = (s: string) => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? (e.textContent ?? '').trim().slice(0, 90) || true : null }
  const qg = w.__questGuide ?? null, gm = document.querySelector<HTMLElement>('[data-greg-map]')
  return {
    bang: w.__questBang ? { on: w.__questBang.on, x: +(w.__questBang.x ?? 0).toFixed?.(1), z: +(w.__questBang.z ?? 0).toFixed?.(1) } : null,
    trail: qg ? { op: +(qg.trailOpacity ?? 0).toFixed(2), dots: (qg.trail ?? []).length, glare: qg.glareBearing != null ? Math.round(qg.glareBearing) : null, pillars: qg.pillars } : null,
    diamond: w.__glade?.marker ?? null,
    arrow: w.__arrow?.shown ? { id: w.__arrow.id, slot: w.__arrow.slot, dom: !!document.querySelector('[data-hud="first-arrow"]') } : (document.querySelector('[data-hud="first-arrow"]') ? 'dom-only' : null),
    toolBeat: vis('[data-tool-beat]'), dialHint: document.querySelector('[data-dial-hint="1"]')?.getAttribute('data-dial-btn') ?? null, toolPanel: document.querySelector('[data-tool-panel]')?.getAttribute('data-tool-panel') ?? null,
    says: [...document.querySelectorAll<HTMLElement>('[data-say]')].map(e => `${e.dataset.say}: ${(e.textContent ?? '').trim().slice(0, 80)}`),
    prompt: vis('[data-hud="prompt"]'),
    talk: vis('[data-talk-bubble]'), options: [...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').trim().slice(0, 40)),
    gregMap: gm ? gm.dataset.gregMap : null, foldMap: !!document.querySelector('[data-panel="fold-map"]'),
    panel: w.__ather?.panel?.() ?? null, zone: w.__ather?.zone?.() ?? null,
  }
})
async function beat(k: K, name: string, shot = true) {
  const id = String(++n).padStart(2, '0'), c = await census(k).catch(e => ({ err: String(e).slice(0, 120) })), t = await k.tut().catch(() => null), j = await k.journal().catch(() => null)
  const rec = { n: id, beat: name, s: Math.round((Date.now() - T0) / 1000), step: j?.fs?.note ?? null, journal: j?.ids ?? null,
    tut: t ? { greg: t.greg, heard: t.heard, met: t.met, gifts: t.gifts, b2: t.b2, m70: t.m70, dial: t.dial, folded: t.folded } : null, ...c }
  appendFileSync(LOG, JSON.stringify(rec) + '\n'); console.log(JSON.stringify(rec))
  if (shot) await k.p.screenshot({ path: `${out}/${id}-${name}.png` }).catch(() => {})
}
// a talk read line by line, recording the beats it passes: `mark(line) -> beat name | null`
async function talk(k: K, want: string[], mark: (l: string, i: number) => string | null, max = 30) {
  const ls: string[] = []
  for (let i = 0; i < max && (await k.opts()).length; i++) {
    await poll(async () => !!(await k.line()), 4000); const l = await k.line(); ls.push(l)
    const m = mark(l, i); if (m) { await sleep(m.startsWith('map') ? 900 : 300); await beat(k, m) }
    const o = await k.opts(); const w = want.find(x => o.includes(x))
    await k.p.evaluate((l: string | null) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => !l || (e.textContent ?? '').includes(l)); b?.click() }, w ?? null); await sleep(700)
    // M446 s4: M251 s3a (6ca50ff5) plays Greg's Wilds line as a map CUTSCENE (Greg's talk closed under it): record it, Skip hands the talk back
    // (m145-m212's skipCut; m251-cutscene-check owns the cutscene). 12-06 edesk: without it the walk stopped at greg.b1.wilds.1 and never left
    if (await poll(() => k.p.evaluate(() => !!document.querySelector('[data-cutscene]')), 2500)) {
      await beat(k, 'greg-wilds-cutscene'); await k.p.evaluate(() => document.querySelector<HTMLButtonElement>('[data-cutscene-skip]')?.click())
      await poll(() => k.p.evaluate(() => !document.querySelector('[data-cutscene]')), 8000); await poll(async () => (await k.opts()).length > 0, 5000) }
  }
  return ls
}
const walkTo = async (k: K, id: string) => { const f = await k.at(id); if (!f) return false; const x = f.x + Math.sin(f.yaw) * 1.8, z = f.z + Math.cos(f.yaw) * 1.8, yaw = Math.atan2(-(f.x - x), -(f.z - z)); await gladeAtVeil(k.p, k.A, x, z, yaw, 1500); await k.A('look', yaw, gladeKeepers().some(x => x.id === id) ? -0.15 : -0.55); await sleep(1200); return true }
let reached = 'start'
try {
  { const layer = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(layer.props); nodes = gladeNodes(layer.props ?? [], () => 0) }
  const k = await open(undefined, true), { p } = k
  await sleep(2000); await beat(k, 'spawn'); reached = 'spawn'
  // ── Greg, Beat 1 (and M236's map on the Wilds lines) ──
  const g = gregInGlade(); { const s = await p.evaluate(() => { const q = (window as any).__ather.state(); return { x: q.px, z: q.pz } }); await k.A('look', Math.atan2(-(g.x - s.x), -(g.z - s.z)), 0.12); await sleep(1200) }
  await beat(k, 'facing-greg')
  await k.A('open', 'greg'); await poll(async () => (await k.opts()).length > 0, 10000)
  const gl = await talk(k, [L('greg.b1.choice.a'), L('greg.b1.choice.b'), L('greg.b1.choice.c'), ANSWERS.more], (l, i) =>
    i === 0 ? 'greg-welcome' : l === L('greg.b1.moglins.1') ? 'greg-moglins' : l === L('greg.b1.spirits.3') ? 'greg-grimoire' : l === L('greg.b1.spirits.6') ? 'greg-spirits-end'
      : l === L('greg.b1.wilds.1') ? 'map-greg-wilds-1' : l === L('greg.b1.wilds.2') ? 'map-greg-wilds-2' : l === L('greg.b1.wilds.3') ? 'map-greg-wilds-3' : l === L('greg.b1.wilds.4') ? 'map-greg-wilds-4' : l === L('greg.b1.wilds.5') ? 'map-greg-wilds-5' : null)
  console.log('greg lines:', gl.length, gl.slice(-3).join(' | '))
  await sleep(1200); await beat(k, 'after-greg-b1'); reached = 'greg-b1'
  await poll(() => p.evaluate(() => !!(window as any).__walk?.()?.step), 8000); await beat(k, 'walk-block-after-wilds'); await unwalk(p, 'after greg.wilds (M351 W1-W5)')
  if (await p.evaluate(() => !!document.querySelector('[data-panel="fold-map"]'))) { await p.keyboard.press('Escape'); await sleep(900); await beat(k, 'after-greg-map-closed') }
  if (await p.evaluate(() => !!document.querySelector('[data-panel="options"]'))) { await p.keyboard.press('Escape'); await sleep(800) }
  // ── the tour, in the order the '!' points ──
  for (const s of TOUR) {
    if (late()) break
    const j = await k.journal(); const want = L(`quest.b1.step.${s}`); if (j?.fs?.note !== want) console.log(`tour: step says "${j?.fs?.note}" before ${s}`)
    await walkTo(k, s); await beat(k, `tour-${s}-approach`)
    for (let tr = 0; tr < 3; tr++) {
      await unwalk(p, 'before E'); await p.keyboard.press('KeyE'); if (await poll(async () => (await k.opts()).length > 0, 5000)) { await talk(k, [], (_l, i) => (i === 0 ? `tour-${s}-talk` : null)); break }
      await walkTo(k, s)
    }
    await p.keyboard.press('Escape'); await sleep(900)
    if (await p.evaluate(() => !!document.querySelector('[data-panel="options"]'))) { await p.keyboard.press('Escape'); await sleep(700) }
    await beat(k, `tour-${s}-after`, s === 'otto' || s === 'bonn' || s === TOUR[TOUR.length - 1]); reached = `tour-${s}`
  }
  if (late()) throw new Error('time box: stopped after the tour')
  // ── Greg, Beat 2 ──
  await k.A('open', 'greg'); await poll(async () => (await k.opts()).length > 0, 10000)
  await talk(k, [L('greg.b2.choice.go')], (l) => (l === L('greg.b2.ask.1') ? 'greg-b2-ask' : l === L('greg.b2.go') ? 'greg-b2-go' : null))
  await p.keyboard.press('Escape'); await sleep(900); await beat(k, 'after-greg-b2'); reached = 'greg-b2'
  // ── the gate ──
  { const gt = { x: -212, z: 212 }, sx = gt.x + 2.4, sz = gt.z - 0.4; await veilDown(p); await k.A('gladeAt', sx, sz, Math.atan2(-(gt.x - sx), -(gt.z - sz))); await poll(() => p.evaluate(() => /E · the gate( \(fold map\))?/.test(document.body.innerText)), 15000); await beat(k, 'gate-prompt'); await unwalk(p, 'before E'); await p.keyboard.press('KeyE'); await sleep(1500); await beat(k, 'gate-fold-map'); await gateToWilds(p) }   // M446 s5: while First Steps runs the gate goes STRAIGHT to the Wilds (M251 s2), no map
  ok(await k.zone('wilds'), 'through the gate: the Wilds'); await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500)
  await beat(k, 'wilds-arrival'); reached = 'gate'
  // ── Chamomile ──
  { const s = SETTLERS.find(x => x.id === 'chamomile')!, px = s.x + Math.sin(s.yaw) * 2.2, pz = s.z + Math.cos(s.yaw) * 2.2
    for (let tr = 0; tr < 4; tr++) { await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1800); await beat(k, 'chamomile-approach', tr === 0); await unwalk(p, 'before E'); await p.keyboard.press('KeyE'); if (await poll(async () => (await k.opts()).length > 0, 6000)) { await talk(k, [], (l, i) => (i === 0 ? 'chamomile-arrive' : null)); break } } }
  await p.keyboard.press('Escape'); await sleep(900); await beat(k, 'after-chamomile'); reached = 'chamomile'
  if (late()) throw new Error('time box: stopped after Chamomile')
  // ── the big one (combat driven by the harness hooks, as m146 does) ──
  const t1 = await k.tut(), node = ((await k.A('nodes')) as any[] ?? []).find(x => x.id === t1?.m70node)
  if (node) { await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 18, 0), node.x, node.z); await poll(() => p.evaluate(() => !!(window as any).__ather.combat().champ), 60000); await sleep(2500); await beat(k, 'bigone-wakes'); await k.kill(node); await sleep(1500); await beat(k, 'bigone-down'); reached = 'bigone' }
  if (late()) throw new Error('time box: stopped after the big one')
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), SETTLEMENT.x + 3, SETTLEMENT.z + 3); await sleep(3000)
  { const s = SETTLERS.find(x => x.id === 'chamomile')!, px = s.x + Math.sin(s.yaw) * 2.2, pz = s.z + Math.cos(s.yaw) * 2.2
    for (let tr = 0; tr < 4; tr++) { await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1800); await unwalk(p, 'before E'); await p.keyboard.press('KeyE'); if (await poll(async () => (await k.opts()).length > 0, 6000)) { await talk(k, [], (l, i) => (i === 0 ? 'chamomile-thanks' : null)); break } } }
  await p.keyboard.press('Escape'); await sleep(900); await beat(k, 'after-thanks'); reached = 'thanks'
  // ── home to Greg: the fold ──
  await k.A('travel', { kind: 'glade' }); await k.zone('glade'); await sleep(2500); await beat(k, 'glade-return')
  await k.A('open', 'greg'); await poll(async () => (await k.opts()).length > 0, 10000)
  await talk(k, [], (_l, i) => (i === 0 ? 'greg-fold-offer' : null), 6)
  await p.keyboard.press('Escape'); await sleep(900); await beat(k, 'after-fold-offer'); reached = 'fold-offer'
} catch (e) { console.log('STOPPED:', String(e).slice(0, 300)) } finally { await br.close() }
console.log(`reached: ${reached} · page errors ${errs.length} ${errs.slice(0, 3).join(' | ')} · ${Math.round((Date.now() - T0) / 1000)} s`); process.exit(0)
