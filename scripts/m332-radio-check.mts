// -- M332 THE COURSER RADIO (sprites lane, sprites-M332, 11-30) --
// A FRESH keeper (no owner key) at 1280x800 on the continent with ?radio=1. Reads window.__radio (open/radio/radio-player.ts) and the
// HUD's [data-radio*] nodes.
//   npx tsx scripts/m332-radio-check.mts [--url https://ather.games] [--out dir]
// Asserts: in the courser the HUD draws station + host + the host's line + now playing · T cycles Lastdark -> Duskfall -> Deep Night
// -> Radio off -> Lastdark, each with its own host and act · the host's line has a voice file on the server · TWO pages at the same
// wall time hear the same station block and the same song · a frontier trail = static (E6 'Only static out here.', static gain up) and
// a heartland road clears it · on foot the radio is silent and its HUD gone · without ?radio=1 no radio at all · 0 page errors.
// Read-only: writes nothing.
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { STUDIOS, voiceKey } from '../src/app/shimmer/open/radio/radio'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m332-radio-check')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const errs: string[] = []
const nums: Record<string, unknown> = {}
const open = async (q: string) => {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(3000)
  await kp.keyboard.press('ControlLeft')   // the first key starts the game (the HUD draws once started)
  await sleep(1000)
  return { ctx, kp }
}
type S = { driving: boolean; tune: number; station: string | null; host: string | null; track: { title: string; actName: string; file?: string } | null; block: number; line: { kind: string; text: string } | null; static: boolean; reception: number; talk: boolean; now: number }
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { network: { edges: { id: string; kind: string; pts: number[][] }[] } }
const mid = (kind: string) => { const e = meta.network.edges.filter(x => x.kind === kind).sort((a, b) => b.pts.length - a.pts.length)[0]; const i = Math.floor(e.pts.length / 2); return { id: e.id, x: e.pts[i][0], z: e.pts[i][1], nx: e.pts[i + 1][0], nz: e.pts[i + 1][1] } }
try {
  const A = await open('&radio=1')
  const st = (p = A.kp) => p.evaluate(() => (window as any).__radio?.state() ?? null) as Promise<S | null>
  const hud = (p = A.kp) => p.evaluate(() => {
    const q = (s: string) => document.querySelector(s)?.textContent ?? null
    return { box: !!document.querySelector('[data-radio]'), name: q('[data-radio-name]'), line: q('[data-radio-line]'), now: q('[data-radio-np]'), lost: q('[data-radio-lost]'), host: document.querySelector('[data-radio]')?.firstElementChild?.firstElementChild?.textContent ?? null }
  })
  const tp = (p: { x: number; z: number; nx: number; nz: number }, page = A.kp) => page.evaluate((a: number[]) => (window as any).__drive.tp(a[0], a[1], Math.atan2(a[2] - a[0], a[3] - a[1]), 0), [p.x, p.z, p.nx, p.nz])
  await A.kp.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, handbrake: true }))
  const paved = mid('paved'), trail = mid('trail')
  await tp(paved)
  await A.kp.waitForFunction(() => !!document.querySelector('[data-radio-line]'), { timeout: 20000 }).catch(() => {})
  const s0 = await st(), h0 = await hud()
  nums.start = { s0, h0 }
  ok(!!s0 && s0.driving, 'window.__radio present, driving (the M332 build is live)')
  ok(h0.box && h0.name === 'Lastdark' && h0.host === 'Marta Lowe', `HUD: station + host (${h0.name} · ${h0.host})`)
  ok(!!h0.now && h0.now.includes(' · Lantern Hour'), `now playing drawn: "${h0.now}"`)
  ok(!!h0.line && h0.line.length > 10 && h0.line === s0?.line?.text, `the host's line drawn: "${h0.line}" (${s0?.line?.kind})`)
  if (s0?.line) { const key = voiceKey(STUDIOS[0], s0.line.text), r = await A.kp.evaluate((u: string) => fetch(u).then(x => `${x.status} ${x.headers.get('content-type')}`), `/open/radio/${key}.mp3`); ok(r.startsWith('200') && r.includes('audio'), `the line's voice file is served: ${key}.mp3 (${r})`) }
  // T cycles the stations
  const seen: string[] = []
  const want = [['Duskfall', 'Dez Harlow', 'Ivory Ash'], ['Deep Night', 'Ambrose Vantry', 'Juniper Wells'], ['Radio off', '', ''], ['Lastdark', 'Marta Lowe', 'Lantern Hour']]
  for (const [name, host, act] of want) {
    await A.kp.keyboard.press('KeyT'); await sleep(100)
    const mid1 = await hud()
    // the frame loop is slow under swiftshader: wait (capped) for the station to settle with its line
    await A.kp.waitForFunction((n: string) => { const t = document.querySelector('[data-radio-name]')?.textContent; return t === n && (n === 'Radio off' || !!document.querySelector('[data-radio-line]')) }, { timeout: 15000 }, name).catch(() => {})
    const h = await hud(), s = await st()
    seen.push(`${h.name}`)
    ok(mid1.name === 'Tuning…' || mid1.name === name, `T: "${mid1.name}" at once (E3 Tuning… or the station)`)
    if (name === 'Radio off') ok(h.name === 'Radio off' && !h.now && !h.line && s?.tune === -1, `T -> Radio off (E4), nothing playing`)
    else ok(h.name === name && h.host === host && !!h.now?.endsWith(`· ${act}`) && !!h.line, `T -> ${h.name} · ${h.host} · ${h.now} · "${h.line}"`)
  }
  nums.tuned = seen
  // two pages, one clock: the same block and song at the same moment
  const B = await open('&radio=1')
  await B.kp.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, handbrake: true }))
  await tp(paved, B.kp); await sleep(2000)
  let same = false, pair: unknown = null
  for (let i = 0; i < 4 && !same; i++) {
    const [a, b] = await Promise.all([st(A.kp), st(B.kp)])
    pair = { a: { st: a?.station, block: a?.block, song: a?.track?.title, at: a?.now }, b: { st: b?.station, block: b?.block, song: b?.track?.title, at: b?.now } }
    same = !!a && !!b && a.station === b.station && a.block === b.block && a.track?.title === b.track?.title && a.block >= 0
    if (!same) await sleep(1500)
  }
  nums.sync = pair
  ok(same, `two pages, same wall time: same station, block, song ${JSON.stringify(pair)}`)
  let ha = await hud(A.kp), hb = await hud(B.kp)
  for (let i = 0; i < 4 && !(ha.now === hb.now && ha.line === hb.line && !!ha.now); i++) { await sleep(1500); [ha, hb] = await Promise.all([hud(A.kp), hud(B.kp)]) }
  ok(ha.now === hb.now && ha.line === hb.line && !!ha.now, `both HUDs draw the same now-playing + line ("${ha.now}" / "${ha.line}")`)
  await B.ctx.close()
  // the frontier: static on a trail, clear again on a paved road
  await tp(trail); await sleep(4000)
  const sf = await st(), hf = await hud(), af = await A.kp.evaluate(() => (window as any).__radio.audible())
  nums.frontier = { edge: trail.id, sf, hf, af }
  ok(!!sf?.static && (sf?.reception ?? 1) < 0.25, `on a frontier trail (${trail.id}): reception ${sf?.reception}`)
  ok(hf.lost === 'Only static out here.' && !hf.line, `HUD: E6 "${hf.lost}"`)
  ok(af.static > 0.05, `static is up: gain ${Number(af.static).toFixed(3)}`)
  await A.kp.screenshot({ path: `${out}/frontier.jpg`, type: 'jpeg', quality: 70 })
  await tp(paved); await sleep(4000)
  const sp = await st(), ap = await A.kp.evaluate(() => (window as any).__radio.audible())
  ok(!!sp && !sp.static && sp.reception > 0.9 && ap.static < 0.05, `back on a paved road: clear (reception ${sp?.reception}, static ${Number(ap.static).toFixed(3)})`)
  await A.kp.screenshot({ path: `${out}/radio.jpg`, type: 'jpeg', quality: 70 })
  // on foot: silent, no HUD
  await A.kp.evaluate((p: { x: number; z: number }) => (window as any).__drive.footTp(p.x + 8, p.z), paved); await sleep(2000)
  const sw = await st(), hw = await hud(), aw = await A.kp.evaluate(() => (window as any).__radio.audible())
  ok((await A.kp.evaluate(() => (window as any).__drive.foot().mode)) === 'foot', 'stepped out: on foot')
  ok(!!sw && !sw.driving && !hw.box && aw.voice < 0.02 && aw.static < 0.02, `on foot: no radio HUD, silent (voice ${Number(aw.voice).toFixed(3)}, static ${Number(aw.static).toFixed(3)})`)
  await A.ctx.close()
  // no flag: no radio at all (the sounds.json host rows are proposed)
  const N = await open('')
  await N.kp.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, handbrake: true })); await sleep(2000)
  const nr = await N.kp.evaluate(() => ({ probe: !!(window as any).__radio, hud: !!document.querySelector('[data-radio]') }))
  ok(!nr.probe && !nr.hud, `no ?radio=1: no radio (probe ${nr.probe}, HUD ${nr.hud})`)
  await N.ctx.close()
} catch (e) { ok(false, 'run: ' + String(e).slice(0, 300)) } finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
writeFileSync(`${out}/nums.json`, JSON.stringify(nums, null, 1))
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
