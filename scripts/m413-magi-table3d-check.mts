// BETA M413 s1: Magi 3D TABLE graybox (desktop, ?table3d=1). Guest only, a solo table (nothing saved but local play coins).
//   desk  (1280x800, flag on): ★ the canvas mounts behind the 2D UI, draws (not blank), 4 keepers, all in view, seat 0 nearest;
//         ★ a drag on open space turns the camera (picture changes); wheel zoom clamped; ★ a hand is still played over it
//         (draw -> the pending card -> discard, my discard pile grows); calls/tris/fps logged.
//   off   (1280, no flag): no canvas.      phone (390, flag on): no canvas, no 3D host.
//   npx tsx scripts/m413-magi-table3d-check.mts [--url https://ather.games] [--out docs/looks/m413-s1-2026-12-04] [--leg all|desk|off|phone]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m413-s1-2026-12-04'), leg = flag('--leg', 'all')
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-webgl'] })
let fail = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = []

async function sitDown(p: Page, phone: boolean) {
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(1000)
  for (const el of await p.$$('button')) {
    if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await el.tap() : await el.click(); break }
  }
  return p.waitForSelector('[data-testid="magii-draw"]', { timeout: 30000 }).then(() => true, () => false)
}
async function open(w: number, phone: boolean, q: string) {
  const p = await br.newPage()
  await skipMagiTutorial(p)
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  p.on('pageerror', e => errs.push(`${w}${q}: ${e}`))
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: 1280, height: 800 })
  await p.goto(`${url}/magi${q}`, { waitUntil: 'networkidle2', timeout: 90000 })
  return { p }
}
type T3 = { fps(): number; calls(): number; tris(): number; drags(): number; keepers: number; cam(): { az: number; elev: number; dist: number; y: number }; onScreen(): { x: number; y: number; inView: boolean }[] }
const t3 = <R,>(p: Page, f: (t: T3) => R) => p.evaluate(`(${f.toString()})(window.__magiTable3d)`) as Promise<R>
/** a cheap fingerprint of the canvas: mean + spread of a downsampled read */
const canvasStats = (p: Page) => p.evaluate(() => {
  const c = document.querySelector('[data-testid="magi-table3d-canvas"]') as HTMLCanvasElement | null
  if (!c) return null
  const s = document.createElement('canvas'); s.width = 64; s.height = 40
  const x = s.getContext('2d')!; x.drawImage(c, 0, 0, 64, 40)
  const d = x.getImageData(0, 0, 64, 40).data
  let sum = 0, sq = 0; const v: number[] = []
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; v.push(l); sum += l; sq += l * l }
  const n = v.length, mean = sum / n
  return { mean, sd: Math.sqrt(sq / n - mean * mean), v }
})

try {
  if (leg === 'all' || leg === 'desk') {
    console.log('── desk 1280, ?table3d=1')
    const { p } = await open(1280, false, '?table3d=1')
    ok(await sitDown(p, false), 'seated: the board is up')
    ok(await p.waitForSelector('[data-testid="magi-table3d-canvas"]', { timeout: 30000 }).then(() => true, () => false), '★ the 3D canvas mounts')
    await sleep(2500)
    const behind = await p.evaluate(() => { const h = document.querySelector('[data-magi-table3d]') as HTMLElement; const z = Number(getComputedStyle(h).zIndex); const top = document.elementFromPoint(640, 600); return { z, topIsCanvas: top?.tagName === 'CANVAS' } })
    ok(behind.z < 0 && !behind.topIsCanvas, `★ the canvas sits BEHIND the 2D UI (z ${behind.z}, top at the hand is not the canvas)`)
    const s0 = await canvasStats(p)
    ok(!!s0 && s0.sd > 6, `the canvas draws a picture (mean ${s0?.mean.toFixed(1)}, sd ${s0?.sd.toFixed(1)})`)
    const k = await t3(p, t => ({ n: t.keepers, scr: t.onScreen(), calls: t.calls(), tris: t.tris(), cam: t.cam() }))
    ok(k.n === 4, `★ four keepers at the table (${k.n})`)
    ok(k.scr.every(s => s.inView), `all four keepers in view (${JSON.stringify(k.scr.map(s => [Math.round(s.x), Math.round(s.y)]))})`)
    ok(k.scr[0].y > Math.max(k.scr[1].y, k.scr[2].y, k.scr[3].y), 'your keeper (seat 0) is nearest the camera (lowest on screen)')
    console.log(`   calls ${k.calls} · tris ${k.tris} · cam ${JSON.stringify(k.cam)}`)
    ok(k.calls > 0 && k.calls <= 80, `★ M413 s2a: the merged keepers keep the table at <= 80 draw calls (${k.calls})`)
    await p.screenshot({ path: `${out}/a-desk-table3d.png` })
    // a drag on open space (the left margin, outside the board) turns the camera
    await p.mouse.move(30, 420); await p.mouse.down(); for (let i = 1; i <= 12; i++) { await p.mouse.move(30 + i * 25, 420 - i * 4); await sleep(16) } await p.mouse.up()
    await sleep(600)
    const k2 = await t3(p, t => ({ cam: t.cam(), drags: t.drags() }))
    ok(k2.drags > 0 && Math.abs(k2.cam.az - k.cam.az) > 0.5, `★ a drag turns the camera (az ${k.cam.az.toFixed(2)} -> ${k2.cam.az.toFixed(2)}, elev ${k.cam.elev.toFixed(2)} -> ${k2.cam.elev.toFixed(2)})`)
    const s1 = await canvasStats(p)
    const diff = s0 && s1 ? s0.v.reduce((a, v, i) => a + Math.abs(v - s1.v[i]), 0) / s0.v.length : 0
    ok(diff > 2, `the picture changes with the drag (mean |d| ${diff.toFixed(1)})`)
    await p.screenshot({ path: `${out}/b-desk-dragged.png` })
    // drag hard down: the camera stays above the tabletop
    await p.mouse.move(30, 200); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(30, 200 - i * 60); await sleep(16) } await p.mouse.up()
    await sleep(300)
    const k3 = await t3(p, t => t.cam())
    ok(k3.y > 1.1, `a hard tilt keeps the camera above the table (eye y ${k3.y.toFixed(2)}, elev ${k3.elev.toFixed(2)})`)
    await p.mouse.move(30, 420); for (let i = 0; i < 15; i++) { await p.mouse.wheel({ deltaY: 400 }); await sleep(20) }
    await sleep(300)
    const k4 = await t3(p, t => t.cam())
    ok(k4.dist <= 6.5 + 1e-6 && k4.dist > 4.2, `wheel zoom backs away, clamped (dist ${k4.dist.toFixed(2)})`)
    for (let i = 0; i < 15; i++) { await p.mouse.wheel({ deltaY: -400 }); await sleep(20) }
    await sleep(300)
    // a hand is still played over it: draw, the pending card, discard
    const turn = await p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 60000 }).then(() => true, () => false)
    ok(turn, 'my turn comes round')
    const d0 = Number(await p.$eval('[data-testid="magii-my-discard"]', e => e.getAttribute('data-count') ?? '0').catch(() => '0'))
    await (await p.$('[data-testid="magii-draw"]'))!.click()
    ok(await p.waitForSelector('[data-testid="magii-pending-card"] button', { timeout: 10000 }).then(() => true, () => false), 'draw -> the pending card')
    await sleep(500)
    const azBefore = (await t3(p, t => t.cam())).az
    await (await p.$('[data-testid="magii-pending-card"] button'))!.click(); await sleep(300)
    const disc = await p.$('[data-testid="m388-discard"]')
    if (disc) await disc.click(); else await (await p.$('[data-testid="magii-pending-card"] button'))?.click()
    const played = await p.waitForFunction((n: number) => Number(document.querySelector('[data-testid="magii-my-discard"]')?.getAttribute('data-count') ?? 0) > n, { timeout: 8000 }, d0).then(() => true, () => false)
    ok(played, `★ a hand played over the 3D table: my discard pile grew from ${d0}`)
    ok((await t3(p, t => t.cam())).az === azBefore, 'clicking cards does not turn the camera')
    await p.screenshot({ path: `${out}/c-desk-played.png` })
    await sleep(3000)
    const perf = await t3(p, t => ({ fps: t.fps(), calls: t.calls(), tris: t.tris() }))
    console.log(`   PERF fps ${perf.fps.toFixed(1)} · calls ${perf.calls} · tris ${perf.tris}`)
    await p.close()
  }
  if (leg === 'all' || leg === 'off') {
    console.log('── desk 1280, no flag')
    const { p } = await open(1280, false, '')
    ok(await sitDown(p, false), 'seated')
    await sleep(2000)
    ok(!(await p.$('canvas')) && !(await p.$('[data-magi-table3d]')), '★ no flag: no canvas')
    await p.screenshot({ path: `${out}/d-desk-off.png` })
    await p.close()
  }
  if (leg === 'all' || leg === 'phone') {
    console.log('── phone 390, ?table3d=1')
    const { p } = await open(390, true, '?table3d=1')
    ok(await sitDown(p, true), 'seated (phone table)')
    ok(await p.waitForSelector('[data-testid="m376-phone-table"]', { timeout: 15000 }).then(() => true, () => false), 'the phone table is up')
    await sleep(2000)
    ok(!(await p.$('canvas')) && !(await p.$('[data-magi-table3d]')), '★ phone + flag: no canvas, no 3D host')
    await p.screenshot({ path: `${out}/e-phone-flag.png` })
    await p.close()
  }
  ok(errs.length === 0, `0 page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
