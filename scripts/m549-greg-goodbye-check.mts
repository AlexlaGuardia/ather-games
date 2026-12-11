// BETA M549 (Alex 12-11 playtest): GREG GOODBYE SOFTLOCK. At THE SPLIT 'Take care.' (goodbye) before 'What is this place?' left the
// keeper stranded (split=main: a leg that was never built; act 4 only closes on the tour). Fix (plan OK'd): the goodbye = Greg NOT
// done. Non-owner, 1280 desktop (EliteDesk). Seeds a throwaway keeper in act 4, through the gate (glade), split open, then:
//   Greg's talk -> THE SPLIT -> Take care. -> T13 -> bye -> quest line 'Talk to Greg.' + marker/beat on Greg (not the arch)
//   -> E at Greg again -> T12's last line + THE SPLIT re-offered -> What is this place? -> T14 -> Lead on. -> the hub opener,
//   split=tour, target 'tour' (the same next state as the normal path).
//   npx tsx scripts/m549-greg-goodbye-check.mts [--url https://ather.games] [--out docs/looks/m549-s1-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GO_ON } from '../src/app/shimmer/open/ather/spine-greg'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { gladeGateHopSpot } from '../src/app/shimmer/open/ather/glade-cluster'
import { T11_SCENE, T11, WHERE_ANSWER, T12, SPLIT_MAIN, SPLIT_ASK, T13, T14, STAY, STAY_YES, STAY_NO, HUB_OPEN, AGAIN_OPENER, STAY_NO_PARTED } from '../src/app/shimmer/open/shared/spine-gate-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m549-s2-2026-12-11'); mkdirSync(out, { recursive: true })
const TALK_TO_GREG = GLADE_LINES['quest.b1.step.greg'].text   // the signed line the fix shows (no new words)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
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
  const pressE = async () => { if (await optsUp()) console.log('  (WARN: Options up before E)'); await poll(async () => /Gregory/.test(await promptTxt()), 20000); const n0 = await A('near'); await p.keyboard.press('e'); return n0 }
  console.log(`  (set down ${G0 ? Math.hypot(G0.x - hop.x, G0.z - hop.z).toFixed(2) : '?'} m off Greg)`)
  // Greg's act-4 talk: T11 opens by itself on a gate arrival; on a plain load E at Greg opens it
  if (!(await poll(async () => (await scene()) === T11_SCENE, 12000))) { await A('open', 'greg'); await poll(async () => (await scene()) === T11_SCENE, 20000) }
  ok((await scene()) === T11_SCENE, 'Greg\'s act-4 talk: T11\'s scene')
  await pick(GO_ON); await hear(T11[0]); await pick(ANSWERS.more); await pick(ANSWERS.more); await pick(WHERE_ANSWER); await pick(ANSWERS.more)
  ok((await hear(T12[1])) === T12[1] && JSON.stringify(await opts()) === JSON.stringify([SPLIT_MAIN, SPLIT_ASK]), `THE SPLIT: ${JSON.stringify(await opts())}`)
  await shot('a-split.png')
  // GOODBYE first, before the Ather ask
  await pick(SPLIT_MAIN); ok((await hear(T13[0])) === T13[0], 'Take care. -> T13')
  await pick(ANSWERS.more); ok((await hear(T13[1])) === T13[1] && (await scene()) === '', `lark 12-11c (a): T13 line 2, no scene on the not-done branch ("${await scene()}")`)
  await pick(ANSWERS.bye)
  const s1 = await S()
  ok(s1?.split !== 'main' && s1?.split === null, `Greg not done: the split stays open (split ${s1?.split}, parted ${s1?.parted})`)
  ok(await poll(async () => (await T()) === 'greg', 4000), `the marker stays on Greg (target ${await T()})`)
  ok(await poll(async () => (await quest()).includes(TALK_TO_GREG), 6000), `the quest line points at Greg: "${await quest()}"`)
  ok(await poll(async () => (await beat()) === 'spine:greg', 6000), `the '!' + trail on Greg (beat ${await beat()})`)
  await sleep(1200); await shot('b-after-goodbye-talk-to-greg.png')
  // talk again: the ask is re-offered. BETA M551 (walk 6 N1): like a PLAYER, not a hook: still standing where the talk left us (the
  // gate-hop spot, 5 m off Greg: walk 6's 'here' spot, where E answered nothing), press E. Was __ather.open('greg'), which passed over the strand.
  const n1 = await pressE()
  console.log(`  (still where his talk left us, near ${JSON.stringify(n1?.kind ?? null)})`)
  ok((await hear(AGAIN_OPENER)) === AGAIN_OPENER && (await scene()) === '', `M551 N1: a real E 5 m off Greg opens him; lark 12-11c (c): the re-talk opener ("${await bubble()}")`)
  ok(JSON.stringify(await opts()) === JSON.stringify([SPLIT_MAIN, SPLIT_ASK]), `a re-talk re-offers THE SPLIT: ${JSON.stringify(await opts())}`)
  await shot('c-retalk-split.png')
  // lark 12-11c (b): What is this place? > Another time. = the branch's stay-no, still not done; then a re-talk again
  ok(await pick(SPLIT_ASK), 'What is this place?')
  await hear(T14[0]); await pick(ANSWERS.more); await hear(T14[1]); await pick(ANSWERS.more); await hear(T14[2]); await pick(ANSWERS.more)
  ok((await hear(STAY)) === STAY && await pick(STAY_NO), 'glade:stay > Another time.')
  ok((await hear(STAY_NO_PARTED)) === STAY_NO_PARTED, `lark 12-11c (b): stay-no on the branch ("${await bubble()}")`)
  await shot('c2-another-time.png'); await pick(ANSWERS.bye)
  ok((await S())?.split === null && (await S())?.parted === true && await poll(async () => (await T()) === 'greg', 4000), 'Another time.: still not done, marker on Greg')
  await sleep(1200); await pressE(); ok((await hear(AGAIN_OPENER)) === AGAIN_OPENER, 'a re-talk after Another time. (a real E, same spot): the opener again')
  ok(await pick(SPLIT_ASK), 'What is this place?')
  ok((await hear(T14[0])) === T14[0], 'T14 line 1'); await pick(ANSWERS.more); await hear(T14[1]); await pick(ANSWERS.more); await hear(T14[2]); await pick(ANSWERS.more)
  ok((await hear(STAY)) === STAY, 'glade:stay')
  await pick(STAY_YES); ok((await hear(HUB_OPEN)) === HUB_OPEN, 'Lead on. -> greg.t4.hub.open (the normal path\'s next state)')
  const ho = await opts()
  ok(ho.includes(GLADE_LINES['greg.b1.choice.a'].text) && ho.includes(GLADE_LINES['greg.b1.choice.b'].text), `the hub: ${JSON.stringify(ho)}`)
  ok((await S())?.split === 'tour' && (await T()) === 'tour', `split=tour, target tour (${(await S())?.split}, ${await T()})`)
  await shot('d-hub.png')
  await pick(GLADE_LINES['greg.b1.choice.b'].text)
  ok((await hear(GLADE_LINES['greg.b1.spirits.1'].text)) === GLADE_LINES['greg.b1.spirits.1'].text, 'Spirits? -> the live Beat 1')
  // BETA M551 (walk 6 N2): the hub to its Bonn handoff (Moglins? + The Wilds?), Back soon, Greg. -> the quest line names the next stop
  // (First Steps' signed step, 'Talk to Bonn.'); walk 6 had 20 s of no line here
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
  ok(heardW4, `the hub's Bonn handoff: "${W4}"`)
  await pick(ANSWERS.bye)
  const BONN = GLADE_LINES['quest.b1.step.bonn'].text
  ok(await poll(async () => (await quest()).includes(BONN), 8000), `M551 N2: after Back soon, Greg. the quest line = "${BONN}" (got "${await quest()}")`)
  await shot('e-after-handoff-talk-to-bonn.png')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
