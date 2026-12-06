// ── BETA M418 s1 THE BOND METER on her info panel: OWNER + ?spirits=3d (2026-12-04, magi-loanM418) ──────────────────────
// A fresh keeper (seeded save) with one bloomed fox whose pot holds bond 51 (of 255). Open her panel (E -> Open):
//  the meter shows, its fill = 51/255 (20%), label 'Bond', the hint + hover tip are lark 12-04c Part C MAIN (UNSIGNED), no
//  number on her face; 0 page errors. FAIL before M418 (the old line was text only, no [data-bond-fill]).
//   npx tsx scripts/m418-bond-meter-check.mts [--url http://localhost:3204] [--out docs/looks/m418-2026-12-04]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { DISH_UI } from '../src/app/shimmer/open/ather/spirit-dishes'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m418-2026-12-04')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const BOND = 51
const P = { x: -130, z: 102.5 }, KEEP = { x: P.x - 1.5, z: P.z + 2.5 }
const PLANTER = { id: 'vx-m418', item: 'spirit_planter', x: P.x, z: P.z, q: 0, placedAt: 1 }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, 'owner cookie took'); process.exit(1) }
  await p.evaluateOnNewDocument((at: number, planter: unknown, bond: number) => {
    if (sessionStorage.getItem('m418')) return; sessionStorage.setItem('m418', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [planter] }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: { 'vx-m418': { seed: 'mana_seed_fox', at, bloomed: true, bond, bondDay: 1, bondToday: 3 } }, met: [] }))
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['vx-m418']))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['vx-m418']))
  }, Date.now() - BLOOM_MS - 60000, PLANTER, BOND)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500)
  try { await dismissStartCard(p) } catch { /* best effort */ }
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
  for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => !!(window as any).__spiritModel?.trots?.fox)) break }
  let opened = false
  for (let k = 0; k < 10 && !opened; k++) {
    await sleep(3000)
    const t = await p.evaluate(() => { const q = (window as any).__spiritModel?.trots?.fox; return q ? { x: q.x, z: q.z, y: q.y, h: q.h } : null }) as { x: number; z: number; y: number; h: number } | null
    if (!t) continue
    await aimAt(p, t.x, t.z, t.y - (await p.evaluate((x, z) => (window as any).__ather.ground(x, z), t.x, t.z) as number) + t.h * 0.5, 4)
    await p.keyboard.press('e'); await sleep(900)
    if (await p.evaluate(() => document.querySelectorAll('[data-talk-option]').length)) {
      opened = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-talk-option]')].find(x => (x.textContent ?? '').replace('›', '').trim().startsWith('Open')) as HTMLButtonElement | undefined; b?.click(); return !!b })
      await sleep(2000)
    } else { await p.keyboard.press('Escape'); await sleep(400) }
  }
  ok(opened, 'her info panel opened (E -> Open)')
  const m = await p.evaluate(() => {
    const pn = document.querySelector<HTMLElement>('[data-panel="spirit"]'); if (!pn) return null
    const bd = pn.querySelector<HTMLElement>('[data-bond]'), meter = pn.querySelector<HTMLElement>('[data-bond-meter]'), fill = pn.querySelector<HTMLElement>('[data-bond-fill]')
    return { bond: Number(bd?.getAttribute('data-bond') ?? -1), tip: bd?.getAttribute('title') ?? '', label: pn.querySelector('[data-bond-label]')?.textContent ?? '',
      hint: pn.querySelector('[data-bond-hint]')?.textContent ?? '', text: bd?.textContent ?? '',
      meterW: meter?.getBoundingClientRect().width ?? 0, fillW: fill?.getBoundingClientRect().width ?? -1 }
  })
  console.log('meter', JSON.stringify(m))
  ok(!!m && m.bond === BOND, `the meter reads her stored bond (${m?.bond})`)
  ok(!!m && m.meterW > 100 && m.fillW >= 0 && Math.abs(m.fillW / m.meterW - BOND / 255) < 0.02, `the fill matches ${BOND}/255 = ${(BOND / 255 * 100).toFixed(0)}% (${m ? (m.fillW / Math.max(1, m.meterW) * 100).toFixed(1) : '-'}%)`)
  ok(m?.label === DISH_UI.bond && m?.hint === DISH_UI.bondHint && m?.tip === DISH_UI.bondTip, `label / hint / tip = lark 12-04c MAIN (${m?.label} | ${m?.hint} | ${m?.tip})`)
  ok(!!m && !/\d/.test(m.text), `no number on her face (${m?.text})`)
  try { await p.screenshot({ path: `${out}/a-panel-bond-51.png` }) } catch { /* slow frame */ }
  ok(errs.length === 0, `0 page errors (${errs.join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `M418 bond meter: ${fails} FAIL` : 'M418 bond meter: ALL PASS')
process.exit(fails ? 1 : 0)
