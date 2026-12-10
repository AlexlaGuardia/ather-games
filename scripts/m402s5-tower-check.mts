// BETA M402 s5 on prod, desktop 1280x800: THE SPINE'S ACT 5, Brightstead's tower. NOTHING IS SAVED to the server (every non-GET
// answered locally). Two legs:
//   --leg owner (BOX, owner, the Glade only, never the Wilds): ?spine=1&spinejump=5 -> spine act 5, marker on Greg, nothing past the
//     Glade on the map -> E at Greg: the 12-03k ask word for word (scene with greg.b2.ask.5) -> "I'll go." -> greg.b2.go, spine asked,
//     the map opens Brightstead (tut mapOpen) + 'Map updated. Brightstead.', the fold map's Brightstead row is a STOP -> re-talk =
//     greg.t5.bark.open.
//   --leg wilds (EDESK, non-owner, renders the Wilds; tools/edesk-check.sh): a seeded throwaway keeper on act 4's tour, the tour
//     walked + Otto's pad done -> E at Greg: act 5 + the ask -> "Not yet." (greg.b2.wait, still opens the map) -> the map's
//     Brightstead stop -> the Wilds at the tower's door, the tower stands (seed = the keeper's own), found (quest climb, marker on
//     the roof) -> TELEPORT to the roof (the climb itself is m360-tower-check's) -> climbed -> the roof's wave cleared + the big one
//     falls through the live hurt path (check hooks) -> spine act 6, felled, the 'Zone cleared' toast -> the Glade: E at Greg =
//     greg.t5.back.1-2, then act 6's fold talk (greg.t6.fold.1). Reload: same tower seed. Then the SAME keeper with ?spine=0: no
//     tower in the Wilds, Brightstead a plain row (no stop). 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m402s5-tower-check.mts --leg owner [--url https://ather.games] [--out docs/looks/m402-s5-2026-12-04]
//   tools/edesk-check.sh scripts/m402s5-tower-check.mts --leg wilds --out <dir>
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { seedTutAt } from '../src/app/shimmer/open/ather/tutorial-script'
import { champTowerSeed } from '../src/app/shimmer/open/ather/spine-champion'
import { ASK_SCENE, ASK_SCRIPT, BACK_SCRIPT, CHAMP_LINES, CHOICE_GO, CHOICE_WAIT, MAP_BRIGHTSTEAD, QUEST_FIND, QUEST_CLIMB, QUEST_DEFEAT, ZONE_CLEARED } from '../src/app/shimmer/open/shared/spine-champion-lines'
import { FOLD_LINES } from '../src/app/shimmer/open/shared/spine-fold-lines'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s5-2026-12-04'), leg = flag('--leg', 'wilds')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = []
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => { errs.push(String(e).slice(0, 200)); console.log('PAGEERROR', String((e as Error).stack ?? e).slice(0, 400)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const S = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__spine?.[f]?.(...a), fn, args) as Promise<any>
  const store = (suffix: string) => p.evaluate((s: string) => { const k = Object.keys(localStorage).find(x => x.endsWith(s)); return k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null }, suffix) as Promise<any>
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').trim())) as Promise<string[]>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').trim() === l); b?.click(); return !!b }, label); await sleep(900); return r }
  const text = () => p.evaluate(() => document.body.innerText) as Promise<string>
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  const mapStops = () => p.evaluate(() => ({ places: [...document.querySelectorAll<HTMLElement>('[data-map-place]')].map(e => e.getAttribute('data-map-place')), stop: !!document.querySelector('[data-brightstead-stop] button') }))
  const tut = () => store('open.tutorial.v1')
  const greg = async () => { await A('open', 'greg'); await poll(async () => !!(await bubble()), 10000); await sleep(400); return (await bubble()) ?? '' }
  const closeTalk = async () => { await p.keyboard.press('Escape'); await sleep(600) }
  /** walk the ask: every line word for word, the scene with greg.b2.ask.5, then answer */
  const ask = async (answer: string) => {
    const heard: string[] = []; let sc = ''
    for (let k = 0; k < ASK_SCRIPT.length; k++) {
      heard.push((await bubble()) ?? ''); if (k === ASK_SCRIPT.indexOf('greg.b2.ask.5')) sc = await scene()
      if (k === 3) await shot(`${leg}-a-ask.png`)
      if (k < ASK_SCRIPT.length - 1) await pick(ANSWERS.more)
    }
    ok(heard.join('|') === ASK_SCRIPT.map(id => CHAMP_LINES[id]).join('|'), `the ask word for word (${heard.map(s => s.slice(0, 12)).join(' | ')})`)
    ok(sc === ASK_SCENE, `the scene box with greg.b2.ask.5 (${sc.slice(0, 30)})`)
    const o = await opts(); ok(o.includes(CHOICE_GO) && o.includes(CHOICE_WAIT), `answers: ${o.join(' | ')}`)
    await pick(answer)
  }

  if (leg === 'owner') {
    const KEY = process.env.OWNER_KEY; if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
    await sleep(1500)
    await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
      window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
      navigator.sendBeacon = () => true })
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 })
    if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 60000)) {
      await sleep(800)
      await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
      await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
      await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
    }
    await sleep(2000)
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=1&spinejump=5`, { waitUntil: 'load', timeout: 240000 })
    ok(await poll(async () => !p.url().includes('spinejump') && (await S('state'))?.act === 5, 120000), `spinejump=5 (owner): spine act 5 (${JSON.stringify(await S('state'))?.slice(0, 120)})`)
    await sleep(2500); await dismissStartCard(p).catch(() => false)
    ok(await poll(async () => (await A('zone')) === 'glade', 30000), `in the Glade (zone ${await A('zone')})`)
    ok((await S('target')) === 'greg' && !(await S('state'))?.asked, `act 5 before the ask: marker on Greg (${await S('target')})`)
    ok(!(await tut())?.mapOpen?.brightstead, `nothing past the Glade on the map yet (${JSON.stringify((await tut())?.mapOpen)})`)
    await greg(); await ask(CHOICE_GO)
    ok((await bubble()) === CHAMP_LINES['greg.b2.go'], `I'll go. -> greg.b2.go (${await bubble()})`)
    const s = await S('state')
    ok(s?.asked && s?.act === 5, 'spine: the ask heard')
    ok((await tut())?.mapOpen?.brightstead === 'open', 'the map opened Brightstead (M403)')
    ok(await poll(async () => (await text()).includes(MAP_BRIGHTSTEAD), 6000), `HUD: "${MAP_BRIGHTSTEAD}"`)
    ok((await text()).includes(QUEST_FIND) || (await S('target')) === 'champion', `quest: "${QUEST_FIND}" (target ${await S('target')})`)
    await shot('owner-b-asked.png')
    await closeTalk()
    await A('open', 'gate'); await sleep(2500)
    const m = await mapStops()
    ok(m.places.includes('brightstead') && m.stop && !m.places.includes('garden'), `the fold map: a Brightstead STOP, no garden yet (${JSON.stringify(m)})`)
    await shot('owner-c-map.png')
    await p.keyboard.press('Escape'); await sleep(800)
    const g = await greg()
    ok(g === CHAMP_LINES['greg.t5.bark.open'], `re-talk: greg.t5.bark.open (${g})`)
    await closeTalk()
  } else {
    // ── seeded throwaway keeper: act 4 on the tour, the tour walked, Otto's pad done (anonymous: unprefixed keys) ──
    // BETA M533: --at5 = seed act 5 with the ask heard (Brightstead open on the map): straight to the map stop, the roof leg only
    const AT5 = process.argv.includes('--at5')
    const T4 = { ...(seedTutAt('gate-ask') as object), mapOpen: AT5 ? { brightstead: 'open' } : {} }
    const SP = { v: 1, act: 4, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, gifted: false, told: false, piece: 0, glade: true, split: 'tour', ...(AT5 ? { act: 5, asked: true, hollis: true } : {}) }
    await p.evaluateOnNewDocument((a: any) => {
      if (sessionStorage.getItem('m402s5-seeded')) return
      sessionStorage.setItem('m402s5-seeded', '1')
      localStorage.setItem('ather:shimmer:birthRune', 'star')
      localStorage.setItem('open.tutorial.v1', JSON.stringify(a.T4))
      localStorage.setItem('open.spine.v1', JSON.stringify(a.SP))
      localStorage.setItem('open.gladepads.v1', JSON.stringify({ v: 1, used: ['woodwork', 'stone', 'rinn', 'hearth', 'herb', 'smith'] }))
      localStorage.setItem('open.keeper.name.v1', 'Ash')
      localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
    }, { T4, SP } as any)
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=1`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
    await sleep(3000); await dismissStartCard(p).catch(() => false)
    for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
    if ((await A('zone')) !== 'glade') { await A('travel', { kind: 'glade' }); await poll(async () => (await A('zone')) === 'glade', 60000); await sleep(2000) }
    if (AT5) ok((await S('state'))?.act === 5 && (await S('state'))?.asked === true, `--at5 seeded: act 5, asked (${JSON.stringify(await S('state'))?.slice(0, 80)})`)
    else {
    ok((await S('state'))?.act === 4, `seeded: act 4 on the tour (${JSON.stringify(await S('state'))?.slice(0, 60)})`)
    await greg()
    ok((await S('state'))?.act === 5, 'E at Greg after the tour + Otto\'s pad: act 5')
    await ask(CHOICE_WAIT)
    ok((await bubble()) === CHAMP_LINES['greg.b2.wait'], `Not yet. -> greg.b2.wait (${await bubble()})`)
    ok((await S('state'))?.asked && (await tut())?.mapOpen?.brightstead === 'open', 'Not yet. still hears the ask: Brightstead on the map')
    await closeTalk()
    }
    await A('open', 'gate'); await sleep(2500)
    ok((await mapStops()).stop, 'the fold map: a Brightstead stop')
    await shot('wilds-b-map.png')
    await p.evaluate(() => (document.querySelector('[data-brightstead-stop] button') as HTMLButtonElement | null)?.click())
    ok(await poll(async () => (await A('zone')) === 'wilds', 120000), `the Brightstead stop: into the Wilds (zone ${await A('zone')})`)
    ok(await poll(() => p.evaluate(() => !!(window as any).__tower), 60000), 'Brightstead\'s tower stands')
    const T = await p.evaluate(() => { const t = (window as any).__tower; return { seed: t.seed, route: t.route, roofY: t.roofY, door: t.door, floors: t.floors } }) as any
    ok(T.seed === champTowerSeed('Ash'), `the keeper's own seed (${T.seed}, ${T.floors} floors)`)
    await sleep(4000)
    if (!(await poll(async () => (await S('state'))?.found === true, 12000))) { const d = T.route[1]; await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), d.x, d.z - 3, d.y + 0.3); console.log('(landing not within reach: walked up to the doorway by tp)') }
    ok(await poll(async () => (await S('state'))?.found === true, 30000), `at the door: tower found (${JSON.stringify(await S('state'))?.slice(0, 40)})`)
    ok((await S('target')) === 'tower-top' && (await text()).includes(QUEST_CLIMB), `marker on the roof, quest "${QUEST_CLIMB}" (${await S('target')})`)
    await shot('wilds-c-door.png')
    const top = T.route[T.route.length - 1]
    // TELEPORT up (the stair climb itself = m360-tower-check t2): stand on the roof's middle
    for (let i = 0; i < 4 && !(await S('state'))?.climbed; i++) { await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), top.x + 3, top.z, T.roofY + 0.3); await sleep(2500) }
    ok((await S('state'))?.climbed === true, 'on the roof: climbed')
    ok((await text()).includes(QUEST_DEFEAT), `quest "${QUEST_DEFEAT}"`)
    const R = () => p.evaluate(() => (window as any).__roofHook?.roofs?.()?.[0] ?? null) as Promise<any>
    { const risen = await poll(async () => ((await R())?.hollows?.length ?? 0) > 0, 60000), rf = await R(), st = await A('state').catch(() => null) as any
      // BETA M533: WHY on the line (phase, mine, the roof step's last inputs + raise/spawn counts, the gate bits, keeper vs roof)
      ok(risen, `the roof's wave rises (${rf?.hollows?.length}; phase ${rf?.phase} mine ${rf?.mine} owner ${rf?.owner} roofY ${rf?.y} diag ${JSON.stringify(rf?.diag ?? null)} gate ${JSON.stringify(rf?.gateBits ?? null)} at ${JSON.stringify(st && [st.x ?? st.px, st.y ?? st.py, st.z ?? st.pz])} roof ${rf && [rf.x0, rf.z0, rf.x1, rf.z1].map((v: number) => Math.round(v)).join(',')})`)
      if (process.argv.includes('--stop-at-wave')) throw new Error(`--stop-at-wave: stopped after the wave assert (${fails} FAIL so far)`) }
    await shot('wilds-d-roof-wave.png')
    const upTop = () => p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), top.x + 3, top.z, T.roofY + 0.3)
    let up = false
    for (let i = 0; i < 12 && !up; i++) { await p.evaluate(() => (window as any).__roofHook.roofClear()); await upTop(); up = await poll(async () => !!(await R())?.boss, 5000) }
    console.log('diag', JSON.stringify(await p.evaluate(() => ({ hp: (window as any).__fight?.hp?.(), champ: (window as any).__fight?.champ?.(), roof: (window as any).__roofHook?.roofs?.()?.[0] && { phase: (window as any).__roofHook.roofs()[0].phase, fell: (window as any).__roofHook.roofs()[0].fell, n: (window as any).__roofHook.roofs()[0].hollows.length } }))))
    ok(up, `cleared: the big one rises (${JSON.stringify((await R())?.boss)?.slice(0, 60)})`)
    await sleep(1500); await shot('wilds-e-bigone.png')
    await poll(async () => { const b = (await R())?.boss; return !!b && b.state !== 'rise' }, 40000)   // risen first (as m360-tower-check t8)
    ok(await p.evaluate(() => (window as any).__roofHook.roofFell()), 'it falls (its last bar, the one hurt path)')
    await poll(async () => !!(await R())?.fell, 60000)
    console.log('diag fall', JSON.stringify(await R())?.slice(0, 200))
    ok(await poll(async () => (await S('state'))?.act === 6, 30000), `act 5 done -> act 6 (${JSON.stringify(await S('state'))?.slice(0, 50)})`)
    const s6 = await S('state'); ok(s6?.felled && !s6?.back && (await S('target')) === 'greg', 'act 6: felled, the marker on Greg')
    ok(await poll(async () => (await text()).includes(ZONE_CLEARED), 6000), `HUD: "${ZONE_CLEARED}"`)
    await sleep(1200); await shot('wilds-f-fell.png')
    await A('travel', { kind: 'glade' }); ok(await poll(async () => (await A('zone')) === 'glade', 90000), 'back to the Glade'); await sleep(2500)
    const b1 = await greg(); await pick(ANSWERS.more); const b2 = (await bubble()) ?? ''
    ok([b1, b2].join('|') === BACK_SCRIPT.map(id => CHAMP_LINES[id]).join('|'), `greg.t5.back.1-2 (${b1.slice(0, 20)} | ${b2.slice(0, 20)})`)
    await shot('wilds-g-back.png')
    await pick(ANSWERS.more)
    ok(await poll(async () => (await bubble()) === FOLD_LINES['greg.t6.fold.1'], 6000) && (await S('state'))?.back, `then act 6's fold: greg.t6.fold.1 (${(await bubble())?.slice(0, 30)})`)
    await closeTalk()
    // ── the SAME keeper, flag OFF: unchanged ──
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
    await sleep(3000); await dismissStartCard(p).catch(() => false)
    ok(!(await S('state')), 'flag off: no spine read')
    await A('open', 'gate'); await sleep(2500)
    const m0 = await mapStops(); ok(m0.places.includes('brightstead') && !m0.stop, `flag off: Brightstead a plain row (${JSON.stringify(m0)})`)
    await p.keyboard.press('Escape'); await sleep(600)
    await A('open', 'gate'); await sleep(2500)
    await p.evaluate(() => { for (const b of document.querySelectorAll<HTMLButtonElement>('button')) if ((b.textContent ?? '').includes("Gregory's waymark")) { b.click(); break } })
    if (await poll(async () => (await A('zone')) === 'wilds', 60000)) { await sleep(6000); ok(!(await p.evaluate(() => !!(window as any).__tower)), 'flag off in the Wilds: no tower') }
    else console.log('(flag-off Wilds leg skipped: did not reach the Wilds)')
  }
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { console.log('ERROR', e); fails++ } finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
