// ── BETA M116 (Alex 11-30 "the player selects the eyes and mouth"): no default face set; the creator picks eyes AND mouth ──
// On the real page at 1280 x 800 DESKTOP (box browser; garden only, no Wilds: a fresh keeper is born on the plot):
//   1. a fresh keeper's creator shows an Eyes row (OPT.eyes) and a Mouth row (OPT.mouth); no Head / Face row
//   2. an Eyes pick and a Mouth pick each land (aria-pressed) and change the preview (canvas pixels move)
//   3. Looks good saves eyes + mouth on the Classic head (head 0, face 0); a reload keeps them; the in-game keeper is drawn
//      from that save (shot), and Change look reopens on the same eyes + mouth
//   4. 0 page errors. Shots: docs/looks/m116-2026-12-01/
// M548 (Alex 12-11 keeper faces redo): the rows carry the M116 sheet's faces: Eyes = Soft almond / Keen / Calm / Strong,
//   Mouth = Neutral line / Slight smile / Soft full lips / Smirk / Closed calm (asserted by label, hardcoded here, so a build
//   still on the old 8 eyes / 6 mouths FAILS step 1).
//   npx tsx scripts/m116-face-pick-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { createHash } from 'crypto'
import { LOOK_KEY, OPT } from '../src/app/shimmer/open/shared/keeper-look'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), DIR = 'docs/looks/m548-s1-2026-12-11'
mkdirSync(DIR, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const EYES = 3, MOUTH = 3   // Strong eyes, Smirk: both differ from the default (0, 0)
const WANT_EYES = ['Soft almond', 'Keen', 'Calm', 'Strong'], WANT_MOUTH = ['Neutral line', 'Slight smile', 'Soft full lips', 'Smirk', 'Closed calm']
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const creatorUp = (p: Page) => p.evaluate(() => !!document.querySelector('[data-panel="keeper-creator"]'))
const saved = (p: Page) => p.evaluate((k: string) => JSON.parse(localStorage.getItem(k) ?? 'null'), LOOK_KEY) as Promise<Record<string, number> | null>
const chips = (p: Page, row: string) => p.evaluate((r: string) => [...document.querySelectorAll<HTMLElement>(`[data-creator-row="${r}"] > div > [data-opt]`)].map(e => (e.innerText || e.getAttribute('aria-label') || '').trim()), row)
const pick = (p: Page, row: string, i: number) => p.evaluate((r: string, n: number) => { const b = document.querySelector<HTMLElement>(`[data-creator-row="${r}"] > div > [data-opt="${n}"]`); b?.click(); return !!b }, row, i)
const pressed = (p: Page, row: string) => p.evaluate((r: string) => Number(document.querySelector(`[data-creator-row="${r}"] > div > [aria-pressed="true"]`)?.getAttribute('data-opt') ?? -1), row)
const shot = async (p: Page) => { const el = await p.$('[data-panel="keeper-creator"] canvas'); return el ? createHash('md5').update(await el.screenshot() as Buffer).digest('hex') : '' }

const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
await sleep(6000)
ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]'))), '1. the birth gate shows')
const box = await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } } return null })
ok(!!box, '1. tapped BE BORN'); if (box) await p.mouse.click(box.x, box.y)
ok(await poll(() => creatorUp(p), 30000), '1. the creator shows')
await sleep(2500)

// ── 1: the rows ──
const eyes = await chips(p, 'eyes'), mouth = await chips(p, 'mouth')
ok(JSON.stringify(eyes) === JSON.stringify(WANT_EYES) && OPT.eyes.length === 4, `1. Eyes row: ${eyes.length} choices (${eyes.join(' / ')})`)
ok(JSON.stringify(mouth) === JSON.stringify(WANT_MOUTH) && OPT.mouth.length === 5, `1. Mouth row: ${mouth.length} choices (${mouth.join(' / ')})`)
const text = await p.evaluate(() => (document.querySelector('[data-panel="keeper-creator"]') as HTMLElement).innerText)
ok(!/\b(head|face)\b/i.test(text), '1. no Head / Face (default face set) row in the creator')
await p.screenshot({ path: `${DIR}/a-creator-default.png` })

// ── 2: pick eyes + mouth ──
for (const [row, i] of [['eyes', EYES], ['mouth', MOUTH]] as const) {
  const before = await shot(p)
  ok(await pick(p, row, i), `2. ${row}: picked option ${i}`)
  await sleep(1500)
  const after = await shot(p)
  ok((await pressed(p, row)) === i && !!after && before !== after, `2. ${row}: the pick lands and the keeper changes (${before.slice(0, 6)} -> ${after.slice(0, 6)})`)
}
await p.screenshot({ path: `${DIR}/b-creator-picked.png` })
const cv = await p.$('[data-panel="keeper-creator"] canvas'); if (cv) await cv.screenshot({ path: `${DIR}/c-preview-picked.png` })

// ── 3: save, reload, in game, reopen ──
await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).then(() => passBirthKit(p, 0))
ok(await poll(async () => !(await creatorUp(p)), 15000), '3. Looks good closes the creator')
const s1 = await saved(p)
ok(!!s1 && s1.eyes === EYES && s1.mouth === MOUTH && s1.head === 0 && s1.face === 0, `3. saved: eyes ${s1?.eyes}, mouth ${s1?.mouth}, head ${s1?.head}, face ${s1?.face}`)
await p.reload({ waitUntil: 'load', timeout: 240000 }); await sleep(8000)
await dismissStartCard(p).catch(() => false)
const s2 = await saved(p)
ok(!(await creatorUp(p)) && !!s2 && s2.eyes === EYES && s2.mouth === MOUTH, `3. after a reload the pick is kept (eyes ${s2?.eyes}, mouth ${s2?.mouth})`)
await sleep(3000); await p.screenshot({ path: `${DIR}/d-in-game-after-reload.png` })
await p.keyboard.press('KeyP')
await poll(() => p.evaluate(() => !!document.querySelector('[data-change-look]')), 20000)
await p.evaluate(() => (document.querySelector('[data-change-look]') as HTMLElement | null)?.click())
ok(await poll(() => creatorUp(p), 10000), '3. Change look opens the creator')
await sleep(2500)
ok((await pressed(p, 'eyes')) === EYES && (await pressed(p, 'mouth')) === MOUTH, '3. ...on the saved eyes + mouth')
await p.screenshot({ path: `${DIR}/e-change-look-after-reload.png` })

ok(errs.length === 0, `4. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
