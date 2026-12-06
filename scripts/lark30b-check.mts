// SIGNED batch 11-30b on prod (play-lark-wire-b): a FRESH keeper at 1280x800 seeds Grilled Rinn with Nightbead in hotbar slot 1;
// the bag (I) shows its signed blurb + FEED. RED before the wire: 'Grilled Rinn with Aqual Sauce and Nightbead.'
//   tools/edesk-check.sh scripts/lark30b-check.mts [--url https://ather.games] [--out /tmp/lark30b]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'
import { GRILLED_NIGHTBEAD_BLURB } from '../src/app/shimmer/open/ather/lines-30b'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/lark30b'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0; const errs: string[] = []
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 10000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  const load = async () => { await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(5000) }
  await load()
  await p.evaluate(k => { const inv = JSON.parse(localStorage.getItem(k) ?? 'null') ?? { v: 1, slots: Array(32).fill(null) }; inv.slots[0] = { id: 'grilled_rinn_dewdrop', n: 1 }; localStorage.setItem(k, JSON.stringify(inv)) }, INV_KEY)
  await load()
  await p.keyboard.press('Digit1'); await sleep(400); await p.keyboard.press('KeyI')
  const body = () => p.evaluate(() => document.body.innerText) as Promise<string>
  ok(await poll(async () => (await body()).includes(GRILLED_NIGHTBEAD_BLURB)), `D1 the bag shows the signed Nightbead dish line ("${GRILLED_NIGHTBEAD_BLURB}")`)
  await p.screenshot({ path: `${out}/a-nightbead-dish.jpg`, type: 'jpeg', quality: 80 })
  ok(errs.length === 0, `Z page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'PASS'); process.exit(fails ? 1 : 0)
