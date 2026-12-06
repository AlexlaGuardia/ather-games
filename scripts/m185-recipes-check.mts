// M185 s4: THE STONERY'S RECIPES ON THE NEW RESOURCES, WITH ICONS. On the live Ather page (1280x800, real E): a Stonery stands
// raised, the bag holds blankstone (a Stone node's pay) + raw mana shards (a seep's pay). Its bench's Refine tab lists the three
// parts (Cut into bricks / Mix stucco / Cut a pane), each tile showing a LOADED icon image (before s4: a 'Sto' / 'Cry' text chip),
// and the picked recipe names its new resource. SETUP stated, not played (focuses-check's rooms-in-localStorage rule).
//   npx tsx scripts/m185-recipes-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { STONE_REFINE } from '../src/app/shimmer/open/ather/furniture'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m185-recipes')
mkdirSync(out, { recursive: true })
const mason: Room = { id: 'stonemason-rc', kind: 'stonemason', x: -112, z: 100, q: 0, placedAt: 0, doneAt: 0, store: [] }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
try {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument((rooms: Room[]) => {
    if (sessionStorage.getItem('rc')) return; sessionStorage.setItem('rc', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    slots[8] = { id: 'blankstone', n: 6 }; slots[9] = { id: 'raw_mana_shard', n: 6 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms, chests: [], pieces: [] }))
  }, [mason])
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
  const at = benchOf(mason)
  await p.evaluate((a, b, c) => (window as any).__ather.tp(a, b, c), at.x, at.z - 1.2, 0); await sleep(1500)
  for (let i = 0; i < 2; i++) { try { await p.screenshot({ path: `${out}/_f.png` }) } catch { /* slow frame */ } }
  await aimAt(p, at.x, at.z, 0.6)
  await p.keyboard.press('e'); await sleep(1200)
  ok(await p.evaluate(() => !!document.querySelector('[data-panel="bench"]')), 'E at the Stonery bench opens its panel')
  await p.evaluate(() => (document.querySelector('[data-bench-tab="refine"]') as HTMLElement | null)?.click()); await sleep(800)
  const tiles = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-craft-tiles] [data-job]')].map(b => {
    const img = b.querySelector('img')
    return { job: b.dataset.job, name: b.title, src: img?.getAttribute('src') ?? null, loaded: !!img && img.complete && img.naturalWidth > 0, chip: !img ? b.innerText.split('\n')[0] : null }
  }))
  console.log(JSON.stringify(tiles))
  for (const j of STONE_REFINE) {
    const t = tiles.find(x => x.job === j.id)
    const want = `/open/icons/${j.out.id.replace(/_/g, '-')}.svg`
    ok(!!t && t.src === want && t.loaded, `refine '${j.label}': tile shows its drawn icon ${want} (got ${t ? (t.src ? `${t.src} loaded=${t.loaded}` : `chip '${t.chip}'`) : 'no tile'})`)
  }
  await p.screenshot({ path: `${out}/a-stonery-refine.png` })
  await p.evaluate(() => (document.querySelector('[data-job-pick="crystal-pane"]') as HTMLElement | null)?.click()); await sleep(500)
  const pane = await p.evaluate(() => (document.querySelector('[data-craft-detail="crystal-pane"]') as HTMLElement | null)?.innerText ?? '')
  ok(/Raw Mana Shard/.test(pane), `Crystal Pane takes a seep's Raw Mana Shard: '${pane.split('\n').slice(0, 2).join(' | ')}'`)
  await p.screenshot({ path: `${out}/b-pane-picked.png` })
  await p.evaluate(() => (document.querySelector('[data-job-pick="stone-brick"]') as HTMLElement | null)?.click()); await sleep(500)
  const brick = await p.evaluate(() => (document.querySelector('[data-craft-detail="stone-brick"]') as HTMLElement | null)?.innerText ?? '')
  ok(/Blankstone/.test(brick), `Stone Brick takes a stone node's Blankstone: '${brick.split('\n').slice(0, 2).join(' | ')}'`)
  ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(' / ')})`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
