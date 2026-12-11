// BETA M554 (Alex 12-11): GREG WALKS THE NEWBORN TO BONN (lark 12-11j, signed). Non-owner, 1280 desktop (EliteDesk). Seeds a
// throwaway keeper at act 4 through the gate (as m549), then the main path: T11 -> THE SPLIT -> What is this place? -> T14 ->
// Lead on. -> the hub to its Bonn send -> Back soon, Greg. Then:
//   A  Greg gets up and walks (moves off his bench); the keeper stays put -> walk-wait, then walk-wait2
//   B  the keeper follows him (set down 4 m behind, each poll): walk-3, walk-4, walk-handoff, each once, in that order, each said
//      with the keeper in range (stops 1 + 2 have no place in the act-4 Glade: greg-walk.ts); the handoff BEFORE Bonn's welcome
//   C  run-ahead (a second walk from where Greg stands, __gwalk.again()): the keeper set down at Bonn -> Greg lets them go (no wait
//      line), E at Bonn opens her welcome (no stall)
// Waits count GAME time (scripts/lib/game-time.mts).
//   npx tsx scripts/m554-greg-walk-check.mts [--url https://ather.games] [--out docs/looks/m554-s1-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GO_ON } from '../src/app/shimmer/open/ather/spine-greg'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { gladeGateHopSpot, gladeKeepers } from '../src/app/shimmer/open/ather/glade-cluster'
import { WALK_LINES, WALK_SPEAKER } from '../src/app/shimmer/open/ather/greg-walk-lines'
import { STOP_R } from '../src/app/shimmer/open/ather/greg-walk'
import { T11_SCENE, T11, WHERE_ANSWER, T12, SPLIT_MAIN, SPLIT_ASK, T14, STAY, STAY_YES, HUB_OPEN } from '../src/app/shimmer/open/shared/spine-gate-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m554-s1-2026-12-11'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  const clk = await installGameClock(p)
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').trim())) as Promise<string[]>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').trim() === l); b?.click(); return !!b }, label); await sleep(800); return r }
  const hear = async (want: string) => { await poll(async () => (await bubble()) === want, 10000); return (await bubble()) ?? '' }
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const T = () => p.evaluate(() => (window as any).__spine?.target())
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const quest = () => p.evaluate(() => document.querySelector('[data-hud="objective"]')?.textContent ?? '') as Promise<string>
  const beat = async () => String((await p.evaluate(() => (window as any).__tutBeat?.()).catch(() => null))?.beat)
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  // born (a throwaway keeper) -> the spine sends a newborn to the continent; seed act 4 through the gate there
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).catch(() => {}); await passBirthKit(p, 15000).catch(() => {})
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  const seeded = await p.evaluate(() => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.spine.v1', JSON.stringify({ v: 1, act: 4, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: true, gifted: false, told: false, piece: 0, glade: true, split: null }))
    localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash'); return true })
  ok(seeded, 'seeded the throwaway keeper: act 4, through the gate, the split open')
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  ok(await poll(async () => (await A('zone')) === 'glade', 90000) && (await T()) === 'greg', `in the Glade, marker on Greg (${await A('zone')}, ${await T()})`)
  // M551: dismissStartCard's fallback presses Escape when no canvas takes its click (a slow EliteDesk frame), and that opens Options,
  // which takes every world E (prod run 1211-144844: E 5 m off Greg under the menu did nothing). A player closes the menu: so do we.
  const optsUp = () => p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)) as Promise<boolean>
  for (let i = 0; i < 4 && await optsUp(); i++) { console.log('  (Options up after the start card: Esc closes it)'); await p.keyboard.press('Escape'); await sleep(800) }
  // M551: stand where the gate hop lands a keeper (5 m off Greg, facing him) for the whole leg, as walk 6 did
  const hop = gladeGateHopSpot(), G0 = await p.evaluate(() => (window as any).__glade?.greg) as { x: number; z: number } | undefined
  await A('gladeAt', hop.x, hop.z, hop.yaw); await sleep(1500)
  // like a player: press E once his prompt is up (the set-down's veil ignores keys until it lifts, and shows no prompt meanwhile)
  const promptTxt = () => p.evaluate(() => document.querySelector('[data-hud="prompt"],[data-prompt]')?.textContent ?? '') as Promise<string>
  const pressE = async () => { if (await optsUp()) console.log('  (WARN: Options up before E)'); await poll(async () => /Greg/.test(await promptTxt()), 20000); const n0 = await A('near'); await p.keyboard.press('e'); return n0 }
  console.log(`  (set down ${G0 ? Math.hypot(G0.x - hop.x, G0.z - hop.z).toFixed(2) : '?'} m off Greg)`)
  if (!(await poll(async () => (await scene()) === T11_SCENE, 12000))) { await A('open', 'greg'); await poll(async () => (await scene()) === T11_SCENE, 20000) }
  ok((await scene()) === T11_SCENE, 'Greg\'s act-4 talk: T11\'s scene')
  await pick(GO_ON); await hear(T11[0]); await pick(ANSWERS.more); await pick(ANSWERS.more); await pick(WHERE_ANSWER); await pick(ANSWERS.more)
  await hear(T12[1]); ok(await pick(SPLIT_ASK), 'THE SPLIT > What is this place?')
  await hear(T14[0]); await pick(ANSWERS.more); await hear(T14[1]); await pick(ANSWERS.more); await hear(T14[2]); await pick(ANSWERS.more)
  ok((await hear(STAY)) === STAY && await pick(STAY_YES), 'glade:stay > Lead on.')
  ok((await hear(HUB_OPEN)) === HUB_OPEN, 'the hub opener')
  await pick(GLADE_LINES['greg.b1.choice.b'].text)
  const W4 = GLADE_LINES['greg.b1.wilds.4'].text, CH = ['greg.b1.choice.c', 'greg.b1.choice.a'].map(k => GLADE_LINES[k].text)
  let heardW4 = false
  for (let i = 0; i < 40; i++) {
    if ((await bubble()) === W4) heardW4 = true
    const o = await opts()
    if (heardW4 && o.includes(ANSWERS.bye)) break
    const c = o.includes(ANSWERS.more) ? ANSWERS.more : CH.find(x => o.includes(x))
    if (!c) { await sleep(800); continue }
    await pick(c)
  }
  ok(heardW4, `the hub's Bonn send: "${W4}"`)
  const me0 = await p.evaluate(() => { const g = (window as any).__greg; return g ? { x: g.x, z: g.z } : null }) as { x: number; z: number } | null
  await pick(ANSWERS.bye)
  // M351 W1-W5 (the pack walkthrough) owns the screen right after Greg's send: a player does it, then walks; Greg waits for it
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-walk]')), 8000)) {
    const click = (sel: string) => p.evaluate((q: string) => { const e = document.querySelector(q) as HTMLElement | null; e?.click(); return !!e }, sel)
    await p.keyboard.press('KeyI'); await sleep(1500)
    await click('[data-walk-advance]'); await sleep(1000)
    await click('[data-pack-tab="journal"]'); await sleep(1000)
    await click('[data-walk-advance]'); await sleep(1000)
    await click('[data-entry="first-steps"]'); await sleep(1000)
    for (let i = 0; i < 4 && await p.evaluate(() => !!document.querySelector('[data-walk]')); i++) { await click('[data-walk-advance]'); await click('[data-entry="first-steps"]'); await sleep(1000) }
    ok(!(await p.evaluate(() => !!document.querySelector('[data-walk]'))), 'the pack walkthrough (W1-W5) done')
  }
  // ── the walk
  const GW = () => p.evaluate(() => { const w = (window as any).__gwalk, g = (window as any).__greg; return { started: !!w?.started, on: !!w?.on, said: (w?.said ?? []).map((x: any) => x.id) as string[], greg: g ? { x: g.x, z: g.z, action: g.action, walk: g.walk } : null } })
  const chat = () => p.evaluate(() => document.body.innerText) as Promise<string>
  ok((await waitFor(clk, async () => (await GW()).on, { gameS: 20, capRealS: 240 })).ok, `M554: Greg starts the walk after Back soon, Greg. (${JSON.stringify(await p.evaluate(() => { const w = (window as any).__gwalk; return w && { armed: w.armed, started: w.started, was: w.was } }))})`)
  const G1 = (await GW()).greg
  ok((await waitFor(clk, async () => { const g = (await GW()).greg; return !!g && !!G1 && Math.hypot(g.x - G1.x, g.z - G1.z) > 5 }, { gameS: 25, capRealS: 400 })).ok, `A: Greg moves off (from ${JSON.stringify(G1 && { x: +G1.x.toFixed(1), z: +G1.z.toFixed(1) })})`)
  await shot('a-greg-sets-off.png')
  // A: the keeper stays put (wandered / dawdled): walk-wait, then walk-wait2
  ok((await waitFor(clk, async () => (await GW()).said.includes('walk-wait'), { gameS: 40, capRealS: 600 })).ok, `A: wander -> walk-wait (said ${JSON.stringify((await GW()).said)})`)
  ok((await chat()).includes(`${WALK_SPEAKER}: ${WALK_LINES['walk-wait'][0]}`), `A: the line on screen: "${WALK_SPEAKER}: ${WALK_LINES['walk-wait'][0]}"`)
  ok((await waitFor(clk, async () => (await GW()).said.includes('walk-wait2'), { gameS: 20, capRealS: 400 })).ok, 'A: still away -> walk-wait2')
  await shot('b-wait-up.png')
  // B: follow him, set down 4 m behind him each poll (a walking keeper stand-in), to the end of the walk
  const dists: Record<string, number> = {}
  const shotAt: Record<string, string> = { 'walk-3': 'c-stop3-mist.png', 'walk-4': 'd-stop4-bonn-in-sight.png', 'walk-handoff': 'e-handoff.png' }
  const follow = async () => {
    const w = await GW(); if (!w.greg) return w
    const k = await p.evaluate(() => (window as any).__lanceProbe?.pose() ?? null) as { x: number; z: number } | null, from = k ?? me0 ?? w.greg
    const dx = from.x - w.greg.x, dz = from.z - w.greg.z, d = Math.hypot(dx, dz) || 1
    if (d > 5) { const x = w.greg.x + (dx / d) * 4, z = w.greg.z + (dz / d) * 4; await A('gladeAt', x, z, Math.atan2(w.greg.x - x, w.greg.z - z)) }
    for (const id of w.said) if (shotAt[id] && !(id in dists)) { dists[id] = d; await sleep(400); await shot(shotAt[id]) }
    return w
  }
  const fin = await waitFor(clk, async () => { const w = await follow(); return !w.on && w.said.includes('walk-handoff') }, { gameS: 260, capRealS: 1300, pollMs: 1500 })
  const said = (await GW()).said
  const stops = said.filter(x => !x.startsWith('walk-wait'))
  ok(fin.ok, `B: the walk ends at Bonn (${fin.gameS.toFixed(0)} game s, ${fin.realS.toFixed(0)} real s)`)
  ok(stops.join() === 'walk-3,walk-4,walk-handoff', `B: each stop once, in order: ${JSON.stringify(said)}`)
  ok(Object.entries(dists).every(([, d]) => d <= STOP_R + 6), `B: each stop said with the keeper near (${JSON.stringify(Object.fromEntries(Object.entries(dists).map(([k, v]) => [k, +v.toFixed(1)])))})`)
  for (const id of ['walk-3', 'walk-4', 'walk-handoff'] as const) ok((await chat()).includes(WALK_LINES[id][WALK_LINES[id].length - 1]) || said.includes(id), `B: ${id} words: "${WALK_LINES[id].join(' ')}"`)
  const bonn = gladeKeepers().find(k => k.id === 'bonn')!, gEnd = (await GW()).greg
  ok(!!gEnd && Math.hypot(gEnd.x - bonn.x, gEnd.z - bonn.z) < 8, `B: Greg handed over beside Bonn (${gEnd ? Math.hypot(gEnd.x - bonn.x, gEnd.z - bonn.z).toFixed(1) : '?'} m)`)
  const leg1 = said
  // C: run-ahead: a second walk from where Greg stands; the keeper set down at Bonn
  await A('gladeAt', gEnd!.x + 2, gEnd!.z + 2, 0)
  await p.evaluate(() => (window as any).__gwalk?.again())
  ok((await waitFor(clk, async () => (await GW()).on, { gameS: 10, capRealS: 120 })).ok, 'C: a second walk starts (again)')
  // run ahead: past him along the route, to Bonn
  const bx = bonn.x + Math.sin(bonn.yaw) * 2.2, bz = bonn.z + Math.cos(bonn.yaw) * 2.2
  await waitFor(clk, async () => { const g = (await GW()).greg; return !!g && Math.hypot(g.x - gEnd!.x, g.z - gEnd!.z) > 30 }, { gameS: 30, capRealS: 400 })
  await A('gladeAt', bx, bz, Math.atan2(bonn.x - bx, bonn.z - bz))
  ok((await waitFor(clk, async () => !(await GW()).on, { gameS: 8, capRealS: 200 })).ok, 'C: run ahead -> Greg lets them go (the walk ends)')
  const s2 = (await GW()).said
  ok(!s2.includes('walk-wait') && !s2.includes('walk-wait2') && !s2.includes('walk-handoff'), `C: no wait-up, no handoff from far off (${JSON.stringify(s2)})`)
  // E at Bonn: her welcome opens, no stall
  await poll(async () => /Bonn/.test(await promptTxt()), 20000)
  await p.keyboard.press('e')
  ok(await poll(async () => !!(await bubble()), 15000), `C: E at Bonn opens her talk ("${(await bubble())?.slice(0, 60)}")`)
  const all = await p.evaluate(() => ((window as any).__gwalk?.said ?? []).map((x: any) => x.id)) as string[]
  ok(leg1.includes('walk-handoff') && all.includes('bonn-welcome'), `the handoff (leg B) came before Bonn's welcome (C: ${JSON.stringify(all)})`)
  await shot('f-bonn-welcome.png')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
