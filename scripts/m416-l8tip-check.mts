// M416 lark 12-05a A1 (signed 12-05, athernyx dde92a6): Story level 8 (Ather Rising) shows the re-signed tip word for word,
// and no retired Surge line (tap / Space / click) shows anywhere. Desktop 1280x800, a fresh player seeded at level 8.
//   npx tsx scripts/m416-l8tip-check.mts [--url https://ather.games]      tools/edesk-check.sh scripts/m416-l8tip-check.mts
import puppeteer from 'puppeteer-core'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const SIGNED = 'Chain matches to heat the meter. Full heat fires the Surge.' // manana.tip.l8, lark 12-05a MAIN
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
try {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { if (!localStorage.getItem('manana.quest.level')) localStorage.setItem('manana.quest.level', '7') })
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
  const story = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes('Story')); (b as HTMLButtonElement | undefined)?.click(); return !!b })
  chk('story opens', story); await sleep(1500)
  chk('trail: level 8 is the current pitstop', await p.evaluate(() => document.querySelector('[data-here]')?.getAttribute('data-pitstop')) === '7')
  await p.evaluate(() => (document.querySelector('[data-pitstop="7"]') as HTMLButtonElement)?.click()); await sleep(1800)
  const tip = await p.evaluate(() => document.querySelector('[data-level-tip]')?.textContent?.trim() ?? '')
  chk('L8 tip = the signed 12-05a line, word for word', tip === SIGNED, JSON.stringify(tip))
  const body = await p.evaluate(() => document.body.innerText)
  chk('no retired Surge line (tap / Space / click / fire it)', !/Tap to Surge|Press Space|Space Surge|Fire the Surge when it fills/i.test(body))
  chk('0 page errors', errs.length === 0, errs.join(' | '))
} finally { await br.close() }
console.log(`m416-l8tip: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
