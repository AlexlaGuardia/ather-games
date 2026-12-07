// M497 Updraft start grace check (Alex ruled 12-07): on prod at 1280x800 desktop.
//   (a) Enter starts a run; with no input the rider holds his start height for the first 1.45 game s (no fall, run alive)
//   (c) after the 1.5 s grace gravity resumes as before: he leaves his start height by 1.6 s and the idle run ends
//   (b) a fresh run, Space (flap) at ~0.3 s ends the hover at once: he climbs, then falls below his start height
//       well inside the old 1.5 s window (gravity back on without waiting out the grace)
// All waits are GAME time: the page's own run clock (canvas data-t, which only advances while playing, dt capped).
//   npx tsx scripts/m497-updraft-grace-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
type S = { t: number; ry: number | null; over: boolean }
// a rAF sampler: every frame, the run clock, the rider's height (data-ry; before M497 absent -> null) and the end card
const SAMPLER = `(() => { window.__s = []; const c = document.querySelector('canvas'); const f = () => { const d = c?.dataset || {}; window.__s.push({ t: +(d.t ?? 0), ry: d.ry === undefined ? null : +d.ry, over: /down he goes/i.test(document.body.innerText) }); if (window.__s.length < 20000) requestAnimationFrame(f) }; requestAnimationFrame(f) })()`
const gameT = (t: number) => `(() => { const c = document.querySelector('canvas'); return (+(c?.dataset.t ?? 0) >= ${t}) || /down he goes/i.test(document.body.innerText) })()`
async function openRun() {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.goto(url + '/updraft', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {})
  await sleep(2500) // UI settle (the ready screen), not a pass/fail wait
  await p.evaluate(SAMPLER)
  await p.keyboard.press('Enter')
  return p
}
const samples = async (p: any) => (await p.evaluate('window.__s')) as S[]

// (a) + (c): idle run
{
  const p = await openRun()
  await p.waitForFunction(gameT(2.8), { polling: 'raf', timeout: 120000 }).catch(() => {})
  const s = (await samples(p)).filter(x => x.t > 0)
  const start = s.find(x => x.ry != null)?.ry ?? NaN
  const early = s.filter(x => x.t <= 1.45)
  const fellEarly = early.filter(x => x.ry == null || Math.abs(x.ry - start) > 0.05 || x.over)
  ok(early.length > 3 && fellEarly.length === 0, `(a) no fall in the first 1.45 game s with no input: ${early.length} frames, ${fellEarly.length} off the start height ${start} (first off: ${JSON.stringify(fellEarly[0] ?? null)})`)
  const firstDrop = s.find(x => x.ry != null && x.ry > start + 0.5)
  ok(!!firstDrop && firstDrop.t >= 1.45 && firstDrop.t <= 1.6, `(c) gravity resumes at the end of the grace: first drop at t=${firstDrop?.t ?? '-'} (1.45..1.6)`)
  const ended = (await samples(p)).some(x => x.over)
  ok(ended, `(c) the idle run ends as before once the grace is over (end card shown by t<=2.8)`)
  await p.screenshot({ path: '/tmp/m497-idle.png' })
  await p.close()
}
// (b): flap inside the window
{
  const p = await openRun()
  await p.waitForFunction(gameT(0.3), { polling: 'raf', timeout: 120000 }).catch(() => {})
  const tFlap = +(await p.evaluate(`document.querySelector('canvas').dataset.t`))
  await p.keyboard.press('Space')
  await p.waitForFunction(gameT(tFlap + 0.85), { polling: 'raf', timeout: 120000 }).catch(() => {})
  const s = (await samples(p)).filter(x => x.t > 0 && x.ry != null)
  const start = s[0]?.ry ?? NaN
  const after = s.filter(x => x.t > tFlap + 0.02 && x.t <= tFlap + 0.2)
  ok(after.length > 0 && after.every(x => x.ry! < start - 1), `(b) the flap at t=${tFlap} lifts him at once (${after.length} frames above start ${start}, min ${Math.min(...after.map(x => x.ry!)).toFixed(1)})`)
  const below = s.find(x => x.t > tFlap + 0.2 && x.ry! > start + 1)
  ok(!!below && below.t < 1.45, `(b) the hover ended at the flap: back below his start height at t=${below?.t ?? '-'} (< 1.45, inside the old window)`)
  await p.close()
}
console.log(fails ? `M497 UPDRAFT GRACE: ${fails} FAIL` : 'M497 UPDRAFT GRACE: ALL PASS')
await br.close()
process.exit(fails ? 1 : 0)
