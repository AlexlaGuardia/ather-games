// BETA M254 s1: THE EVOLUTION MOMENT PLAYS ONCE, SWAPS AT ITS PEAK, ENDS ON HER FORM, AND NEVER REPLAYS.
// A TEST keeper: a fresh NON-owner profile (seeded, every non-GET stubbed, nothing saved anywhere), hour 14, 390x844 (or --desktop).
// She is a BASE Lepara with 3 Water meals in her Steep and her trained stats at the cap, so she is owed Lepnix (a PUBLIC form): the
// moment her panel opens, settleForm flips her save (the same path a meal's evolve takes) and begins the moment.
//  A before: no moment, her rig is Lepara (base h).
//  B open her panel: __evolveMoment.plays.p0 = 1; an in-page recorder (every 40 ms: phase + her world rig's h) shows her BASE while
//    the shell builds and her FORM after the peak; it ends 'done' with her rig on Lepnix; frames drawn > 0; the panel avatar = lepnix.
//    --world (default): the panel is closed at once so the strip shoots her in the world; --panel: the panel stays open (its avatar).
//  C reload: her save is element water; she draws Lepnix; NO moment (plays absent, 0 frames) = no replay.
//  0 page errors.   npx tsx scripts/m254-evolve-anim-check.mts [--desktop] [--panel] [--url ..] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { aimAt } from './lib/aim.mts'
import { formLook, spiritModelFor } from '../src/app/shimmer/open/ather/spirit-models'
import { formBar } from '../src/app/shimmer/spirits/second-form-gate'
import { recStatOf } from '../src/app/shimmer/open/ather/second-form-view'
import { parseRec } from '../src/app/shimmer/open/ather/spirit-stats'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), desk = true /* M305 desktop only (was process.argv.includes('--desktop')) */, panelMode = process.argv.includes('--panel')
// --strip (needs --shots): pin the moment's clock (window.__evolveNow) and shoot STRIP_N beats, so a ~3 fps swiftshader browser still
// shows every beat; the asserts on the real clock are then skipped for the strip run (the plays-once / ends-on-form / reload ones stay).
const strip = process.argv.includes('--strip') && !!shots, STRIP_N = 12, STRIP_T = 2.7
const tag = (desk ? 'desktop' : '390') + (panelMode ? '-panel' : '-world')
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const SP = 'rabbit', EL = 'water', FORM = formLook(SP as any, EL as any)!, BASE = spiritModelFor(SP as any)!, FN = FORM.name
const REC = { form: 'base', g: { pwr: 20, grd: 20, agi: 20, vig: 20 }, plays: 40, xp: 400, grown: 30 }
const bar = formBar(SP as any, EL as any, recStatOf(SP as any, parseRec(REC)!))
ok(FN === 'lepnix' && Math.abs(FORM.h - BASE.h) > 0.05 && bar.met, `the instrument: ${FN} h ${FORM.h.toFixed(3)} vs ${BASE.name} ${BASE.h.toFixed(3)}; her seeded stats meet the ${EL} bar (${bar.met})`)
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const KEEP = { x: -130, z: 108 }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  const cpu = Number(flag('--cpu', '0')); if (cpu > 1) await (await p.createCDPSession()).send('Emulation.setCPUThrottlingRate', { rate: cpu })   // --cpu N: a slow box on purpose
  await p.setViewport(desk ? { width: 900, height: 600 } : { width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  const pots = { p0: { seed: `mana_seed_${SP}`, at: Date.now() - 20 * 86400000, v: 2, tends: [], bloomed: true, meals: [EL, EL, EL] } }
  const pieces = [{ id: 'p0', item: 'spirit_planter', x: -134, z: 100, q: 0, placedAt: 1 }]
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m254')) return; sessionStorage.setItem('m254', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: s.pieces })); localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: s.sp, stage: 'seen', at: 1 }], pots: s.pots, met: [] }))
    localStorage.setItem('ather.spiritStats.v1', JSON.stringify({ p0: s.rec }))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['p0'])); localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['p0']))   // she stays by the keeper (E reaches her)
  }, { pieces, pots, tut: TUT, sp: SP, rec: REC })
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p).catch(e => console.log('   (start card: ' + String(e).slice(0, 120) + ')'))
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
  }
  const rig = () => p.waitForFunction(() => { const r = (window as any).__spiritModel?.rigs?.get('p0'); return r ? { h: r.h, x: r.x, y: r.y, z: r.z } : null }, { timeout: 120000 })
    .then(h => h.jsonValue() as Promise<{ h: number; x: number; y: number; z: number }>).catch(() => null)
  const isForm = (r: { h: number } | null) => !!r && Math.abs(r.h - FORM.h) < 1e-6, isBase = (r: { h: number } | null) => !!r && Math.abs(r.h - BASE.h) < 1e-6
  const moment = () => p.evaluate(() => { const m = (window as any).__evolveMoment; return m ? { plays: m.plays.p0 ?? 0, frames: m.frames.p0 ?? 0, phase: m.phase.p0 ?? null, swaps: m.swaps.p0 ?? 0 } : { plays: 0, frames: 0, phase: null, swaps: 0 } })
  await load()
  const owner = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner).catch(() => null))
  ok(owner === false, `${tag}: a NON-owner test keeper (/api/owner says ${owner})`)
  // A
  const a = await rig(); await sleep(1500)
  ok(isBase(a), `A ${tag} before: she is her base ${BASE.name} (rig h ${a?.h.toFixed(3)})`)
  ok((await moment()).plays === 0, `A ${tag}: no moment on load`)
  // B: E at her -> Open (the panel's settleForm flips her save and begins the moment)
  if (strip) await p.evaluate(() => { (window as any).__m254strip = 1 })
  let opened = false
  for (let k = 0; k < 10 && !opened; k++) {
    await sleep(2000)
    const t = await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('p0'); return r ? { x: r.x, z: r.z, y: r.y, h: r.h } : null }) as { x: number; z: number; y: number; h: number } | null
    if (!t) continue
    // M259 s2 (5a5cbe3c): a following spirit keeps her OWN spot 2.6 m + her body to 5-10 m round the keeper, and a tp nearer is a
    // walk she steps aside from (or, past 8 m, a jump that re-picks every spot). So the keeper WALKS up to her as a player does
    // (1 m steps at 4 m/s, re-reading where she stands), stops, then turns to face her (faced, she holds where she stands) and E.
    for (let s = 0; s < 16; s++) {
      const now = await p.evaluate(() => { const g = (window as any).__ather, k = g.state(), r = (window as any).__spiritModel?.rigs?.get('p0'); return r ? { kx: k.px ?? k.x, kz: k.pz ?? k.z, x: r.x, z: r.z } : null })
      if (!now) break
      const d = Math.hypot(now.x - now.kx, now.z - now.kz); if (d <= 3.0) break
      const st = Math.min(1, d - 2.9), ux = (now.x - now.kx) / d, uz = (now.z - now.kz) / d
      await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, y), now.kx + ux * st, now.kz + uz * st, Math.atan2(-ux, -uz)); await sleep(250)
    }
    await sleep(900)   // stood (no longer walking), so the turn below faces her company
    const t2 = await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('p0'), k = (window as any).__ather.state(); return r ? { x: r.x, z: r.z, y: r.y, h: r.h, d: Math.hypot(r.x - (k.px ?? k.x), r.z - (k.pz ?? k.z)) } : null })
    if (t2) Object.assign(t, t2)
    console.log(`   try ${k}: she stands ${t2?.d.toFixed(2)} m from the keeper`)
    await aimAt(p, t.x, t.z, t.y - (await p.evaluate((x, z) => (window as any).__ather.ground(x, z), t.x, t.z) as number) + t.h * 0.5, 4)
    console.log(`   E would act on: ${await p.evaluate(() => JSON.stringify((window as any).__ather.near?.() ?? null)?.slice(0, 80))}`)
    await p.keyboard.press('e'); await sleep(900)
    // the recorder starts the instant before the click: phase + her world rig's h every 40 ms
    opened = await p.evaluate(() => {
      const b = [...document.querySelectorAll('[data-talk-option]')].find(x => (x.textContent ?? '').replace('›', '').trim().startsWith('Open')) as HTMLButtonElement | undefined
      if (!b) return false
      const w = window as any; w.__m254rec = []; w.__m254w = []
      const t0 = performance.now(), iv = setInterval(() => { const m = w.__evolveMoment, r = w.__spiritModel?.rigs?.get('p0'), av = document.querySelector('[data-panel="spirit"] [data-spirit-avatar]')
        w.__m254rec.push({ t: performance.now() - t0, ph: m?.phase?.p0 ?? null, h: r?.h ?? null, av: av?.getAttribute('data-spirit-look') ?? null }); if (performance.now() - t0 > 6000) clearInterval(iv) }, 40)
      // every frame her world rig DRAWS writes rigs.set(p0): log it with the moment's phase as it stood (a phase is written by a drawn
      // frame or a render at its own clock, so it never runs AHEAD of the truth: a base write labelled settle/done is a real late swap)
      { const M = w.__spiritModel?.rigs; if (M && !M.__m254) { const set = M.set.bind(M); M.__m254 = 1; M.set = (k: string, v: any) => { if (k === 'p0' && performance.now() - t0 < 6000) w.__m254w.push({ t: performance.now() - t0, h: v?.h ?? null, ph: w.__evolveMoment?.phase?.p0 ?? null }); return set(k, v) } } }
      if ((window as any).__m254strip) { w.__evolveNow = performance.now(); w.__fxNow = w.__evolveNow / 1000 }   // the strip pins the clock at the moment's start
      b.click(); return true
    })
    if (!opened) { await p.keyboard.press('Escape'); await sleep(400) }
  }
  ok(opened, `B ${tag}: her panel opened (E at her -> Open)`)
  if (!panelMode) { await sleep(150); await p.keyboard.press('Escape') }
  // the strip: as many frames as the box draws in the moment's 2.7 s (+ the settle)
  const t0 = Date.now(); let k = 0
  if (strip) {
    await sleep(1500)   // her panel closes; the pinned clock holds the moment at t 0
    for (; k < STRIP_N; k++) {
      const t = STRIP_T * k / (STRIP_N - 1)
      await p.evaluate((tt: number) => { const w = window as any; w.__m254base ??= w.__evolveNow; w.__evolveNow = w.__m254base + tt * 1000; w.__fxNow = w.__evolveNow / 1000; w.__evolveMoment?.bump?.() }, t)
      await p.evaluate(`new Promise(r => { let k = 4; (function tick() { if (--k <= 0) r(0); else requestAnimationFrame(tick) })() })`); await sleep(k === 0 ? 400 : 250)
      await p.screenshot({ path: `${shots}/${tag}-strip-${String(k).padStart(2, '0')}-t${t.toFixed(2)}.png` }).catch(() => {})
    }
    await p.evaluate(() => { const w = window as any; delete w.__evolveNow; delete w.__fxNow; w.__evolveMoment?.bump?.() })
  } else while (Date.now() - t0 < 3600) { if (shots) await p.screenshot({ path: `${shots}/${tag}-strip-${String(k).padStart(2, '0')}.png` }).catch(() => {}); else await sleep(200); k++ }
  await sleep(2500)
  const rec = await p.evaluate(() => (window as any).__m254rec ?? []) as { t: number; ph: string | null; h: number | null; av: string | null }[]
  const m = await moment(), b = await rig()
  ok(m.plays === 1, `B ${tag}: the moment played exactly ONCE (plays ${m.plays})`)
  ok(m.frames > 0 && m.phase === 'done', `B ${tag}: it was drawn (${m.frames} frames) and ended (phase ${m.phase})`)
  const writes = await p.evaluate(() => (window as any).__m254w ?? []) as { t: number; h: number | null; ph: string | null }[]
  const build = rec.filter(r => r.ph === 'build' && r.h != null), after = writes.filter(r => (r.ph === 'settle' || r.ph === 'done') && r.h != null)
  // after the peak = every FRAME her rig drew once the moment was in settle/done (rigs.set hook), not the 40 ms re-reads of the probe:
  // after the swap her old SpiritModel unmounts (keyed by url) and the new one suspends until her glb loads, so the probe's last
  // entry (the base) is re-read with no frame drawn (11-29 edesk reds: 1-2 drawn frames, phase reached done by the clock). A base
  // frame drawn past the burst still fails here.
  if (!strip) ok(build.length > 0 && build.every(r => Math.abs(r.h! - BASE.h) < 1e-6), `B ${tag}: while the shell builds she is still ${BASE.name} (${build.length} samples, h ${[...new Set(build.map(r => r.h!.toFixed(3)))].join('/')})`)
  if (!strip) ok(after.length > 0 && after.every(r => Math.abs(r.h! - FORM.h) < 1e-6), `B ${tag}: after the peak she is ${FN} (${after.length} drawn frames, h ${[...new Set(after.map(r => r.h!.toFixed(3)))].join('/')})`)
  { const st = rec.filter(r => (r.ph === 'settle' || r.ph === 'done') && r.h != null && Math.abs(r.h - FORM.h) > 1e-6); const fr = writes.filter(r => r.ph === 'build' || r.ph === 'burst')
    console.log(`   rig frames: ${writes.length} (${fr.length} build/burst, last base at ${(writes.filter(r => Math.abs((r.h ?? 0) - BASE.h) < 1e-6).at(-1)?.t ?? -1).toFixed(0)} ms, first form at ${(writes.find(r => Math.abs((r.h ?? 0) - FORM.h) < 1e-6)?.t ?? -1).toFixed(0)} ms); probe re-reads of the base past the burst: ${st.length}`) }
  const phases = [...new Set(rec.map(r => r.ph).filter(Boolean))]
  console.log(`   phases seen: ${phases.join(' > ')}; recorder ${rec.length} samples over ${(rec.at(-1)?.t ?? 0).toFixed(0)} ms; strip ${k} shots`)
  ok(isForm(b), `B ${tag}: it ends on her form (rig h ${b?.h.toFixed(3)}, ${FN} ${FORM.h.toFixed(3)})`)
  if (panelMode) {
    const avB = rec.filter(r => r.ph === 'build' && r.av).map(r => r.av), avA = rec.filter(r => r.ph === 'done' && r.av).map(r => r.av)
    ok(avB.length > 0 && avB.every(x => x === BASE.name) && avA.length > 0 && avA.every(x => x === FN), `B ${tag}: her panel's avatar ${[...new Set(avB)].join('/')} while building -> ${[...new Set(avA)].join('/')} after`)
  }
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('ather.grimoire.v1') ?? '{}').pots?.p0)
  ok(saved?.element === EL, `B ${tag}: her save says element ${saved?.element}`)
  // C: reload = her form, no replay
  await p.keyboard.press('Escape').catch(() => {})
  await load()
  const c = await rig(); await sleep(4000)
  const mc = await moment()
  ok(isForm(c), `C ${tag} reload: she draws ${FN} (rig h ${c?.h.toFixed(3)})`)
  ok(mc.plays === 0 && mc.frames === 0, `C ${tag} reload: NO replay (plays ${mc.plays}, frames ${mc.frames})`)
  if (shots) await p.screenshot({ path: `${shots}/${tag}-reload.png` }).catch(() => {})
  // D (M255 after the moment): she walks out to the Wilds AS her form. On a stuck trip, say where the keeper is instead of a bare timeout.
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  const inWilds = await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 120000 }).then(() => true).catch(() => false)
  if (!inWilds) console.log(`   (the Wilds trip did not land: zone ${await p.evaluate(() => (window as any).__ather.zone()).catch(e => String(e).slice(0, 80))}, state ${await p.evaluate(() => JSON.stringify((window as any).__ather.state()).slice(0, 300)).catch(() => '?')})`)
  if (shots && !inWilds) await p.screenshot({ path: `${shots}/${tag}-wilds-stuck.png` }).catch(() => {})
  if (inWilds) { await sleep(4000); const d = await rig(); ok(isForm(d), `D ${tag} the Wilds: she walks out as ${FN} (rig h ${d?.h.toFixed(3)})`); if (shots) await p.screenshot({ path: `${shots}/${tag}-wilds.png` }).catch(() => {}) }
  else ok(false, `D ${tag} the Wilds: the trip landed (see the line above)`)
  ok(!errs.length, `${tag}: 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `\nFAIL ${fails}` : '\nALL PASS')
process.exit(fails ? 1 : 0)
