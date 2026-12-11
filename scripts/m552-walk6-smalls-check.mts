// BETA M552 (walk 6, /root/cortex/watch/m510-walk6-2026-12-11.md): N3 Greg's map teach said "Yours is dark for now" over a map
// that was not dark (the line landed WITH the fade's start); N6 key names showed in quote marks on cards. Non-owner, 1280 desktop
// (EliteDesk). Seeds a throwaway keeper in act 4 through the gate (as m549), then like a player: Greg's talk -> THE SPLIT -> What is
// this place? -> Lead on. -> The Wilds? -> the map cutscene: at the first frame of greg.map.narr.3 the map's dark layer is fully up
// and the map view is dark; then the Bonn handoff -> the pack card. N6: the Click to play card and the pack card draw each quoted
// key as a key cap with no quote marks (the signed words otherwise unchanged).
//   npx tsx scripts/m552-walk6-smalls-check.mts [--url https://ather.games] [--out /tmp/m552-check]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GO_ON } from '../src/app/shimmer/open/ather/spine-greg'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { gladeGateHopSpot } from '../src/app/shimmer/open/ather/glade-cluster'
import { T11_SCENE, T11, WHERE_ANSWER, T12, SPLIT_MAIN, SPLIT_ASK, T14, STAY, STAY_YES, HUB_OPEN } from '../src/app/shimmer/open/shared/spine-gate-lines'
import sharp from 'sharp'
import { COPY } from '../src/app/shimmer/open/shared/click-to-play-state'
import { WALK_LINES } from '../src/app/shimmer/open/ather/walkthrough'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m552-check'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  // M552: an in-page recorder (each 40 ms, and on every frame): the cards' key caps (N6), and the map's dark layer the moment each
  // narration line first shows (N3). Reads only what a player sees (the DOM), drives nothing.
  await p.evaluateOnNewDocument(`(function () {
    var R = window.__m552 = { cards: {}, lines: {} };
    function cap(sel, name) { var e = document.querySelector(sel); if (!e || R.cards[name]) return; var t = (e.textContent || '').trim(); if (!t) return;
      R.cards[name] = { text: t, caps: Array.prototype.map.call(e.querySelectorAll('kbd[data-cap]'), function (k) { return k.textContent }), path: location.pathname } }
    function tick() {
      cap('[data-click-play-sub]', 'clickPlay'); cap('[data-walk-card]', 'walk')
      var l = document.querySelector('[data-cutscene-line]'); var k = l && l.getAttribute('data-cutscene-line')
      if (k && !R.lines[k]) { var d = document.querySelector('[data-cutscene] [data-greg-dark]'), m = document.querySelector('[data-cutscene] [data-greg-map]')
        R.lines[k] = { at: performance.now(), text: (l.textContent || ''), n: document.querySelectorAll('[data-greg-dark]').length, stage: m && m.getAttribute('data-greg-map'), dark: d ? d.getAttribute('data-greg-dark') : null, opacity: d ? Number(getComputedStyle(d).opacity) : null } }
    }
    setInterval(tick, 40); (function f() { tick(); requestAnimationFrame(f) })()
  })()`)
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
  // the talk to the hub the short way: THE SPLIT -> What is this place? -> T14 -> Lead on. (m549 covers the goodbye detour)
  await pick(GO_ON); await hear(T11[0]); await pick(ANSWERS.more); await pick(ANSWERS.more); await pick(WHERE_ANSWER); await pick(ANSWERS.more)
  await hear(T12[1]); ok(await pick(SPLIT_ASK), 'THE SPLIT -> What is this place?')
  await hear(T14[0]); await pick(ANSWERS.more); await hear(T14[1]); await pick(ANSWERS.more); await hear(T14[2]); await pick(ANSWERS.more)
  await hear(STAY); await pick(STAY_YES); ok((await hear(HUB_OPEN)) === HUB_OPEN, 'Lead on. -> the hub')
  // the hub: The Wilds? -> wilds.1 -> on -> Greg's map cutscene (beat 5)
  // the hub's choices as a player takes them (The Wilds? as soon as it is offered; m549's order otherwise), on until the cutscene
  const HUB = ['greg.b1.choice.c', 'greg.b1.choice.b', 'greg.b1.choice.a'].map(k => GLADE_LINES[k].text)
  console.log(`  (hub: ${JSON.stringify(await opts())})`)
  for (let i = 0; i < 40 && !(await p.evaluate(() => !!document.querySelector('[data-cutscene]'))); i++) {
    const o = await opts(), c = HUB.find(x => o.includes(x)) ?? (o.includes(ANSWERS.more) ? ANSWERS.more : undefined)
    if (c) await pick(c); else await sleep(800)
  }
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-cutscene="greg-wilds-map"]')), 30000), 'Greg\'s Wilds map cutscene is up')
  const N3 = GLADE_LINES['greg.map.narr.3'].text
  // N3: wait for "Yours is dark" (timers: ~4.5 + 5.5 + the fade lead, in the page's own time; cap generous for a 2 fps box)
  const up3 = await poll(() => p.evaluate(() => document.querySelector('[data-cutscene-line]')?.getAttribute('data-cutscene-line') === 'greg.map.narr.3'), 240000)
  const box = await p.evaluate(() => { const r = document.querySelector('[data-greg-map-view]')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null }) as { x: number; y: number; w: number; h: number } | null
  let luma = -1
  if (box) { const buf = await p.screenshot({ clip: { x: box.x + 4, y: box.y + 4, width: box.w - 8, height: box.h - 8 } }) as Buffer; const st = await sharp(buf).greyscale().stats(); luma = st.channels[0].mean }
  await shot('n3-yours-is-dark.png')
  const L = await p.evaluate(() => (window as any).__m552?.lines) as Record<string, { at: number; stage: string; dark: string | null; opacity: number | null }>
  console.log(`  (lines: ${JSON.stringify(L)}, map-view luma at the line ${luma.toFixed(1)})`)
  const l3 = L?.['greg.map.narr.3'], l2 = L?.['greg.map.narr.2']
  ok(up3 && !!l3 && (l3 as any).text.includes(N3), `the signed line plays: "${N3}" ("${(l3 as any)?.text}")`)
  ok(!!l3 && l3.stage === 'dark' && (l3.opacity ?? 0) >= 0.9, `N3: the FIRST frame of "Yours is dark" shows the map dark (stage ${l3?.stage}, dark layer opacity ${l3?.opacity})`)
  ok(luma >= 0 && luma < 60, `N3: the map view is dark while the line is up (mean luma ${luma.toFixed(1)} of 255; the lit map reads ~100+)`)
  ok(!!l2 && !!l3 && l3.at - l2.at > 5500 + 1200, `N3: the fade runs after narration 2's hold, before the line (${l2 && l3 ? (l3.at - l2.at).toFixed(0) : '?'} ms between the lines)`)
  // the cutscene runs out -> Greg's talk; on to the Bonn handoff and Back soon, Greg. (the W1 'Press "I"' card follows)
  ok(await poll(() => p.evaluate(() => !document.querySelector('[data-cutscene]')), 60000), 'the cutscene ends on its own (revealed back to the talk)')
  const W4 = GLADE_LINES['greg.b1.wilds.4'].text, CH = ['greg.b1.choice.a', 'greg.b1.choice.b'].map(k => GLADE_LINES[k].text)
  let heardW4 = false
  for (let i = 0; i < 50; i++) {
    if ((await bubble()) === W4) heardW4 = true
    const o = await opts()
    if (heardW4 && o.includes(ANSWERS.bye)) break
    const c = o.includes(ANSWERS.more) ? ANSWERS.more : CH.find(x => o.includes(x))
    if (!c) { await sleep(800); continue }
    await pick(c)
  }
  await pick(ANSWERS.bye)
  // N6: the key cards draw each quoted key as a cap, no quote marks
  const seenWalk = await poll(() => p.evaluate(() => !!(window as any).__m552?.cards?.walk), 90000)
  await shot('n6-walk-card.png')
  const C = await p.evaluate(() => (window as any).__m552?.cards) as Record<string, { text: string; caps: string[]; path: string }>
  console.log(`  (cards: ${JSON.stringify(C)})`)
  const cp = C?.clickPlay, wk = C?.walk
  ok(!!cp && JSON.stringify(cp.caps) === JSON.stringify(['W', 'A', 'S', 'D', 'Esc']) && !cp.text.includes('"'), `N6: Click to play: W A S D + Esc as key caps, no quote marks ("${cp?.text}", caps ${JSON.stringify(cp?.caps)})`)
  ok(!!cp && cp.text.replace(/\s+/g, '') === COPY.sub.replace(/"/g, '').replace(/\s+/g, ''), 'N6: Click to play: the signed words, only the quotes gone')
  const W1 = WALK_LINES.W1.replace('"{key}"', 'I')
  ok(seenWalk && !!wk && JSON.stringify(wk.caps) === '["I"]' && !wk.text.includes('"') && wk.text.replace(/\s+/g, ' ') === W1, `N6: the pack card: "${wk?.text}" with I as a key cap (caps ${JSON.stringify(wk?.caps)})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
