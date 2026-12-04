// -- M338 s2 THE BESPOKE VOICES HONOUR A PICKED TAKE (sprites lane, sprites-M338s2, 11-30) --
// The courser's voice (open/courser-audio.ts) and the radio static (radio/radio-player.ts) are their own synth modules, outside sfx.run;
// since s2 they resolve their row through takes.ts bespokeTake. A FRESH keeper (no owner key) at 1280x800 on the continent.
// READ-ONLY: the takes are forced with the `?take=<row>:<key>` read hook (changes only what this tab plays), never by writing Alex's
// sounds.json. Wilds = run it on the EliteDesk:  tools/edesk-check.sh scripts/m338s2-bespoke-takes-check.mts
//   A  ?take=courser-engine:<its EL file> (+ radio-static file, ?radio=1): driving -> __courserAudio.read().takes.engine = that file,
//      the file was FETCHED, its loop is loaded, its gain is up and its rate follows rpm; the synth engine layer is held at 0.
//   B  ?take=<every courser row>:synth (+ radio-static:synth): every layer reads 'synth', no recorded loop exists, the EL engine
//      file is NOT fetched, the synth engine layer is up (today's code voice).
//   0 page errors in both.
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const rows = JSON.parse(readFileSync('src/app/shimmer/open/shared/sounds.json', 'utf8')) as { id: string; files?: string[] }[]
const fileOf = (id: string) => rows.find(r => r.id === id)?.files?.find(f => f.startsWith('/sfx/')) ?? ''
const ENG = fileOf('courser-engine'), STAT = fileOf('radio-static')
const COURSER = ['courser-engine', 'courser-tyre-squeal', 'courser-impact']   // M425: courser-wind removed
ok(!!ENG && !!STAT, `rows carry recorded takes: ${ENG} · ${STAT}`)
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const errs: string[] = []
type R = { built: boolean; state: string | null; takes?: Record<string, string>; rec?: Record<string, { loaded: boolean; gain: number; rate: number }> | null; live: Record<string, number> | null }
async function leg(q: string) {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  const got: string[] = []
  kp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  kp.on('request', r => { if (r.url().includes('/sfx/')) got.push(new URL(r.url()).pathname) })
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}/shimmer/open/continent?hour=13&carsound=1&radio=1${q}`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(3000)
  const read = () => kp.evaluate(() => (window as any).__courserAudio?.read() ?? null) as Promise<R | null>
  // drive: full throttle where the car is (the start spot is on a road), long enough for the loop's decode to land
  await kp.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0, handbrake: false }))
  let r: R | null = null
  for (let i = 0; i < 30; i++) { await sleep(700); r = await read(); if (r?.built && (!r.rec?.engine || r.rec.engine.loaded) && i > 6) break }
  await kp.evaluate(() => (window as any).__radio?.tune?.()); await sleep(1500)
  const radio = await kp.evaluate(() => (window as any).__radio?.audible?.() ?? null) as { staticTake?: string; staticLoaded?: boolean } | null
  await kp.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, handbrake: true }))
  await ctx.close()
  return { r, radio, got }
}
try {
  const A = await leg(`&take=courser-engine:${encodeURIComponent(ENG)}&take=radio-static:${encodeURIComponent(STAT)}`)
  console.log(`  A takes ${JSON.stringify(A.r?.takes)} rec ${JSON.stringify(A.r?.rec)} live ${JSON.stringify(A.r?.live)} radio ${JSON.stringify(A.radio)}`)
  ok(!!A.r?.built && A.r.state === 'running', `A: graph built while driving (context ${A.r?.state})`)
  ok(A.r?.takes?.engine === ENG, `A: the engine layer resolves to the recorded take (${A.r?.takes?.engine})`)
  ok(A.got.includes(ENG), `A: the engine take was fetched (${A.got.filter(f => f.includes('courser')).join(', ') || 'none'})`)
  ok(!!A.r?.rec?.engine?.loaded && A.r.rec.engine.gain > 0.05 && A.r.rec.engine.rate >= 0.6, `A: its loop plays: gain ${A.r?.rec?.engine?.gain.toFixed(3)}, rate ${A.r?.rec?.engine?.rate.toFixed(2)}`)
  ok((A.r?.live?.engineGain ?? 1) < 0.005, `A: the synth engine layer is held silent (${A.r?.live?.engineGain.toFixed(4)})`)
  ok(A.radio?.staticTake === STAT && A.got.includes(STAT), `A: radio static = the recorded take, fetched (${A.radio?.staticTake})`)
  const B = await leg(COURSER.map(id => `&take=${id}:synth`).join('') + '&take=radio-static:synth')
  console.log(`  B takes ${JSON.stringify(B.r?.takes)} rec ${JSON.stringify(B.r?.rec)} live ${JSON.stringify(B.r?.live)} radio ${JSON.stringify(B.radio)}`)
  ok(!!B.r?.built && COURSER.every((_, i) => B.r?.takes?.[['engine', 'squeal', 'impact'][i]] === 'synth'), `B: every courser layer resolves to the code voice`)
  ok(!!B.r?.rec && Object.keys(B.r.rec).length === 0, 'B: no recorded loop exists')
  ok(!B.got.some(f => f.includes('courser-')), `B: no courser take fetched (${B.got.filter(f => f.includes('courser')).join(', ') || 'none'})`)
  ok((B.r?.live?.engineGain ?? 0) > 0.03, `B: the synth engine sounds as before (${B.r?.live?.engineGain.toFixed(4)})`)
  ok(B.radio?.staticTake === 'synth' && !B.got.includes(STAT), `B: radio static = the code voice (${B.radio?.staticTake})`)
} catch (e) { ok(false, 'run: ' + String(e).slice(0, 300)) } finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
