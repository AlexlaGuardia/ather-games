// ── BETA M300: CHARACTER CREATION CLEANUP (Alex 11-29 "our char creation has gotten a bit messy and id like to nail it down") ──
// On the real page, phone 390 x 844 (box browser; no Wilds: a fresh keeper is born on the plot):
//   1. a fresh keeper's creator shows EXACTLY Size, Gender, Hair, Eyes, Mouth, Scarf, Belt (+ colours), in that order; no Head
//   2. each row's pick changes the preview (the canvas pixels move) and lands (aria-pressed)
//   3. Looks good saves the picks; a reload keeps them; Change look opens on them
//   4. an EXISTING keeper with old options (cartoon head, face set, brows, ears, torso C) loads, opens the creator, and Looks
//      good without a pick keeps every old field (looks the same)
//   5. the body bench (owner) lists the same rows in the same order (+ colours); no try-on head / face / torso pickers
//   6. 0 page errors. Shots: docs/looks/m300-2026-11-29/
//   OWNER_KEY=... npx tsx scripts/m300-creator-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { createHash } from 'crypto'
import { CREATOR_ROWS, LOOK_KEY } from '../src/app/shimmer/open/shared/keeper-look'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), KEY = process.env.OWNER_KEY, DIR = 'docs/looks/m300-2026-11-29'
mkdirSync(DIR, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const WANT = ['size', 'gender', 'hair', 'eyes', 'mouth', 'scarf', 'belt']
const LABELS = ['Size', 'Gender', 'Hair', 'Eyes', 'Mouth', 'Scarf', 'Belt']
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
async function fresh(): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  return p
}
const creatorUp = (p: Page) => p.evaluate(() => !!document.querySelector('[data-panel="keeper-creator"]'))
const saved = (p: Page) => p.evaluate((k: string) => JSON.parse(localStorage.getItem(k) ?? 'null'), LOOK_KEY) as Promise<Record<string, number> | null>
// a row's own chips (not its colour swatches, which sit in a nested [data-creator-colour])
const pick = (p: Page, row: string, i: number) => p.evaluate((r: string, n: number) => { const b = document.querySelector<HTMLElement>(`[data-creator-row="${r}"] > div > [data-opt="${n}"]`); b?.click(); return !!b }, row, i)
const pressed = (p: Page, row: string) => p.evaluate((r: string) => Number(document.querySelector(`[data-creator-row="${r}"] > div > [aria-pressed="true"]`)?.getAttribute('data-opt') ?? -1), row)
const shot = async (p: Page) => { const el = await p.$('[data-panel="keeper-creator"] canvas'); return el ? createHash('md5').update(await el.screenshot() as Buffer).digest('hex') : '' }
const born = async (p: Page, tag: string) => {
  await sleep(6000)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]'))), `${tag}: the birth gate shows`)
  const box = await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } } return null })
  ok(!!box, `${tag}: tapped BE BORN`); if (box) await p.mouse.click(box.x, box.y)
  ok(await poll(() => creatorUp(p), 30000), `${tag}: the creator shows after the born moment`)
}

// ── 1 + 2: a fresh keeper ──
const p = await fresh()
await born(p, '1')
await dismissStartCard(p).catch(() => false)
const rows = await p.evaluate(() => [...document.querySelectorAll('[data-creator-row]')].map(e => e.getAttribute('data-creator-row')))
ok(JSON.stringify(rows) === JSON.stringify(WANT), `1. rows are exactly ${WANT.join(', ')} (${rows.join(', ')})`)
ok(JSON.stringify(CREATOR_ROWS.map(r => r.id)) === JSON.stringify(rows), '1. ...and they are the shipped CREATOR_ROWS')
const labels = await p.evaluate(() => [...document.querySelectorAll('[data-creator-row]')].map(e => (e.firstElementChild as HTMLElement).innerText.trim()))
ok(JSON.stringify(labels.map(l => l.toLowerCase())) === JSON.stringify(LABELS.map(l => l.toLowerCase())), `1. labels ${labels.join(', ')}`)
const scarfNames = await p.evaluate(() => [...document.querySelectorAll('[data-creator-row="scarf"] > div:not([data-creator-colour]) > [data-opt]')].map(e => (e.textContent ?? '').trim()))
ok(JSON.stringify(scarfNames) === JSON.stringify(['Right Flap', 'Long Tail', 'Front Point', 'Round Knot', 'Half Tail', 'Twin Tails']), `1. scarf names (${scarfNames.join(' / ')})`)
const colours = await p.evaluate(() => [...document.querySelectorAll('[data-creator-colour]')].map(e => e.getAttribute('data-creator-colour')))
ok(JSON.stringify(colours) === JSON.stringify(['hair', 'scarf', 'skin', 'topColor', 'accent']), `1. colours stay: hair + scarf on their rows, then skin, body, hands and feet (${colours})`)
const text = await p.evaluate(() => (document.querySelector('[data-panel="keeper-creator"]') as HTMLElement).innerText)
ok(!/\b(head|face|brows|ears|torso|frame)\b/i.test(text), `1. no Head / Face / Brows / Ears / Torso / Frame words in the creator`)
await sleep(1500)
await p.screenshot({ path: `${DIR}/a-creator-390.png` })
// each row: a non-default pick moves the preview + lands
const picks: Record<string, number> = { size: 2, gender: 1, hair: 5, eyes: 3, mouth: 4, scarf: 3, belt: 2 }
for (const r of WANT) {
  const before = await shot(p)
  ok(await pick(p, r, picks[r]), `2. ${r}: picked option ${picks[r]}`)
  await sleep(900)
  const after = await shot(p)
  ok((await pressed(p, r)) === picks[r] && before !== after && !!after, `2. ${r}: the pick lands and the keeper changes (${before.slice(0, 6)} -> ${after.slice(0, 6)})`)
}
// M300 s2: scarves universal: with Gender Female picked, the Scarf row still offers the SAME six (one list)
const scarfFem = await p.evaluate(() => [...document.querySelectorAll('[data-creator-row="scarf"] > div:not([data-creator-colour]) > [data-opt]')].map(e => (e.textContent ?? '').trim()))
ok((await pressed(p, 'gender')) === 1 && JSON.stringify(scarfFem) === JSON.stringify(scarfNames), `2. scarves universal: Female sees the same six scarves (${scarfFem.join(' / ')})`)
const cBefore = await shot(p)
await p.evaluate(() => (document.querySelector('[data-creator-colour="skin"] [data-opt="4"]') as HTMLElement | null)?.click()); await sleep(900)
ok(cBefore !== await shot(p), '2. a colour (skin) still changes the keeper')
await p.evaluate(() => { const el = document.querySelector('[data-creator-row="belt"]'); el?.scrollIntoView({ block: 'center' }) }); await sleep(600)
await p.screenshot({ path: `${DIR}/b-creator-picked-390.png` })
const fit = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth <= innerWidth + 1, done: (() => { const d = document.querySelector('[data-creator-done]')?.closest('button')?.getBoundingClientRect(); return !!d && d.bottom <= innerHeight + 1 })() }))
ok(fit.wide && fit.done, `1. phone 390: no sideways scroll, Looks good on screen (${JSON.stringify(fit)})`)
await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).then(() => passBirthKit(p, 0))
ok(await poll(async () => !(await creatorUp(p)), 15000), '3. Looks good closes the creator')
const s1 = await saved(p)
ok(!!s1 && s1.frame === 2 && s1.torso === 1 && s1.hairStyle === 5 && s1.eyes === 3 && s1.mouth === 4 && s1.scarfStyle === 3 && s1.belt === 2 && s1.skin === 4 && s1.head === 0, `3. saved per keeper (${JSON.stringify(s1)})`)

// ── 3: reload keeps it; Change look opens on it ──
await p.reload({ waitUntil: 'load', timeout: 240000 }); await sleep(6000)
await dismissStartCard(p).catch(() => false)
ok(!(await creatorUp(p)) && JSON.stringify(await saved(p)) === JSON.stringify(s1), '3. after a reload the look is kept')
await p.keyboard.press('KeyP')
await poll(() => p.evaluate(() => !!document.querySelector('[data-change-look]')), 20000)
await p.evaluate(() => (document.querySelector('[data-change-look]') as HTMLElement | null)?.click())
ok(await poll(() => creatorUp(p), 10000), '3. Change look opens the creator')
const re = await Promise.all(WANT.map(r => pressed(p, r)))
ok(JSON.stringify(re) === JSON.stringify(WANT.map(r => picks[r])), `3. ...on the saved picks (${re})`)
await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).then(() => passBirthKit(p, 0)); await sleep(600)
await p.close()

// ── 4: an existing keeper with old options ──
const q = await fresh()
await born(q, '4')
await q.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).then(() => passBirthKit(q, 0)); await sleep(800)
const OLD = { v: 1, frame: 0, torso: 5, skin: 3, hairStyle: 6, hair: 4, eyes: 6, brows: 2, mouth: 3, ears: 0, topColor: 3, accent: 2, scarf: 4, face: 3, head: 7, scarfStyle: 2, belt: 4 }
await q.evaluate((k: string, v: string) => localStorage.setItem(k, v), LOOK_KEY, JSON.stringify(OLD))
await q.reload({ waitUntil: 'load', timeout: 240000 }); await sleep(6000)
await dismissStartCard(q).catch(() => false)
ok(JSON.stringify(await saved(q)) === JSON.stringify(OLD), '4. an old keeper (head D female, face set, no brows, round ears, torso C female) loads as saved')
await q.keyboard.press('KeyP')
await poll(() => q.evaluate(() => !!document.querySelector('[data-change-look]')), 20000)
await q.evaluate(() => (document.querySelector('[data-change-look]') as HTMLElement | null)?.click())
ok(await poll(() => creatorUp(q), 10000), '4. Change look opens for the old keeper')
ok((await pressed(q, 'gender')) === 1 && (await pressed(q, 'size')) === 0 && (await pressed(q, 'belt')) === 4, '4. ...showing its Size, Gender (female), Belt')
await sleep(1200); await q.screenshot({ path: `${DIR}/c-old-keeper-390.png` })
await q.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).then(() => passBirthKit(q, 0)); await sleep(800)
// M548: the old Eyes row's 'Sleepy' (6) is retired: a save lands on its mapped new option (Calm, 2), every other field kept
ok(JSON.stringify(await saved(q)) === JSON.stringify({ ...OLD, eyes: 2 }), '4. Looks good without a pick keeps every old field (old eyes 6 -> mapped 2, M548)')
await q.close()

// ── 5: the bench lists the same ──
if (!KEY) ok(false, '5. bench: need OWNER_KEY')
else {
  const b = await (await br.createBrowserContext()).newPage(); await b.setViewport({ width: 1280, height: 800 })
  b.on('pageerror', e => errs.push('bench: ' + String(e).slice(0, 200)))
  await b.evaluateOnNewDocument('window.__name = (f) => f')
  await b.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
  await b.goto(`${url}/shimmer/dev/keeper-body`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(() => b.evaluate(() => !!document.querySelector('[data-bench-options]')), 60000), '5. bench: the KEEPER OPTIONS list is there')
  const brows = await b.evaluate(() => [...document.querySelectorAll('[data-bench-options] [data-picker]')].map(e => e.getAttribute('data-picker')))
  ok(JSON.stringify(brows) === JSON.stringify(WANT), `5. bench rows = the creator's (${brows})`)
  const bcol = await b.evaluate(() => [...document.querySelectorAll('[data-bench-options] [data-bench-colour]')].map(e => e.getAttribute('data-bench-colour')))
  ok(JSON.stringify(bcol) === JSON.stringify(['hair', 'scarf', 'skin', 'topColor', 'accent']), `5. bench colours = the creator's (${bcol})`)
  ok(!(await b.evaluate(() => !!document.querySelector('[data-picker="head"], [data-picker="face"], [data-picker="torso"], [data-pick^="head-"]'))), '5. bench: no try-on head / face / torso pickers')
  const sig0 = await b.evaluate(() => document.querySelector('[data-metrics]')?.getAttribute('data-sig'))
  await b.evaluate(() => (document.querySelector('[data-pick="gender-1"]') as HTMLElement | null)?.click()); await sleep(800)
  const model = await b.evaluate(() => [...document.querySelectorAll('[data-model]')].find(e => (e as HTMLElement).style.opacity === '1')?.getAttribute('data-model'))
  ok(model === 'medium-curved', `5. bench: Gender Female picks the Curved model (${model})`)
  await b.evaluate(() => (document.querySelector('[data-pick="mouth-4"]') as HTMLElement | null)?.click()); await sleep(800)
  const sig1 = await b.evaluate(() => document.querySelector('[data-metrics]')?.getAttribute('data-sig'))
  ok(!!sig0 && sig0 !== sig1, `5. bench: picks change the figure (${sig0} -> ${sig1})`)
  await b.evaluate(() => document.querySelector('[data-bench-options]')?.scrollIntoView({ block: 'start' })); await sleep(800)
  await b.screenshot({ path: `${DIR}/d-bench-options-390.png` })
  await b.close()
}

ok(errs.length === 0, `6. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
await br.close()
console.log(fails ? `m300-creator-check: ${fails} FAIL` : 'm300-creator-check: ALL PASS')
process.exit(fails ? 1 : 0)
