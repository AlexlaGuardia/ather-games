// ── M300 (11-29): the Face / Head / Torso try-on pickers left the bench (it renders CREATOR_ROWS now); the steps that clicked them
// are retired or re-pointed where marked 'M300' below. Everything still asserted runs on the new rows (Gender, Scarf, Belt).
// ── M216 s1: the keeper body bench is ONE SOURCE per proportion. Owner, prod, desk 1280 + 390x844. READ-ONLY: never saves.
// Every face (Classic + the four sets) sits on the dials' head: at Chin taper 0 + Chin length 0 a set's head is where
// Classic's is (the M116 sets lifted it for their own baked chin = the double chin), the chin / eye sliders move a face set,
// every slider shows its live number, and every slider moves the figure. Shots: docs/looks/m216-s1-2026-11-26/<tag>-*.png
// ── M216 s2a: the four locked cartoon heads (A-D, male + female) as a HEAD picker: each changes the figure, picking one copies
// its starting jaw / chin / mouth height onto the sliders, EVERY slider still moves its part on EVERY head, and the player
// creator (fresh non-owner keeper, 390) offers the same heads. Shots: docs/looks/m216-s2a-2026-11-27/head-*.png
// ── M216 s2b: the LOCKED body variety set as pickers: Torso (6) / Scarf (6) / Belt (5) on the bench, each pick changes the
// figure, a torso's starts land ON the sliders, every slider still moves its part on each torso; the creator offers the same
// rows and saves them; an OLD save (Broad / Curved, no scarf shape / belt) loads with no error. Alex's sheet pieces:
// docs/looks/m216-s2b-2026-11-27/{torso,scarf,belt}-<i>-{front,side}.png (composed into sheet-bodies.png)
//   OWNER_KEY=... npx tsx scripts/m216-bench-sync-check.mts [--url https://ather.games] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), tag = flag('--tag', 'after')
const KEY = process.env.OWNER_KEY, DIR = 'docs/looks/m216-s2b-2026-11-27'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
if (!KEY) { console.log('need OWNER_KEY'); process.exit(2) }
mkdirSync(DIR, { recursive: true })
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const p: Page = await br.newPage(); await p.setViewport({ width: 1280, height: 820 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
const metric = (a: string) => p.$eval('[data-metrics]', (e, a) => e.getAttribute(a as string) ?? '', a)
const click = (sel: string) => p.$eval(sel, e => (e as HTMLElement).click())
const btn = (text: string) => p.evaluate((t: string) => [...document.querySelectorAll('button')].find(b => b.textContent === t)?.click(), text)
const setDial = (key: string, v: number) => p.evaluate((key: string, v: number) => {
  const el = document.querySelector(`[data-dial="${key}"]`) as HTMLInputElement
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v))
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, key, v)
const dialVal = (key: string) => p.$eval(`[data-dial-value="${key}"]`, e => e.textContent ?? '').catch(() => null)
try {
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
  await p.goto(`${url}/shimmer/dev/keeper-body`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector('[data-pick="size-0"]', { timeout: 240000 })
  await p.waitForFunction(() => !/loading/.test(document.querySelector('[data-status]')?.textContent ?? ''), { timeout: 60000 }); await sleep(1000)
  await click('[data-act="compare"]'); await btn('Turntable'); await sleep(600)   // one figure, still, facing the camera
  // every slider shows its live number, including the M216 chin length + eye spacing / height
  const dials = await p.$$eval('[data-dial]', es => es.map(e => e.getAttribute('data-dial')!))
  for (const k of ['jaw', 'chin', 'eyeGap', 'eyeLift', 'headW', 'headH', 'neck']) ok(dials.includes(k), `slider ${k} on the bench`)
  let shown = 0; for (const k of dials) if (await dialVal(k)) shown++
  ok(dials.length > 0 && shown === dials.length, `every slider shows its live number (${shown}/${dials.length})`)
  ok(await dialVal('jaw') === '0.00', `Medium / Broad chin taper reads 0.00 (${await dialVal('jaw')})`)
  // M300 RETIRED here: the five face-set steps ("face N at chin taper 0 sits where Classic's head does", face 4 sliders) and the
  // nine-head steps (each head changes the figure, its starts land on the sliders, the starts-at note, every slider per head):
  // the Face + Head try-on pickers were removed from the bench, so those subjects no longer exist. Kept: every slider moves the
  // figure and comes back (the default Medium / Broad keeper); per Gender in the s2b block below.
  {
    let moved = 0; const dead: string[] = []
    for (const k of dials) {
      const dv0 = Number((await dialVal(k))!.replace('+', '')), el = await p.$(`[data-dial="${k}"]`)
      const [mn, mx] = await el!.evaluate(e => [Number((e as HTMLInputElement).min), Number((e as HTMLInputElement).max)])
      const a = await metric('data-sig')
      await setDial(k, dv0 + (mx - dv0 > dv0 - mn ? (mx - dv0) * 0.7 : -(dv0 - mn) * 0.7)); await sleep(300)
      const b = await metric('data-sig'); await setDial(k, dv0); await sleep(300)
      if (a !== b && await metric('data-sig') === a) moved++; else dead.push(k)
    }
    ok(moved === dials.length, `default keeper: every slider moves the figure and comes back (${moved}/${dials.length}${dead.length ? ', dead: ' + dead.join(',') : ''})`)
  }
  ok(await dialVal('mouthLift') !== null, 'slider mouthLift (Mouth height) on the bench')
  await click('[data-act="reset-model"]'); await sleep(400)
  // ── s2b: the body pickers (M300: Gender replaces Torso; Scarf + Belt stay) ──
  const opts = async (k: string) => p.$$eval(`[data-pick^="${k}-"]`, es => es.map(e => (e.textContent ?? '').trim()))
  const genders = await opts('gender'), scarves = (await opts('scarf')).slice(0, 6), belts = await opts('belt')   // scarf-<i> also names the colour swatches after the 6 shape chips
  ok(genders.length === 2 && scarves.length === 6 && belts.length === 5, `pickers: Gender ${genders.length} / Scarf ${scarves.length} / Belt ${belts.length} (${genders.join(' / ')} | ${belts.join(' / ')})`)
  ok(JSON.stringify(scarves) === JSON.stringify(['Right Flap', 'Long Tail', 'Front Point', 'Round Knot', 'Half Tail', 'Twin Tails']), `pickers: scarf names (${scarves.join(' / ')})`)
  for (const k of ['belt', 'beltY']) ok(await dialVal(k) !== null, `slider ${k} on the bench`)
  // the canvas runs taller than an 820 viewport: shots need the whole canvas on screen (a clip past the viewport comes out black)
  await p.setViewport({ width: 1280, height: 1400 }); await sleep(800)
  const shot = async (name: string) => { const c = (await (await p.$('canvas'))!.boundingBox())!; await p.screenshot({ path: `${DIR}/${name}.png`, clip: { x: c.x + c.width * 0.3, y: c.y + c.height * 0.14, width: c.width * 0.4, height: Math.min(c.height * 0.72, 1400 - c.y - c.height * 0.14) } }) }
  const bodySigs = new Set<string>()
  const base = async () => { await click('[data-act="reset-model"]'); await click('[data-pick="gender-0"]'); await click('[data-pick="scarf-0"]'); await click('[data-pick="belt-0"]') }
  for (const [k, list] of [['gender', genders], ['scarf', scarves], ['belt', belts]] as const) {
    const seen = new Set<string>()
    for (let i = 0; i < list.length; i++) {
      await base(); await sleep(300)
      await click(`[data-pick="${k}-${i}"]`); await sleep(700)
      const sig = await metric('data-sig'); seen.add(sig); bodySigs.add(sig)
      await shot(`${k}-${i}-front`)
    }
    ok(seen.size === list.length, `${k}: every pick changes the figure (${seen.size}/${list.length} distinct sigs)`)
  }
  // M300 RETIRED: "torso B male: its start (torso width 1.06) landed on the slider" - the Torso A/B/C picker is gone (Gender
  // only flips male / female and an old B / C keeper keeps its letter), so the bench can no longer select torso B.
  // every slider moves the figure and comes back, on Male and on Female (was: on each of the six torsos)
  for (let t = 0; t < 2; t++) {
    await click('[data-act="reset-model"]'); await click(`[data-pick="gender-${t}"]`); await click(`[data-pick="scarf-${t}"]`); await click(`[data-pick="belt-${[0, 3][t]}"]`); await sleep(500)
    const ks = await p.$$eval('[data-dial]', es => es.map(e => e.getAttribute('data-dial')!))
    let moved = 0; const dead: string[] = []
    for (const k of ks) {
      const dv0 = Number((await dialVal(k))!.replace('+', '')), el = await p.$(`[data-dial="${k}"]`)
      const [mn, mx] = await el!.evaluate(e => [Number((e as HTMLInputElement).min), Number((e as HTMLInputElement).max)])
      const a = await metric('data-sig')
      await setDial(k, dv0 + (mx - dv0 > dv0 - mn ? (mx - dv0) * 0.7 : -(dv0 - mn) * 0.7)); await sleep(200)
      const b = await metric('data-sig'); await setDial(k, dv0); await sleep(200)
      if (a !== b && await metric('data-sig') === a) moved++; else dead.push(k)
    }
    ok(moved === ks.length, `${genders[t]}: every slider moves it and comes back (${moved}/${ks.length}${dead.length ? ', dead: ' + dead.join(',') : ''})`)
  }
  // side views for Alex's sheet: orbit the camera a quarter turn (OrbitControls: 2*PI*dx/height), then every pick again
  {
    const c = (await (await p.$('canvas'))!.boundingBox())!, cx = c.x + c.width / 2, cy = c.y + c.height * 0.6
    await p.mouse.move(cx, cy); await p.mouse.down(); for (let s = 1; s <= 10; s++) await p.mouse.move(cx - (c.height / 4) * (s / 10), cy); await p.mouse.up(); await sleep(500)
    for (const [k, list] of [['gender', genders], ['scarf', scarves], ['belt', belts]] as const) for (let i = 0; i < list.length; i++) {
      await base(); await sleep(200)
      await click(`[data-pick="${k}-${i}"]`); await sleep(600); await shot(`${k}-${i}-side`)
    }
  }
  await base(); await sleep(300)
  // 390x844: fits, the new sliders reachable
  await p.setViewport({ width: 1280, height: 800 }); await sleep(1200)
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '390: no sideways page scroll')
  ok(await p.$eval('[data-dial-value="chin"]', e => { const r = e.getBoundingClientRect(); return r.width > 5 && r.right <= window.innerWidth + 1 }).catch(() => false), '390: the chin length number fits')
  await p.screenshot({ path: `${DIR}/${tag}-390.png` })
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
// ── s2a: the player creator offers the same heads (fresh non-owner keeper, 390 x 844, real clicks) ──
try {
  const q = await (await br.createBrowserContext()).newPage(); await q.setViewport({ width: 1280, height: 800 })
  q.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await q.evaluateOnNewDocument('window.__name = (f) => f')
  await q.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
  await sleep(6000)
  ok(await poll(() => q.evaluate(() => !!document.querySelector('[data-panel="birth"]'))), 'creator: the birth gate shows')
  const tapped = await q.evaluate(() => { const e = [...document.querySelectorAll<HTMLElement>('button, [role="button"], div, span')].filter(e => /^BE BORN/i.test((e.innerText ?? '').trim()) && (e.innerText ?? '').length < 40).sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[0]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  if (tapped) await q.mouse.click(tapped.x, tapped.y)
  ok(await poll(() => q.evaluate(() => !!document.querySelector('[data-panel="keeper-creator"]')), 30000), 'creator shows after the born moment')
  // M300 RETIRED: "Head row offers the same 9" + "the rows a head draws hide" + "Looks good saves the head" - the creator has no Head
  // row any more (m300-creator-check asserts the exact row list + order); head stays 0 (Classic) for a new keeper.
  // s2b: the same body rows, each pick changes the creator's figure, and the save keeps them
  for (const [k, n] of [['gender', 2], ['scarf', 6], ['belt', 5]] as const) {
    const ls = await q.evaluate((k: string) => [...document.querySelectorAll(`[data-creator-row="${k}"] > div:not([data-creator-colour]) > [data-opt]`)].map(e => (e.textContent ?? '').trim()), k)
    ok(ls.length === n, `creator: ${k} row offers ${n} (${ls.join(' / ')})`)
  }
  // the row's OWN chips only (the Scarf row nests a colour row of [data-opt] swatches inside it)
  for (const [k, v] of [['gender', 1], ['scarf', 3], ['belt', 4]] as const) { await q.evaluate((k: string, v: number) => (document.querySelector(`[data-creator-row="${k}"] > div:not([data-creator-colour]) > [data-opt="${v}"]`) as HTMLElement).click(), k, v); await sleep(800) }
  await q.screenshot({ path: `${DIR}/creator-body.png`, clip: { x: 0, y: 0, width: 390, height: 420 } })
  await q.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).then(() => passBirthKit(q, 0)); await sleep(1500)
  const look = await q.evaluate(() => JSON.parse(localStorage.getItem('open.look.v1') ?? 'null'))
  ok(look?.head === 0 && look?.torso === 1 && look?.scarfStyle === 3 && look?.belt === 4, `creator: the save keeps gender (Female = torso 1) / scarf shape / belt, head stays Classic (${look?.head} / ${look?.torso} / ${look?.scarfStyle} / ${look?.belt})`)
} catch (e) { ok(false, `creator crashed: ${String(e).slice(0, 300)}`) }
// ── s2b: an OLD save (Curved, no scarf shape / belt / head rows) loads with no page error ──
try {
  const r = await (await br.createBrowserContext()).newPage(); await r.setViewport({ width: 1280, height: 800 })
  const before = errs.length; r.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await r.evaluateOnNewDocument('window.__name = (f) => f')
  await r.evaluateOnNewDocument(`try { localStorage.setItem('open.look.v1', JSON.stringify({ v: 1, frame: 1, torso: 1, skin: 2, hairStyle: 5, hair: 3, eyes: 2, brows: 0, mouth: 1, ears: 1, topColor: 2, accent: 5, scarf: 3, face: 2 })) } catch {}`)
  await r.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 }); await sleep(12000)
  ok(errs.length === before, `old save (Curved, pre-s2b) loads with no page error${errs.length > before ? ': ' + errs.slice(before).join(' | ') : ''}`)
} catch (e) { ok(false, `old save crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close(); console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
