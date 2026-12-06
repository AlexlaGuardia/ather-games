// BETA M402 (12-05): the FRONT DOOR remembers ?spine. ather.games/?spine=1 sets the device spine flag on load (the key the game's
// spineFlagOn reads), so any way off the root (a nav jump, a typed game URL, the back button) keeps the spine on, not only Play.
// ?spine=0 on the root is KEPT as an explicit off (M457: '0' is stored, not cleared; rememberSpineFlag decides); a bare root leaves it alone; ?spinejump alone is never remembered. Desktop 1280x800, root page only.
//   npx tsx scripts/m402-spine-flag-root-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { SPINE_FLAG_KEY, rememberSpineFlag } from '../src/app/_components/spine-carry'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const KEY = SPINE_FLAG_KEY
// what the front door stores for ?spine=0, read from the game's own rememberSpineFlag (M457: '0', an explicit off), not a literal
const OFF = (() => { const m = new Map<string, string>(); rememberSpineFlag('?spine=0', { setItem: (k, v) => { m.set(k, v) }, removeItem: (k) => { m.delete(k) } }); return m.get(KEY) ?? null })()
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
try {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  const at = async (q: string) => { await p.goto(`${url}/${q}`, { waitUntil: 'load', timeout: 120000 }); await sleep(2500); return p.evaluate((k) => localStorage.getItem(k), KEY) }
  chk('bare root: no flag', (await at('')) === null)
  chk('root ?spinejump=6 alone: not remembered', (await at('?spinejump=6')) === null)
  chk('root ?spine=1: the device flag is set', (await at('?spine=1')) === '1')
  chk('then a bare root: the flag stays', (await at('')) === '1')
  chk(`root ?spine=0: the flag is the kept explicit off (${OFF})`, OFF === '0' && (await at('?spine=0')) === OFF)
  chk('then a bare root: the off stays', (await at('')) === OFF)
  chk('0 page errors', errs.length === 0, errs.join(' | '))
} finally { await br.close() }
console.log(`m402-spine-flag-root: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
