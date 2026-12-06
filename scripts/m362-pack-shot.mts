// ── M362 s1 (desktop 1280x800): reference shots of today's PACK panel (I = the Bag tab) for the UI art concept sheet.
// Fresh browser context (never Alex's save): a bag holding a spread of real item ids, opens the pack (I), shoots the full
// screen + the panel crop for the bag, then the journal / character / skills tabs. Not an assert-check: a shot tool.
//   OWNER_KEY=... npx tsx scripts/m362-pack-shot.mts [--url https://ather.games] [--out docs/looks/m362-pack-ui-2026-12-01/today]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m362-pack-ui-2026-12-01/today')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const IDS = ['raw_mana_shard', 'water_crystal', 'earth_crystal', 'violet_crystal', 'storm_crystal', 'fuli_powder', 'aqual_sauce', 'golden_tonic', 'storm_broth', 'shard_salt']
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let rc = 0
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  await p.evaluateOnNewDocument((ids: string[]) => {
    if (sessionStorage.getItem('m362')) return; sessionStorage.setItem('m362', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    ids.forEach((id, k) => { slots[k + 1] = { id, n: 1 + ((k * 7) % 9) } }); slots[0] = { id: 'waymark', n: 12 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  }, IDS)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
  await p.keyboard.press('KeyI'); await sleep(1500)
  const info: Record<string, unknown> = {}
  for (const [key, tab] of [['KeyI', 'bag'], ['KeyJ', 'journal'], ['KeyP', 'character'], ['KeyU', 'skills']] as const) {
    if (tab !== 'bag') { await p.keyboard.press('Escape'); await sleep(600); await p.keyboard.press(key); await sleep(1500) }
    const el = await p.$(`[data-panel="pack-${tab}"]`)
    if (!el) { console.log(`FAIL no pack-${tab} panel`); rc = 1; continue }
    await p.screenshot({ path: `${out}/screen-${tab}.png` })
    try { await el.screenshot({ path: `${out}/panel-${tab}.png` }) } catch { /* slow frame */ }
    info[tab] = await p.evaluate((t: string) => {
      const pan = document.querySelector(`[data-panel="pack-${t}"]`) as HTMLElement
      const r = pan.getBoundingClientRect()
      return { rect: [r.x, r.y, r.width, r.height].map(Math.round), text: pan.innerText.slice(0, 1500),
        slots: [...pan.querySelectorAll('[data-slot]')].map(s => (s as HTMLElement).title || '').slice(0, 40) }
    }, tab)
    console.log(`shot pack-${tab}`, JSON.stringify((info[tab] as any).rect))
  }
  writeFileSync(`${out}/panel-info.json`, JSON.stringify(info, null, 1))
} finally { await br.close() }
process.exit(rc)
