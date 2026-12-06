// SIGNED batch 11-30a on prod (play-lark-wire, M312/M309): a FRESH keeper (no owner key) at 1280x800.
//   S1 Shard Salt in hotbar slot 1: the bag (I) shows its signed line   S2 Fuli Powder in slot 2 (key 2): its signed line, never 'Deep purple'
//   Q1 Options > Video: the Quality row reads the signed sub-line (Auto: '(now <tier>)'), labels Quality / Auto / Low / High   Z 0 page errors
// RED before a01881aa ships: the bag shows 'Ground from a Raw Mana Shard...' and the sub-line 'High draws more trees up close and grass.'
//   tools/edesk-check.sh scripts/lark30a-check.mts [--url https://ather.games] [--out /tmp/lark30a]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { INV_KEY } from '../src/app/shimmer/open/shared/inventory'
import { SHARD_SALT_BLURB, FULI_POWDER_BLURB, qualitySubLine } from '../src/app/shimmer/open/ather/lines-30a'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/lark30a'); mkdirSync(out, { recursive: true })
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
  await load()   // the game writes its own starter bag first: seed after it, then reload
  await p.evaluate(k => { const inv = JSON.parse(localStorage.getItem(k) ?? 'null') ?? { v: 1, slots: Array(32).fill(null) }; inv.slots[0] = { id: 'shard_salt', n: 2 }; inv.slots[1] = { id: 'fuli_powder', n: 1 }; localStorage.setItem(k, JSON.stringify(inv)) }, INV_KEY)
  await load()
  const body = () => p.evaluate(() => document.body.innerText) as Promise<string>
  await p.keyboard.press('Digit1'); await sleep(400); await p.keyboard.press('KeyI')
  ok(await poll(async () => (await body()).includes(SHARD_SALT_BLURB)), `S1 the bag shows Shard Salt's signed line ("${SHARD_SALT_BLURB}")`)
  await p.screenshot({ path: `${out}/a-shard-salt.jpg`, type: 'jpeg', quality: 80 })
  await p.keyboard.press('KeyI'); await sleep(500); await p.keyboard.press('Digit2'); await sleep(400); await p.keyboard.press('KeyI')
  ok(await poll(async () => (await body()).includes(FULI_POWDER_BLURB)), `S2 the bag shows Fuli Powder's signed line`)
  ok(!(await body()).includes('Deep purple'), 'S2 no purple placeholder')
  await p.keyboard.press('KeyI'); await sleep(500)
  await p.keyboard.press('KeyO'); await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="options"]')), 8000)
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="options"] button')].find(x => /^\s*Video\s*$/.test(x.textContent ?? '')) as HTMLElement | undefined; b?.click() })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-setting="quality"]')), 8000), 'Q0 Options > Video shows the Quality row')
  const q = await p.evaluate(() => { const r = document.querySelector('[data-setting="quality"]') as HTMLElement | null; return r ? { text: r.querySelector('span')?.innerText ?? '', tier: r.dataset.qualityTier ?? '', btn: [...r.querySelectorAll('[data-quality]')].map(b => b.textContent) } : null })
  const tierLabel = q ? ({ auto: 'Auto', low: 'Low', high: 'High' } as Record<string, string>)[q.tier] : ''
  console.log('  quality row:', JSON.stringify(q))
  ok(!!q && q.text.replace(/\s+/g, ' ').includes(qualitySubLine(tierLabel)), `Q1 the signed sub-line ("${qualitySubLine(tierLabel)}")`)
  ok(!!q && /^Quality/.test(q.text) && q.btn.join() === 'Auto,Low,High', `Q2 labels kept (${q?.btn.join()})`)
  await p.screenshot({ path: `${out}/b-quality.jpg`, type: 'jpeg', quality: 80 })
  ok(errs.length === 0, `Z page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'PASS'); process.exit(fails ? 1 : 0)
