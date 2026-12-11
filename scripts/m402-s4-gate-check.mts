// BETA M402 s4 (world, 12-04): THE TUTORIAL SPINE, act 4 = the Rune Hold gate + Greg's split, behind ?spine=1. Non-owner (EliteDesk).
// (A) ?spine=1, a fresh keeper: born -> sent to the continent (act 1). Acts 1-3 are proven by scripts/m402-s3-courser-check.mts, so
//     this check SEEDS its own throwaway profile at the start of act 4 (the spine save as act 3 leaves it, and the keeper name 'Ash'),
//     then: marker on the Rune Hold gate -> stand in it: "E · Step through the gate" -> E -> the Ather page, in the Glade, spine.glade
//     -> Greg's T11 opens by itself (scene + lines word for word) -> where bound > Gale Haven. -> T12 (+ the arch scene) -> THE SPLIT.
//     MAIN: Take care. -> T13 (+ scene). M549 (Alex 12-11): Greg NOT done: split stays open, parted, marker + 'Talk to Greg.' on
//     Greg; a re-talk re-offers THE SPLIT (was: split=main, marker on his garden gate, the bark: a dead end). Then the save is put back to
//     the split and reloaded: What is this place? -> T14 (+ scene) -> stay > Lead on. -> greg.t4.hub.open -> Spirits? -> the live
//     Beat 1 (greg.b1.spirits.1); split=tour, the welcome heard.
// (s8 12-04: the gate prompt is now the continent's E-prompt row, a caps 'verb' plate: innerText is upper-cased, so read textContent)
// (B) NO flag: born in the Glade, Greg opens on his live welcome (no T11).
//   npx tsx scripts/m402-s4-gate-check.mts [--url https://ather.games] [--out docs/looks/m402-s4-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor, gameStopwatch } from './lib/game-time.mts'   // M487: the spiral-turn wait counts game time
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GO_ON } from '../src/app/shimmer/open/ather/spine-greg'   // lark 12-10d D3: the T11 scene box's go-on
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { ACT4_QUEST_GREG } from '../src/app/shimmer/open/shared/act4-hollis-lines'   // BETA M549 (was M536's ACT4_QUEST_ARCH)
import { T11, T11_SCENE, WHERE_BOUND, WHERE_ANSWER, T12, T12_SCENE, SPLIT_MAIN, SPLIT_ASK, T13, T13_SCENE, T14, T14_SCENE, STAY, STAY_YES, STAY_NO, HUB_OPEN, GATE_PROMPT, AGAIN_OPENER } from '../src/app/shimmer/open/shared/spine-gate-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s4-2026-12-04'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })

async function born(p: Page) { try { await born0(p) } catch (e) { console.log('  (born: the page moved on mid-step:', String(e).slice(0, 80), ')') } }
async function born0(p: Page) {
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
}
const talk = (p: Page) => {
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').trim())) as Promise<string[]>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').trim() === l); b?.click(); return !!b }, label); await sleep(800); return r }
  const hear = async (want: string) => { await poll(async () => (await bubble()) === want, 8000); return (await bubble()) ?? '' }
  return { bubble, scene, opts, pick, hear }
}
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const clk = await installGameClock(p)
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  const { bubble, scene, opts, pick, hear } = talk(p)
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const T = () => p.evaluate(() => (window as any).__spine?.target())
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const text = () => p.evaluate(() => document.body.innerText)
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  const beatIs = async (b: string) => { await poll(async () => (await p.evaluate(() => (window as any).__tutBeat?.()))?.beat === b, 10000); return (await p.evaluate(() => (window as any).__tutBeat?.()))?.beat }
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await born(p)
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  // SEED (this throwaway profile only): the spine as act 3 leaves it (s3's check walks it), and a chosen name
  const seeded = await p.evaluate(() => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.spine.v1', JSON.stringify({ v: 1, act: 4, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: true, gifted: false, told: false, piece: 0, glade: false, split: null }))
    localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash'); return true })
  ok(seeded, 'seeded the throwaway keeper at the start of act 4 (Hollis asked, M523 F4: the gate is next)')
  await p.goto(`${url}/shimmer/open/continent?at=rune-hold&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spineGate, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  ok((await S())?.act === 4 && !(await S())?.glade && (await T()) === 'rune-gate', `act 4, marker on the Rune Hold gate (${await T()})`)
  ok((await beatIs('spine:rune-gate')) === 'spine:rune-gate', 'the \'!\' + trail points at the gate')
  const gate = await p.evaluate(() => (window as any).__spineGate.at())
  // M402 gate model: the framed gate + spiral stand where the stand-in ring was; a shot from the road side, facing it
  if (await p.evaluate(() => typeof (window as any).__spineGate.model === 'function')) {
    const m0 = await p.evaluate(() => (window as any).__spineGate.model())
    ok(m0.mounted && m0.visible && m0.meshes >= 20, `the gate MODEL stands on the square (${JSON.stringify(m0)})`)
    // 12-11 (sprites-m402s4): was a 700 ms WALL sleep; uT only grows in useFrame, so a slow/hitching EliteDesk frame (1-3 fps,
    // a shader compile right after the load) could leave 0 frames in that window (run 1211-015021). Wait on the uniform itself,
    // giving up after 1 s of GAME time (and >= 0.7 s real): a spiral that is not ticking while frames run still FAILs.
    const sw = gameStopwatch(clk); await sw.start()
    await waitFor(clk, async () => (await p.evaluate(() => (window as any).__spineGate.model().t)) > m0.t, { gameS: 1, minRealS: 0.7, pollMs: 200 })
    const m1 = await p.evaluate(() => (window as any).__spineGate.model()), el = await sw.read()
    ok(m1.t > m0.t, `the spiral turns (t ${m0.t.toFixed(2)} -> ${m1.t.toFixed(2)}; ${el.gameS.toFixed(2)} game s / ${el.realS.toFixed(1)} real s)`)
    const face = await p.evaluate(() => (window as any).__spineGate.face())
    const sx = gate.x + Math.sin(face) * 16, sz = gate.z + Math.cos(face) * 16
    await p.evaluate((x: number, z: number, yaw: number) => (window as any).__drive.footTp(x, z, yaw, 0.08), sx, sz, Math.atan2(sx - gate.x, sz - gate.z))
    await sleep(2500); await shot('g-gate-model.png')
    const bx = gate.x - Math.sin(face) * 12, bz = gate.z - Math.cos(face) * 12
    await p.evaluate((x: number, z: number, yaw: number) => (window as any).__drive.footTp(x, z, yaw, 0.05), bx, bz, Math.atan2(bx - gate.x, bz - gate.z))
    await sleep(2000); await shot('g-gate-model-back.png')
  } else ok(false, 'the gate MODEL probe (__spineGate.model) is missing: the stand-in ring is still up')
  let near = false
  for (let i = 0; i < 6 && !near; i++) { await p.evaluate((x: number, z: number) => (window as any).__drive.footTp(x + 2, z, 0), gate.x, gate.z); near = await poll(() => p.evaluate(() => (window as any).__spineGate.near() === true), 8000) }
  ok(near, 'standing in the gate: in reach')
  ok(await poll(async () => (await p.evaluate(() => document.body.textContent ?? '')).includes(`E · ${GATE_PROMPT}`), 6000), `the prompt "E · ${GATE_PROMPT}"`)
  await sleep(1200); await shot('a-rune-gate.png')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => /\/shimmer\/open\/ather/.test(p.url()), 60000), `E: through the gate to the Ather page (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }).catch(() => {})
  ok(await poll(async () => (await A('zone')) === 'glade', 90000), `in the Glade (zone ${await A('zone')})`)
  ok((await S())?.glade === true && (await T()) === 'greg', `glade:arrive recorded, marker on Greg (${await T()})`)
  ok(!/spinegate/.test(p.url()), 'the param is dropped from the URL')
  // T11 opens by itself. lark 12-10d D3 (signed): its scene is its OWN narrator box (no nameplate), a tap goes on, then Greg's
  // bubble holds only his line, plated Greg
  ok(await poll(async () => (await scene()) === T11_SCENE, 30000 /* edesk 12-11: the box came up just past 8 s (T11 waits for the epoch, M539) */), `T11 opens on its own, the scene word for word (${JSON.stringify(await scene())})`)
  ok(await p.evaluate(() => !document.querySelector('[data-talk-bubble] [data-talk-name]')), 'D3: the scene box has no nameplate')
  await sleep(800); await shot('b-t11-scene.png')
  await pick(GO_ON); ok((await hear(T11[0])) === T11[0] && (await scene()) === '', `T11 line 1 alone: "${await bubble()}"`)
  ok(await p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-name]')?.textContent) === 'Greg', 'D3: his nameplate reads Greg')
  await sleep(600); await shot('b-t11.png')
  await pick(ANSWERS.more); ok((await hear(T11[1])) === T11[1], 'T11 line 2')
  await pick(ANSWERS.more); ok((await hear(WHERE_BOUND)) === WHERE_BOUND && JSON.stringify(await opts()) === JSON.stringify([WHERE_ANSWER]), 'where bound? > Gale Haven.')
  await pick(WHERE_ANSWER); ok((await hear(T12[0])) === T12[0], 'T12 line 1')
  await pick(ANSWERS.more); ok((await hear(T12[1])) === T12[1] && (await scene()) === T12_SCENE, 'T12 line 2 + the arch scene')
  ok(JSON.stringify(await opts()) === JSON.stringify([SPLIT_MAIN, SPLIT_ASK]), `THE SPLIT: ${JSON.stringify(await opts())}`)
  await shot('c-split.png')
  const snap = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))))
  // MAIN
  await pick(SPLIT_MAIN); ok((await hear(T13[0])) === T13[0], 'Take care. -> T13 line 1')
  await pick(ANSWERS.more); ok((await hear(T13[1])) === T13[1] && (await scene()) === '' && T13_SCENE.length > 0, 'T13 line 2, no scene (lark 12-11c (a): the goodbye before the ask leaves Greg not done)')
  await shot('d-t13-main.png')
  ok((await S())?.split === null && (await S())?.parted === true && (await T()) === 'greg', `M549: Greg not done: split open, parted, marker on Greg (${await T()})`)
  // BETA M536 (walk 4 N1): the quest line was blank here for 30+ s; now it is up (and the marker on) within 2 s of the talk closing
  // (M549 moved what it says: 'Talk to Greg.' + the beat on Greg, was the arch + his garden gate)
  ok(!(await p.evaluate(() => !!document.querySelector('[data-hud="objective"]'))), 'M536: no quest line while his talk is up (the line waits out a talk)')
  await pick(ANSWERS.bye)
  const t536 = Date.now(); let q536 = '', b536 = ''
  while (Date.now() - t536 < 2000) {
    q536 = await p.evaluate(() => document.querySelector('[data-hud="objective"]')?.textContent ?? '').catch(() => ''); b536 = String((await p.evaluate(() => (window as any).__tutBeat?.()).catch(() => null))?.beat)
    if (q536.includes(ACT4_QUEST_GREG) && b536 === 'spine:greg') break
    await sleep(150)
  }
  ok(q536.includes(ACT4_QUEST_GREG), `M536/M549: the quest line within 2 s of the talk closing: "${q536}" (${Date.now() - t536} ms)`)
  ok(b536 === 'spine:greg', 'the \'!\' + trail points at Greg (M549; M536: within the same 2 s)')
  await dismissStartCard(p).catch(() => false); await sleep(1500); await shot('e-marker-greg.png')
  await A('open', 'greg'); ok((await hear(AGAIN_OPENER)) === AGAIN_OPENER && JSON.stringify(await opts()) === JSON.stringify([SPLIT_MAIN, SPLIT_ASK]), 'M549: a re-talk (lark 12-11c (c) opener) re-offers THE SPLIT')
  await p.keyboard.press('Escape'); await sleep(800)
  // the split again, the other branch
  await p.evaluate((s: string) => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(s) as Record<string, string>)) localStorage.setItem(k, v) }, snap)
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  ok(await poll(async () => (await A('zone')) === 'glade', 90000) && (await S())?.split === null, `back at the split (zone ${await A('zone')}, split ${(await S())?.split})`)
  await A('open', 'greg'); ok(await poll(async () => (await scene()) === T11_SCENE, 8000), 'a re-talk before the split: T11 again (the scene box)')
  await pick(GO_ON); ok((await hear(T11[0])) === T11[0], 'then T11 line 1')
  await pick(ANSWERS.more); await pick(ANSWERS.more); await pick(WHERE_ANSWER); await pick(ANSWERS.more)
  ok(await pick(SPLIT_ASK), 'What is this place?')
  ok((await hear(T14[0])) === T14[0], 'T14 line 1')
  await pick(ANSWERS.more); ok((await hear(T14[1])) === T14[1], 'T14 line 2')
  await pick(ANSWERS.more); ok((await hear(T14[2])) === T14[2] && (await scene()) === T14_SCENE, 'T14 line 3 + scene')
  await shot('f-t14.png')
  await pick(ANSWERS.more); ok((await hear(STAY)) === STAY && JSON.stringify(await opts()) === JSON.stringify([STAY_YES, STAY_NO]), 'glade:stay > Lead on. / Another time.')
  await pick(STAY_YES); ok((await hear(HUB_OPEN)) === HUB_OPEN, 'Lead on. -> greg.t4.hub.open')
  const ho = await opts()
  ok(ho.includes(GLADE_LINES['greg.b1.choice.a'].text) && ho.includes(GLADE_LINES['greg.b1.choice.b'].text), `the hub: ${JSON.stringify(ho)}`)
  await shot('g-hub.png')
  ok((await S())?.split === 'tour' && (await T()) === 'tour', `split=tour (sub-state tour; ${await T()})`)
  await pick(GLADE_LINES['greg.b1.choice.b'].text)
  ok((await hear(GLADE_LINES['greg.b1.spirits.1'].text)) === GLADE_LINES['greg.b1.spirits.1'].text, 'Spirits? -> the live Beat 1 (greg.b1.spirits.1)')
  const tut = await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1')); return k ? JSON.parse(localStorage.getItem(k)!) : null })
  ok(tut?.greg?.welcome === true, `the live tutorial: welcome heard (${JSON.stringify(tut?.greg)})`)
  await pick(ANSWERS.bye)
  ok(errs.length === 0, `0 page errors (spine)${errs.length ? ': ' + errs.join(' | ') : ''}`)

  // ── (B) no flag: today's Greg ──
  const q: Page = await (await br.createBrowserContext()).newPage(); await q.setViewport({ width: 1280, height: 800 })
  const errs2: string[] = []; q.on('pageerror', e => errs2.push(String(e).slice(0, 300)))
  await q.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await q.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 })
  await born(q)
  ok(await poll(async () => (await q.evaluate(() => (window as any).__ather?.zone?.())) === 'glade', 90000), 'no flag: born in the Glade')
  await sleep(2000); await dismissStartCard(q).catch(() => false)
  await q.evaluate(() => (window as any).__ather?.open?.('greg'))
  const t2 = talk(q), w1 = GLADE_LINES['greg.b1.welcome.1'].text
  ok((await t2.hear(w1)) === w1 && !(await q.evaluate(() => document.body.innerText)).includes(T11[0]), `no flag: Greg opens on his live welcome ("${await t2.bubble()}")`)
  await q.screenshot({ path: `${out}/h-noflag-greg.png` }).catch(() => {})
  ok(errs2.length === 0, `0 page errors (no flag)${errs2.length ? ': ' + errs2.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
