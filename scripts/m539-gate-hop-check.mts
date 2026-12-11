// BETA M539 (m510-walk4 N2): stepping through the Rune Hold gate must land the newborn STRAIGHT in Moonwell Glade: no plot frame,
// no 'Your plot' toast, no 'the Green' chip on the way (before: ~3 s of the plot, then the Glade). Desktop 1280x800, no owner key.
//   1. a fresh keeper on the spine is born -> sent to the continent (as m540-moment-tips-check)
//   2. SEEDS the spine at act 4, Hollis met, the Glade not yet reached (the Rune Hold gate is open: shared/spine.ts gateOpens)
//   3. on the continent: the gate is mounted (window.__spineGate); the gate's E is window.location.href = GATE_URL
//      (continent/spine-gate.tsx step), so the check does exactly that, then samples every ~100 ms from the press until the Glade
//      is up: the zone (__ather.zone), every HUD line ([data-say]) and the status chips ([data-hud="status"]).
//   4. asserts: the zone was never 'plot', no 'Your plot' line, no 'the Green' chip; the Glade came up; the spine took the gate.
//   npx tsx scripts/m539-gate-hop-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
const GATE_URL = '/shimmer/open/ather?spinegate=1'   // = continent/spine-gate.tsx GATE_URL (that module pulls in three + r3f)
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']
// from the first frame of every document: zone + HUD lines + status chips, every ~100 ms (a sample kept only when it changes)
const REC = `(() => { if (!location.pathname.includes('/shimmer/open/ather')) return; const w = window; w.__m539 = []; const t0 = performance.now()
  const tick = () => { let zone = null; try { zone = w.__ather && w.__ather.zone ? w.__ather.zone() : null } catch (e) { zone = 'err' }
    const says = [...document.querySelectorAll('[data-say]')].map(e => e.textContent || '').join(' | ')
    const status = (document.querySelector('[data-hud="status"]') || {}).textContent || ''
    const veil = document.querySelector('[data-veil]'), op = veil ? getComputedStyle(veil).opacity : null
    const s = { t: Math.round(performance.now() - t0), zone, says, status, veil: op }, l = w.__m539[w.__m539.length - 1]
    if (!l || l.zone !== s.zone || l.says !== s.says || l.status !== s.status) w.__m539.push(s) }
  setInterval(tick, 100) })()`
type Rec = { t: number; zone: string | null; says: string; status: string; veil: string | null }

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS, protocolTimeout: 600000 })
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(REC)
  const clk = await installGameClock(p)
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  const A = (fn: string) => p.evaluate((f: string) => (window as any).__ather?.[f]?.(), fn)

  // 1 · born on the spine -> the continent
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800); await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000); await sleep(800)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)

  // 2 · SEED (this throwaway profile only): act 4, Hollis met, not yet through the gate
  const seeded = await p.evaluate(() => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.spine.v1', JSON.stringify({ v: 1, act: 4, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: true, gifted: false, told: false, piece: 0, glade: false }))
    return true })
  ok(seeded, 'seeded: the spine at act 4, Hollis met, the Glade not reached')
  await p.goto(`${url}/shimmer/open/continent?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!(window as any).__spineGate?.model?.().mounted), 240000), 'the continent: the Rune Hold gate is mounted (act 4)')

  // 3 · the gate's E (spine-gate.tsx step: window.location.href = GATE_URL), then sample until the Glade is up
  console.log(`  pressing through the gate -> ${GATE_URL}`)
  await p.evaluate((u: string) => { window.location.href = u }, GATE_URL)
  ok(await poll(async () => /\/shimmer\/open\/ather/.test(p.url()), 120000), `the gate sends the keeper to the Ather page (${p.url()})`)
  const up = await waitFor(clk, async () => { const r: Rec[] = await p.evaluate(() => (window as any).__m539 || []); return r.some(x => x.zone === 'glade' && x.says.includes('Moonwell Glade')) && (await A('zone')) === 'glade' }, { gameS: 60, capRealS: 600, pollMs: 300 })
  const sp = await p.evaluate(() => { const k = Object.keys(localStorage).find(k => k.endsWith('open.spine.v1')); return k ? JSON.parse(localStorage.getItem(k)!) : null })
  const recs: Rec[] = await p.evaluate(() => (window as any).__m539 || [])
  for (const r of recs.slice(0, 30)) console.log(`  t=${r.t} zone=${r.zone} veil=${r.veil} says=${JSON.stringify(r.says).slice(0, 90)} status=${JSON.stringify(r.status).slice(0, 70)}`)
  ok(up.ok, `Moonwell Glade is up (zone glade, 'Moonwell Glade' said)`)
  ok(recs.length > 0 && recs.every(r => r.zone !== 'plot'), `the zone was never 'plot' from the press to the Glade (${[...new Set(recs.map(r => r.zone))].join(',')})`)
  ok(recs.every(r => !/your plot/i.test(r.says)), `no 'Your plot' line (${recs.filter(r => /your plot/i.test(r.says)).length} samples)`)
  ok(recs.every(r => !/the green|your plot/i.test(r.status)), `no 'the Green' / 'your plot' chip (${recs.filter(r => /the green|your plot/i.test(r.status)).length} samples)`)
  ok(!!sp && sp.glade === true, `the spine took the gate (glade ${sp?.glade}, act ${sp?.act})`)
  ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(' / ')})`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
