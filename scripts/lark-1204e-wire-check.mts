// lark 12-04d/e SIGNED wiring, prod spot-check at 1280x800 (box, OWNER for the timeline leg):
//   (1) Mana'nana Story L1: the score meter is named 'Score', the goal says 'Score needed N', the L1 tip is the signed line
//   (2) Options › Dev › Spine timeline: act 5 reads 'Climb Brightstead' + "Greg's ask, the towers, the champion" (12-04e A5)
// The Courser keys hint (12-04e A3) is proven by scripts/m422-keys-check.mts leg (E) (non-owner, EliteDesk).
// Run: OWNER_KEY=... npx tsx scripts/lark-1204e-wire-check.mts [--url https://ather.games] [--out docs/looks/lark-1204e-2026-12-05]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/lark-1204e-2026-12-05'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String((e as Error).message ?? e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // ── (1) Mana'nana ──
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes('Story')); (b as HTMLButtonElement | undefined)?.click() }); await sleep(1300)
  await p.evaluate(() => (document.querySelector('[data-pitstop="0"]') as HTMLButtonElement)?.click()); await sleep(2000)
  const m = await p.evaluate(() => ({ meter: document.querySelector('[data-score-meter]')?.getAttribute('aria-label') ?? '', needed: (document.querySelector('[data-score-needed]') as HTMLElement | null)?.innerText ?? '', tip: (document.querySelector('[data-level-tip]') as HTMLElement | null)?.innerText ?? '' }))
  ok(/^Score \d/.test(m.meter), `manana.meter.name: the meter reads 'Score' (${m.meter})`)
  ok(/^Score needed [\d,]+/.test(m.needed.trim()), `manana.goal.scoreNeeded (${m.needed.trim()})`)
  ok(m.tip.trim() === 'Match Water orbs to fill the goal.', `manana.tip.l1 (${m.tip.trim()})`)
  await p.screenshot({ path: `${out}/a-manana-l1.png` })
  // ── (2) the spine timeline, owner ──
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 })
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 60000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  await sleep(1500); await dismissStartCard(p).catch(() => {}); await sleep(3000)
  await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock() })
  for (let i = 0; i < 4 && !(await p.$('[data-panel="options"]')); i++) { await p.keyboard.press('KeyO'); await sleep(900) }
  await p.evaluate(() => { for (const b of document.querySelectorAll<HTMLElement>('[data-panel="options"] button')) if ((b.textContent ?? '').trim() === 'Dev') { b.click(); break } })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-owner-tool="spine-timeline"]')), 15000), 'Options › Dev shows the spine timeline')
  const a5 = await p.evaluate(() => (document.querySelector('[data-spine-act="5"]') as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? '')
  ok(a5.includes('Climb Brightstead'), `spine.act.5.title 'Climb Brightstead' (${a5})`)
  ok(a5.includes("Greg's ask, the towers, the champion"), 'spine.act.5.beats says towers')
  ok(!/Brightstead tower/.test(await p.evaluate(() => document.body.innerText)), "the old 'Brightstead tower' label is gone")
  await p.evaluate(() => document.querySelector('[data-spine-act="5"]')?.scrollIntoView({ block: 'center' })); await sleep(400)
  await p.screenshot({ path: `${out}/b-timeline-act5.png` })
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
