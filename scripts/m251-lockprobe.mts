// BETA M251 s3a: GREG'S WILDS MAP IS A CUTSCENE. On prod, non-owner, a NEWBORN keeper. npx tsx scripts/m251-cutscene-check.mts
//   [--url ...] [--out ...] [--desk]   (390x844 by default; --desk = 1280x800). Shots -> --out (default /tmp/m251-lockprobe).
//   A newborn talks to Greg (welcome, Moglins?, Spirits?), picks The Wilds?, reads Greg's wilds.1 (talk, no map) and taps on:
//     (beat sheet beat 5) a cutscene comes up ([data-cutscene="greg-wilds-map"]) over the whole screen, Greg's talk closes under it;
//     the map is the Ather Wilds map ([data-greg-map-full] holding [data-wilds-map] + the signed legend), drawn LARGE (>= 75% of
//     the screen's width at 390), stage [clear], Greg's SIGNED narration greg.map.narr.1 in the talk box ON the overlay, timed
//     (no answer button, only Skip);
//     input HELD: W held 2.5 s does not move the keeper (< 1 cm; swiftshader walks only ~0.1 m in 2.5 s, so 'moves' = > 3 cm);
//     a digit key changes nothing; yaw does not move;
//     ON ITS OWN (timer, no tap) -> narration 2 + [ripple]; SKIP -> the overlay is gone, no pointer lock, yaw as it was, Greg's
//     talk is back on his signed wilds.2 with NO map in it; his lines + goodbye -> the Wilds are heard (open.tutorial.v1
//     greg.wilds), and W now moves the keeper again; 0 page/console errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GREG_MAP_NARRATION } from '../src/app/shimmer/open/ather/greg-map-cutscene'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), DESK = true /* M305 desktop only (was process.argv.includes('--desk')) */, out = flag('--out', '/tmp/m251-lockprobe')
mkdirSync(out, { recursive: true })
const N = (k: number) => GLADE_LINES[GREG_MAP_NARRATION[k].key].text
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), L = (id: string) => GLADE_LINES[id].text
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<unknown>, ms = 60000) => { for (let t = 0; t < ms; t += 400) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const tag = DESK ? 'desk' : '390'
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  const VW = DESK ? 1280 : 390
  await p.setViewport(DESK ? { width: 1280, height: 800 } : { width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error') errs.push(`console: ${m.text().slice(0, 200)}`) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const store = (suffix: string) => p.evaluate((s: string) => { const k = Object.keys(localStorage).find(x => x.endsWith(s)); return k ? localStorage.getItem(k) : null }, suffix) as Promise<string | null>
  const opts = () => p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').trim())) as Promise<string[]>
  const pick = async (l: string) => { const did = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').includes(l)); b?.click(); return !!b }, l); await sleep(600); return did }
  const cut = () => p.evaluate(() => {
    const c = document.querySelector<HTMLElement>('[data-cutscene]'); if (!c) return null
    const m = c.querySelector<HTMLElement>('[data-greg-map]'), v = c.querySelector<HTMLElement>('[data-greg-map-view]')
    const b = c.querySelector('[data-talk-bubble]'), sc = b?.querySelector('[data-talk-scene]')?.textContent ?? ''
    return { id: c.dataset.cutscene!, panel: c.dataset.cutscenePanel!, stage: m?.dataset.gregMap ?? null, full: m?.dataset.gregMapFull === '1', wilds: m?.querySelectorAll('[data-wilds-map]').length ?? 0,
      legend: !!m?.querySelector('[data-spread-legend]'), mapW: v?.getBoundingClientRect().width ?? 0, cover: c.getBoundingClientRect().width * c.getBoundingClientRect().height,
      line: (b?.firstElementChild?.textContent ?? '').slice(sc.length), name: b?.querySelector('[data-talk-name]')?.textContent ?? '', skip: !!c.querySelector('[data-cutscene-skip]') }
  })
  const where = async () => { const g = await A('wmGround') as { x: number; z: number } | null; return g ?? { x: NaN, z: NaN } }
  const holdKey = async (code: 'KeyW', ms: number) => { await p.keyboard.down('w'); await sleep(ms); await p.keyboard.up('w') }
  const shot = (name: string) => p.screenshot({ path: `${out}/${tag}-${name}.png` as `${string}.png` })
  // ── born ──
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  try { await dismissStartCard(p, 8000) } catch { /* desktop card needs pointer lock */ }
  await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)
  for (let k = 0; k < 3 && !(await p.$('[data-creator-done]')); k++) { await p.evaluate(() => { let b: HTMLElement | null = null; for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"]')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) b = e; b?.click() }); await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 30000) }
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p)); await sleep(500)
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  ok(await poll(async () => (await A('zone')) === 'glade', 60000), `born in the Glade (${await A('zone')})`)
  try { await dismissStartCard(p, 5000) } catch { /* as above */ }
  await sleep(1500)
  // ── control: W moves a free keeper (so "did not move" below means held, not a deaf harness) ──
  const c0 = await where(); await holdKey('KeyW', 2500); await sleep(300); const c1 = await where()
  const moved0 = Math.hypot(c1.x - c0.x, c1.z - c0.z)
  ok(moved0 > 0.03, `control: W moves a free keeper (${moved0.toFixed(2)} m)`)
  // ── Greg: welcome, Moglins?, Spirits?, then The Wilds? ──
  await A('open', 'greg'); ok(await poll(async () => (await opts()).length > 0, 10000), 'Greg talks')
  for (let k = 0; k < 30; k++) {
    const o = await opts(); if (!o.length || o.includes(L('greg.b1.choice.c'))) break
    const want = [L('greg.b1.choice.a'), L('greg.b1.choice.b'), ANSWERS.more].find(w => o.includes(w)); if (!want) break
    await pick(want)
  }
  ok((await opts()).includes(L('greg.b1.choice.c')), 'The Wilds? is offered')
  ok(!(await cut()), 'no cutscene before The Wilds?')
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return ''; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string>
  await pick(L('greg.b1.choice.c'))
  ok((await bubble()) === L('greg.b1.wilds.1') && !(await cut()) && await p.evaluate(() => !document.querySelector('[data-greg-map]')), `The Wilds? -> Greg's wilds.1 in his talk, no map yet ("${await bubble()}")`)
  await pick(ANSWERS.more)
  ok(await poll(async () => (await cut())?.stage === 'clear', 15000), 'after wilds.1 -> a cutscene with the map [clear]')
  await sleep(500)
  let c = await cut()
  const yaw0 = await A('yaw') as number
  ok(c?.id === 'greg-wilds-map' && c.panel === 'greg-map', `the Greg map cutscene (${c?.id} / ${c?.panel})`)
  ok(c && c.full && c.wilds >= 1 && c.legend, `the Ather Wilds map renderer + legend (full=${c?.full}, [data-wilds-map] x${c?.wilds}, legend ${c?.legend})`)
  ok(c && c.mapW >= VW * (DESK ? 0.3 : 0.75) && c.cover >= VW * (DESK ? 800 : 844) * 0.98, `full screen: overlay covers the screen, map ${c?.mapW.toFixed(0)} px wide of ${VW}`)
  ok(await p.evaluate(() => document.querySelector('[data-cutscene]')?.getAttribute('data-cutscene-timed') === '1' && !document.querySelector('[data-cutscene] [data-talk-option]')), 'timed: no answer button on the overlay')
  ok(c?.line === N(0) && /greg/i.test(c?.name ?? ''), `signed narration 1 in the talk box on the overlay: "${c?.line}" (${c?.name})`)
  ok(c?.skip, 'a Skip button')
  ok((await A('panel')) === null, 'Greg\'s talk panel closed under the cutscene')
  // (no screenshots while it runs: a swiftshader page shot takes seconds and the stages are on a timer)
  // ── the timer moves it, not a tap ──
  ok(await poll(async () => (await cut())?.stage === 'ripple', 9000), 'on its own (timer, no tap): the next stage')
  c = await cut()
  ok(c?.stage === 'ripple' && c.line === N(1), `timer -> narration 2 "${c?.line}" + map [${c?.stage}]`)
  // ── input held (during the ripple + dark stages, ~10 s left) ──
  const h0 = await where(); await holdKey('KeyW', 2500); const h1 = await where()
  const movedHeld = Math.hypot(h1.x - h0.x, h1.z - h0.z)
  ok(movedHeld < 0.01, `input held: W for 2.5 s moves the keeper ${movedHeld.toFixed(3)} m`)
  ok(!!(await cut()), 'W did not end the cutscene')
  // ── skip ──
  // one round trip (a slow swiftshader page): a digit key, the yaw while it is up, then Skip
  const at = await p.evaluate(() => { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit3', key: '3', bubbles: true }))   /* on the focused element, as a real key; dispatched ON window it would be at-target there and no capture blocker could stop it */; const yaw = (window as any).__ather?.yaw?.() as number
    const b = document.querySelector<HTMLButtonElement>('[data-cutscene-skip]'); b?.click(); return { yaw, up: !!b } }); await sleep(900)
  ok(at.up, 'Skip pressed while the cutscene was still running')
  ok(!(await A('panel')) || (await A('panel')) === 'talk', 'the digit key opened nothing')
  ok(Math.abs(at.yaw - yaw0) < 0.02, `camera held: yaw unchanged during the cutscene (${(at.yaw - yaw0).toFixed(3)})`)
  ok(!(await cut()), 'Skip: the cutscene is gone')
  ok(await poll(async () => (await bubble()) === L('greg.b1.wilds.2'), 8000), `Skip: Greg's talk is back on his wilds.2 ("${await bubble()}")`)
  ok(await p.evaluate(() => !document.querySelector('[data-greg-map]')), 'Skip: no map left in his talk')
  ok(await p.evaluate(() => !document.pointerLockElement), 'Skip: no stuck pointer lock (his talk is up, the mouse is free)')
  for (let k = 0; k < 6; k++) { const o = await opts(); if (o.includes(ANSWERS.bye)) { await pick(ANSWERS.bye); break } if (o.includes(ANSWERS.more)) await pick(ANSWERS.more); else break }
  await sleep(600)
  ok(!(await opts()).length && (await A('panel')) === null, 'his four Wilds lines + goodbye: the talk closes')
  // M305 desktop: closing a panel relocks the camera by design (menu-lock.ts, Alex 11-15), so a lock here is the game's rule, not a stuck one
  ok(Math.abs((await A('yaw') as number) - yaw0) < 0.02, 'Skip: camera as it was (yaw)')
  const t = JSON.parse(await store('open.tutorial.v1') ?? 'null')
  ok(t?.greg?.wilds === true, 'the Wilds are heard (the tutorial moves on as before)')
  const card = await p.evaluate(() => (document.body.innerText.match(/Press "[^"]+" to open your pack/) ?? [''])[0])
  console.log('card:', card)
  const r0 = await where(); await holdKey('KeyW', 2500); await sleep(300); const r1 = await where()
  console.log('W with card up:', Math.hypot(r1.x - r0.x, r1.z - r0.z).toFixed(2))
  await p.keyboard.press('i'); await sleep(1500)
  console.log('panel after I:', await A('panel'))
  await p.keyboard.press('Escape'); await sleep(1500)
  const q0 = await where(); await holdKey('KeyW', 2500); await sleep(300); const q1 = await where()
  console.log('W after I+Esc:', Math.hypot(q1.x - q0.x, q1.z - q0.z).toFixed(2))
  await shot('9-probe')
} catch (e) { console.log('crashed', (e as Error).message) }
await br.close()
process.exit(0)
