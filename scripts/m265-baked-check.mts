// M265 (Alex 11-28, "im done with the gun bench ... get the new values for each of the guns except the twins"): in a FRESH browser
// (no gun localStorage), THE GUN BENCH (owner, desktop 1280) reads Alex's bench values for each of the seven guns, word for word
// against docs/looks/m265-2026-11-28/alex-bench-values.json: the hold (open:gun-tune.v2's 23 keys -> __gunBench.vm), the rhythm
// (FIRE_INTERVAL / BURST_GAP + BURST_DELAY -> fireCd / burstGap), the stats he set (open:gun-stats.v1 -> damage / crit / projSpeed /
// clip / reloadTime / burst) and the build dials (open:gun-build.v1 -> __gunBench.build). The Twins: nothing baked (on the base).
// LIVE (fresh non-owner, every POST stubbed): the open world's gun in hand (Lance, Charred Rifle, Repeater) = the same numbers.
//   OWNER_KEY=... npx tsx scripts/m265-baked-check.mts [--url https://ather.games] [--out docs/looks/m265-2026-11-28] [--phone] [--only bench|live]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m265-2026-11-28'), only = flag('--only', ''), phone = process.argv.includes('--phone')
mkdirSync(out, { recursive: true })
const J = JSON.parse(readFileSync('docs/looks/m265-2026-11-28/alex-bench-values.json', 'utf8')) as Record<string, Record<string, Record<string, number>>>
const TUNE = J['open:gun-tune.v2'], STATS = J['open:gun-stats.v1'], BUILD = J['open:gun-build.v1']
const SEVEN = ['spitter', 'backbone', 'roar', 'charred-rifle', 'repeater', 'lance', 'grinder']
const RHYTHM = ['FIRE_INTERVAL', 'BURST_GAP', 'BURST_DELAY']
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (f: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(200) } return false }
const near = (a: unknown, b: number) => typeof a === 'number' && Math.abs(a - b) < 1e-6
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
let bad = 0
const say = (ok: boolean, m: string) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m) }
const view = phone ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 760 }

async function bench() {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport(view)
  p.on('pageerror', e => errs.push('bench: ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const KEY = process.env.OWNER_KEY; if (!KEY) { say(false, 'OWNER_KEY not set'); return }
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
  const fresh = await p.evaluate(() => ['open:gun-tune.v2', 'open:gun-stats.v1', 'open:gun-build.v1', 'open:gun-tune.v1'].filter(k => localStorage.getItem(k) !== null))
  say(fresh.length === 0, `a fresh browser: no gun keys saved (${fresh.join(',') || 'none'})`)
  for (const g of [...SEVEN, 'twins']) {
    await p.goto(`${url}/shimmer/dev/guns?gun=${g}&preview=hip`, { waitUntil: 'load', timeout: 240000 })
    if (phone) await dismissStartCard(p)
    await p.waitForFunction(id => (window as any).__gunBench?.id === id && !!(window as any).__gunBench?.vm, { timeout: 240000 }, g)
    await sleep(800)
    const b = await p.evaluate(() => (window as any).__gunBench as Record<string, any>)
    // M266 bake (meaning MOVED: the Twins were untouched until Alex tuned them 11-28 18:04): full check = scripts/m266-twins-baked-check.mts
    if (g === 'twins') { const A = JSON.parse(readFileSync('docs/looks/m266-2026-11-28/alex-twins-values.json', 'utf8')); say(!!b.build && Object.keys(A.BUILD).every(k => near(b.build[k], A.BUILD[k])) && near(b.damage, A.STATS.damage) && b.pellets === A.STATS.pellets && near(b.fireCd, A.FIRE_INTERVAL), `twins: baked from Alex's Twins paste (build, ${b.pellets} x ${b.damage} on ${b.fireCd} s)`); continue }
    const t = TUNE[g], holdMiss = Object.keys(t).filter(k => !RHYTHM.includes(k) && !near(b.vm[k], t[k]))
    say(holdMiss.length === 0, `${g}: hold, ${Object.keys(t).length - RHYTHM.filter(k => k in t).length} keys = Alex's${holdMiss.length ? ' MISS ' + holdMiss.map(k => `${k} ${b.vm[k]} != ${t[k]}`).join(', ') : ''}`)
    if ('FIRE_INTERVAL' in t) say(near(b.fireCd, t.FIRE_INTERVAL), `${g}: fire interval ${b.fireCd} = ${t.FIRE_INTERVAL}`)
    if ('BURST_GAP' in t) say(near(b.burstGap, t.BURST_GAP) && near(b.fireCd, t.BURST_DELAY), `${g}: burst gap / delay ${b.burstGap} / ${b.fireCd} = ${t.BURST_GAP} / ${t.BURST_DELAY}`)
    const s = STATS[g] ?? {}, statMiss = Object.keys(s).filter(k => !near(b[k], s[k]))
    say(statMiss.length === 0, `${g}: stats ${Object.entries(s).map(([k, v]) => `${k} ${+Number(b[k]).toFixed(4)}=${v}`).join(' ') || '(none set)'}`)
    const bd = BUILD[g] ?? {}, buildMiss = Object.keys(bd).filter(k => !near(b.build?.[k], bd[k]))
    say(!!b.build && buildMiss.length === 0, `${g}: build, ${Object.keys(bd).length} dials = Alex's${buildMiss.length ? ' MISS ' + buildMiss.join(',') : ''}`)
    if (g === 'lance' || g === 'grinder' || g === 'repeater') await p.screenshot({ path: `${out}/bench-${g}${phone ? '-390' : ''}.png` })
  }
  await p.close()
}

// ── LIVE: a fresh non-owner keeper, the gun in hand (as m150-bench-sliders-check's live run) ──
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const LO = { v: 1, kael: true, vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }
async function live(gunId: string) {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
  p.on('pageerror', e => errs.push(`live ${gunId}: ` + String(e).slice(0, 200))); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m265')) return; sessionStorage.setItem('m265', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut)); localStorage.setItem('open.loadout.v1', JSON.stringify(s.lo)) }, { tut: TUT, lo: { ...LO, guns: [gunId], primary: gunId, secondary: null } })
  await p.goto(`${url}/shimmer/open/ather?hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat, { timeout: 240000 }); await sleep(3000)
  // the EliteDesk's swiftshader main thread can be busy for tens of seconds after the scene boots (11-29: the card outlived the 15 s wait):
  // wait for the real ready signal (the combat handle + the player on the ground), give the tap 60 s, and retry once before failing
  await poll(async () => p.evaluate(() => !!(window as any).__ather?.combat?.()), 60000); await sleep(1500)
  try { await dismissStartCard(p, 60000) } catch { await sleep(2000); await dismissStartCard(p, 60000) }
  await sleep(1000)
  const g = () => p.evaluate(() => { const W = window as any, c = W.__ather.combat(); return { id: c.gun.id, dmg: c.gun.damage, crit: c.gun.crit, clip: c.gun.clip, reload: c.gun.reloadTime, speed: c.gun.projSpeed, cd: c.gun.fireCd, stance: W.__ather.stance().kind, vm: W.__fpGun?.vm?.() ?? null } })
  const tapR = async () => { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await sleep(1500) }
  await tapR(); if (!(await poll(async () => { const x = await g(); return x.id === gunId && x.stance === 'weapon' }, 8000))) await tapR()
  await sleep(800)
  const h = await g(), s = STATS[gunId] ?? {}, t = TUNE[gunId]
  say(h.id === gunId && h.stance === 'weapon', `live ${gunId}: in hand`)
  const want: [string, unknown, number | undefined][] = [['damage', h.dmg, s.damage], ['crit', h.crit, s.crit], ['clip', h.clip, s.clip], ['reloadTime', h.reload, s.reloadTime], ['projSpeed', h.speed, s.projSpeed], ['fire interval', h.cd, t.FIRE_INTERVAL]]
  const set = want.filter(w => w[2] !== undefined), miss = set.filter(w => !near(w[1], w[2]!))
  say(miss.length === 0, `live ${gunId}: ${set.map(w => `${w[0]} ${w[1]}=${w[2]}`).join(' ')}`)
  say(!!h.vm && near(h.vm.S, t.S) && near(h.vm.HAND, t.HAND) && near(h.vm.HIP_Z, t.HIP_Z), `live ${gunId}: hold S ${h.vm?.S}=${t.S} HAND ${h.vm?.HAND}=${t.HAND} HIP_Z ${h.vm?.HIP_Z}=${t.HIP_Z}`)
  await p.screenshot({ path: `${out}/live-${gunId}-390.png` })
  await p.close()
}

try {
  if (only !== 'live') await bench().catch(e => say(false, 'bench: ' + String(e).slice(0, 300)))
  if (only !== 'bench') for (const id of ['lance', 'charred-rifle', 'repeater']) await live(id).catch(e => say(false, `live ${id}: ` + String(e).slice(0, 300)))
} finally {
  say(errs.length === 0, `page errors: ${errs.slice(0, 4).join(' | ') || 0}`)
  console.log(bad ? 'FAIL' : 'ALL PASS'); await br.close(); process.exit(bad ? 1 : 0)
}
