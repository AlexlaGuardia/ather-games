// M444 (Alex 12-05, his Lance paste off the gun bench, docs/tuning/lance-2026-12-05.json): a FRESH non-owner keeper (every POST stubbed)
// draws the Lance in the Wilds and the gun in hand reads his numbers, word for word against the file: STATS (damage / crit / projSpeed /
// clip 1 / reloadTime 1.3), FIRE_INTERVAL 1.31, all 23 hold keys (__fpGun.vm). Then the sights (right mouse, ADS reaches 1) and ONE shot:
// the M369 bolt (ammo 0, reloading starts at <= 1.3 s). Shots: hip + ADS. Wilds = EliteDesk only:
//   tools/edesk-check.sh scripts/m444-lance-baked-check.mts [--url https://ather.games] [--out docs/looks/m444-2026-12-05]
import puppeteer from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m444-2026-12-05')
mkdirSync(out, { recursive: true })
const A = JSON.parse(readFileSync('docs/tuning/lance-2026-12-05.json', 'utf8'))
const HOLD = ['S', 'HIP_X', 'HIP_Y', 'HIP_Z', 'ADS_DIST', 'ADS_IN', 'ADS_OUT', 'BOB', 'BOB_ADS', 'KICK_Z', 'KICK_PITCH', 'KICK_DECAY', 'HAND',
  'R_DX', 'R_DY', 'R_DZ', 'R_PITCH', 'R_ROLL', 'L_DX', 'L_DY', 'L_DZ', 'L_PITCH', 'L_ROLL']
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (f: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(200) } return false }
const near = (a: unknown, b: number) => typeof a === 'number' && Math.abs(a - b) < 1e-6
let bad = 0
const say = (ok: boolean, m: string) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m) }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const LO = { v: 1, kael: true, vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove', guns: ['lance'], primary: 'lance', secondary: null }
try {
  say(A.gun === 'lance' && HOLD.every(k => typeof A[k] === 'number'), 'the file is the Lance paste, 23 hold keys')
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200))); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m444')) return; sessionStorage.setItem('m444', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut)); localStorage.setItem('open.loadout.v1', JSON.stringify(s.lo)) }, { tut: TUT, lo: LO })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat, { timeout: 240000 }); await sleep(3000)
  await poll(async () => p.evaluate(() => !!(window as any).__ather?.combat?.()), 60000); await sleep(1500)
  try { await dismissStartCard(p, 60000) } catch { await sleep(2000); await dismissStartCard(p, 60000) }
  await sleep(1000)
  const g = () => p.evaluate(() => { const W = window as any, c = W.__ather.combat(); return { id: c.gun.id, dmg: c.gun.damage, crit: c.gun.crit, clip: c.gun.clip, reload: c.gun.reloadTime, speed: c.gun.projSpeed, cd: c.gun.fireCd, ammo: c.keeper.ammo, rel: c.keeper.reloading, stance: W.__ather.stance().kind, vm: W.__fpGun?.vm?.() ?? null, ads: W.__fpGun?.ads?.() ?? null, shown: W.__fpGun?.shown?.() ?? false } })
  const tapR = async () => { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await sleep(1500) }
  await tapR(); if (!(await poll(async () => { const x = await g(); return x.id === 'lance' && x.stance === 'weapon' && x.shown }, 8000))) await tapR()
  await sleep(1500)
  const h = await g()
  say(h.id === 'lance' && h.stance === 'weapon' && h.shown, `the Lance in hand (${h.id}, ${h.stance})`)
  const S = A.STATS, want: [string, unknown, number][] = [['damage', h.dmg, S.damage], ['crit', h.crit, S.crit], ['projSpeed', h.speed, S.projSpeed], ['clip', h.clip, S.clip], ['reloadTime', h.reload, S.reloadTime], ['fire interval', h.cd, A.FIRE_INTERVAL]]
  for (const [k, v, w] of want) say(near(v, w), `live ${k} ${v} = Alex's ${w}`)
  const miss = HOLD.filter(k => !near(h.vm?.[k], A[k]))
  say(!!h.vm && miss.length === 0, `live hold: ${HOLD.length - miss.length}/23 keys = Alex's${miss.length ? ' MISS ' + miss.map(k => `${k} ${h.vm?.[k]}!=${A[k]}`).join(', ') : ''} (HIP ${A.HIP_X},${A.HIP_Y},${A.HIP_Z} ADS_DIST ${A.ADS_DIST})`)
  await p.screenshot({ path: `${out}/a-hip.png` })
  const cx = 640, cy = 400; await p.mouse.move(cx, cy)
  await p.mouse.down({ button: 'right' })
  say(await poll(async () => ((await g()).ads ?? 0) >= 0.99, 30000), `ADS reached (ads ${(await g()).ads})`)
  await sleep(500); await p.screenshot({ path: `${out}/b-ads.png` })
  const k0 = await g(); say(k0.ammo === 1, `before the shot: ammo ${k0.ammo} (clip 1)`)
  await p.mouse.down({ button: 'left' }); await sleep(120); await p.mouse.up({ button: 'left' })
  let k1 = await g(); await poll(async () => { k1 = await g(); return k1.ammo === 0 && k1.rel > 0 }, 5000)
  say(k1.ammo === 0 && k1.rel > 0 && k1.rel <= S.reloadTime + 1e-6, `one shot: the bolt starts (ammo ${k1.ammo}, reloading ${Number(k1.rel).toFixed(2)} <= ${S.reloadTime} s)`)
  say(await poll(async () => (await g()).ammo === 1, 40000), 'the bolt done: ammo 1')
  await p.mouse.up({ button: 'right' })
} catch (e) { say(false, 'run: ' + String(e).slice(0, 300)) } finally {
  say(errs.length === 0, `page errors: ${errs.slice(0, 4).join(' | ') || 0}`)
  console.log(bad ? 'FAIL' : 'ALL PASS'); await br.close(); process.exit(bad ? 1 : 0)
}
