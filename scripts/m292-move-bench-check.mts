// BETA M292 s1: THE MOVE WORKBENCH (/shimmer/dev/move-bench). OWNER, phone 390x844 (panels stacked).
// Proves: non-owner GET/POST on /shimmer/save-moves = 403; the page opens; the collection lists the real moves in three groups with a
// status pill each; picking a move plays it in BOTH panels (one canvas, frames tick) with live pool particles; 0.25x slows the
// clock; the scrub pins the FX clock (window.__fxNow = EPOCH + t) and the particle count at a scrubbed moment is the same each time;
// a generated slider (count) changes the effect live; Save writes move-fx.json (read from disk with --file: this box = prod's cwd)
// and a RELOAD shows the saved value + a 'tuned' pill; 0 page errors.
// --game: instead, opens the Ather plot as owner, announces a cast of MOVE (the same CustomEvent use-casts.ts sends after a cast went
// off: no key is pressed, no mana spent) and reads open-hands' move-fx-view: the burst fired from the bundled JSON with the saved count.
//   OWNER_KEY=... npx tsx scripts/m292-move-bench-check.mts [--url https://ather.games] [--file src/app/shimmer/open/shared/move-fx.json]
//     [--move keeper:static-burst] [--count 40] [--shots dir] [--game] [--vw 390] [--look (one shot at --vw, nothing saved)]
// s2 (play-M292s2): the bench run then also proves the element CHIPS filter, the per-move HIT FEEL group (hit-stop holds the dummy +
// shake + flash, live, at the scrubbed hit moment), the SOUND slot (sounds.json ids, 'needed' shown), DUPLICATE AS VARIANT (its own
// key `<move>~n` on disk), COPY SETTINGS FROM, and removes its variant again. ★ The save proof restores MOVE's entry as it found it
// (Alex tunes in that file): the check adds/removes only its own keys.
// --clash: the Fair bench (/shimmer/dev?mode=fair) runs a Clash line with owl vs fox (both know Mana Shard): every spirit cast is
//   read off window.__moveFx.spirit; a cast of a move with a bundled saved entry (SPIRIT, default spirit:mana_shard) fires its burst.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', ''), FILE = flag('--file', ''), KEY = process.env.OWNER_KEY
const CLASH = process.argv.includes('--clash'), SPIRIT = flag('--spirit', 'spirit:mana_shard')
const MOVE = flag('--move', 'keeper:static-burst'), COUNT = Number(flag('--count', '40')), GAME = process.argv.includes('--game'), VW = Number(flag('--vw', '1280'))   /* M305: desktop only (was 390) */, LOOK = process.argv.includes('--look')
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const API = `${url}/shimmer/save-moves`

if (!GAME && !CLASH) {
  const g = await fetch(API, { redirect: 'manual' }), p = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: MOVE, entry: {} }), redirect: 'manual' })
  ok(g.status === 403 && p.status === 403, `non-owner refused: GET ${g.status}, POST ${p.status}`)
  const bad = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'ather_owner=wrong' }, body: JSON.stringify({ key: MOVE, entry: {} }), redirect: 'manual' })
  ok(bad.status === 403, `a wrong owner cookie refused: ${bad.status}`)
}

type MB = { live: number; calls: number; t: number; rate: number; fxNow: number; count: number; cap: number; tier: string; frames: number }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const P: Page = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: VW, height: VW < 600 ? 844 : 800, deviceScaleFactor: 1 })
  P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await P.evaluateOnNewDocument('window.__name = (f) => f')
  await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  // only the bench's own save may write; every other non-GET (game saves on the plot) is answered locally
  await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-moves')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
  const shot = (n: string) => shots ? P.screenshot({ path: `${shots}/${n}.png` }) : Promise.resolve()

  if (CLASH) {
    await P.goto(`${url}/shimmer/dev?mode=fair`, { waitUntil: 'load', timeout: 240000 }).catch(() => {})
    await dismissStartCard(P, 3000).catch(() => false)
    ok(await waitFor(() => P.evaluate(() => !!document.querySelector('[data-fair-dev]')), 120000), 'the Fair bench opened')
    const pickS = async (row: string, sp: string) => { await P.select(`[data-fair-pick="${row}"] [data-fair-species]`, sp); await P.select(`[data-fair-pick="${row}"] [data-fair-form]`, 'base') }
    await pickS('you', 'owl'); for (const r of ['foe-0', 'foe-1', 'foe-2']) await pickS(r, 'fox')
    await P.evaluate(() => (document.querySelector('[data-fair-speed="4"]') as HTMLElement | null)?.click())
    let st: { seen: string[]; fired: number; last: { key: string; particles: number; count: number } | null } | null = null
    for (let seed = 4242; seed < 4252 && !(st?.fired); seed++) {
      await P.$eval('[data-fair-seed]', (e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, String(v)); e.dispatchEvent(new Event('input', { bubbles: true })) }, seed)
      await sleep(300)
      await P.evaluate(() => (document.querySelector('[data-fair-run]') as HTMLElement | null)?.click())
      await waitFor(() => P.evaluate(() => !!document.querySelector('[data-clash-ring]')), 30000)
      await waitFor(async () => !!((await P.evaluate(() => (window as unknown as { __moveFx?: { spirit?: { fired: number } } }).__moveFx?.spirit?.fired)) ?? 0), 150000)
      st = await P.evaluate(() => (window as unknown as { __moveFx?: { spirit?: typeof st } }).__moveFx?.spirit ?? null) as typeof st
      console.log(`   seed ${seed}: spirit casts seen ${JSON.stringify(st?.seen?.slice(0, 12))}, fired ${st?.fired}`)
      if (!st?.fired) { await P.evaluate(() => ((document.querySelector('[data-clash-exit]') ?? document.querySelector('[data-fair-stop]')) as HTMLElement | null)?.click()); await sleep(800) }
    }
    ok((st?.seen?.length ?? 0) > 0, `the ring reads the spirits' casts off the bout log (${st?.seen?.length ?? 0} seen)`)
    ok(!!st?.last && st.last.key === SPIRIT && st.last.particles === st.last.count && st.last.count > 0, `a spirit cast of ${SPIRIT} fired its saved burst: ${st?.last?.particles} particles (count ${st?.last?.count})`)
    ok(!!st && st.seen.filter(k => k === SPIRIT).length >= st.fired, `only saved moves fire (${st?.fired} fired, ${st?.seen.length} casts seen)`)
    await shot('clash-spirit-cast')
  } else if (GAME) {
    await P.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 }).catch(() => {})
    await dismissStartCard(P).catch(() => {})
    ok(await waitFor(() => P.evaluate(() => !!(window as unknown as { __moveFx?: unknown }).__moveFx), 180000), 'the plot mounted the move-fx listener (open-hands)')
    const id = MOVE.replace(/^keeper:/, '')
    const r = await P.evaluate((id: string) => { window.dispatchEvent(new CustomEvent('ather-cast', { detail: { moveId: id } })); return (window as unknown as { __moveFx: unknown }).__moveFx }, id) as { fired: number; last: { key: string; count: number; particles: number; base: string; at: string } | null }
    console.log('   __moveFx', JSON.stringify(r))
    ok(!!r.last && r.last.key === MOVE && r.last.count === COUNT && r.last.particles === COUNT, `the game fired ${MOVE} from the bundled JSON: count ${r.last?.count}, ${r.last?.particles} particles into the pool (want ${COUNT})`)
    const none = await P.evaluate(() => { const w = window as unknown as { __moveFx: { fired: number } }, f0 = w.__moveFx.fired; window.dispatchEvent(new CustomEvent('ather-cast', { detail: { moveId: 'not-a-saved-move' } })); return w.__moveFx.fired - f0 })
    ok(none === 0, 'a move with no saved entry fires nothing new')
    await sleep(200); await shot('game-cast')
  } else {
    const mb = () => P.evaluate(() => (window as unknown as { __moveBench?: unknown }).__moveBench ?? null) as Promise<MB | null>
    const tw = () => P.evaluate(() => (window as unknown as { __twinView?: { frames: number; stacked: boolean } }).__twinView ?? { frames: 0, stacked: false })
    const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
      const el = document.querySelector(sel) as HTMLInputElement | HTMLSelectElement | null; if (!el) return false
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })); return true
    }, sel, v)
    // DOM clicks, never P.click (M296's lesson: a puppeteer click on swiftshader froze rAF for good)
    const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel)
    const open = async () => {
      await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
      await dismissStartCard(P).catch(() => {})
      return waitFor(async () => ((await mb())?.frames ?? 0) > 5 && await P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000)
    }
    ok(await open(), 'the workbench opened and its canvas draws')
    if (LOOK) { await P.evaluate((m: string) => (document.querySelector(`[data-move="${m}"]`) as HTMLElement | null)?.click(), MOVE); await sleep(2500); await shot(`look-${VW}`); await br.close(); process.exit(0) }
    const col = await P.evaluate(() => ({ moves: document.querySelectorAll('[data-move]').length, groups: Object.entries([...document.querySelectorAll('[data-group]')].reduce((o, g) => { const k = g.getAttribute('data-group')!; o[k] = (o[k] ?? 0) + g.querySelectorAll('[data-move]').length; return o }, {} as Record<string, number>)).map(([k, n]) => `${k}:${n}`), shelves: [...document.querySelectorAll('[data-shelf]')].map(s => `${s.getAttribute('data-shelf')}:${s.querySelectorAll('[data-move]').length}`), pills: [...new Set([...document.querySelectorAll('[data-pill]')].map(p => p.getAttribute('data-pill')))] }))
    console.log('   collection', JSON.stringify(col))
    // M426: the collection is split into shelves (data-shelf), each with its own per-group blocks; groups are summed by name above
    ok(col.moves > 50 && col.groups.length === 3 && col.groups.every(g => Number(g.split(':')[1]) > 0), `collection: ${col.moves} moves in ${col.groups.join(', ')}`)
    ok(col.pills.length > 0 && col.pills.every(p => ['untuned', 'tuned', 'locked'].includes(p!)), `pills: ${col.pills.join(', ')}`)
    ok(await tap(`[data-move="${MOVE}"]`), `picked ${MOVE}`)
    await sleep(1500)
    ok(await P.evaluate((m: string) => document.querySelector('[data-selected]')?.getAttribute('data-selected') === m, MOVE), 'it is the selected move')
    const f0 = (await tw()).frames; await sleep(2000); const tv = await tw()
    ok(tv.frames > f0 + 3 && tv.stacked === (VW < 600), `both panels draw on one canvas (frames ${f0} -> ${tv.frames}, stacked at ${VW}: ${tv.stacked})`)
    let peak = 0; for (let i = 0; i < 12; i++) { peak = Math.max(peak, (await mb())?.live ?? 0); await sleep(150) }
    const m1 = await mb()
    ok(peak > 0 && (m1?.calls ?? 0) >= 2, `the move plays: peak ${peak} live particles, ${m1?.calls} draw calls over both panels`)
    await shot('a-playing')
    // 0.25x
    await tap('[data-rate="0.25"]'); await sleep(300)
    const a = await mb(); const ta = Date.now(); await sleep(1600); const b = await mb(); const wall = (Date.now() - ta) / 1000
    // M426: the clip length is the move's own (bench-set duration / projectile dur), read off the game's __moveBench.plan.clip
    const CLIP = (await P.evaluate(() => ((window as unknown as { __moveBench?: { plan?: { clip?: number } } }).__moveBench?.plan?.clip) ?? 0)) || 1.5
    console.log(`   clip ${CLIP} s (__moveBench.plan.clip)`)
    const adv = b && a ? (b.t - a.t + (b.t < a.t ? CLIP : 0)) : 0   // a loop wrap adds the clip length
    ok(b?.rate === 0.25 && adv > 0 && adv < wall * 0.5, `0.25x: the clock moved ${adv.toFixed(2)} s in ${wall.toFixed(2)} s of wall time`)
    // scrub: pins the FX clock, the same moment gives the same particles
    const scrubTo = async (u: number) => { await setInput('[data-knob="scrub"]', String(u)); await sleep(500); return mb() }
    // 11-30: the scrub moment comes from the move's OWN tuning (Alex retuned static-burst 11-30: life 0.15-0.3 s of a 1.5 s clip, so the
    // old fixed u 0.2 = t 0.3 s found every particle dead, 0 / 0 / 0). Mid-life of its particles = a moment some are alive and some gone.
    const tune = await P.evaluate(async (m: string) => (await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves?.[m] ?? null, MOVE) as { dur?: number; fx?: { life?: number[] } } | null
    const life = tune?.fx?.life, dur = CLIP, uMid = life?.length === 2 ? Math.min(0.5, Math.max(0.01, (life[0] + life[1]) / 2 / dur)) : 0.2
    console.log(`   scrub moment u ${uMid.toFixed(3)} (life ${JSON.stringify(life)} of ${dur} s)`)
    const s1 = await scrubTo(uMid), s2 = await scrubTo(0.9), s3 = await scrubTo(uMid)
    console.log('   scrub', JSON.stringify({ s1: [s1?.t, s1?.live], s2: [s2?.t, s2?.live], s3: [s3?.t, s3?.live] }))
    ok(!!s1 && Math.abs(s1.fxNow - (1000 + s1.t)) < 1e-6 && s1.rate === 0.25, `scrub pins the FX clock: __fxNow ${s1?.fxNow?.toFixed(3)} = 1000 + t ${s1?.t?.toFixed(3)}`)
    ok(!!s1 && !!s3 && Math.abs(s1.t - s3.t) < 1e-6 && s1.live === s3.live && s1.live !== s2?.live, `the same scrubbed moment = the same particles (${s1?.live} / ${s2?.live} / ${s3?.live})`)
    await shot('b-scrubbed')
    // a generated slider, live
    const scrubLow = await scrubTo(0.05)
    // s2 fix: the saved entry may already hold COUNT (the s1 proof save), so drive it to a DIFFERENT count first, then back to COUNT
    const ALT = COUNT === 80 ? 120 : 80
    ok(await setInput('[data-knob="count"]', String(ALT)), 'count slider found (generated from FX_PARAMS)')
    await sleep(700); const after = await mb()
    ok(after?.count === ALT && (after?.live ?? 0) !== (scrubLow?.live ?? -1), `slider drives the effect live: count ${after?.count}, live ${scrubLow?.live} -> ${after?.live} at the same moment`)
    await setInput('[data-knob="count"]', String(COUNT)); await sleep(400)
    const knobs = await P.evaluate(() => document.querySelectorAll('[data-sliders] input[type=range]').length)
    ok(knobs >= 20, `${knobs} generated sliders`)
    await shot('c-tuned')
    // save -> disk -> reload (★ MOVE's entry as found is put back at the end: Alex tunes in this file)
    const orig = await P.evaluate(async (m: string) => (await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves?.[m] ?? null, MOVE)
    const post = (body: unknown) => P.evaluate(async (b: string) => (await fetch('/shimmer/save-moves', { method: 'POST', headers: { 'content-type': 'application/json' }, body: b })).status, JSON.stringify(body))
    await setInput('[data-knob="note"]', 'M292 check: proof save (retune or remove)')
    await tap('[data-act="save"]')
    ok(await waitFor(() => P.evaluate(() => (document.querySelector('[data-msg]')?.textContent ?? '').startsWith('saved')), 20000), 'Save answered')
    if (FILE) {
      const j = JSON.parse(readFileSync(FILE, 'utf8'))
      ok(j[MOVE]?.fx?.count === COUNT && j[MOVE]?.status === 'tuned', `${FILE}: ${MOVE} count ${j[MOVE]?.fx?.count}, status ${j[MOVE]?.status}`)
    }
    ok(await open(), 'reloaded')
    await tap(`[data-move="${MOVE}"]`); await sleep(1200)
    const rl = await P.evaluate((m: string) => ({ count: (document.querySelector('[data-knob="count"]') as HTMLInputElement | null)?.value, pill: document.querySelector(`[data-move="${m}"] [data-pill]`)?.getAttribute('data-pill') }), MOVE)
    ok(Number(rl.count) === COUNT && rl.pill === 'tuned', `reload keeps it: count ${rl.count}, pill ${rl.pill}`)
    await shot('d-reloaded')

    // ── s2 ──
    // the move's description (read-only, from the move data) under the panels
    await tap(`[data-move="${MOVE}"]`); await sleep(500)
    const info = await P.evaluate(() => ({ kind: document.querySelector('[data-move-info]')?.getAttribute('data-move-info'), desc: document.querySelector('[data-move-desc]')?.textContent ?? '' }))
    ok(info.kind === 'desc' && info.desc.length > 10 && info.desc !== 'No description yet', `description under the panels: "${info.desc.slice(0, 60)}"`)
    // element chips
    const chipNames = await P.evaluate(() => [...document.querySelectorAll('[data-chip]')].map(c => c.getAttribute('data-chip')!))
    const elx = chipNames.find(c => c !== 'all' && c !== 'keeper') ?? ''
    await tap(`[data-chip="${elx}"]`); await sleep(400)
    const filt = await P.evaluate(() => ({ n: document.querySelectorAll('[data-move]:not([data-variant-of])').length, groups: [...document.querySelectorAll('[data-group]')].reduce((o, g) => { const k = g.getAttribute('data-group')!; o[k] = (o[k] ?? 0) + g.querySelectorAll('[data-move]').length; return o }, {} as Record<string, number>) }))
    await tap('[data-chip="keeper"]'); await sleep(400)
    const kn = await P.evaluate(() => [...document.querySelectorAll('[data-group]')].reduce((o, g) => { const k = g.getAttribute('data-group')!; o[k] = (o[k] ?? 0) + g.querySelectorAll('[data-move]:not([data-variant-of])').length; return o }, {} as Record<string, number>))
    await tap('[data-chip="all"]'); await sleep(400)
    const alln = await P.evaluate(() => document.querySelectorAll('[data-move]:not([data-variant-of])').length)
    ok(chipNames.length >= 4 && filt.n > 0 && filt.n < alln && !filt.groups.tacticals && !filt.groups.signatures && (filt.groups.spirits ?? 0) > 0 && !kn.spirits && (kn.tacticals ?? 0) > 0 && alln === col.moves + (alln - col.moves), `chips: ${chipNames.join(',')}; '${elx}' shows ${filt.n} spirit moves, keeper shows ${kn.tacticals ?? 0}+${kn.signatures ?? 0} keeper moves, all ${alln}`)
    // hit feel group: live on the dummy at the hit moment (HIT_AT 0.1 s)
    await tap(`[data-move="${MOVE}"]`); await sleep(800)
    if (!(await P.evaluate(() => (document.querySelector('[data-knob="hit.on"]') as HTMLInputElement | null)?.checked))) await tap('[data-knob="hit.on"]')
    await sleep(300)
    await setInput('[data-knob="hit.stopMs"]', '100'); await setInput('[data-knob="hit.shakePx"]', '8'); await setInput('[data-knob="hit.flash"]', '1')
    type HB = { t: number; stopped: boolean; shakeX: number; shakeY: number; flash: number; stopMs: number; shakePx: number }
    const hb = async () => ((await mb()) as unknown as { hit?: HB })?.hit ?? null
    await scrubTo(0.13 / CLIP); const h1 = await hb()
    await scrubTo(0.9); const h2 = await hb()
    await setInput('[data-knob="hit.shakePx"]', '0'); await setInput('[data-knob="hit.flash"]', '0'); await sleep(300)
    await scrubTo(0.13 / CLIP); const h3 = await hb()
    console.log('   hit', JSON.stringify({ h1, h2, h3 }))
    ok(!!h1 && h1.stopMs === 100 && h1.stopped && Math.hypot(h1.shakeX, h1.shakeY) > 0.5 && h1.flash > 0.3, `hit feel live in the bench: at t ${h1?.t.toFixed(3)} the dummy is held (stop ${h1?.stopMs} ms), shake ${h1 ? Math.hypot(h1.shakeX, h1.shakeY).toFixed(2) : '-'} px, flash ${h1?.flash.toFixed(2)}`)
    ok(!!h2 && !h2.stopped && h2.shakeX === 0 && h2.shakeY === 0, 'after the hit: no stop, no shake')
    ok(!!h3 && h3.stopped && h3.shakeX === 0 && h3.flash === 0, 'shake 0 and flash 0 (= off) take effect live')
    await setInput('[data-knob="hit.shakePx"]', '6'); await setInput('[data-knob="hit.flash"]', '0.45')
    // sound slot
    const id = MOVE.split(':')[1]
    ok(await setInput('[data-knob="sound"]', `move-${id}-cast`), 'sound slot is a sounds.json picker')
    await sleep(300)
    const ss = await P.evaluate(() => ({ v: (document.querySelector('[data-knob="sound"]') as HTMLSelectElement).value, st: document.querySelector('[data-sound-status]')?.getAttribute('data-sound-status') }))
    // M337 recorded the move sounds: the status shown must be sounds.json's own for that id (was a fixed 'needed')
    const want = (JSON.parse(readFileSync(new URL('../src/app/shimmer/open/shared/sounds.json', import.meta.url), 'utf8')) as { id: string; status: string }[]).find(o => o.id === `move-${id}-cast`)?.status
    ok(ss.v === `move-${id}-cast` && !!want && ss.st === want, `sound slot: ${ss.v} (${ss.st}; sounds.json ${want})`)
    // duplicate as variant -> own key on disk
    await tap('[data-act="variant"]')
    ok(await waitFor(() => P.evaluate(() => (document.querySelector('[data-msg]')?.textContent ?? '').startsWith('saved variant')), 20000), 'Duplicate as variant answered')
    const vk = await P.evaluate(() => document.querySelector('[data-selected]')?.getAttribute('data-selected') ?? '')
    const listed = await P.evaluate((v: string, m: string) => document.querySelector(`[data-move="${v}"]`)?.getAttribute('data-variant-of') === m, vk, MOVE)
    ok(/~\d+$/.test(vk) && vk.startsWith(MOVE + '~') && listed, `variant ${vk} opened and listed under its move`)
    if (FILE) {
      const j = JSON.parse(readFileSync(FILE, 'utf8'))
      ok(j[vk]?.hit?.stopMs === 100 && j[vk]?.sound === `move-${id}-cast` && j[vk]?.fx?.count === COUNT, `${FILE}: ${vk} hit stop ${j[vk]?.hit?.stopMs}, sound ${j[vk]?.sound}, count ${j[vk]?.fx?.count}`)
    }
    // copy settings from the variant onto another move (not saved)
    const other = await P.evaluate((m: string) => [...document.querySelectorAll('[data-group="tacticals"] [data-move]:not([data-variant-of])')].map(e => e.getAttribute('data-move')!).find(k => k !== m) ?? '', MOVE)
    await tap(`[data-move="${other}"]`); await sleep(700)
    const before = await P.evaluate(() => ({ count: (document.querySelector('[data-knob="count"]') as HTMLInputElement).value, hit: !!document.querySelector('[data-knob="hit.stopMs"]') }))
    await setInput('[data-knob="copy-from"]', vk); await sleep(200); await tap('[data-act="copy"]'); await sleep(500)
    const cp = await P.evaluate(() => ({ count: (document.querySelector('[data-knob="count"]') as HTMLInputElement).value, stop: (document.querySelector('[data-knob="hit.stopMs"]') as HTMLInputElement | null)?.value, sel: document.querySelector('[data-selected]')?.getAttribute('data-selected') }))
    ok(cp.sel === other && Number(cp.count) === COUNT && cp.stop === '100', `copy settings from ${vk} onto ${other}: count ${before.count} -> ${cp.count}, hit stop ${before.hit ? '?' : 'off'} -> ${cp.stop}`)
    await tap('[data-act="revert"]'); await sleep(300)
    // remove the variant (the check's own key)
    await tap(`[data-move="${vk}"]`); await sleep(500); await tap('[data-act="remove-variant"]')
    ok(await waitFor(() => P.evaluate(() => (document.querySelector('[data-msg]')?.textContent ?? '').startsWith('removed')), 20000), `variant ${vk} removed`)
    if (FILE) ok(!(vk in JSON.parse(readFileSync(FILE, 'utf8'))), `${FILE}: ${vk} gone`)
    // put MOVE back exactly as found
    const rs = await post(orig ? { key: MOVE, entry: orig } : { key: MOVE, remove: true })
    const now = await P.evaluate(async (m: string) => (await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves?.[m] ?? null, MOVE)
    ok(rs === 200 && JSON.stringify(now) === JSON.stringify(orig), `${MOVE} restored as found (${rs})`)
    await shot('e-s2')
  }
} finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails ? `${fails} FAILED` : 'ALL PASS')
process.exit(fails ? 1 : 0)
