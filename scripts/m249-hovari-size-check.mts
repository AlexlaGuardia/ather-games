// ── BETA M249 s4 fix (2026-11-29, play-M249s4-fix): THE HOVARI DRAWN AT HER RE-RULED GROWN LENGTH ─────────────────────────────
// Canon re-ruled the Hovari ~0.53 m long (athernyx fa70790); the game now sizes her glb from GROWN (HOVARI_UNIT = GROWN length x
// 0.219 / 0.300: the glb's beak-to-tail is 0.300 m at 0.219 m a unit). SETUP (stated): one bloomed Hovari on a placed planter, in
// the party, owner + ?spirits=3d, 390x844. Asserts: 1. the live spirit model's look.h (the probe's rigs map) = HOVARI_UNIT, i.e. beak
// to tail ~0.53 m;  2. 0 page errors.
//   npx tsx scripts/m249-hovari-size-check.mts [--url http://localhost:3210]   (OWNER_KEY from env or .env; on the box)
import puppeteer from 'puppeteer-core'
import { existsSync, readFileSync } from 'fs'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { dismissStartCard } from './lib/start-card.mts'
import { capturePageErrors } from './lib/page-errors.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const P = { x: -130, z: 102.5 }, WANT_LEN = 0.53, GLB_LEN_PER_UNIT = 0.300 / 0.219
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} [390] ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; capturePageErrors(p, errs, '390')
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, 'owner cookie took'); process.exit(1) }
  await p.evaluateOnNewDocument((pieces: unknown[], pots: unknown) => {
    if (sessionStorage.getItem('m249h')) return; sessionStorage.setItem('m249h', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots, met: [] }))
    for (const k of ['ather.spiritFollow.v1', 'ather.spiritFed.v1']) localStorage.removeItem(k)
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['hv-check']))
  }, [{ id: 'hv-check', item: 'spirit_planter', x: P.x, z: P.z, q: 0, placedAt: 1 }], { 'hv-check': { seed: 'mana_seed_hummingbird', at: Date.now() - BLOOM_MS - 60000, bloomed: true } })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 })
  await dismissStartCard(p)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), P.x - 1.5, P.z + 2.5)
  let h: number | null = null
  for (let i = 0; i < 80 && h == null; i++) {
    await sleep(500)
    h = await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs as Map<string, { sp: string; h: number }> | undefined
      for (const v of r?.values() ?? []) if (v.sp === 'hummingbird') return v.h; return null })
  }
  const len = h != null ? h * GLB_LEN_PER_UNIT : NaN
  ok(h != null && Math.abs(len - WANT_LEN) < 0.01, `1 the live Hovari draws ${len.toFixed(3)} m beak to tail (look.h ${h?.toFixed(4)}; want ${WANT_LEN})`)
  await p.screenshot({ path: 'docs/looks/m249-sizes-2026-11-28/hovari-053-390.png' }).catch(() => {})
  ok(errs.length === 0, `2 0 page errors ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
