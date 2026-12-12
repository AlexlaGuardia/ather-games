// M510 (12-08): THE NEWBORN WALK, a playtester's driver (not a pass/fail check). A brand-new anonymous keeper (clean context, no
// owner key, no flags) goes ather.games/ -> Play -> birth -> the continent opening (Veyra, Morel) -> the Station course -> as far
// along the spine as the driver knows how to go. It plays like a player (reads the screen, presses what it asks, goes where the
// marker points) and records EVERY BEAT: each change of the on-screen text (opening line, card, caption, prompt, quest line, talk
// bubble + options, panels, toasts) with who said it, what it asks for, the panels open, any run/timer, game + real time, and a
// screenshot. Long walks are stood in by teleport (footTp), but the distance a player would walk is logged.
// Desktop 1280x800, never the Wilds. Output: <out>/beat-NN-<slug>.jpg + <out>/beats.json (+ the log on stdout).
//   npx tsx scripts/m510-newborn-walk.mts [--url https://ather.games] [--out docs/looks/m510-walk-2026-12-08] [--maxmin 40]
// Walk 2 (12-09, after M432 s5): the course starts at the START GATE now (it arms after the opening; walk in from outside, a 3-2-1,
// then the clock, all in game time). The driver steps out of the gate and back in for every run, waits the count, records the run
// HUD (par / stops / count / hint; the ticking time stays out of the beat signature) and each run's result.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
import { installGameClock, waitGameSeconds, type Clock } from './lib/game-time.mts'
import { ACT4_HOLLIS_ASK, ACT4_HOLLIS_TALK, ACT4_QUEST_GATE } from '../src/app/shimmer/open/shared/act4-hollis-lines'   // M523 s3
import { SPLIT_MAIN, SPLIT_ASK, STAY_YES } from '../src/app/shimmer/open/shared/spine-gate-lines'   // walk 6: the split detour
import { gladeKeepers } from '../src/app/shimmer/open/ather/glade-cluster'   // walk 8: Bonn's spot for the E after Greg's handoff
import { w9fixVerdict, type W9Beat } from './lib/m510-w9fix.mts'   // M510 w9fix (12-12)
import { WALK_BLOCKS } from '../src/app/shimmer/open/ather/walkthrough'   // walk 8: the M351 walk cards (Press [I] ...) a player answers

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m510-walk-2026-12-08')
const MAX_MS = Number(flag('--maxmin', '40')) * 60000, READ_S = Number(flag('--read', '1.5'))   // a reading pause (game s) at each new beat
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const T0 = Date.now()
const log = (...a: unknown[]) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a)
// walk 3: the EliteDesk's real GPU (WSL d3d12, as m508-gpu-walk-check) by default; --gl swiftshader = the old software render
const GL = flag('--gl', 'd3d12')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--window-size=1280,800']

// ── the in-page beat recorder (source text: no tsx __name in the page). Every 120 ms it reads what a player can SEE, and pushes a
// beat whenever that changes. Course timers are kept OUT of the signature (they tick) but recorded with the beat.
const RECORDER = `(function () {
  var w = window; if (w.__beats) return; w.__beats = []; w.__lastSig = ''
  function vis(e) { if (!e) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; var s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 }
  function txt(sel) { var e = document.querySelector(sel); return e && vis(e) ? (e.innerText || '').replace(/\\s+/g, ' ').trim() : '' }
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)).filter(vis).map(function (e) { return (e.innerText || '').replace(/\\s+/g, ' ').trim() }).filter(Boolean) }
  function snap() {
    var o = document.querySelector('[data-open]')
    var s = {
      open: o ? { step: o.getAttribute('data-open'), who: (o.querySelector('[data-open-line]') || {}).getAttribute ? o.querySelector('[data-open-line]').getAttribute('data-open-line') : '', speaker: txt('[data-open-speaker]'), text: txt('[data-open-text]'), card: txt('[data-open-card]') } : null,
      course: (function () { var h = document.querySelector('[data-course-hud]'); if (!h || !vis(h)) return null; return { mode: h.getAttribute('data-course-hud'), par: txt('[data-course-par]'), stops: txt('[data-course-stops]'), count: txt('[data-course-count]'), hint: txt('[data-course-hint]'), card: txt('[data-course-gate-card]') } })(),
      tip: txt('[data-hud="tip"]') ? { for: (document.querySelector('[data-hud="tip"]') || {}).getAttribute('data-tip-for'), text: txt('[data-hud="tip"]') } : null,
      clickCard: txt('[data-panel="click-to-play"]'),
      objective: txt('[data-hud="objective"]'), prompt: txt('[data-hud="prompt"]'), messages: txt('[data-hud="messages"]'),
      say: all('[data-say]'),
      // M510 w9fix (12-12): the walk card up (W6 = Bonn's dial ask) and the Bag's TEXT STUBS (a slot with no icon draws its name's first
      // 3 letters, walk 9 N6 'Cou' for the Courser keys): scripts/lib/m510-w9fix.mts reads both
      walk: (function () { var e = document.querySelector('[data-walk-step]'); return e && vis(e) ? e.getAttribute('data-walk-step') + ': ' + (e.innerText || '').replace(/\\s+/g, ' ').trim() : '' })(),
      bagStub: Array.prototype.slice.call(document.querySelectorAll('[data-slot]')).filter(function (b) { return vis(b) && !b.querySelector('img') }).map(function (b) { var t = Array.prototype.slice.call(b.querySelectorAll('span')).map(function (x) { return (x.textContent || '').trim() }).filter(function (x) { return /^[A-Za-z][A-Za-z ]{0,2}$/.test(x) }); return t[0] || '' }).filter(Boolean),
      // M568 + M510 N2 (lark 12-12e, 12-12): the door in reach (its name: the door pill is 'E · {NAME}') and Greg's walk (on + what he said)
      door: (function () { try { var m = w.__market, k = m && m.reach(); if (!k) return ''; var d = m.doors().filter(function (x) { return x.key === k })[0]; return d ? d.name : '' } catch (e) { return '' } })(),
      gwalk: w.__gwalk ? { on: !!w.__gwalk.on, said: (w.__gwalk.said || []).map(function (x) { return x.id }) } : null,
      talk: document.querySelector('[data-talk-bubble]') ? { name: txt('[data-talk-name]'), scene: txt('[data-talk-scene]'), bubble: txt('[data-talk-bubble]'), options: all('[data-talk-option]') } : null,
      panels: Array.prototype.slice.call(document.querySelectorAll('[data-panel]')).filter(vis).map(function (e) { return e.getAttribute('data-panel') }),
      overlay: Array.prototype.slice.call(document.querySelectorAll('div')).filter(function (d) { return d.children.length === 0 && /^(Click to play|Tap to start|Loading.*)$/i.test((d.textContent || '').trim()) && vis(d) }).map(function (d) { return d.textContent.trim() }).slice(0, 2)
    }
    var sig = JSON.stringify(s)
    var run = null; try { run = w.__course && w.__course.run && w.__course.run() } catch (e) {}
    var sp = null; try { sp = w.__spine && w.__spine.state && w.__spine.state() } catch (e) {}
    var tg = null; try { tg = w.__spine && w.__spine.target && w.__spine.target() } catch (e) {}
    var sigX = sig + '|' + (run ? 'run' : '') + '|' + (sp ? sp.act : '') + '|' + tg
    if (sigX !== w.__lastSig) {
      w.__lastSig = sigX
      var g = w.__gameClock ? w.__gameClock() : null
      w.__beats.push({ real: performance.now() / 1000, game: g ? g.t : null, url: location.pathname, s: s, run: run ? { next: run.next, secs: run.secs, hit: (run.hit || []).length } : null, act: sp ? sp.act : null, target: tg })
    }
  }
  setInterval(function () { try { snap() } catch (e) {} }, 120)
})()`

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS, env: glEnv as Record<string, string> })
console.log('GL', GL, 'renderer:', await (async () => { const q = await br.newPage(); const r = await q.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : 'no webgl2' }).catch(() => '?'); await q.close(); return r })())
const ctx = await br.createBrowserContext()
const p: Page = await ctx.newPage()
await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
const clk: Clock = await installGameClock(p)
await p.evaluateOnNewDocument(RECORDER)

type Beat = { n: number; real: number; game: number | null; url: string; s: any; run: any; act: any; target: any; shot?: string; note?: string; did?: string }
const beats: Beat[] = []
let seenIdx = 0, nShot = 0
const ev = <T,>(f: string) => p.evaluate(f).catch(() => null) as Promise<T>
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'beat'
const save = () => writeFileSync(`${out}/beats.json`, JSON.stringify({ beats, errs }, null, 1))
const shot = async (name: string) => { const f = `beat-${String(++nShot).padStart(2, '0')}-${slug(name)}.jpg`; try { await p.screenshot({ path: `${out}/${f}`, type: 'jpeg', quality: 80 }) } catch { return '' } return f }
const sumS = (s: any) => [s.open && `OPEN[${s.open.step}] ${s.open.speaker || s.open.who}: "${s.open.text}"${s.open.card ? ` CARD "${s.open.card}"` : ''}`,
  s.course && `COURSEHUD[${s.course.mode}] ${s.course.par} ${s.course.stops}${s.course.count ? ` COUNT ${s.course.count}` : ''}${s.course.hint ? ` HINT "${s.course.hint}"` : ''}${s.course.card ? ` GATECARD "${s.course.card}"` : ''}`,
  s.talk && `TALK ${s.talk.name} | ${s.talk.bubble} | opts ${JSON.stringify(s.talk.options)}`, s.objective && `QUEST "${s.objective}"`, s.prompt && `PROMPT "${s.prompt}"`,
  s.messages && `MSG "${s.messages}"`, s.tip && `TIP[${s.tip.for}] "${s.tip.text}"`, s.clickCard && `CLICKCARD "${s.clickCard}"`, s.say?.length && `SAY ${JSON.stringify(s.say)}`, s.panels?.length && `PANELS ${s.panels.join(',')}`, s.overlay?.length && `OVERLAY ${s.overlay.join(',')}`].filter(Boolean).join(' · ')
/** pull new beats from the page; screenshot the newest (a beat that came and went between reads is logged, not shot) */
const pull = async (note = '') => {
  const all = (await ev<any[]>('window.__beats')) ?? []
  if (all.length < seenIdx) seenIdx = 0   // a navigation: the page's list restarted
  const fresh = all.slice(seenIdx); seenIdx = all.length
  for (let i = 0; i < fresh.length; i++) {
    const b: Beat = { n: beats.length + 1, ...fresh[i] }
    if (i === fresh.length - 1) b.shot = await shot(`${b.s.open?.step ?? ''} ${b.s.talk?.bubble ?? b.s.open?.text ?? b.s.objective ?? b.s.panels?.join(' ') ?? ''}`)
    else b.note = 'gone before the next read (no shot)'
    if (note && i === 0) b.did = note
    beats.push(b)
    log(`BEAT ${b.n} g=${b.game?.toFixed(1)} act=${b.act} tgt=${b.target}${b.run ? ` RUN next=${b.run.next} ${b.run.secs?.toFixed(1)}s hit=${b.run.hit}` : ''} ${b.shot ? `[${b.shot}]` : '(no shot)'} :: ${sumS(b.s)}`)
  }
  save(); return fresh.length
}
const did = (what: string) => { log(`DO: ${what}`); beats.push({ n: beats.length + 1, real: 0, game: null, url: '', s: {}, run: null, act: null, target: null, did: what }); save() }
const game = async () => (await ev<{ t: number }>('window.__gameClock && window.__gameClock()'))?.t ?? 0
/** watch for `gs` GAME seconds, pulling beats as they come (a reading player standing still) */
const watch = async (gs: number, until?: () => Promise<boolean>) => { const g0 = await game(), r0 = Date.now()
  while ((await game()) - g0 < gs && Date.now() - r0 < gs * 15000) { await pull(); if (until && await until().catch(() => false)) return true; await sleep(500) } await pull(); return false }
const snapNow = () => ev<any>(`(function(){var b=window.__beats||[];return b.length?b[b.length-1]:null})()`)

// ── 1. the front door -> Play ──
await p.goto(`${url}/`, { waitUntil: 'load', timeout: 120000 })
await sleep(2500)
{ const t = await ev<string>('document.body.innerText.slice(0, 600)'); log('FRONT DOOR text:', JSON.stringify(t)); const f = await shot('front-door'); beats.push({ n: beats.length + 1, real: 0, game: null, url: '/', s: { front: t }, run: null, act: null, target: null, shot: f, did: 'landed on ather.games' }) }
await Promise.all([p.waitForNavigation({ waitUntil: 'load', timeout: 240000 }), p.evaluate(() => { const a = [...document.querySelectorAll('a')].find(a => /^\s*Play\s*$/i.test(a.innerText) && a.getAttribute('href')?.startsWith('/shimmer/')); (a as HTMLElement).click() })])
did(`clicked Play -> ${p.url()}`); seenIdx = 0

// ── 2. birth: the gate, the look, the kit, read as a player reads them ──
const bodyText = () => ev<string>('document.body.innerText')
const panelText = (sel: string) => ev<string>(`(document.querySelector(${JSON.stringify(sel)})||{}).innerText||''`)
const gotBirth = await watch(120, async () => !!(await ev<boolean>('!!document.querySelector(\'[data-panel="birth"]\')')))
log('birth gate:', gotBirth, JSON.stringify((await panelText('[data-panel="birth"]')).slice(0, 800)))
await sleep(1500); { const f = await shot('birth-gate'); beats.push({ n: beats.length + 1, real: 0, game: await game(), url: '', s: { panelText: await panelText('[data-panel="birth"]') }, run: null, act: null, target: null, shot: f, did: 'birth gate up' }) }
await p.evaluate(() => { const el = [...document.querySelectorAll('button,[role=button],div')].find(e => /^BE BORN/.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click() })
did('clicked BE BORN')
await watch(90, async () => !!(await ev<boolean>('!!document.querySelector("[data-creator-done]")')))
await sleep(1500)
{ const t = await ev<string>(`(function(){var d=document.querySelector('[data-creator-done]');var e=d;for(var i=0;i<6&&e&&e.parentElement;i++)e=e.parentElement;return e?e.innerText:''})()`)
  const f = await shot('look-creator'); beats.push({ n: beats.length + 1, real: 0, game: await game(), url: '', s: { panelText: t }, run: null, act: null, target: null, shot: f, did: 'look creator up' }); log('creator text:', JSON.stringify(t.slice(0, 800))) }
await (await p.$('[data-creator-done]'))?.click(); did('clicked the look creator done (defaults, like a player who presses Ready)')
const kitUp = await watch(30, async () => !!(await ev<boolean>('!!document.querySelector(\'[data-panel="birth-kit"]\')')))
await sleep(1500)
{ const t = await panelText('[data-panel="birth-kit"]'); const f = await shot('birth-kit'); beats.push({ n: beats.length + 1, real: 0, game: await game(), url: '', s: { panelText: t }, run: null, act: null, target: null, shot: f, did: `kit up=${kitUp}` }); log('kit text:', JSON.stringify(t.slice(0, 1200))) }
for (let i = 0; i < 30 && await ev<boolean>('!!document.querySelector(\'[data-panel="birth-kit"]\')'); i++) { await p.evaluate(() => (document.querySelector('[data-kit-done]') as HTMLElement | null)?.click()); await sleep(400) }
did('clicked the kit Ready (defaults)')
await watch(240, async () => /\/shimmer\/open\/continent/.test(p.url()))
log('now at', p.url())
await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine, { timeout: 240000 }).catch(() => log('no __drive/__spine'))

// ── the Station (for talking at the desk), as the spine checks build it ──
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R); cutStationFor(R)
const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
const sfx = Math.cos(station.b.yaw), sfz = Math.sin(station.b.yaw), syaw = Math.atan2(sfx, sfz)
const foot = () => ev<any>('window.__drive && window.__drive.foot()')
const tp = (x: number, z: number, yaw = 0) => p.evaluate((a: number, b: number, c: number) => (window as any).__drive.footTp(a, b, c), x, z, yaw)
const S = () => ev<any>('window.__spine && window.__spine.state()')
const T = () => ev<string | null>('window.__spine && window.__spine.target()')
const walked: { what: string; m: number }[] = []
const travel = async (what: string, x: number, z: number, yaw = 0) => { const f = await foot(); const d = f ? Math.hypot(f.px - x, f.pz - z) : -1; walked.push({ what, m: Math.round(d) }); did(`walk (stood in by teleport) ${Math.round(d)} m: ${what}`); await tp(x, z, yaw) }

// ── 3. the loop: watch, read, do what the screen asks ──
let speedMs = 0   // the walker's speed, measured on the move card
let runsDone = 0
let lastChange = Date.now(), lastSig = '', deadNoted = '', menuDone = false, courseSeen = false, talks = 0, stopWhy = ''
// M523 asserts (walk-3 fixes): F1 the 'veyra' spot at act 3's arrival, F6 the get-in hint's key cap, F4 act 4 = Hollis, then the gate
const m523: { what: string; pass: boolean }[] = []
const m523ok = (pass: boolean, what: string) => { m523.push({ what, pass }); log(`M523 ${pass ? 'PASS' : 'FAIL'}: ${what}`) }
let capShot = false
let clickTries = 0, gateTries = 0, gladeWatch = 0
let splitN = 0, leadOnAt = -1, retalks = 0   // walk 6
let gwalkSeen = false, follows = 0, followM = 0, bonnTries = 0, welcomeAt = -1   // walk 8
const walkCards: Record<string, number> = {}
const GW = () => ev<any>(`(function(){var w=window.__gwalk,g=window.__greg;return {started:!!(w&&w.started),on:!!(w&&w.on),said:((w&&w.said)||[]).map(function(x){return x.id}),greg:g?{x:g.x,z:g.z,action:g.action}:null}})()`).then(r => r ?? { started: false, on: false, said: [], greg: null })
const cardLog: any[] = []
const tried: Record<string, number> = {}
while (Date.now() - T0 < MAX_MS) {
  if (await pull()) lastChange = Date.now()
  let b = await snapNow()
  const sig = JSON.stringify(b?.s ?? {}) + b?.target
  if (sig !== lastSig) { lastSig = sig; lastChange = Date.now(); await watch(READ_S); b = await snapNow() }   // a reading pause, as a player reads a new line (then act on what is on screen NOW: walk 2 try 1 acted on a stale read)
  const s = b?.s ?? {}
  const tgt = await T(), sp = await S()
  // the desktop "Click to play" card
  // walk 4 (M515 s3): the first-load Hearth card (data-panel=click-to-play, inside [data-intro-card] on the plot): read, then click the game
  if (s.clickCard && clickTries < 3) { clickTries++; const f0 = await shot('m515-card-before-click'); did(`click the game under the Hearth card ("${s.clickCard}") [${f0}]`); await p.mouse.click(640, 560); await watch(2)
    const still = await ev<boolean>(`!!document.querySelector('[data-panel="click-to-play"]')`); const f1 = await shot('m515-card-after-click'); log(`M515 card after click: ${still ? 'STILL UP' : 'gone'} [${f1}]`); cardLog.push({ url: p.url(), text: s.clickCard, gone: !still, before: f0, after: f1 }); continue }
  if (s.overlay?.some((o: string) => /Click to play/i.test(o))) { did('clicked the canvas ("Click to play")'); await p.mouse.click(640, 480); await sleep(1500); continue }
  const step = s.open?.step as string | undefined
  // walk 2 try 1: a talk bubble over the move card froze WASD; answer the talk first, as a player clicking the only button
  if (step === 'move' && !s.talk) {
    const f0 = await foot(); const g0 = await game(); did(`hold W (the card: "${s.open.card}")`); await p.keyboard.down('KeyW')
    await watch(8, async () => (await ev<string>('(document.querySelector("[data-open]")||{getAttribute:function(){return ""}}).getAttribute("data-open")')) !== 'move')
    await p.keyboard.up('KeyW'); const f1 = await foot(); const g1 = await game()
    if (f0 && f1 && g1 > g0) { speedMs = Math.hypot(f1.px - f0.px, f1.pz - f0.pz) / (g1 - g0); log(`walk speed ~${speedMs.toFixed(2)} m/game-s`) }
    continue
  }
  if (step === 'look') { did(`turn the view (the card: "${s.open.card}") via __drive.look`); for (let i = 0; i < 20; i++) { await p.evaluate((y: number) => (window as any).__drive.look(y), 0.25 * (i + 1)); await sleep(250); if ((await snapNow())?.s?.open?.step !== 'look') break } continue }
  // M521: the X card WAITS for X now (it used to time out): a player reads it and presses X
  if (step === 'glove' && s.open.card) { did(`press X (the card: "${s.open.card}")`); await p.keyboard.press('KeyX'); await watch(2.5); continue }
  if (step === 'menu' && !menuDone) { menuDone = true; did(`press O (the card: "${s.open.card}")`); await p.keyboard.press('KeyO'); await watch(2.5)
    log('options panel text:', JSON.stringify((await panelText('[data-panel="options"]')).slice(0, 600)))
    did('close the menu (Escape, then O)'); await p.keyboard.press('Escape'); await sleep(500); if (await ev<boolean>('!!document.querySelector(\'[data-panel="options"]\')')) await p.keyboard.press('KeyO'); continue }
  // a talk bubble: pick '…' (go on) or the first answer, as a player clicking through
  if (s.talk) {
    const o: string[] = s.talk.options ?? []
    // walk 6 (M549/12-11c): at THE SPLIT the first time, 'Take care.' (the goodbye detour); after the re-talk, 'What is this place?'
    // then 'Lead on.' into the hub (the normal path that closes act 4)
    const bare6 = (x: string) => x.replace(/^›\s*/, '')
    let pick: string | undefined
    if (o.some(x => bare6(x) === SPLIT_ASK)) { pick = o.find(x => bare6(x) === (splitN++ === 0 ? SPLIT_MAIN : SPLIT_ASK)); await shot(`split-${splitN}`) }
    if (!pick && o.some(x => bare6(x) === STAY_YES)) { pick = o.find(x => bare6(x) === STAY_YES); leadOnAt = await game() }
    pick ??= o.find(x => /^›?\s*…/.test(x)) ?? o[0]
    if (pick) { talks++; did(`talk: pick "${pick}" (of ${JSON.stringify(o)})`); await p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-talk-option]')].find(e => ((e as HTMLElement).innerText ?? '').replace(/\s+/g, ' ').trim() === l) as HTMLElement | undefined; b?.click() }, pick); await watch(1.5); continue }
    if (Date.now() - lastChange > 20000) { did('talk bubble with no options for 20 s: press E'); await p.keyboard.press('KeyE'); await watch(2); continue }
  }
  // walk 8 (run 1212-011235): the M351 walk card ('Press [I] to open your pack', Morel's pack tour) sat up unanswered and Greg's
  // walk-along never started (it waits for the screen to be free). A player does what the card says: its key, else the advance / the lit thing
  { const wk = await ev<any>(`(function(){var w=document.querySelector('[data-walk]');if(!w)return null;return {block:w.getAttribute('data-walk'),step:w.getAttribute('data-walk-step'),text:(w.innerText||'').replace(/\\s+/g,' ').trim()}})()`)
    if (wk && !s.talk) {
      const st = WALK_BLOCKS[wk.block as keyof typeof WALK_BLOCKS]?.steps.find(x => x.id === wk.step)
      walkCards[wk.step] = (walkCards[wk.step] ?? 0) + 1
      if (walkCards[wk.step] === 1) { await watch(READ_S); await shot(`walkcard-${wk.step}`) }
      if (walkCards[wk.step] <= 4) {
        const sel: Record<string, string> = { advance: '[data-walk-advance]', 'journal-tab': '[data-pack-tab="journal"]', 'quest-line': '[data-entry="first-steps"]', 'tool-dial': '[data-dial-btn="forestry"]', 'skill-row': '[data-skill]' }
        const key = st?.keys.find(k => !['KeyE', 'Enter', 'Space'].includes(k))
        if (st?.card && key) { did(`walk card ${wk.block}/${wk.step} ("${wk.text}"): press ${key}`); await p.keyboard.press(key as any) }
        else if (st?.clicks.includes('advance')) { did(`walk step ${wk.block}/${wk.step} ("${wk.text}"): click to go on`); await p.click('[data-walk-advance]').catch(() => {}) }
        else if (key) { did(`walk step ${wk.block}/${wk.step} ("${wk.text}"): press ${key} (the lit thing)`); await p.keyboard.press(key as any) }
        else if (st?.clicks[0]) { did(`walk step ${wk.block}/${wk.step} ("${wk.text}"): click the lit ${st.clicks[0]}`); await p.click(sel[st.clicks[0]] ?? '[data-walk-glow]').catch(() => {}) }
        else did(`walk step ${wk.block}/${wk.step} ("${wk.text}"): nothing a player can see to do`)
        await watch(2); continue
      }
    }
  }
  // panels a player has to deal with
  const panels: string[] = s.panels ?? []
  if (panels.includes('mailbox')) { log('mailbox:', JSON.stringify((await panelText('[data-panel="mailbox"]')).slice(0, 500))); did('mailbox: click Take all'); await p.click('[data-mail-take-all] button').catch(() => {}); await watch(2.5); continue }
  if (panels.includes('kael-note')) { log('note:', JSON.stringify((await panelText('[data-panel="kael-note"]')).slice(0, 900))); await watch(4); did('close the note (Escape)'); await p.keyboard.press('Escape'); await watch(2)
    if (await ev<boolean>('!!document.querySelector(\'[data-panel="kael-note"]\')')) { did('Escape did not close the note: click its close/x'); await p.evaluate(() => { const n = document.querySelector('[data-panel="kael-note"]'); const b = [...(n?.querySelectorAll('button') ?? [])].pop() as HTMLElement | undefined; b?.click() }); await watch(2) } continue }
  const other = panels.filter(x => !['hud'].includes(x))
  if (other.length && Date.now() - lastChange > 12000) { did(`panel(s) ${other.join(',')} up 12 s with nothing asked: Escape`); await p.keyboard.press('Escape'); await watch(2); continue }
  if (step) {   // an opening line or a step with no card: a player waits and reads
    if (Date.now() - lastChange > 25000 && deadNoted !== sig) { deadNoted = sig; did(`DEAD WAIT? opening step "${step}" unchanged 25 s real: nothing to press shown`) }
    await watch(2); continue
  }
  // the opening is over: follow the marker (read LIVE: never walk to the desk while an opening line is up)
  if (await ev<boolean>('!!document.querySelector("[data-open]")')) { await watch(2); continue }
  const key = `${sp?.act}:${tgt}`; tried[key] = (tried[key] ?? 0) + 1
  // walk 7: past 'Lead on.' the 75 game s cap below ends the walk (the stuck rule cut walk 6 off 20 s after the Bonn handoff)
  if (tried[key] > 8 && leadOnAt < 0) { stopWhy = `stuck on act ${sp?.act} target ${tgt} after 8 tries`; break }
  // M521 (walk 2 driver note): BEFORE the veyra/station branch, which got out of the car every time. Act 3 at the wheel = target 'station'
  if (tgt === 'drive' || (tgt === 'station' && (await ev<string>('window.__drive.foot().mode')) === 'drive')) {
    did('drive: throttle 4 game s, then the ~1.4 km run stood in by placing the car at the Station'); await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0 })); await waitGameSeconds(clk, 4); await p.evaluate(() => (window as any).__drive.input(null)); await pull()
    const c = await ev<any>('window.__drive.state()'); walked.push({ what: 'drive yard -> Station', m: Math.round(Math.hypot(c.x - station.at.x, c.z - station.at.z)) })
    const sx = station.at.x + sfx * 25, sz = station.at.z + sfz * 25
    await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.tp(x, z, y, 0), sx, sz, Math.atan2(-(station.at.x - sx), -(station.at.z - sz))); await watch(5)
    // walk 3 diag: what act 3's arrival (spine-courser courserTick: car < 4 m/s within STATION_REACH 70 m of the 'veyra' spot) reads
    const vy = await ev<any>("window.__spine.spot('veyra')")
    log('act3 diag:', JSON.stringify({ car: await ev('window.__drive.state()'), veyra: vy, stationSpot: await ev("window.__spine.spot('station')"), door: station.at, running: await ev('window.__spine.running()'), drove: (await S())?.drove }))
    m523ok(!!vy, `F1 act-3 arrival: the 'veyra' spot is set (${JSON.stringify(vy)})`)
    continue
  }
  if (tgt === 'veyra' || tgt === 'station') {
    if (await ev<string>('window.__drive.foot().mode') === 'drive') { did('get out of the car (seat)'); await p.evaluate(() => (window as any).__drive.seat()); await watch(2) }
    await travel("to Veyra's desk (the marker)", station.at.x + sfx * 0.8, station.at.z + sfz * 0.8, syaw)
    await watch(4, async () => (await ev<string>('window.__market && window.__market.reach()')) === 'front:station')
    did(`press E at the desk (prompt: "${(await snapNow())?.s?.prompt}")`); await p.keyboard.press('KeyE'); await watch(3); continue
  }
  if (tgt === 'course-start' || tgt === 'course') {
    const c = await ev<any>('window.__course && window.__course.course()'); if (!c) { await watch(3); continue }
    const run = await ev<any>('window.__course.run()')
    const into = Math.atan2(-c.fx, -c.fz), st0 = c.gates[0], back = (st0.r ?? 2) + 2.5
    if (!run) {
      // walk 2: the gate arms after the opening; a keeper walks INTO it from outside, a 3-2-1 counts, then the clock
      if (!courseSeen) { courseSeen = true; await travel('to the course start (the marker)', st0.x + c.fx * back, st0.z + c.fz * back, into); did('stand before the start gate and read'); await watch(5); continue }
      log('gate before entering:', JSON.stringify(await ev('window.__course.gate()')))
      await travel('step back out of the gate (so walking in arms it)', st0.x + c.fx * back, st0.z + c.fz * back, into); await watch(1.5)
      await travel('into the start gate', st0.x, st0.z, into)
      const g0 = await game()
      const started = await watch(7, async () => !!(await ev<any>('window.__course.run()')))
      log(`gate after entering: started=${started} after ${((await game()) - g0).toFixed(1)} game s`, JSON.stringify(await ev('window.__course.gate()')))
      if (!started) did('walked into the start gate: no run started within 7 game s')
      continue
    }
    // par is GAME time now (M432 s5 F15): the gates are stood in by teleport, plates shot by the hook (a skilled player's run)
    runsDone++; did(`run ${runsDone} is on: walk the gates (stood in) + shoot each plate (__course.shoot, no pointer lock)`)
    const nextIs = () => ev<number>('(window.__course.run()||{next:-1}).next')
    for (let i = 1; i < c.gates.length - 1; i++) { await tp(c.gates[i].x, c.gates[i].z, into); for (let k = 0; k < 40 && (await nextIs()) <= i && (await nextIs()) !== -1; k++) await sleep(150); await pull() }
    for (const q of c.plates) for (let n = 0; n < 12 && !((await ev<any>('window.__course.run()'))?.hit ?? []).includes(q.id); n++) { await p.evaluate((id: number) => (window as any).__course.shoot(id), q.id); await sleep(150) }
    await pull()
    const g = c.gates[c.gates.length - 1]; await tp(g.x, g.z, 0); await watch(6); log(`course run ${runsDone} last:`, JSON.stringify(await ev('window.__course.last()'))); continue
  }
  // walk 3 (M522: the Courser waits at the Station, act 2 = DRIVE to the yard): get in, drive off, the ~1.4 km stood in by placing the
  // car 60 m short of the yard, drive in, brake, get out; then the mailbox branch below walks into the yard
  if (tgt === 'yard' && !sp?.arrived) {
    const mode = await ev<string>('window.__drive.foot().mode'), c = await ev<any>('window.__drive.state()'), f = await foot()
    const y = (await ev<any>('window.__spineYard && window.__spineYard.yard()')) ?? (await ev<any>('window.__mailbox && window.__mailbox.at()'))?.stand
    if (mode !== 'drive' && c && f && Math.hypot(c.x - f.px, c.z - f.pz) < 120 && y && Math.hypot(c.x - y.x, c.z - y.z) > 200) {
      const cy = c.yaw ?? 0, sx0 = Math.cos(cy) * 1.8, sz0 = -Math.sin(cy) * 1.8
      await travel('to the Courser by the Station (act 2: drive to the yard)', c.x + sx0, c.z + sz0, Math.atan2(sx0, sz0)); await watch(4)
      did(`press E at the Courser (prompt: "${(await snapNow())?.s?.prompt}")`); await p.keyboard.press('KeyE'); await watch(4); continue
    }
    if (mode === 'drive' && y) {
      did('drive: throttle 4 game s, then the ~1.4 km run stood in by placing the car 60 m short of the yard'); await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0 })); await waitGameSeconds(clk, 4); await p.evaluate(() => (window as any).__drive.input(null)); await pull()
      const c2 = await ev<any>('window.__drive.state()'); walked.push({ what: 'drive Station -> yard', m: Math.round(Math.hypot(c2.x - y.x, c2.z - y.z)) })
      const dx = station.at.x - y.x, dz = station.at.z - y.z, dl = Math.hypot(dx, dz) || 1, sx = y.x + dx / dl * 60, sz = y.z + dz / dl * 60
      await p.evaluate((x: number, z: number, yw: number) => (window as any).__drive.tp(x, z, yw, 0), sx, sz, Math.atan2(-(y.x - sx), -(y.z - sz)))
      await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0 })); await waitGameSeconds(clk, 3); await p.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, brake: 1 } as any)); await waitGameSeconds(clk, 2); await p.evaluate(() => (window as any).__drive.input(null))
      await watch(3); did('get out of the car (E)'); await p.keyboard.press('KeyE'); await watch(2)
      if (await ev<string>('window.__drive.foot().mode') === 'drive') { did('E did not get out: seat()'); await p.evaluate(() => (window as any).__drive.seat()); await watch(2) }
      continue
    }
  }
  if (tgt === 'yard' || tgt === 'mailbox') {
    await p.waitForFunction(() => !!(window as any).__mailbox?.at(), { timeout: 60000 }).catch(() => {})
    const at = await ev<any>('window.__mailbox.at()')
    if (at) { await travel("to Kael's yard / the mailbox (the marker)", at.stand.x, at.stand.z, at.stand.yaw); await watch(5, async () => !!(await ev<boolean>('window.__mailbox.reach()')))
      if (await ev<boolean>('window.__mailbox.reach()')) { did(`press E at the mailbox (prompt: "${(await snapNow())?.s?.prompt}")`); await p.keyboard.press('KeyE'); await watch(3) } }
    continue
  }
  if (tgt === 'ship') { const st = await ev<any>('window.__spineYard && window.__spineYard.stand()'); if (st) { await travel('to the ship (the marker)', st.x, st.z, 0); await watch(4); did(`press E at the ship (prompt: "${(await snapNow())?.s?.prompt}")`); await p.keyboard.press('KeyE'); await watch(4) } continue }
  if (tgt === 'courser') {
    const c = await ev<any>('window.__drive.state()')
    // M521: x+2.2 stood outside GET IN (the walker's own reach + the car's box push): 1.8 m off its side, facing it
    const cy = c.yaw ?? 0, sx0 = Math.cos(cy) * 1.8, sz0 = -Math.sin(cy) * 1.8
    await travel('to the Courser (the marker)', c.x + sx0, c.z + sz0, Math.atan2(sx0, sz0)); await watch(4)
    const pr = (await snapNow())?.s?.prompt ?? ''
    if (!capShot) { const cap = await ev<any>(`(function(){var l=[].slice.call(document.querySelectorAll('[data-say="item"]')).find(function(e){return /to get in/.test(e.textContent||'')});if(!l)return null;return {text:l.textContent,caps:[].slice.call(l.querySelectorAll('kbd[data-cap]')).map(function(k){return k.textContent})}})()`)
      if (cap) { capShot = true; const f = await shot('m523-get-in-cap'); m523ok(cap.caps.length === 1 && !/"/.test(cap.text), `F6 the get-in hint draws its key as a cap, no quotes (${JSON.stringify(cap)}) [${f}]`) } }
    if (/Get in/i.test(pr) || tried[key] < 2) { did(`press E at the Courser (prompt: "${pr}")`); await p.keyboard.press('KeyE'); await watch(4) }
    if (await ev<string>('window.__drive.foot().mode') === 'drive') continue
    if (tried[key] >= 2) { did('E did not get in: try the bag/character (P) for the keys, as a player hunting for them')
      await p.keyboard.press('KeyP'); await watch(2.5, async () => !!(await ev<boolean>('!!document.querySelector(\'[data-slot-id="keys"]\')')))
      log('P panel:', JSON.stringify((await bodyText()).slice(0, 400)))
      await p.click('[data-slot-id="keys"] > button').catch(() => {}); await watch(1); await p.click('[data-slot-id="keys"] [data-option="courser_keys"]').catch(() => {}); await watch(1.5)
      await p.keyboard.press('KeyP'); await watch(2.5) }
    continue
  }
  if (sp?.act === 4 && !sp.glade && /\/shimmer\/open\/continent/.test(p.url()) && !m523.some(m => m.what.startsWith('F4'))) {
    // M523 F4 (Magii 41acff3): act 4 points at Hollis's shop first; asking him moves the marker to the gate
    await watch(3); if (await ev<boolean>('!!document.querySelector(\'[data-map="base"]\')')) { did('close the map (Escape)'); await p.keyboard.press('Escape'); await watch(1.5) }
    const hs = await ev<any>("window.__spine.spot('hollis')")
    m523ok(tgt === 'hollis' && !!hs, `F4 act 4 starts at Hollis's shop (target ${tgt}, spot ${JSON.stringify(hs)})`)
    const shop = doorsCached(R, 'rune-hold').find(d => d.key === 'front:manatech')
    if (shop) { const hy = Math.atan2(Math.cos(shop.b.yaw), Math.sin(shop.b.yaw))
      await travel("to Hollis's shop (the marker)", shop.at.x + Math.cos(shop.b.yaw) * 0.8, shop.at.z + Math.sin(shop.b.yaw) * 0.8, hy)
      await watch(4, async () => (await ev<string>('window.__market && window.__market.reach()')) === 'front:manatech')
      await shot('m535-hollis-shop-arrive')
      did(`press E at Hollis's door (prompt: "${(await snapNow())?.s?.prompt}")`); await p.keyboard.press('KeyE'); await watch(3)
      // M523 s3 (lark 12-10c, signed): his act-4 talk: the ask, four lines (line 4 = the gate), Leave
      const said: string[] = []
      for (let i = 0; i < 8; i++) {
        const tk = (await snapNow())?.s?.talk; if (!tk) break
        said.push(tk.bubble); const o: string[] = tk.options ?? [], bare = (x: string) => x.replace(/^›\s*/, '')   // walk 4 r1: options read '› <text>'
        const pick = o.find(x => bare(x) === ACT4_HOLLIS_ASK) ?? o.find(x => /^›?\s*…/.test(x)) ?? o.find(x => bare(x) === 'Leave') ?? o[0]
        if (!pick) break
        if (bare(pick) === 'Leave') await shot('m523-hollis-line4')
        did(`talk: pick "${pick}"`); await p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-talk-option]')].find(e => ((e as HTMLElement).innerText ?? '').replace(/\s+/g, ' ').trim() === l) as HTMLElement | undefined; b?.click() }, pick); await watch(1.5)
        if (bare(pick) === 'Leave') break
      }
      m523ok(ACT4_HOLLIS_TALK.every(l => said.some(b => b.includes(l))), `F3/12-10c Hollis's act-4 talk, four lines (${JSON.stringify(said)})`)
      m523ok((await snapNow())?.s?.objective?.includes(ACT4_QUEST_GATE) || (await bodyText()).includes(ACT4_QUEST_GATE), `F3 tracker after his talk: "${ACT4_QUEST_GATE}"`)
      const t2 = await T(); m523ok(t2 === 'rune-gate' && !!(await S())?.hollis, `F4 asked Hollis: the marker moves to the gate (target ${t2})`) }
    else m523ok(false, 'F4 no front:manatech door in Rune Hold')
    await shot('m523-act4-after-hollis')
    continue   // walk 4 r2: re-read the target (it is 'rune-gate' now) instead of stopping on the stale 'hollis'
  }
  if (tgt === 'rune-gate' && /\/shimmer\/open\/continent/.test(p.url()) && gateTries < 3) {
    gateTries++
    const ga = (await ev<any>('window.__spineGate && window.__spineGate.at()')) ?? (await ev<any>("window.__spine.spot('rune-gate')"))
    if (!ga) { did('act 4 target rune-gate: no gate spot yet'); await watch(4); continue }
    const fc = (await ev<number>('window.__spineGate && window.__spineGate.face()')) ?? 0
    // walk 6: yaw = fc FACES the gate from its +face side (m546's convention: atan2(keeper - gate)); fc + PI faced away, and since M546 N5
    // the prompt only shows with the gate in frame. A key first bumps the idle camera out (it would hand back its own look)
    await p.keyboard.press('ShiftLeft'); await watch(0.5)
    await travel('to the Rune Hold gate (the marker)', ga.x + Math.sin(fc) * 3, ga.z + Math.cos(fc) * 3, fc); await p.keyboard.press('ShiftLeft')
    await watch(4); await shot('gate-arrive')
    did(`press E at the gate (prompt: "${(await snapNow())?.s?.prompt}")`); await p.keyboard.press('KeyE')
    const hopped = await watch(20, async () => /\/shimmer\/open\/ather/.test(p.url())); if (hopped) seenIdx = 0   // walk 6: no replay of old beats when E did nothing
    await p.waitForFunction(() => !!(window as any).__spine, { timeout: 120000 }).catch(() => log('no __spine on the far side'))
    continue
  }
  // walk 6: after the goodbye (parted) the tracker says 'Talk to Greg.': read it, then E at Greg (a player standing by him); if E opens
  // nothing, __ather.open('greg') stands in for walking over (logged)
  if (/\/shimmer\/open\/ather/.test(p.url()) && splitN === 1 && retalks < 2 && /Talk to Greg/.test(s.objective ?? '')) {
    retalks++; await watch(4); await shot('parted-talk-to-greg')
    did(`re-talk Greg: press E (quest "${s.objective}", target ${tgt}, prompt "${(await snapNow())?.s?.prompt}")`); await p.keyboard.press('KeyE')
    if (!(await watch(4, async () => !!(await snapNow())?.s?.talk))) { did('E opened no talk: stand-in __ather.open("greg") (as walking up to him)'); await ev('window.__ather && window.__ather.open("greg")'); await watch(3) }
    continue
  }
  // walk 8 (M554 walk-along): after Back soon, Greg. he walks you through the Glade (4 stops) to Bonn. Follow him (a keeper walking after
  // him, stood in by __ather.gladeAt 4 m behind him, facing him, whenever he is > 5 m off: logged); after his handoff stand on Bonn's path
  // facing her (the far side from Greg, as m554 F), E -> her welcome; the talk handler above clicks it through; stop one beat after it
  if (leadOnAt >= 0 && /\/shimmer\/open\/ather/.test(p.url())) {
    const w = await GW()
    if (w.started && !gwalkSeen) { gwalkSeen = true; did(`Greg's walk-along starts (quest "${s.objective}", greg ${JSON.stringify(w.greg)})`) }
    if (w.on && w.greg) {
      const k = await ev<any>('window.__lanceProbe && window.__lanceProbe.pose()')
      if (k) { const dx = k.x - w.greg.x, dz = k.z - w.greg.z, d = Math.hypot(dx, dz) || 1
        if (d > 5) { const x = w.greg.x + dx / d * 4, z = w.greg.z + dz / d * 4; follows++; followM += d - 4
          if (follows % 5 === 1) log(`follow Greg #${follows}: ${d.toFixed(1)} m off, said ${JSON.stringify(w.said)}`)
          await ev(`window.__ather.gladeAt(${x}, ${z}, ${Math.atan2(x - w.greg.x, z - w.greg.z)})`) } }
      await watch(1.5); continue
    }
    if (!w.on && w.said.includes('walk-handoff') && !w.said.includes('bonn-welcome') && bonnTries < 3) {
      bonnTries++; await watch(4)   // read the handoff line first, as a player does
      // walk 9: the ROAD side (Greg's side, where his walk delivers you), not the far/north side: the far side shows Hazel's pad wall
      // over half the frame (known N7, an Alex layout call) and masked everything else at Bonn. Off Greg's line by +-45 deg (his capsule).
      const bonn = gladeKeepers().find(q => q.id === 'bonn')!, g = w.greg ?? bonn, ux = g.x - bonn.x, uz = g.z - bonn.z, ul = Math.hypot(ux, uz) || 1
      const r = ((bonnTries % 2 ? 45 : -45) * Math.PI) / 180, x = bonn.x + ((ux * Math.cos(r) - uz * Math.sin(r)) / ul) * 2.8, z = bonn.z + ((ux * Math.sin(r) + uz * Math.cos(r)) / ul) * 2.8
      const kk = await ev<any>('window.__lanceProbe && window.__lanceProbe.pose()'); walked.push({ what: 'to Bonn after the handoff', m: kk ? Math.round(Math.hypot(kk.x - x, kk.z - z)) : -1 })
      did(`walk (stood in by gladeAt) to Bonn after the handoff, road side (Greg's side), facing her`); await ev(`window.__ather.gladeAt(${x}, ${z}, ${Math.atan2(x - bonn.x, z - bonn.z)})`); await watch(4)
      did(`press E at Bonn (prompt: "${(await snapNow())?.s?.prompt}")`); await p.keyboard.press('KeyE'); await watch(3); continue
    }
    if (w.said.includes('bonn-welcome') && !s.talk) { if (welcomeAt < 0) { welcomeAt = await game(); did('Bonn\'s welcome closed: read on 25 game s (W6, the Hazel pill) then stop') }
      if ((await game()) - welcomeAt > 25) { stopWhy = `Bonn's welcome + 25 game s (said ${JSON.stringify(w.said)}, quest "${s.objective}")`; await watch(3); break } }
  }
  if (leadOnAt >= 0 && (await game()) - leadOnAt > 480) { stopWhy = `480 game s past Lead on. (act ${sp?.act}, target ${tgt}, quest "${s.objective}", gwalk ${JSON.stringify(await GW())})`; await watch(5); break }
  if (leadOnAt >= 0) { await watch(3); continue }
  if (/\/shimmer\/open\/ather/.test(p.url()) && gladeWatch < 4) { gladeWatch++; did(`the far side of the gate: read (target ${tgt}, act ${sp?.act})`); await watch(8); continue }
  if (sp?.act >= 4 || /\/shimmer\/open\/ather/.test(p.url())) { stopWhy = `reached act ${sp?.act} (target ${tgt}, ${p.url()}): the driver's map ends here`; await watch(10); break }
  if (Date.now() - lastChange > 30000) { did(`DEAD WAIT? act ${sp?.act} target ${tgt}: nothing changed 30 s`); await watch(3) }
  await watch(2)
}
await pull(); await shot('end')
log('M523:', m523.length && m523.every(m => m.pass) ? 'PASS' : 'FAIL', JSON.stringify(m523))
log('STOP:', stopWhy || 'time box', '| walked:', JSON.stringify(walked), '| walk speed m/game-s:', speedMs.toFixed(2), '| talks:', talks, '| page errors:', errs.length, errs.slice(0, 3))
log('M515 card:', JSON.stringify(cardLog))
log('walk 8 Greg walk-along:', JSON.stringify({ gwalk: await GW(), follows, followM: Math.round(followM) }))
const w9fix = w9fixVerdict(beats as W9Beat[])   // M510 w9fix: N1 dial asked once, N6 keys icon, N7 door line gone in talks; 12-12e: M568 door pill, N2 follow quest + set-off
for (const v of w9fix) log(`W9FIX ${v.id} ${v.pass === null ? 'NOT MEASURED' : v.pass ? 'PASS' : 'FAIL'}: ${v.why}`)
writeFileSync(`${out}/beats.json`, JSON.stringify({ beats, errs, walked, speedMs, stopWhy, m523, cardLog, w9fix }, null, 1))
await br.close()
process.exit(m523.some(m => !m.pass) ? 1 : 0)
