// ── BETA M286 s1: BLOB SHADOWS, SEEN (shared/blob-shadows-view.tsx) ────────────────────────────────────────────────────────
// A fresh keeper (never Alex's save: a new browser context): the tutorial done, 3 bloomed spirits on Spirit Beds all FOLLOWING,
// a Mana'mal out (Gemdigger), two Moglin recruits idle by the planning table. Third person (?tune=1 + V, the test view).
//   1. garden: discs drawn under the keeper, the spirits, the Mana'mal and a Moglin (window.__blob.kinds, written by the mesh)
//   2. --owner: the Backquote gauge with the discs on and off (window.__blob.off, the same scene): the pass costs ONE draw call
//   3. --wilds 1 (EliteDesk only; the box browser never loads the Wilds): the same at Greg's waymark (keeper + trio)
//   4. --glade 1: the same in the Glade (keeper + Greg / folk)
//   5. 0 page errors. Shots: <zone>-on / <zone>-off per zone (the look call: darkness / size).
//   npx tsx scripts/m286-blob-check.mts [--url https://ather.games] [--owner] [--wilds 0|1] [--glade 0|1] [--gl swiftshader|d3d12] [--vw 390] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { MANAMAL_PUBLIC } from '../src/app/shimmer/open/shared/manamal-models'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286-blob'), OWNER = process.argv.includes('--owner')
const wilds = flag('--wilds', '0') === '1', glade = flag('--glade', '1') === '1', gl = flag('--gl', 'swiftshader'), VW = Number(flag('--vw', '1280'))
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
if (OWNER && !KEY) { console.log('FAIL --owner needs OWNER_KEY'); process.exit(1) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const now = Date.now(), at0 = now - 20 * 86400000
const BEDS = ['pa', 'pb', 'pc'].map((id, k) => ({ id, item: 'spirit_planter', x: -146, z: 90 + k * 3, q: 0, placedAt: 1 }))
const POTS = {
  pa: { seed: 'mana_seed_fox', at: at0, v: 2, tends: [], bloomed: true },
  pb: { seed: 'mana_seed_fox', at: at0 + 1, v: 2, tends: [], bloomed: true },
  pc: { seed: 'mana_seed_axolotl', at: at0 + 2, v: 2, tends: [], bloomed: true },
}
const mog = (id: string, name: string, profession: string) => ({ id, name, home: 'glade', homeName: 'the Glade', grades: { craft: 2, yield: 2, trade: 2 }, dream: 'to see the sea', profession, recruitedAt: now - 7_200_000 })
const VILLAGE = { v: 1, moglins: [mog('idle-a', 'Ash', 'carpenter'), mog('idle-b', 'Birch', 'cook')], lastTick: now }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
type Blob = { n: number; kinds: Record<string, number>; anchors: number; off: boolean }
try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport(VW === 0 ? { width: 1280, height: 800 } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: { pieces: unknown[]; pots: unknown; tut: unknown; village: unknown }) => {
    if (sessionStorage.getItem('m286')) return; sessionStorage.setItem('m286', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: s.pieces, walls: {} }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: s.pots, met: [] }))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['pa', 'pb', 'pc']))
    localStorage.setItem('open.companion.v1', JSON.stringify({ active: 'gemdigger', met: ['gemdigger'], sentHome: false }))
    localStorage.setItem('open.village.v1', JSON.stringify(s.village))
  }, { pieces: BEDS, pots: POTS, tut: TUT, village: VILLAGE })
  if (OWNER) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const blob = () => p.evaluate(() => JSON.parse(JSON.stringify((window as any).__blob ?? null))) as Promise<Blob | null>
  const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
  const readG = async (n: number) => { const s: { fps: number; calls: number; tris: number }[] = []; for (let t = 0; t < n; t++) { await sleep(1000); const g = await gauge(); if (g?.calls) s.push(g) } return { fps: med(s.map(x => x.fps)), calls: med(s.map(x => x.calls)), tris: med(s.map(x => x.tris)) } }
  const setOff = (off: boolean) => p.evaluate((o: boolean) => { const b = (window as any).__blob; if (b) b.off = o }, off)
  async function zone(label: string, want: string[], v = true) {
    await dismissStartCard(p, 30000).catch(() => false)
    if (v) { await p.keyboard.press('KeyV'); await sleep(1500) }   // the third-person test view (?tune=1); it stays on across a travel
    const seen = await until(async () => { const b = await blob(); return !!b && want.every(k => (b.kinds[k] ?? 0) > 0) }, 60000)
    const b = await blob()
    ok(seen, `${label}: discs under ${want.join(' + ')} (n ${b?.n}, kinds ${JSON.stringify(b?.kinds)}, anchors ${b?.anchors})`)
    await p.screenshot({ path: `${out}/${label}-on.png` })
    if (OWNER) {
      await p.keyboard.press('Backquote')
      ok(await until(async () => ((await gauge())?.calls ?? 0) > 0, 30000), `${label}: gauge on`)
      await sleep(3000)
      // on / off / on: the same scene, so the difference is the blob pass alone
      const on1 = await readG(6); await setOff(true); await sleep(1500); const off = await readG(6); await setOff(false); await sleep(1500); const on2 = await readG(6)
      const on = { calls: Math.round((on1.calls + on2.calls) / 2), tris: Math.round((on1.tris + on2.tris) / 2), fps: (on1.fps + on2.fps) / 2 }
      console.log(`  READING ${label} ${VW}: on calls ${on1.calls}/${on2.calls} tris ${on1.tris}/${on2.tris} fps ${on.fps.toFixed(1)} · off calls ${off.calls} tris ${off.tris} fps ${off.fps.toFixed(1)}  [${gl}]`)
      // the view drifts (a follower walks into frame: 11-29 garden on 53 / off 52 / on 59, tris 112k -> 140k), so the cost is read
      // against the ADJACENT on sample that saw the same scene (tris within 2 per disc + 200), never the average of both
      const same = [on1, on2].filter(o => Math.abs(o.tris - off.tris) <= 200)
      ok(same.length > 0 && same.every(o => o.calls - off.calls === 1), `${label}: the blob pass costs ONE draw call (same-scene on ${same.map(o => o.calls).join('/')} - off ${off.calls})`)
      await p.keyboard.press('Backquote'); await sleep(800)
    }
    await setOff(true); await sleep(1200); await p.screenshot({ path: `${out}/${label}-off.png` }); await setOff(false); await sleep(800)
  }
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&home=1&tune=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
  ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), 'on the keeper\'s own plot')
  await sleep(4000)
  // M273/M274 (11-30 sweep): a Mana'mal's disc hangs off its MODEL (manamal-model.tsx BlobAnchor); while MANAMAL_PUBLIC is false a
  // non-owner sees the glow wisp, which has no feet to shade. So the Mana'mal disc is asserted where the model is drawn (--owner, or
  // once the models go public: this reads the flag, so the assert comes back for everyone the day it flips).
  await zone('garden', ['keeper', 'spirit', ...(OWNER || MANAMAL_PUBLIC ? ['manamal'] : []), 'moglin'])
  if (glade) {
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 120000), 'in the Glade')
    await sleep(8000)
    await zone('glade', ['keeper', 'folk'], false)
  }
  if (wilds) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&tune=1`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
    await sleep(8000)
    await zone('wilds', ['keeper', 'spirit'])   // no Mana'mal follows in the Ather page (CompanionFollower is not mounted; the garden's is the fav on the Green)
  }
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m286-blob-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
