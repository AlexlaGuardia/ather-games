// M266 bake (Alex 11-28 18:04, "done tuning the Twins"): in a FRESH browser (no gun / twins localStorage), THE GUN BENCH (owner) shows the
// Twins on Alex's paste (docs/looks/m266-2026-11-28/alex-twins-values.json) with every dial GREY (= baked, not amber): the hold (23 keys,
// __gunBench.vm + [data-knob] read-outs), FIRE_INTERVAL ([data-dial-val]), STATS ([data-stat-val] + __gunBench), BUILD ([data-build-val]),
// TWINS_PLACE hip + aim ([data-twin-val] / [data-twin-aim-val] + __gunBench.twins.place). Then the Fire preview: rounds alternate L/R (M269)
// on the 0.54 s interval. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m266-twins-baked-check.mts [--url https://ather.games] [--out docs/looks/m266-2026-11-28] [--phone]
import puppeteer from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m266-2026-11-28'), phone = process.argv.includes('--phone')
mkdirSync(out, { recursive: true })
const A = JSON.parse(readFileSync('docs/looks/m266-2026-11-28/alex-twins-values.json', 'utf8'))
const HOLD = Object.keys(A).filter(k => !['gun', 'FIRE_INTERVAL', 'BUILD', 'TWINS_PLACE', 'STATS'].includes(k))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const near = (a: unknown, b: number) => typeof a === 'number' && Math.abs(a - b) < 1e-6
const GREY = 'rgb(139, 133, 152)'
let bad = 0; const errs: string[] = []
const say = (ok: boolean, m: string) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport(phone ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 760 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const KEY = process.env.OWNER_KEY; if (!KEY) throw new Error('OWNER_KEY not set')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
  const saved = await p.evaluate(() => Object.keys(localStorage).filter(k => /gun-|twins-place/.test(k)))
  say(saved.length === 0, `a fresh profile: no gun / twins keys saved (${saved.join(',') || 'none'})`)
  await p.goto(`${url}/shimmer/dev/guns?gun=twins&preview=hip`, { waitUntil: 'load', timeout: 240000 })
  if (phone) await dismissStartCard(p)
  await p.waitForFunction(() => (window as any).__gunBench?.id === 'twins' && !!(window as any).__gunBench?.twins && !!(window as any).__fpGun?.key(), { timeout: 240000 })
  await sleep(1500)
  const r = await p.evaluate(() => {
    const W = window as any, col = (sel: string) => [...document.querySelectorAll(sel)].map(e => [e.getAttribute(sel.slice(1, -1).split('=')[0]) ?? '', getComputedStyle(e).color] as [string, string])
    const hold = [...document.querySelectorAll('[data-knob]')].map(el => { const span = el.parentElement?.querySelector('span:last-child'); return [el.getAttribute('data-knob')!, span ? getComputedStyle(span).color : ''] as [string, string] })
    return { b: W.__gunBench, hold, dial: col('[data-dial-val]'), stat: col('[data-stat-val]'), build: col('[data-build-val]'), twin: col('[data-twin-val]'), aim: col('[data-twin-aim-val]') }
  })
  const b = r.b
  const holdMiss = HOLD.filter(k => !near(b.vm[k], A[k]))
  say(holdMiss.length === 0, `hold: ${HOLD.length} keys = Alex's${holdMiss.length ? ' MISS ' + holdMiss.map(k => `${k} ${b.vm[k]}!=${A[k]}`).join(', ') : ''}`)
  say(near(b.fireCd, A.FIRE_INTERVAL), `fire interval ${b.fireCd} = ${A.FIRE_INTERVAL}`)
  const sMiss = Object.keys(A.STATS).filter(k => !near(b[k], A.STATS[k]))
  say(sMiss.length === 0, `stats: ${Object.keys(A.STATS).map(k => `${k} ${b[k]}=${A.STATS[k]}`).join(' ')}`)
  const bMiss = Object.keys(A.BUILD).filter(k => !near(b.build?.[k], A.BUILD[k]))
  say(bMiss.length === 0, `build: ${Object.keys(A.BUILD).length} dials = Alex's${bMiss.length ? ' MISS ' + bMiss.join(',') : ''}`)
  const pl = b.twins.place, pMiss = ['left', 'right'].flatMap(s => Object.keys(A.TWINS_PLACE[s]).filter(k => !near(pl[s][k], A.TWINS_PLACE[s][k]) || !near(pl.aim[s][k], A.TWINS_PLACE.aim[s][k])).map(k => `${s}.${k}`))
  say(pMiss.length === 0, `TWINS_PLACE: left, right, aim.left, aim.right = Alex's${pMiss.length ? ' MISS ' + pMiss.join(',') : ''}`)
  const groups: [string, [string, string][], number][] = [['hold', r.hold, HOLD.length], ['rhythm', r.dial, 1], ['stats', r.stat, Object.keys(A.STATS).length], ['build', r.build, Object.keys(A.BUILD).length - 1 /* the Twins show no stock dial (page hasStock): 14 of 15 */], ['twin', r.twin, 12], ['aim', r.aim, 12]]
  for (const [name, list, min] of groups) { const amber = list.filter(([, c]) => c !== GREY); say(list.length >= min && amber.length === 0, `${name} dials grey (= baked): ${list.length} read-outs, ${amber.length} amber${amber.length ? ' ' + amber.map(([k, c]) => `${k}:${c}`).join(',') : ''}`) }
  await p.screenshot({ path: `${out}/baked-bench${phone ? '-390' : ''}.png` })
  // the Fire preview: M269 alternate fire on the baked interval
  await p.click('[data-preview="fire"]')
  const fx = await p.evaluate(() => new Promise<any>(res => { const t0 = performance.now(); const f = () => { const T = (window as any).__gunTuner; if ((T?.times?.length ?? 0) >= 6 || performance.now() - t0 > 90000) res({ hands: T?.hands, times: T?.times, fireCd: T?.fireCd, vis: document.visibilityState }); else requestAnimationFrame(f) }; requestAnimationFrame(f) }))
  const tm: number[] = fx.times ?? [], gaps = tm.slice(1).map((t, i) => t - tm[i]), mean = gaps.length ? gaps.reduce((x, y) => x + y, 0) / gaps.length : 0
  say(tm.length >= 6 && !/ll|rr/.test(fx.hands ?? 'll'), `fire: rounds alternate guns (${fx.hands}; ${tm.length} rounds, ${fx.vis})`)
  say(near(fx.fireCd, A.FIRE_INTERVAL) && Math.abs(mean - A.FIRE_INTERVAL) < A.FIRE_INTERVAL * 0.25, `fire: one ${fx.fireCd} s interval between consecutive shots (mean ${mean.toFixed(3)}: ${gaps.map(g => g.toFixed(2)).join(' ')})`)
  await p.screenshot({ path: `${out}/baked-fire${phone ? '-390' : ''}.png` })
} catch (e) { say(false, String(e).slice(0, 300)) } finally {
  say(errs.length === 0, `page errors: ${errs.slice(0, 4).join(' | ') || 0}`)
  console.log(bad ? 'FAIL' : 'ALL PASS'); await br.close(); process.exit(bad ? 1 : 0)
}
