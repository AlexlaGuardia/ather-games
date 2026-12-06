// ── M304 gem-icons + sauce-infusion-icons (desktop 1280x800): the bag shows each gem / condiment with its OWN drawn icon.
// SETUP (stated): a bag holding the 4 gems (old *_crystal save ids) + Fuli Powder, Aqual Sauce, Golden Glaze (golden_tonic),
// Storm Broth, Fiery Fuli Powder, Shard Salt + 1 Raw Mana Shard (the control: an existing icon). Opens the pack (I). Asserts per id:
//  1. its bag slot renders an <img> (not the 3-letter fallback); 2. src = /open/icons/<id with dashes>.svg; 3. the image LOADED
//  (naturalWidth > 0, not a broken/blank file); 4. no condiment shares a gem's or the shard's icon; 5. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m304-icons-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/icons-2026-11-30')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const IDS = ['water_crystal', 'earth_crystal', 'violet_crystal', 'storm_crystal', 'fuli_powder', 'aqual_sauce', 'golden_tonic', 'storm_broth', 'fiery_fuli_powder', 'shard_salt', 'raw_mana_shard']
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
  await p.evaluateOnNewDocument((ids: string[]) => {
    if (sessionStorage.getItem('m304')) return; sessionStorage.setItem('m304', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    ids.forEach((id, k) => { slots[k + 1] = { id, n: 3 } }); slots[0] = { id: 'waymark', n: 12 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  }, IDS)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
  await p.keyboard.press('KeyI'); await sleep(1500)
  const rows = await p.evaluate((ids: string[]) => ids.map((id, k) => {
    const b = document.querySelector(`[data-panel="pack-bag"] [data-slot="${k + 1}"]`) as HTMLElement | null
    const img = b?.querySelector('img') as HTMLImageElement | null
    return { id, title: b?.title ?? null, src: img ? new URL(img.src).pathname : null, w: img?.naturalWidth ?? 0, done: img?.complete ?? false }
  }), IDS)
  try { const el = await p.$('[data-panel="pack-bag"]'); await (el ?? p).screenshot({ path: `${out}/prod-bag-1280.png` }) } catch { /* slow frame */ }
  const gemSrc = new Set(rows.filter(r => r.id.endsWith('_crystal') || r.id === 'raw_mana_shard').map(r => r.src))
  for (const r of rows) {
    ok(!!r.src, `${r.id} slot shows an icon, not the fallback (${r.title})`)
    ok(r.src === `/open/icons/${r.id.replace(/_/g, '-')}.svg`, `${r.id} icon = its own file (${r.src})`)
    ok(r.done && r.w > 0, `${r.id} icon loaded (naturalWidth ${r.w})`)
    if (!r.id.endsWith('_crystal') && r.id !== 'raw_mana_shard') ok(!gemSrc.has(r.src), `${r.id} does not borrow a gem/shard icon`)
  }
  for (const [id, name] of [['water_crystal', 'Aqual'], ['earth_crystal', 'Dinloid'], ['violet_crystal', 'Fuli'], ['storm_crystal', 'Rhyloid']]) {
    const t = await p.evaluate(s => fetch(s, { cache: 'no-store' }).then(r => r.text()), `/open/icons/${id.replace(/_/g, '-')}.svg`)
    ok(t.includes(`${name} (the `), `${id} serves the redrawn ${name} gem, not the retired crystal`)
  }
  ok(errs.length === 0, `0 page errors ${errs.slice(0, 2).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
