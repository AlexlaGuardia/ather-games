// BETA M146: FIRST STEPS, played on prod (390 phone; --desktop = 1280x800).  npx tsx scripts/m146-first-steps-check.mts [--url] [--out] [--only ABCD] [--desktop]
// A FRESH keeper: the note read early; Greg talked to over and over = no gems, no glove, no errand line, no Dig, no pulse; the one
//   journal line and its marks at every step (M155: the guided tour, one stop and ONE mark at a time, Bonn first, each stop's signed
//   lines, a reload halfway -> Greg -> the gate + settlement -> the big one -> the settlers
//   -> Greg); Greg's favour word for word; the big one down; the thanks; back at Greg: done: the errand line, The Dig on, the fold.
// B FRESH, the SKIP PATH + an EARLY DEATH: through the gate, fall, pack back = no ping; the settlement's big one first (nobody
//   asked): Chamomile thanks, Greg ends it: Morel's ping then, once (died, unread).
// C a MID-TUTORIAL save (the old any-order flow, Otto + Tess heard) continues: Bonn, Hazel, Fennel, Greg. C2 the old flow, all four heard: Greg.   D an OLD save: byte-identical, errand as before, no First Steps.
// Hooks: __ather (tp, gladeAt, travel, open, fall, combat), __journal / __chain / __glade (READ).
import puppeteer, { type Page } from 'puppeteer-core'
import { veilDown, gladeAtVeil } from './lib/veil.mts'   // gladeAt = a full arrival (veil <= 6 s, keys ignored): wait it out, never a fixed settle
import { pickWilds } from './lib/glade-gate.mts'
import { completeWalk, pastWalk } from './lib/walk.mts'   // M351 s3: past a walkthrough block with its own keys (the lock holds Esc)   // M172: E at the Glade's gate opens the fold map; the Wilds is a stop on it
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
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m146'), only = flag('--only', 'ABCD'), desk = true /* M305 desktop only (was process.argv.includes('--desktop')) */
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
  { const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {}) }   // play-M351s3 lesson: a page in its own context on the edesk steps its frame loop only on screenshots without this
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
  // STALE-fix 12-01 (sweep): since M251 s3a (6ca50ff5, 11-28) Greg's Wilds line plays the map CUTSCENE (timed overlay, the talk closed under
  // it); Skip hands the talk back at wilds.2. Without this the reader stopped at the cutscene and Beat 1 never reached greg.wilds (m350's reader).
  const skipCut = async () => { if (!(await poll(() => p.evaluate(() => !!document.querySelector('[data-cutscene]')), 2500))) return; await p.evaluate(() => document.querySelector<HTMLButtonElement>('[data-cutscene-skip]')?.click()); await poll(() => p.evaluate(() => !document.querySelector('[data-cutscene]')), 8000); await poll(async () => (await opts()).length > 0, 5000) }
  const read = async (want: string[] = [], max = 16) => { const ls: string[] = [], all: string[] = []; for (let k = 0; k < max && (await opts()).length; k++) { await poll(async () => !!(await line()), 4000); ls.push(await line()); const o = await opts(); all.push(...o); await pick(want.find(w => o.includes(w))); await skipCut() } return { ls, all } }
  // M351 (s1 bd084db7 / s2): the guided walkthrough's lock-step blocks (W1-W12) come up on the way; this check is First Steps, not the
  // walkthrough (scripts/m351-walkthrough-check.mts walks those): each is ended with Esc, the rule's own way out (as m251-director-check)
  // play-M351s3: Alex 12-01 KEEP THE LOCK (Esc no longer ends a block): each step is completed with its own key / click (lib/walk.mts)
  const endWalk = async () => { if (await poll(() => p.evaluate(() => !!document.querySelector('[data-walk]')), 1500)) await completeWalk(p, { closeAfter: true }) }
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
  const map = async () => { await endWalk(); await A('open', 'gate'); await sleep(1500); const ath = await p.evaluate(() => ({ flip: !!document.querySelector('[data-flip-pulse]'), stop: !!document.querySelector('[data-quest-stop]'), pin: !!document.querySelector('[data-quest-pin]') })); await p.evaluate(() => { [...document.querySelectorAll('[data-panel="fold-map"] button')].find(b => b.textContent === 'Flip map')?.dispatchEvent(new MouseEvent('click', { bubbles: true })) }); await sleep(900); const nyx = await p.evaluate(() => ({ dig: !!document.querySelector('[data-dig-door]'), goal: !!document.querySelector('[data-goal]') })); await p.keyboard.press('Escape'); await sleep(600); return { ...ath, ...nyx } }
  const step = async (tag: string, note: string, glade: number, wilds: number) => {
    await endWalk()
    await poll(async () => (await journal())?.fs?.note === note, 8000)
    const j = await journal(), s = j?.fs ? [j.fs.where, ...(j.fs.also ?? [])] : []
    ok(j?.fs?.title === FIRST_STEPS_TITLE && j.fs.note === note, `${tag}: "${j?.fs?.title}" · "${j?.fs?.note}"`)
    ok(j?.active === 'first-steps' && s.filter((w: any) => w?.zone === 'glade').length === glade && s.filter((w: any) => w?.zone === 'wilds').length === wilds, `${tag}: marks Glade ${glade} / Wilds ${wilds} (${JSON.stringify(s)})`)
    ok(!j?.ids.includes('errand') && !j?.ids.includes('m70'), `${tag}: no errand line, no second quest (${j?.ids})`)
  }
  // edesk 162024 leg B: right after the early death the set-down could land after the check's gladeAt (no gate prompt, E into nothing):
  // stand at the gate again until its prompt is up (the newborn's prompt is 'E · the gate', no fold map since M251 s2; m251 beat 18)
  const gate = async () => { const g = { x: -212, z: 212 }, sx = g.x + 2.4, sz = g.z - 0.4
    for (let t = 0; t < 4; t++) { await veilDown(p); await A('gladeAt', sx, sz, Math.atan2(-(g.x - sx), -(g.z - sz))); if (await poll(() => p.evaluate(() => /E · the gate/.test(document.body.innerText)), 8000)) break; console.log(`  (gate try ${t}: no gate prompt; ${JSON.stringify(await p.evaluate(() => { const s = (window as any).__ather?.state?.(); return { zone: (window as any).__ather?.zone?.(), x: s?.px, z: s?.pz } }))})`) }
    await endWalk(); await p.keyboard.press('KeyE')
    // the newborn's gate goes STRAIGHT to the Wilds now (no fold map: m251 beat 18 asserts it); an older path still opens the map
    if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="fold-map"]')), 6000)) await pickWilds(p)
    const inW = await zone('wilds'); ok(inW, `through the gate: the Wilds${inW ? '' : ' ' + JSON.stringify(await p.evaluate(() => ({ zone: (window as any).__ather?.zone?.(), walk: (window as any).__walk?.()?.step ?? null, beat: (window as any).__tutBeat?.()?.beat, prompt: document.body.innerText.match(/E · [^\n]*/)?.[0] ?? null, panel: document.querySelector('[data-panel]')?.getAttribute('data-panel') ?? null })))}`); await poll(() => p.evaluate(() => (window as any).__settlement?.()?.y != null), 60000); await sleep(2500) }
  const settler = async (id: string) => { const s = SETTLERS.find(x => x.id === id)!, px = s.x + Math.sin(s.yaw) * 2.2, pz = s.z + Math.cos(s.yaw) * 2.2
    for (let k = 0; k < 4; k++) { await p.evaluate((x, z, y) => { const g = (window as any).__ather; g.tp(x, z, y); g.look?.(y, -Math.atan2(0.8, 2.2)) }, px, pz, Math.atan2(px - s.x, pz - s.z)); await sleep(1800); await endWalk(); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 6000)) return read() }
    return { ls: [] as string[], all: [] as string[] } }
  const kill = async (n: { x: number; z: number }) => {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 18, 0), n.x, n.z)
    ok(await poll(() => p.evaluate(() => !!(window as any).__ather.combat().champ), 60000), 'its champion wakes')
    await poll(() => p.evaluate(() => (window as any).__ather.combat().champ?.state !== 'rise'), 90000)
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
  }
  const at = async (id: string) => gladeKeepers().find(x => x.id === id) ?? ((await p.evaluate(() => (window as any).__glade?.folk ?? [])) as any[]).find(x => x.id.endsWith(`:${id}`))
  const friend = async (id: string) => {
    for (let k = 0; k < 4; k++) {
      await endWalk()   // play-M351s3: a later block (W7 after a first XP ...) comes up mid-tour and swallows the E, as in step()
      const f = await at(id), t0 = parseTut(await tut())!, q0 = await p.evaluate(() => (window as any).__rinquest?.quest?.() ?? null) as any
      if (!f) { await sleep(1500); continue }
      const x = f.x + Math.sin(f.yaw) * 1.8, z = f.z + Math.cos(f.yaw) * 1.8, yaw = Math.atan2(-(f.x - x), -(f.z - z))
      await gladeAtVeil(p, A, x, z, yaw, 1500); await A('look', yaw, gladeKeepers().some(x => x.id === id) ? -0.15 : -0.55); await sleep(1200)
      await endWalk(); await p.keyboard.press('KeyE'); if (await poll(async () => (await opts()).length > 0, 5000)) { const r = await read(); await p.keyboard.press('Escape'); await sleep(300); const t = await tut(), want = id === 'fennel' ? fennelScript(fennelStart(t0, !!q0 && hasStick(q0), 0)) : friendStart(t0, id as Talker, nodeBeside(id as Talker, f, nodes)).script
        if (t?.heard.includes(id) || t?.met?.includes(id)) { ok(r.ls.join('|') === want.map(L).join('|'), `${id}: the signed lines in order (${r.ls.length}/${want.length})${r.ls.join('|') === want.map(L).join('|') ? '' : ' ' + r.ls.join(' | ')}`); return true }
        console.log(`  (friend ${id} try ${k}: talked [${r.ls.join(' | ').slice(0, 300)}], heard ${t?.heard} met ${t?.met})`) }
      else console.log(`  (friend ${id} try ${k}: no talk opened; ${JSON.stringify(await p.evaluate(() => ({ walk: (window as any).__walk?.()?.step ?? null, beat: (window as any).__tutBeat?.()?.beat, prompt: document.body.innerText.match(/E · [^\n]*/)?.[0] ?? null, panel: document.querySelector('[data-panel]')?.getAttribute('data-panel') ?? null })))})`)
    }
    return false
  }
  return { p, A, store, tut, chain, said, line, opts, read, greg, journal, invHas, zone, load, map, step, gate, settler, kill, friend, at, endWalk }
}
type K = Awaited<ReturnType<typeof open>>
const quiet = async (k: K, tag: string) => {
  const m = await k.map(), t = JSON.parse(await k.store('open.errand.v1') ?? '{}')
  ok(!m.flip && !m.dig && !m.goal, `${tag}: the map pulses nothing (${JSON.stringify(m)})`)
  ok(!t.given && !(await k.invHas('blankstone')), `${tag}: no gems, no glove beat`)
}
// M251 s2 (17bccc5c): First Steps done does NOT end the script: the director runs on to Greg's fold (beat 23, a talk beat: his offer is
// up, his '!' when the keeper walks off) then the garden opening (23.1-24); the errand line waits for the script's end (ather/page.tsx
// errandStage: `fsOn || tg.on` = none) and m251-director-check walks those beats. Here: the next lead after the big one is the fold.
// The skip path (leg B: the big one downed unasked) leads on instead to the tools it never had (M72 s2b 893cf426: beat 21.1 'tool-bonn',
// the '!' on Bonn, the journal's tool-bonn / tool-otto lines) before the fold.
const ended = async (k: K, tag: string, next: 'fold' | 'tool-bonn' = 'fold') => {
  const beat = () => k.p.evaluate(() => (window as any).__tutBeat?.() ?? null) as Promise<any>
  ok(await poll(async () => { const b = await beat(); return !!b?.on && b.beat === next && (next === 'fold' || (b.kind === 'bang' && b.guides.includes('bang'))) }, 10000), `${tag}: the director leads on to ${next === 'fold' ? "Greg's fold" : "Bonn's tool, the '!' on him"} (${JSON.stringify(await beat())})`)
  if (next === 'tool-bonn') { const j = await k.journal(); ok(j?.ids.includes('tool-bonn'), `${tag}: the journal names Bonn's tool (${j?.ids})`) }
  const j = await k.journal(); ok(!j?.fs && !j?.ids.includes('m70') && !j?.ids.includes('errand'), `${tag}: First Steps is off the page, no errand / second quest under the script (${j?.ids})`)
}
try {
  { const layer = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(layer.props); nodes = gladeNodes(layer.props ?? [], () => 0) }
  if (only.includes('A')) {
    const k = await open(undefined, true), { p } = k
    await k.step('A newborn', L('quest.b1.step.greg'), 1, 1)
    ok(await poll(() => k.invHas(KAEL_INVITE), 10000), 'A: the note is in the pack')
    const at = ((JSON.parse(await k.store('open.inv.v1') ?? 'null')?.slots ?? []) as any[]).findIndex(s => s?.id === KAEL_INVITE)
    await p.keyboard.press('KeyI'); await sleep(1200); if (await p.$('[data-pack-go="bag"]')) { await p.click('[data-pack-go="bag"]'); await sleep(700) }
    await p.click(`[data-slot="${at}"]`); await sleep(500); await p.click('[data-act="read-invite"]'); await sleep(900)
    const c = await k.chain(); ok(c?.read && c.step === 'invite', `A: the note reads early, no Dig (${c?.step}, read ${c?.read})`)
    await p.keyboard.press('Escape'); await sleep(800); await quiet(k, 'A after the note')
    await k.greg([]); let t = await k.tut()
    for (let n = 0; n < 6 && !t.greg.wilds; n++) { await k.greg([L('greg.b1.choice.c'), L('greg.b1.choice.a'), L('greg.b1.choice.b')]); t = await k.tut() }
    ok(t.greg.wilds && !t.gifts.includes('grimoire'), `A: Greg's Beat 1 heard, no grimoire yet (M282 s2: Greg hands it once the garden is folded) (${JSON.stringify(t.greg)}, gifts ${t.gifts})`)
    if (await poll(() => p.evaluate(() => !!document.querySelector('[data-walk]')), 1500)) await completeWalk(p, { closeAfter: true })   // M351: W1-W5 (its own keys: the lock holds Esc)
    const again: string[] = []; for (let n = 0; n < 3; n++) again.push(...(await k.greg()).ls)
    ok(again.length === 3 && again.every(x => x === L('greg.b1.bark.pending')), `A: Greg thrice more: the pending bark only (${again.join(' | ')})`)
    await quiet(k, 'A after Greg x5')
    for (const s of TOUR) {
      await k.step(`A ${s}`, L(`quest.b1.step.${s}`), 1, 1)
      const m = (await k.journal())?.fs?.where, f = await k.at(s), g = gregInGlade()
      ok(!!m && !!f && Math.hypot(m.x - f.x, m.z - f.z) < 0.5, `A: the ONE mark is on ${s} where they stand (${m?.x.toFixed(0)},${m?.z.toFixed(0)}; Greg ${g.x.toFixed(0)},${g.z.toFixed(0)})`)
      ok(await p.evaluate(() => (window as any).__glade?.marker === false), `A ${s}: no diamond over Greg`)
      if (s === 'bonn') await p.screenshot({ path: `${out}/a-friends.png` })
      ok(await k.friend(s), `A: ${s} heard`)
      if (s === 'bonn') { const t2 = await k.tut(); ok(t2.gifts.includes('pruner') && !t2.gifts.includes('spike'), 'A: Bonn handed the pruner, only') }
      if (s === 'hazel') { const before = JSON.stringify(await k.tut()); await k.load(); ok(JSON.stringify(await k.tut()) === before, 'A: a reload halfway keeps the save'); if ((await k.A('zone')) !== 'glade') { await k.A('travel', { kind: 'glade' }); await k.zone('glade') } await sleep(2500) }
    }
    ok((GUIDES as readonly Stop[]).every(g => TOUR.includes(g)), 'A: the Moglins are stops of it')
    await k.endWalk()   // play-M351s3: a block up after the last stop (the lock has the screen) is finished with its own keys first
    // M251 s2 (17bccc5c): while the director runs, the '!' is the Glade's one pointer and the diamond stays off (use-first-steps gregStep):
    // after the tour the lead back to Greg is the gate-ask beat's '!' over his head, not the old diamond
    const back = await poll(() => p.evaluate((gx, gz) => { const b = (window as any).__tutBeat?.(); return !!b?.on && b.beat === 'gate-ask' && b.kind === 'bang' && b.guides.includes('bang')
      && !!b.spot && b.spot.zone === 'glade' && Math.hypot(b.spot.x - gx, b.spot.z - gz) < 3 && (window as any).__glade?.marker === false }, gregInGlade().x, gregInGlade().z), 8000)
    ok(back, `A: the '!' is over Greg again (the director's gate-ask beat), no diamond (${JSON.stringify(await p.evaluate(() => (window as any).__tutBeat?.() ?? null))})`)
    await k.step('A back', L('quest.b1.done'), 1, 1)
    const no = await k.greg([L('greg.b2.choice.wait')])
    ok(no.ls.join('|') === [1, 2, 3, 4, 5, 6].map(i => L(`greg.b2.ask.${i}`)).join('|') + '|' + L('greg.b2.wait'), `A: the favour, word for word, "Not yet" (${no.ls.length} lines)`)
    await k.step('A not yet', L('quest.b1.done'), 1, 1)
    const go = await k.greg([L('greg.b2.choice.go')]); ok(go.ls.at(-1) === L('greg.b2.go'), `A: "I'll go" (${go.ls.at(-1)})`)
    ok((await k.greg()).ls.join() === L('greg.b2.bark.open'), 'A: again: the open bark')
    await k.step('A gate', L('quest.b2.step'), 1, 1); await quiet(k, 'A at the gate')
    await k.gate(); await k.settler('chamomile')
    await k.step('A big one', L('quest.m70.step'), 1, 1)
    await p.screenshot({ path: `${out}/a-wilds.png` })
    const t1 = await k.tut(), node = ((await k.A('nodes')) as any[]).find(x => x.id === t1.m70node); ok(!!node, 'A: the big one is on the map')
    if (node) await k.kill(node)
    await poll(async () => (await k.tut()).m70 === 'down', 15000); await k.step('A settlers', L('quest.m70.done'), 1, 1)
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), SETTLEMENT.x + 3, SETTLEMENT.z + 3); await sleep(3000)
    await k.settler('chamomile'); await k.step('A home', L('quest.m70.after'), 1, 1)
    ok((await k.chain()).step === 'invite', 'A: still no Dig')
    await k.A('travel', { kind: 'glade' }); ok(await k.zone('glade'), 'A: back in the Glade'); await sleep(2500)
    await quiet(k, 'A before Greg')
    const end = await k.greg([L('greg.b2.choice.wait')]); ok(end.ls[0] === FOLD_TEXT.offer, `A: Greg offers the fold (${end.ls[0]})`)
    ok((await k.tut()).fs === 'done', 'A: First Steps done'); await ended(k, 'A')
    ok(await poll(async () => (await k.chain()).step === 'dig', 6000), 'A: the early note: The Dig starts now')
    const m = await k.map(); ok(m.flip && m.dig, `A: the flip + Rune Hold pulse (${JSON.stringify(m)})`)
    await k.load(); ok((await k.tut()).fs === 'done' && !(await k.journal())?.fs, 'A: reload: still done')
    await p.screenshot({ path: `${out}/a-end.png` })
  }
  if (only.includes('B')) {
    const k = await open(undefined, true), { p } = k
    await k.gate()
    const a0 = await p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, z: s.pz } })
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), a0.x + 12, a0.z - 9); await sleep(2000)
    await k.A('fall'); ok(await k.zone('glade', 40000), 'B: an early death: the Glade'); await sleep(2000)
    const pk = await k.A('pack') as any; ok((await k.chain()).died && !!pk, 'B: died, the pack lies')
    await k.gate(); if (pk) { await p.evaluate((x, z) => (window as any).__ather.tp(x, z), pk.x, pk.z); ok(await poll(async () => (await k.A('pack')) === null, 20000), 'B: the pack is back') }
    await sleep(5000); ok((await k.said()).length === 0 && !(await k.chain()).pinged, 'B: Morel holds the ping'); await quiet(k, 'B')
    const near = pickTarget((await k.A('nodes')) as any[])!; await k.kill(near)
    ok(await poll(async () => (await k.tut()).m70 === 'down', 15000), 'B: skip: the settlement\'s big one first, nobody asked: down')
    await k.step('B settlers', L('quest.m70.done'), 1, 1)
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), SETTLEMENT.x + 3, SETTLEMENT.z + 3); await sleep(3000)
    ok((await k.settler('chamomile')).ls[0] === L('settler.thanks.1'), 'B: Chamomile thanks'); await k.step('B home', L('quest.m70.after'), 1, 1)
    await k.A('travel', { kind: 'glade' }); ok(await k.zone('glade'), 'B: the Glade'); await sleep(2500); await k.greg()
    ok((await k.tut()).fs === 'done', 'B: the skip path finishes First Steps at Greg'); await ended(k, 'B', 'tool-bonn')
    ok(await poll(async () => (await k.said()).includes('ping'), 8000) && (await k.chain()).step === 'dig', 'B: died + unread: Morel\'s ping now, The Dig on')
    await sleep(3000); ok((await k.said()).filter(s => s === 'ping').length === 1, 'B: once')
  }
  const all = { welcome: true, moglins: true, spirits: true, wilds: true }
  if (only.includes('C')) {
    const mid = { v: 1, live: true, greg: all, heard: ['otto', 'tess'], gifts: ['grimoire', 'spike', 'seeds'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: false }
    const k = await open({ 'open.tutorial.v1': mid }); await k.load()
    if ((await k.A('zone')) !== 'glade') { await k.A('travel', { kind: 'glade' }); await k.zone('glade') }
    await k.step('C mid-tutorial', L('quest.b1.step.bonn'), 1, 1)
    // M351: step() finishes a walkthrough block that is up (this save is before Bonn: the 'walk' beat's W1-W5 is owed), which saves
    // walk.pack done; that is the walkthrough, not a talk. The talks are measured against the save as it stood just before them.
    const pre = await k.tut(), diff = (a: any, b: any) => [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].filter(x => JSON.stringify(a?.[x]) !== JSON.stringify(b?.[x]))
    ok(diff(pre, mid).every(x => x === 'walk'), `C: before the talks the save is the seed but the walkthrough's mark (${diff(pre, mid).map(x => `${x}=${JSON.stringify(pre?.[x])}`)})`)
    await k.greg(); await k.greg(); await quiet(k, 'C')
    const post = await k.tut(); ok(JSON.stringify(post) === JSON.stringify(pre), `C: the save is untouched by the talks (${diff(post, pre).map(x => `${x}=${JSON.stringify(post?.[x])}`)})`)
    for (const s of ['bonn', 'hazel', 'fennel'] as const) { await k.step(`C ${s}`, L(`quest.b1.step.${s}`), 1, 1); ok(await k.friend(s), `C: ${s} heard`) }
    await k.step('C back', L('quest.b1.done'), 1, 1); const t = await k.tut()
    ok(['spike', 'seeds'].every(g => t.gifts.filter((x: string) => x === g).length === 1) && t.gifts.includes('pruner'), `C: nothing lost, nothing twice (${t.gifts})`)
    const go = await k.greg([L('greg.b2.choice.go')]); ok(go.ls[0] === L('greg.b2.ask.1') && go.ls.at(-1) === L('greg.b2.go'), 'C: the favour'); await k.step('C gate', L('quest.b2.step'), 1, 1)
    const all4 = { ...mid, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'seeds', 'pruner', 'rinquest', 'bait'] }
    const k2 = await open({ 'open.tutorial.v1': all4 }); await k2.load(); if ((await k2.A('zone')) !== 'glade') { await k2.A('travel', { kind: 'glade' }); await k2.zone('glade') }
    await k2.step('C2 old flow, all four heard', L('quest.b1.done'), 1, 1); ok((await k2.greg([L('greg.b2.choice.go')])).ls.at(-1) === L('greg.b2.go'), 'C2: Greg asks, nobody to visit again')
  }
  if (only.includes('D')) {
    const old = { v: 1, live: false, greg: all, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'thanked', m70node: null, m70side: 'none', folded: true }
    const k = await open({ 'open.tutorial.v1': old }); await k.load()
    ok((await k.A('zone')) === 'plot', 'D: an old keeper loads on the plot')
    const j = await k.journal(); ok(!j?.fs && j?.ids.includes('errand') && j?.ids.includes('m70'), `D: the journal as before (${j?.ids})`)
    ok((await k.store('open.tutorial.v1')) === JSON.stringify(old), 'D: the save is byte-identical')
    await k.A('travel', { kind: 'glade' }); await k.zone('glade'); await sleep(2000); await k.A('open', 'greg'); await sleep(2000)
    ok((await k.opts()).length > 1, `D: Greg's ordinary talk, the send-off first (${(await k.opts()).join(' / ')})`); await k.p.keyboard.press('Escape')
    ok((await k.store('open.tutorial.v1')) === JSON.stringify(old), 'D: still byte-identical after Greg')
  }
  ok(errs.length === 0, `page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `m146-first-steps-check: ${fails} FAIL` : 'm146-first-steps-check: PASS'); process.exit(fails ? 1 : 0)
