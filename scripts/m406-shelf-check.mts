// ── M406 the vessel shelf on prod: the Passage vessel counter offers only the 17 live tacticals ──────────────
// A Star-born keeper walks to the counter (vessel-check.mts flow), E opens it; the shelf's bracelets must be exactly the
// 17 live one-letter words, none shelved (Static Burst / Flame Infusion were on it before M406).
//   npx tsx scripts/m406-shelf-check.mts [--url https://ather.games] [--out docs/looks/m406-2026-12-03]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = flag('--out', 'docs/looks/m406-2026-12-03'), url = flag('--url', 'https://ather.games')
mkdirSync(out, { recursive: true })
const LIVE = ['quickform', 'threshold', 'firewall', 'mend', 'waymark', 'forked-bolt', 'squall', 'gale-cutter', 'enlighten',
  'stonewall', 'keenshard', 'meltbore', 'shackle', 'ice-dart', 'pressure-lance', 'hush', 'tidal-arms']
const b = await puppeteer.launch({ protocolTimeout: 180000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ` :: ${x}` : ''}`) }
try {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e)))
  await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'domcontentloaded', timeout: 180000 })
  await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('open.loadout.v1'); localStorage.removeItem('open.settings.v1') })
  await p.reload({ waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction('!!window.__drive && !!window.__range', { timeout: 180000 })
  await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500); await p.keyboard.press('KeyE'); await sleep(2500)
  const counter = await p.evaluate(() => { const c = (window as any).__vesselCounter; return c ? c() : null }) as any
  chk('1 the vessel counter is found', !!counter)
  if (counter) {
    await p.evaluate(`window.__drive.footTp(${counter.x + 1.4}, ${counter.z}, ${Math.atan2(1.4, 0)}, -0.2)`); await sleep(2500)
    for (let t = Date.now(); Date.now() - t < 20000 && !(await p.evaluate(() => /E at the counter/i.test(document.body.innerText))); ) await sleep(400)
    await p.keyboard.press('KeyE')
    for (let t = Date.now(); Date.now() - t < 10000 && !(await p.$('[data-panel="vessel-shop"]')); ) await sleep(300)
  }
  chk('2 the counter panel opens', !!(await p.$('[data-panel="vessel-shop"]')))
  const keys = await p.evaluate(() => [...document.querySelectorAll('[data-shelf]')].map(e => e.getAttribute('data-shelf') ?? '')) as string[]
  const words = keys.filter(k => k.startsWith('b-')).map(k => k.slice(2)).sort()
  chk('3 ★ the bracelets on the shelf are exactly the 17 live tacticals', words.join() === [...LIVE].sort().join(), words.join())
  chk('4 ★ no shelved word (Static Burst, Flame Infusion) is offered', !words.includes('static-burst') && !words.includes('flame-infusion'))
  chk('5 the blank glove is still there (no ultimate word is sold)', keys.includes('g-blank'))
  await p.screenshot({ path: `${out}/a-vessel-counter-1280.png` })
  chk('6 no page errors', errs.length === 0, errs.slice(0, 2).join(' | '))
} finally { await b.close() }
console.log(`m406-shelf-check: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
