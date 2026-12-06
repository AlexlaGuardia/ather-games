// (harness copied from m251-newborn-walk.mts) BETA M251 s1: ONE fresh-newborn walk of the tutorial AS IT RUNS on prod (390x844 touch, anonymous, keyless). Not a pass/fail
// check: a RECORD. At each beat: a shot docs/looks/m251-2026-11-28/NN-<beat>.png + one JSON line (tut save, journal step, and a
// census of every guide visible: the '!' (__questBang), quest-guide trail/glare/pillars (__questGuide), Greg's diamond
// (__glade.marker), the first-time arrow (__arrow + [data-hud=first-arrow]), the M194 tool beat ([data-tool-beat] / dial hint),
// HUD says ([data-say]), the prompt slot, the fold map / Greg's map ([data-greg-map]), the open panel). Harness = m145-m212-check.mts.
//   npx tsx scripts/m251-newborn-walk.mts [--url https://ather.games] [--out docs/looks/m251-2026-11-28]
import puppeteer, { type Page } from 'puppeteer-core'
import { pickWilds } from './lib/glade-gate.mts'
import { completeWalk, pastWalk } from './lib/walk.mts'   // M351 s3: past a walkthrough block with its own keys (Alex 12-01: the lock holds Esc)
import { veilDown } from './lib/veil.mts'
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
const KEEP = { FIRST_STEPS_TITLE, FOLD_TEXT, ANSWERS }
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m251-2026-11-28/final')
const desk = false
mkdirSync(out, { recursive: true })
const PART = (() => { const i = process.argv.indexOf('--part'); return i > 0 ? process.argv[i + 1] : 'both' })()
const LOG = `${out}/director-${PART}.jsonl`; writeFileSync(LOG, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), L = (id: string) => GLADE_LINES[id]?.text ?? (console.log(`(no line ${id})`), `<${id}>`)
let fails = 0, nodes = gladeNodes([], () => 0)
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = [], cerrs: string[] = [], bpBad: string[] = []; let bpSeen = 0   // M251 tidy: house-blueprints asks (Wilds entry) that 404 / fail
const poll = async (f: () => Promise<unknown>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const T0 = Date.now(), late = () => Date.now() - T0 > 460000
async function open(seed?: Record<string, unknown>, born = false, owner = false) {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error') cerrs.push(`${m.text().slice(0, 120)} @ ${m.location()?.url ?? '?'}`) })
  p.on('response', r => { if (!r.url().includes('/house-blueprints')) return; bpSeen++; if (r.status() >= 400) bpBad.push(`${r.status()} ${r.url().replace(/^.*house-blueprints/, '')}`) })
  p.on('requestfailed', r => { if (r.url().includes('/house-blueprints')) bpBad.push(`failed ${r.url().replace(/^.*house-blueprints/, '')}`) })
  if (owner) { await p.goto(`${url}/owner?key=${encodeURIComponent(process.env.OWNER_KEY ?? '')}`, { waitUntil: 'networkidle2', timeout: 60000 }) }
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
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${owner ? '&tut=debug' : ''}`, { waitUntil: 'load', timeout: 240000 })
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
  const gate = async () => { const g = { x: -212, z: 212 }, sx = g.x + 2.4, sz = g.z - 0.4; await A('gladeAt', sx, sz, Math.atan2(-(g.x - sx), -(g.z - sz))); await poll(() => p.evaluate(() => /the gate \(fold map\)/.test(document.body.innerText)), 15000); await p.keyboard.press('KeyE'); await pickWilds(p); ok(await zone('wilds'), 'through the gate: the Wilds'); await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500) }
  const settler = async (id: string) => { const s = SETTLERS.find(x => x.id === id)!, px = s.x + Math.sin(s.yaw) * 2.2, pz = s.z + Math.cos(s.yaw) * 2.2
    for (let k = 0; k < 4; k++) { await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1800); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 6000)) return read() }
    return { ls: [] as string[], all: [] as string[] } }
  const kill = async (n: { x: number; z: number }) => {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 18, 0), n.x, n.z)
    // 12-02: 60 s timed out on the edesk (1201-150318: the wilds stream in slowly there); 150 s, and a miss says where it stood
    const woke = await poll(async () => { return !!(await p.evaluate(() => !!(window as any).__ather.combat().champ)) }, 150000)
    ok(woke, `its champion wakes${woke ? '' : ' (NEVER came in 150 s: keeper at ' + JSON.stringify(await p.evaluate(() => { const q = (window as any).__ather.state(); return { x: +q.px.toFixed(0), z: +q.pz.toFixed(0) } }).catch(() => null)) + ', node ' + Math.round(n.x) + ',' + Math.round(n.z) + ')'}`)
    await poll(() => p.evaluate(() => (window as any).__ather.combat().champ?.state !== 'rise'), 90000)
    // 12-02 play-skinstep: M357's champ2 is the DEFAULT since 2c0af3f0 (12-02 10:33). Its body is up at bodyY 3.0 (rooted) /
    // 2.65 (torn free), forward of its feet, so the old round at feet + 1.7 m (the old body's centre) passed UNDER it; and a bar break
    // is a stagger, not a submerge. So: each round starts INSIDE the body it is fired at (rounds test the champion first, so a Hollow
    // in the way cannot eat it), hp is held at 1 until the bar it was on breaks, and the wait ends on a bar change, a submerge or the
    // champion gone. (edesk 1202-123200 sat 150 s at bar 2, hp 60: every round missed while it fed and re-gathered.)
    const breakIt = async () => {
      const bar0 = await p.evaluate(() => (window as any).__ather.combat().champ?.bar ?? -1)
      for (let r = 0; r < 4; r++) {   // play-M351s3: a walkthrough card up (W11 PAUSES the fight): let go, complete it, go on
      await p.waitForFunction((b0: number) => {
        const c = (window as any).__ather.combat(), ch = c.champ
        if ((window as any).__walk?.()?.step) return true
        if (!ch || ch.state === 'submerge' || ch.bar !== b0) return true
        c.keeper.hp = c.keeper.maxHp; c.keeper.sinceShot = 99; c.keeper.ammo = 12; c.keeper.reloading = 0; c.keeper.bloom = 0
        if (ch.state !== 'rise' && ch.state !== 'home') { ch.hp = Math.min(ch.hp, 1); if (!ch.tearing && ch.state !== 'recover') { ch.state = 'recover'; ch.t = 30 } }
        const big = ch.root !== undefined, by = !big ? 1.7 : ch.root === 0 ? 2.65 : 3.0, bz = !big ? 0 : ch.root === 0 ? 1.25 : 0.75
        const x = ch.x + Math.sin(ch.yaw) * bz, z = ch.z + Math.cos(ch.yaw) * bz
        c.rounds.push({ x, y: ch.y + by, z: z + 0.3, vx: 0, vy: 0, vz: -2, life: 1, dmg: 10, crit: 16 })
        return false
      }, { timeout: 150000, polling: 400 }, bar0).catch(async (e) => { console.log('  breakIt stuck:', JSON.stringify(await p.evaluate(() => { const c = (window as any).__ather.combat(), ch = c.champ; return { champ: ch && { state: ch.state, hp: ch.hp, bar: ch.bar, t: ch.t, root: ch.root, tearing: ch.tearing }, walk: (window as any).__walk?.() ?? null, keeperHp: c.keeper?.hp, rounds: c.rounds?.length } }).catch(() => null))); throw e })
      if (!(await p.evaluate(() => (window as any).__walk?.()?.step))) break
      await completeWalk(p) }
    }
    /** hittable again (or gone): the old champion rises out of its submerge; the reworked one only staggers */
    const back = (bar: number) => pastWalk(p, new Function(`const ch = window.__ather.combat().champ; return !ch || (ch.bar === ${bar} && ch.state !== 'submerge' && ch.state !== 'rise')`) as () => unknown)
    await breakIt()
    await back(1)
    await breakIt()
    await back(2)
    await breakIt()
    ok(await poll(() => p.evaluate(() => !(window as any).__ather.combat().champ), 60000), 'the big one is down')
    // 12-02 play-skinstep (M351 x M364): the F card ('Hold "F" for your mana skin') comes up once the fight is calm, if a hit owed
    // it. A player HOLDS F the way the card says (2.5 s, past M364's 0.25 s tap window and the skin's 1 s stall): the step ends and the
    // hold reaches the skin through the lock (the step passes its key on).
    // a run where the keeper took no hit after W11 owes no F card: one floater spit at the keeper (its own hurt path) is the next hit
    // (run 1202-125617: with the fight's hits all healed, the FIRST hit is W11's, so its R card is finished, then one more hit for F)
    const fUp = () => p.evaluate(() => (window as any).__walk?.()?.step === 'F1')
    const spit = () => p.evaluate(() => {
      const c = (window as any).__ather.combat(), s = (window as any).__ather.state(), y0 = s.py ?? s.y ?? 0
      if (c.skin) c.skin.cur = 0   // run 1202-130245: a skin up takes the hit whole (no 'hurt', no card)
      for (let i = -4; i <= 4; i++) c.spits.push({ x: c.keeper.at.x, y: y0 + i * 0.5, z: c.keeper.at.z, vx: 0, vy: 0, vz: 0, life: 0.3, dmg: 6 })
    })
    for (let k = 0; k < 3 && !(await poll(fUp, 6000)); k++) {
      const w = await p.evaluate(() => (window as any).__walk?.() ?? null) as any
      if (w?.step) await completeWalk(p)
      else if (!w?.owed) await spit()
      else await poll(async () => !!(await p.evaluate(() => (window as any).__walk?.()?.step)), 30000)
    }
    if (await poll(fUp, 45000)) {
      // Alex 12-02: the card closes ONLY at FULL charge (skinStep's full tick -> use-skin-charge SKIN_FULL_EVENT); a short hold leaves it
      await p.evaluate(() => { const A = (window as any).__ather; A.setMana?.(100); const c = A.combat(); if (c?.skin) c.skin.cur = 0 })
      await p.keyboard.down('KeyF'); await sleep(600); await p.keyboard.up('KeyF'); await sleep(1500)
      ok(await fUp(), 'F card: a tap / short hold of F leaves the card up')
      await p.keyboard.down('KeyF'); await sleep(2500)
      const mid = await p.evaluate(() => ({ step: (window as any).__walk?.()?.step ?? null, held: !!(window as any).__skin?.held?.(), skin: (window as any).__skin?.cur?.() ?? null }))
      const closed = await poll(async () => !(await fUp()), 150000)   // game time 1 s stall + 5 s fill; edesk ~3 fps with dt clamped 0.1
      const end = await p.evaluate(() => ({ skin: (window as any).__skin?.cur?.() ?? null, full: (window as any).__sfx?.asked?.()['mana-skin-full'] ?? 0 }))
      await p.keyboard.up('KeyF'); await sleep(800)
      ok(mid.held, `F card: the hold reaches the mana skin through the lock (held ${mid.held}, skin ${mid.skin})`)
      ok(closed && (await tut())?.walk?.skin === 'done' && end.skin !== null && end.skin >= 99.9 && end.full > 0, `F card: held to FULL ends the skin step, saved done, cue asked (${JSON.stringify(end)})`)
    } else console.log(`INFO F card: not owed this run (${JSON.stringify(await p.evaluate(() => { const c = (window as any).__ather.combat(); return { walk: (window as any).__walk?.() ?? null, hp: c.keeper.hp, skin: c.skin?.cur ?? null } }))} tut.walk ${JSON.stringify((await tut())?.walk ?? null)})`)
  }
  const at = async (id: string) => gladeKeepers().find(x => x.id === id) ?? ((await p.evaluate(() => (window as any).__glade?.folk ?? [])) as any[]).find(x => x.id.endsWith(`:${id}`))
  const friend = async (id: string) => {
    for (let k = 0; k < 4; k++) {
      const f = await at(id), t0 = parseTut(await tut())!, q0 = await p.evaluate(() => (window as any).__rinquest?.quest?.() ?? null) as any
      if (!f) { await sleep(1500); continue }
      const x = f.x + Math.sin(f.yaw) * 1.8, z = f.z + Math.cos(f.yaw) * 1.8, yaw = Math.atan2(-(f.x - x), -(f.z - z))
      await A('gladeAt', x, z, yaw); await sleep(1500); await A('look', yaw, gladeKeepers().some(x => x.id === id) ? -0.15 : -0.55); await sleep(1200)
      await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 5000)) { const r = await read(); await p.keyboard.press('Escape'); await sleep(300); const t = await tut(), want = id === 'fennel' ? fennelScript(fennelStart(t0, !!q0 && hasStick(q0), 0)) : friendStart(t0, id as Talker, nodeBeside(id as Talker, f, nodes)).script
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
  if (shot) await k.p.screenshot({ path: `${out}/p${PART}-${id}-${name.replace(/[^\w.-]+/g, '-')}.png` }).catch(() => {})
}
// a talk read line by line, recording the beats it passes: `mark(line) -> beat name | null`
async function talk(k: K, want: string[], mark: (l: string, i: number) => string | null, max = 30) {
  const ls: string[] = []
  for (let i = 0; i < max && (await k.opts()).length; i++) {
    await poll(async () => !!(await k.line()), 4000); const l = await k.line(); ls.push(l)
    const m = mark(l, i); if (m) { await sleep(m.startsWith('map') ? 900 : 300); await beat(k, m) }
    const o = await k.opts(); const w = want.find(x => o.includes(x))
    await k.p.evaluate((l: string | null) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => !l || (e.textContent ?? '').includes(l)); b?.click() }, w ?? null); await sleep(700)
  }
  return ls
}
// 12-02 (1202-133234 + 134133 probes: the E reached the page's key handler with near() = the friend, and opened nothing): 'gladeAt' is
// an ARRIVAL (page.tsx arrive(): the veil goes up, the zone remounts, the veil lifts when the new zone has warmed, up to 6 s), and the
// page ignores every key under the veil (`if (fade) return`), and drops a second arrive() while one is still veiled. On a slow edesk the
// veil outlasted the old fixed 1.5 + 1.2 s settle, so each E went in under it. A player walks up and never has a veil there: the
// check waits for the veil to lift (before the jump too, so the jump is not dropped) before it reads or presses anything.
const veilDownK = (k: K, ms = 12000) => veilDown(k.p, ms)   // shared wait: scripts/lib/veil.mts
const walkTo = async (k: K, id: string) => { const f = await k.at(id); if (!f) return false; const x = f.x + Math.sin(f.yaw) * 1.8, z = f.z + Math.cos(f.yaw) * 1.8, yaw = Math.atan2(-(f.x - x), -(f.z - z)); await veilDownK(k); await k.A('gladeAt', x, z, yaw); await sleep(600); if (!(await veilDownK(k))) console.log(`INFO walkTo ${id}: the arrival veil was still up after 12 s`); await sleep(900); await k.A('look', yaw, gladeKeepers().some(x => x.id === id) ? -0.15 : -0.55); await sleep(1200); return true }
// 12-02 (1202-130245/131034/132027: E at Bonn / Hazel opened no talk 3 times, beat stuck at 7 / 10): walk up and press E the way a
// player does. A walkthrough card that came up on the way (a block starts whenever the screen is free) holds every key but its own, E
// included: the player reads its card and does what it says, so the check finishes it with its own input first (completeWalk), and says
// so. An E that still opens nothing is logged with what the page had up (walk / prompt / panel / pointer lock / focus) and a shot.
async function talkAt(k: K, id: string): Promise<boolean> {
  const { p } = k
  await walkTo(k, id)
  // where an E goes: document capture (past every window capture listener) and window bubble (the page's own key handler)
  await p.evaluate(() => { const w = window as any; if (w.__eProbe) return; w.__eProbe = { doc: 0, bub: 0, def: 0 }
    document.addEventListener('keydown', e => { if (e.code === 'KeyE') w.__eProbe.doc++ }, true)
    window.addEventListener('keydown', e => { if (e.code === 'KeyE') { w.__eProbe.bub++; if (e.defaultPrevented) w.__eProbe.def++; w.__eProbe.veilAtE = (document.querySelector('[data-veil="fade"]') as HTMLElement | null)?.style.opacity ?? null } }) })
  for (let tr = 0; tr < 3; tr++) {
    const w = await p.evaluate(() => (window as any).__walk?.() ?? null) as { block: string | null; step: string | null } | null
    if (w?.step) { const d = await completeWalk(p, { closeAfter: true }); console.log(`INFO ${id}: walkthrough ${w.block} ${w.step} was up before E (it holds E): finished with its own input [${d.join(',')}]`) }
    await p.keyboard.press('KeyE')
    if (await poll(async () => (await k.opts()).length > 0, 5000)) return true
    const diag = await p.evaluate(() => ({ walk: (window as any).__walk?.() ?? null, prompt: (document.querySelector('[data-hud="prompt"]') as HTMLElement | null)?.innerText ?? null,
      panel: (window as any).__ather?.panel?.() ?? null, lock: !!document.pointerLockElement, focus: document.activeElement?.tagName ?? null, vis: document.visibilityState,
      cut: !!document.querySelector('[data-cutscene]'), talkEl: !!document.querySelector('[data-talk-option]'), probe: (window as any).__eProbe,
      near: (() => { const n = (window as any).__ather?.near?.(); return n ? { kind: n.kind, id: n.id ?? n.f ?? null } : null })(), st: (() => { try { const q = (window as any).__ather.state(); return { held: q.held ?? null, stance: q.stance ?? null } } catch { return null } })() }))
    console.log(`INFO ${id}: E #${tr + 1} opened no talk: ${JSON.stringify(diag)}`)
    await p.screenshot({ path: `${out}/p${PART}-noTalk-${id}-${tr + 1}.png` }).catch(() => {})
    await walkTo(k, id)
  }
  return false
}

// ── BETA M251 s2 THE TUTORIAL DIRECTOR on prod: at each beat exactly ONE guide drew, and it is Part B's (window.__tutBeat: each guide
// reports itself when it draws: bang / trail / arrow / dial / diamond / compass / pin). A trail beat = the trail + the '!' at its head
// (one guide, the route). The journal holds First Steps only. Part 1 = an anonymous newborn, beats 1-11. Part 2 = owner ?tut=debug,
// jump to 17, 18 (the gate goes STRAIGHT to the Wilds), 19-24; the big one drops 100 grey matter.
//   OWNER_KEY=... npx tsx scripts/m251-director-check.mts [--url https://ather.games] [--part 1|1b|2|both]  (1 = Part B's order, the map runs to its end; 1b = the one-talk path, Esc skips the map)
import { SCRIPT, guideHere } from '../src/app/shimmer/open/ather/tutorial-script'
import { BANG_SHOW } from '../src/app/shimmer/open/shared/quest-bang'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const part = flag('--part', 'both')
const tb = (k: K) => k.p.evaluate(() => (window as any).__tutBeat?.() ?? null) as Promise<{ on: boolean; beat: string | null; n: number; kind: string; guides: string[] } | null>
// M350 (Alex 12-01): the '!' spot rides the compass too (its glare), so a bang / trail beat draws the compass with it (MEANING MOVED)
const KIND_SET: Record<string, string> = { bang: 'bang,compass', trail: 'bang,compass,trail', arrow: 'arrow', dial: 'dial', none: '' }
async function guide(k: K, tag: string, wantBeat: string | RegExp, settle = 1800) {
  // M351 s2: a later walkthrough block (W7-W12: skills / map / gun / reload) that came up on the way is ended with Esc, as W1-W5 is
  // at beat 6.5 (scripts/m351-walkthrough-check.mts walks them); the dial's W6 is left up: its click below is the dial beat's own
  if (await k.p.evaluate(() => { const w = document.querySelector('[data-walk]')?.getAttribute('data-walk'); return !!w && w !== 'dial' })) await completeWalk(k.p)
  let r = await tb(k)
  await poll(async () => { r = await tb(k); return !!r && (typeof wantBeat === 'string' ? r.beat === wantBeat : wantBeat.test(r.beat ?? '')) }, 12000)
  await sleep(settle); r = await tb(k)
  const z = await k.A('zone') as string, b = SCRIPT.find(x => x.id === r?.beat)
  // 12-02: the markers are read once they HAVE drawn: a poll up to ~8 s for the set the beat's kind wants (a fixed settle read the '!' and
  // the trail before they drew: 1201-152157, 1202-104921). The poll ends early; a set that never comes is still read and fails below.
  const wantSet = (b ? guideHere(b, { zone: (z === 'glade' || z === 'wilds' || z === 'plot' ? z : 'other') as any, cutscene: false, mapSeen: true, arrowDone: true }, (await k.opts()).length > 0 || r?.beat === 'map').kind : 'none')
  await poll(async () => { r = await tb(k); return [...(r?.guides ?? [])].sort().join(',') === KIND_SET[wantSet] }, 8000)
  const talking = (await k.opts()).length > 0 || r?.beat === 'map' || (await k.p.evaluate(() => !!((window as any).__ather?.panel?.() ?? document.querySelector('[data-cutscene]'))))   // a cutscene has the screen whichever beat is current
  const want = b ? guideHere(b, { zone: (z === 'glade' || z === 'wilds' || z === 'plot' ? z : 'other') as any, cutscene: false, mapSeen: true, arrowDone: true }, talking).kind : 'none'
  const got = [...(r?.guides ?? [])].sort().join(',')
  const j = await k.journal()
  ok(!!r && (typeof wantBeat === 'string' ? r.beat === wantBeat : wantBeat.test(r.beat ?? '')), `${tag}: beat ${r?.n} ${r?.beat} (want ${wantBeat})`)
  ok(r?.kind === want && got === KIND_SET[want], `${tag}: guides drawn [${got}] = Part B's ${want} (director says ${r?.kind}, zone ${z})`)
  ok((j?.ids ?? []).every((id: string) => id === 'first-steps'), `${tag}: journal holds First Steps only [${j?.ids}]`)
  // M350 s3: the '!' is DRAWN only within BANG_SHOW m (the probe's 'bang' = armed); assert what it shows at the player's distance
  if (want === 'bang' || want === 'trail') {
    const qb = await k.p.evaluate(() => (window as any).__questBang ?? null) as { on?: boolean; shown?: boolean; dist?: number } | null
    ok(!!qb?.on && qb.shown === ((qb.dist ?? 1e9) < BANG_SHOW), `${tag}: the '!' ${qb?.shown ? 'shows' : 'is hidden'} at ${qb?.dist} m (shows only inside ${BANG_SHOW} m)`)
  }
  await beat(k, tag, true)
}
const pickOpt = async (k: K, want: string[]) => { const o = await k.opts(); const w = want.find(x => o.includes(x)); await k.p.evaluate((l: string | null) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => !l || (e.textContent ?? '').includes(l)); b?.click() }, w ?? null); await sleep(700) }
let reached = 'start'
try {
  { const layer = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(layer.props); nodes = gladeNodes(layer.props ?? [], () => 0) }
  p1: if (part === '1' || part === '1b' || part === 'both') {
    const variant = part === '1b' ? 'b' : 'a'
    const k = await open(undefined, true), { p } = k
    await sleep(2000)
    await guide(k, '01-wake', 'wake'); reached = 'wake'
    await k.A('open', 'greg'); await poll(async () => (await k.opts()).length > 0, 10000)
    await guide(k, '02-greg-talk', /^(wake|greg-talk)$/, 1500)
    const [cA, cB, cC] = ['a', 'b', 'c'].map(x => L(`greg.b1.choice.${x}`))
    if (variant === 'b') {
      // 1b: the one-talk path (Moglins?, Spirits?, The Wilds? without closing), Esc skips the map
      await talk(k, [cA, cB, cC, ANSWERS.more], () => null)
      ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-cutscene]')), 8000), '1b: The Wilds? line 1 -> the map cutscene starts')
      await guide(k, '1b-05-map-cutscene', /^(map|grimoire)$/, 1500)
      await p.keyboard.press('Escape')
      const samp: string[] = []; for (let q = 0; q < 30; q++) { samp.push(await p.evaluate(() => `${document.querySelector('[data-cutscene]') ? 'C' : '-'}${(window as any).__ather?.panel?.()?.kind ?? (window as any).__ather?.panel?.() ?? '0'}:${document.querySelectorAll('[data-talk-option]').length}`)); await sleep(100) }
      console.log('  after Esc (cutscene/panel:options every 100 ms):', samp.join(' '))
      ok(await poll(() => p.evaluate(() => !document.querySelector('[data-cutscene]')), 3000), '1b: Esc skips the cutscene')
      ok(await poll(async () => (await k.line()) === L('greg.b1.wilds.2'), 6000), `1b: back in Greg's talk on wilds.2 ("${(await k.line()).slice(0, 40)}")`)
      const ls = await talk(k, [ANSWERS.more, ANSWERS.bye], () => null)
      ok(ls.join('|') === ['greg.b1.wilds.2', 'greg.b1.wilds.3', 'greg.b1.wilds.4'].map(L).join('|'), `1b: wilds.2-4 read in order (${ls.length})`)
      ok((await k.tut())?.greg?.wilds === true, '1b: greg.wilds set (sent to Bonn)')
      // M282 s2 (d43aa1eb): the grimoire arrow beat moved to the garden opening (script beat 23.2, after Greg's fold): Bonn is next now
      await guide(k, '1b-07-bonn', 'bonn', 1500); reached = 'bonn'
      await p.close(); break p1
    }
    // 1: Part B's order. Moglins?, Spirits?, then "Back soon" -> beat 4 the Wilds ask (M282 s2 moved beat 3, the grimoire arrow, to the
    //    garden opening: tutorial-script.ts n 23.1 / 23.2, after Greg's fold; part 1 ends at the tour, before it)
    const l2 = await talk(k, [cA, cB, ANSWERS.more, ANSWERS.bye], () => null)
    ok(l2.includes(L('greg.b1.spirits.6'))   /* 11-30 sweep: M282 s1+s2 (d43aa1eb) retired b1.spirits.3-5; .6 is the branch's last line */ && !(await k.opts()).length, `beat 2: Moglins? + Spirits? heard, talk closed (${l2.length} lines)`)
    await guide(k, '04-wilds-ask (talk away: ! on Greg)', 'wilds-ask', 1200); reached = 'wilds-ask'
    await k.A('open', 'greg'); await poll(async () => (await k.opts()).length > 0, 10000)
    // play-M351s3: the stage sampler goes in BEFORE the click that starts the map (on a loaded edesk the 4.5 s 'clear' stage was over
    // before a sampler installed after the start poll ran: 12-01 runs read 'ripple -> dark' / nothing)
    // (+ the Esc stamp below: added now, before Greg's talk reopens, so the talk's own capture listener is after it; only the guard is before)
    await p.evaluate(() => { const w = window as any; w.__escAt = -1; addEventListener('keydown', e => { if (e.code === 'Escape' && w.__escAt === null) w.__escAt = performance.now() }, true) })
    await p.evaluate(() => { const w = window as any; w.__stages = []; setInterval(() => { const v = document.querySelector('[data-greg-map]')?.getAttribute('data-greg-map'); if (v && w.__stages[w.__stages.length - 1] !== v) w.__stages.push(v) }, 100) })   // the stages, as the page shows them (screenshots are too slow to sample a 15 s cutscene)
    await talk(k, [cC, ANSWERS.more], () => null, 2)   // the hub -> The Wilds? -> wilds.1 -> "And then?"
    ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-cutscene]')), 8000), 'beat 5: the map cutscene starts after wilds.1')
    await guide(k, '05-map-cutscene', 'map', 1200); reached = 'map'
    // M251 tidy: the keeper presses Esc ONCE right as the map runs out (a beat late to skip it): it must not close Greg's talk
    await p.evaluate(() => { const w = window as any; w.__cutGoneAt = null; const mo = new MutationObserver(() => { if (!document.querySelector('[data-cutscene]') && w.__cutGoneAt === null) { w.__cutGoneAt = performance.now(); mo.disconnect() } }); mo.observe(document.body, { childList: true, subtree: true }) })
    const ranOut = await p.waitForFunction(() => !document.querySelector('[data-cutscene]'), { polling: 'raf', timeout: 25000 }).then(() => true, () => false)
    ok(ranOut, 'beat 5: the cutscene runs to its end by itself')
    // 350 ms on: past the overlay's own Esc listener (it lingers a frame after the overlay leaves the DOM and eats a raf-quick press)
    // The guard is time-based (cutscene.ts CUTSCENE_RESUME_GUARD_MS = 1000 ms from the runner's end, unit-tested in cutscene.test.ts #6). On a
    // frame-starved box the overlay leaves the DOM a frame or more after the runner ended, so '350 ms after the DOM' can land past the window
    // and the Esc then rightly closes the talk (sweep 11-30). So: the press goes in at once (100 ms), the gap DOM-gone -> press is measured;
    // closed with the press inside 700 ms = FAIL (the guard is broken), closed later = load (no verdict), and the talk is reopened to go on.
    // play-M351s3: the gap is now read where the guard reads it, IN THE PAGE: a window capture listener (added after the guard's, so it
    // never hears an Esc the guard swallowed) stamps the Escape's arrival. On a loaded edesk a CDP key press lands in the page a second
    // or more after it was sent (12-01: 237 ms sent-side, the talk closed), which is load, not a broken guard. escAt null = swallowed.
    if (ranOut) { await sleep(100); const before = await k.line()
      await p.evaluate(() => { (window as any).__escAt = null })
      await p.keyboard.press('Escape'); await sleep(1200)
      const escAt = await p.evaluate(() => (window as any).__escAt) as number | null, cutAt = await p.evaluate(() => (window as any).__cutGoneAt) as number | null
      const gap = escAt === null ? 0 : escAt - (cutAt ?? escAt)
      console.log(`  beat 5 Esc: talk before "${before.slice(0, 30)}", ${escAt === null ? 'swallowed by the guard' : `reached the page ${gap.toFixed(0)} ms after the overlay left`}`)
      const open5 = (await k.opts()).length > 0 && (await k.line()) === L('greg.b1.wilds.2')
      if (open5 || gap < 700) ok(open5, `beat 5: Esc right as the map ends (${gap.toFixed(0)} ms after the overlay left) leaves Greg's talk open on wilds.2 ("${(await k.line()).slice(0, 40)}")`)
      else { console.log(`  load: the Esc went in ${gap.toFixed(0)} ms after the overlay left (past the 1 s guard on this box) and closed the talk: no verdict; reopening Greg`)
        await k.A('open', 'greg'); await poll(async () => (await k.opts()).length > 0, 10000) } }
    { const st = await p.evaluate(() => (window as any).__stages) as string[]; ok(st.join(',') === 'clear,ripple,dark', `beat 5: the map's stages ran on the timer: ${st.join(' -> ')}`) }
    ok(await poll(async () => (await k.line()) === L('greg.b1.wilds.2'), 6000), `beat 5 -> 6: back in Greg's talk on wilds.2 ("${(await k.line()).slice(0, 40)}")`)
    await guide(k, '06-wilds-lines', 'wilds-lines', 600)
    const l6 = await talk(k, [ANSWERS.more, ANSWERS.bye], () => null)
    ok(l6.join('|') === ['greg.b1.wilds.2', 'greg.b1.wilds.3', 'greg.b1.wilds.4'].map(L).join('|'), `beat 6: wilds.2-4 read in order (${l6.length})`)
    ok((await k.tut())?.greg?.wilds === true && !(await k.opts()).length, 'beat 6: greg.wilds set, talk closed')
    // M351 s1: the guided walkthrough (beat 6.5, lock-step W1-W5) starts here; scripts/m351-walkthrough-check.mts walks it, this one
    // ends it with Esc (the hub's rule: Esc during a lock ends the block) and goes on to Bonn
    if (await poll(() => p.evaluate(() => !!document.querySelector('[data-walk]')), 6000)) await completeWalk(p)   // W1-W5 with their own keys (the lock holds Esc)
    await guide(k, '07-bonn', 'bonn', 1500)
    let saw9 = false
    if (await talkAt(k, 'bonn')) for (let i = 0; i < 20 && (await k.opts()).length; i++) { await pickOpt(k, []); if (!saw9 && (await k.tut())?.gifts?.includes('pruner') && (await k.opts()).length) { saw9 = true; await guide(k, '09-bonn-rest (in his talk, pruner given)', /^(dial|bonn-rest)$/, 400) } }
    ok(saw9, 'beats 8-9: the pruner is given inside Bonn\'s talk (no pointer while it has the screen)')
    await p.keyboard.press('Escape'); await sleep(900)
    await guide(k, '08-dial', 'dial'); reached = 'dial'
    await p.evaluate(() => (document.querySelector('[data-dial-hint="1"]') as HTMLElement | null)?.click()); await sleep(1200); await p.keyboard.press('Escape'); await sleep(900)
    for (const s of ['hazel', 'otto']) {
      await guide(k, `tour-${s}`, `tour-${s}`)
      if (await talkAt(k, s)) for (let i = 0; i < 20 && (await k.opts()).length; i++) await pickOpt(k, [])
      await p.keyboard.press('Escape'); await sleep(900); reached = `tour-${s}`
    }
    await guide(k, 'tour-sax', 'tour-sax')
    await p.close()
  }
  if (part === '2' || part === 'both') {
    const k = await open(undefined, true, true), { p } = k
    await poll(() => p.evaluate(() => !!(window as any).__tutJump), 20000)
    ok(await p.evaluate(() => !!document.querySelector('[data-tut-debug]')), '?tut=debug strip shows for the owner')
    const jump = async (id: string) => { await p.evaluate((i: string) => (window as any).__tutJump(i), id); await sleep(1200) }
    // the map's Skip BUTTON (part 1 lets it run out, 1b skips with Esc): jump to the Wilds ask, The Wilds?, tap Skip
    await jump('wilds-ask'); await k.A('open', 'greg'); await poll(async () => (await k.opts()).length > 0, 10000)
    await talk(k, [L('greg.b1.choice.c'), ANSWERS.more], () => null, 2)
    ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-cutscene]')), 8000), 'skip: the map cutscene starts')
    await beat(k, '2-05-map-skip-button'); await p.evaluate(() => (document.querySelector('[data-cutscene-skip]') as HTMLElement | null)?.click())
    ok(await poll(() => p.evaluate(() => !document.querySelector('[data-cutscene]')), 3000), 'skip: the Skip button ends the cutscene')
    ok(await poll(async () => (await k.line()) === L('greg.b1.wilds.2'), 6000), `skip: back in Greg's talk on wilds.2 ("${(await k.line()).slice(0, 40)}")`)
    await p.keyboard.press('Escape'); await sleep(800)
    for (const s of TOUR.filter(x => x !== 'bonn' && x !== 'hazel' && x !== 'otto')) { await jump(`tour-${s}`); await guide(k, `${SCRIPT.find(b => b.id === `tour-${s}`)?.n}-tour-${s}`, `tour-${s}`) }   // 12-16 (part 1 walks 10-11)
    await jump('gate-ask'); await guide(k, '17-gate-ask', 'gate-ask'); reached = 'gate-ask'
    await jump('gate'); await guide(k, '18-gate', 'gate')
    { const gt = { x: -212, z: 212 }, sx = gt.x + 2.4, sz = gt.z - 0.4; await k.A('gladeAt', sx, sz, Math.atan2(-(gt.x - sx), -(gt.z - sz)))
      ok(await poll(() => p.evaluate(() => /E · the gate/.test(document.body.innerText) && !/the gate \(fold map\)/.test(document.body.innerText)), 15000), '18: the gate prompt says no fold map')
      await p.keyboard.press('KeyE'); await sleep(1200)
      ok(!(await p.evaluate(() => !!document.querySelector('[data-panel="fold-map"]'))), '18: E at the gate opens NO fold map')
      ok(await k.zone('wilds', 60000), '18: the gate goes straight to the Wilds') }
    await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500); reached = 'wilds'
    await guide(k, '19-chamomile', 'chamomile')
    await jump('bigone'); await guide(k, '20-bigone', 'bigone')
    const t1 = await k.tut(), node = ((await k.A('nodes')) as any[] ?? []).find(x => x.id === t1?.m70node)
    ok(!!node, `20: the big one's node is named (${t1?.m70node})`)
    if (node) {
      await k.kill(node)
      const drops = await p.evaluate(() => ((window as any).__ather.combat().drops ?? []).map((d: any) => d.amount)) as number[]
      const t2 = await k.tut()
      ok(drops.includes(100) || t2?.m70 === 'down', `the big one is down (m70 ${t2?.m70})`)
      ok(drops.includes(100), `the big one drops 100 grey matter (drops [${drops}])`)
      reached = 'bigone-down'
      await guide(k, '21-thanks', 'thanks')
    } else { await jump('thanks'); await guide(k, '21-thanks', 'thanks') }
    await jump('home'); await guide(k, '22-home (wilds: trail to the stone)', 'home')
    await jump('fold'); await guide(k, '23-fold', 'fold')
    await jump('garden'); await guide(k, '24-garden', 'garden'); reached = 'garden'
  }
} catch (e) { fails++; console.log('STOPPED:', String(e).slice(0, 300)) } finally { await br.close() }
ok(errs.length === 0, `page errors ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
ok(bpBad.length === 0, `house-blueprints asks ${bpSeen}, failed/404 ${bpBad.length}${bpBad.length ? ': ' + bpBad.slice(0, 9).join(' ') : ''}`)
ok(cerrs.length === 0, `console errors ${cerrs.length}${cerrs.length ? ':\n    ' + [...new Set(cerrs)].join('\n    ') : ''}`)
console.log(`reached: ${reached} · ${fails ? `FAIL ${fails}` : 'PASS'} · ${Math.round((Date.now() - T0) / 1000)} s`); process.exit(fails ? 1 : 0)
