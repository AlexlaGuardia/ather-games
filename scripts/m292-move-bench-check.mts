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
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', ''), FILE = flag('--file', ''), KEY = process.env.OWNER_KEY
const MOVE = flag('--move', 'keeper:static-burst'), COUNT = Number(flag('--count', '40')), GAME = process.argv.includes('--game'), VW = Number(flag('--vw', '390')), LOOK = process.argv.includes('--look')
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const API = `${url}/shimmer/save-moves`

if (!GAME) {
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

  if (GAME) {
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
    const col = await P.evaluate(() => ({ moves: document.querySelectorAll('[data-move]').length, groups: [...document.querySelectorAll('[data-group]')].map(g => `${g.getAttribute('data-group')}:${g.querySelectorAll('[data-move]').length}`), pills: [...new Set([...document.querySelectorAll('[data-pill]')].map(p => p.getAttribute('data-pill')))] }))
    console.log('   collection', JSON.stringify(col))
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
    const adv = b && a ? (b.t - a.t + (b.t < a.t ? 1.5 : 0)) : 0   // a loop wrap adds the clip length (default 1.5 s)
    ok(b?.rate === 0.25 && adv > 0 && adv < wall * 0.5, `0.25x: the clock moved ${adv.toFixed(2)} s in ${wall.toFixed(2)} s of wall time`)
    // scrub: pins the FX clock, the same moment gives the same particles
    const scrubTo = async (u: number) => { await setInput('[data-knob="scrub"]', String(u)); await sleep(500); return mb() }
    const s1 = await scrubTo(0.2), s2 = await scrubTo(0.9), s3 = await scrubTo(0.2)
    console.log('   scrub', JSON.stringify({ s1: [s1?.t, s1?.live], s2: [s2?.t, s2?.live], s3: [s3?.t, s3?.live] }))
    ok(!!s1 && Math.abs(s1.fxNow - (1000 + s1.t)) < 1e-6 && s1.rate === 0.25, `scrub pins the FX clock: __fxNow ${s1?.fxNow?.toFixed(3)} = 1000 + t ${s1?.t?.toFixed(3)}`)
    ok(!!s1 && !!s3 && Math.abs(s1.t - s3.t) < 1e-6 && s1.live === s3.live && s1.live !== s2?.live, `the same scrubbed moment = the same particles (${s1?.live} / ${s2?.live} / ${s3?.live})`)
    await shot('b-scrubbed')
    // a generated slider, live
    const scrubLow = await scrubTo(0.05)
    ok(await setInput('[data-knob="count"]', String(COUNT)), 'count slider found (generated from FX_PARAMS)')
    await sleep(700); const after = await mb()
    ok(after?.count === COUNT && (after?.live ?? 0) !== (scrubLow?.live ?? -1), `slider drives the effect live: count ${after?.count}, live ${scrubLow?.live} -> ${after?.live} at the same moment`)
    const knobs = await P.evaluate(() => document.querySelectorAll('[data-sliders] input[type=range]').length)
    ok(knobs >= 20, `${knobs} generated sliders`)
    await shot('c-tuned')
    // save -> disk -> reload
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
  }
} finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails ? `${fails} FAILED` : 'ALL PASS')
process.exit(fails ? 1 : 0)
