// M152 s2 (Alex 11-29: the DB2 Twins as a SIDEARM, ruled b9d6897): a NON-OWNER test keeper (fresh context, POSTs stubbed) who OWNS the
// Twins with a 2-rune sigil cut on them (the shop + buy is m152-twins-live-check / gunshop-check). The Character tab puts them in the
// SECONDARY slot; R draws them: TWO guns in first person (both muzzles on screen), the cut word read as rune 1 in the LEFT gun and rune 2
// in the RIGHT; aiming (right mouse / the aim toggle) is a NEW POSE (the pair's aim step eases in, both guns move from the hip pose,
// the cone tightens); held, rounds go LEFT first, alternate, 4 then the reload, back full. 0 page errors. Desktop 1280x760 only (Alex 11-30, M305: desktop only).
//   npx tsx scripts/m152s2-twins-check.mts [--url https://ather.games] [--out docs/looks/m152s2-2026-11-29]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { RUNES } from '../src/app/shimmer/open/shared/sigil'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m152s2-2026-11-29')
const legs = [false]   // Alex 11-30 (M305): the game is DESKTOP ONLY; 1280 is the matrix (the phone leg retired)
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(250) } return false }
const WORD = [RUNES[0].id, RUNES[1].id]
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const LO = { v: 1, guns: ['charred-rifle', 'repeater', 'twins'], primary: 'charred-rifle', secondary: 'repeater', kael: true, fit: { twins: { sigil: WORD } }, vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const errs: string[] = []
const loadout = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem('open.loadout.v1') ?? '{}'))
async function leg(phone: boolean) {
  const L = phone ? 'phone' : 'desk'
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport(phone ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 760 })
  p.on('pageerror', e => errs.push(`${L}: ${String(e).slice(0, 200)}`)); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m152s2')) return; sessionStorage.setItem('m152s2', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut)); localStorage.setItem('open.loadout.v1', JSON.stringify(s.lo));
  }, { tut: TUT, lo: LO })
  // 2 · the Wilds: the Character tab, the secondary slot
  await p.goto(`${url}/shimmer/open/ather?hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat && !!(window as any).__fpGun, { timeout: 240000 }); await sleep(4000)
  if (phone) { await dismissStartCard(p).catch(() => false); await p.touchscreen.tap(195, 500).catch(() => {}) } else await dismissStartCard(p).catch(async () => { await p.mouse.click(640, 300) })
  await sleep(1200)
  await p.keyboard.press('KeyP'); await sleep(1200)
  ok(await poll(async () => !!(await p.$('[data-slot-id="secondary"]')), 15000), `${L}: the Character tab is open`)
  await p.click('[data-slot-id="secondary"] > button'); await sleep(600)
  const offered = await p.$$eval('[data-slot-id="secondary"] [data-option]', es => es.map(e => e.getAttribute('data-option')).join())
  ok(offered.split(',').includes('twins'), `${L}: the secondary offers the Twins (${offered})`)
  await p.click('[data-slot-id="secondary"] [data-option="twins"]'); await sleep(800)
  const lo2 = await loadout(p)
  ok(lo2.primary === 'charred-rifle' && lo2.secondary === 'twins', `${L}: equipped: ${lo2.primary}/${lo2.secondary}`)
  await p.screenshot({ path: `${out}/${L}-3-character.png` })
  await p.keyboard.press('Escape'); await sleep(900)
  // Escape let the pointer go (and the world pauses, the combat clock with it): a real player clicks back in (no gun drawn yet).
  // Chrome refuses a re-lock for ~1 s after an exit, so wait, then click until the lock holds.
  if (!phone) { await sleep(2000); for (let i = 0; i < 4 && !(await p.evaluate(() => !!document.pointerLockElement)); i++) { await p.mouse.click(640, 300); await sleep(1200) } }
  const clock0 = await p.evaluate(() => (window as any).__ather.combat().clock)
  ok(await poll(async () => await p.evaluate((c0) => (window as any).__ather.combat().clock > c0 + 0.2, clock0), 30000), `${L}: the world runs again (combat clock moving)`)
  // 3 · draw the secondary (R draws the primary, R again swaps)
  const gunId = () => p.evaluate(() => (window as any).__ather.combat()?.gun?.id ?? null)
  for (let i = 0; i < 3 && (await gunId()) !== 'twins'; i++) { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await sleep(1500) }
  ok(await poll(async () => (await gunId()) === 'twins', 10000), `${L}: the Twins in hand (${await gunId()})`)
  ok(await poll(async () => { const k = await p.evaluate(() => (window as any).__fpGun?.key?.() ?? ''); return k.startsWith('twins') }, 10000) && !!(await p.evaluate(() => (window as any).__fpGun?.twins?.())), `${L}: the two-gun rig is drawn (key ${await p.evaluate(() => (window as any).__fpGun?.key?.())})`)
  await p.screenshot({ path: `${out}/${L}-4-drawn.png` })
  // 3b · two guns in first person + the rune halves
  const pill = await p.evaluate(() => /DB2 Twins\s*\d+ \/ \d+|DB2 Twins\s*reloading/.test(document.body.innerText))
  ok(pill, `${L}: the gun pill names them 'DB2 Twins' (ruled b9d6897)`)
  const tw0 = await p.evaluate(() => (window as any).__fpGun.twins())
  const onScr = (v: number[] | undefined) => !!v && Math.abs(v[0]) <= 1 && Math.abs(v[1]) <= 1
  ok(!!tw0 && onScr(tw0.muzzle.left) && onScr(tw0.muzzle.right) && tw0.muzzle.left[0] < tw0.muzzle.right[0], `${L}: two guns in view, left of right (muzzles L ${JSON.stringify(tw0?.muzzle?.left)} R ${JSON.stringify(tw0?.muzzle?.right)})`)
  const runes = await p.evaluate(() => (window as any).__fpGun.twinsRunes?.())
  ok(runes?.left === WORD[0] && runes?.right === WORD[1], `${L}: one core, two halves: rune 1 left, rune 2 right (${JSON.stringify(runes)}; cut ${WORD.join('-')})`)
  // 3c · aim: the NEW POSE
  const step0 = await p.evaluate(() => (window as any).__fpGun.aimStep?.() ?? -1)
  const cone = () => p.evaluate(() => { const c = (window as any).__ather.combat(); return { hip: c.gun.hipSpread, ads: c.gun.adsSpread } })
  if (phone) await p.evaluate(() => (document.querySelector('[data-touch="aim"]') as HTMLElement)?.click()); else await p.mouse.down({ button: 'right' })
  const aimed = await poll(async () => (await p.evaluate(() => (window as any).__fpGun.aimStep?.() ?? 0)) >= 0.99, 60000)
  await poll(async () => /:a1$/.test(await p.evaluate(() => (window as any).__fpGun.key())), 20000)   // the rig re-keys on its next drawn frame (swiftshader: a few a second)
  const tw1 = await p.evaluate(() => (window as any).__fpGun.twins()), step1 = await p.evaluate(() => (window as any).__fpGun.aimStep?.() ?? -1), k1 = await p.evaluate(() => (window as any).__fpGun.key())
  await p.screenshot({ path: `${out}/${L}-5-ads.png` })
  const moved = (a?: number[], b?: number[]) => !!a && !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02
  ok(step0 === 0 && aimed && step1 >= 0.99 && /:a1$/.test(k1), `${L}: aiming eases the pair into the aim pose (step ${step0} -> ${step1}, key ${k1})`)
  ok(!!tw1 && moved(tw0?.muzzle?.left, tw1.muzzle.left) && moved(tw0?.muzzle?.right, tw1.muzzle.right) && onScr(tw1.muzzle.left) && onScr(tw1.muzzle.right), `${L}: the ADS pose differs from the hip (muzzles L ${JSON.stringify(tw1?.muzzle?.left)} R ${JSON.stringify(tw1?.muzzle?.right)})`)
  const cn = await cone(); ok(cn.ads < cn.hip, `${L}: aimed, the cone tightens (${cn.hip} -> ${cn.ads} deg)`)
  if (phone) await p.evaluate(() => (document.querySelector('[data-touch="aim"]') as HTMLElement)?.click()); else await p.mouse.up({ button: 'right' })
  ok(await poll(async () => (await p.evaluate(() => (window as any).__fpGun.aimStep?.() ?? 1)) === 0, 60000), `${L}: let go, back to the hip pose`)
  // 4 · hold the trigger: alternate fire, the clip empties into the reload
  await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.hp = c.keeper.maxHp; c.keeper.ammo = c.gun.clip; c.keeper.reloading = 0 })
  // a fresh test keeper may hold less mana than one reload costs (a dry reload is M78's rule, not the Twins'): fill the pool, as hp above
  const mana0 = await p.evaluate(() => { const c = (window as any).__ather.combat(); const m = c.mana; const was = m ? m.cur : null; if (m) m.cur = Math.max(m.cur, m.max ?? 100); return was })
  console.log(`  ${L}: mana before the clip ${mana0}`)
  const h0 = await p.evaluate(() => (window as any).__fpGun.hands())
  const fireAt = phone ? await p.evaluate(() => { const r = document.querySelector('[data-touch="fire"]')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null }) : { x: 640, y: 380 }
  ok(!!fireAt, `${L}: a fire control (${phone ? 'the fire button' : 'the mouse'})`)
  const cdp = await p.createCDPSession()
  const press = () => phone ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [fireAt!] }) : p.mouse.down(), lift = () => phone ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : p.mouse.up()
  const tr = () => p.evaluate(() => { const c = (window as any).__ather.combat(); return { ammo: c.keeper.ammo, rel: Math.round(c.keeper.reloading * 100) / 100, clip: c.gun.clip, id: c.gun.id, since: Math.round(c.keeper.sinceShot * 100) / 100, down: c.keeper.wasDown, clock: Math.round(c.clock * 10) / 10, cd: c.gun.fireCd, mana: c.mana?.cur ?? null } })
  const trace: unknown[] = []
  await press()
  const emptied = await poll(async () => { const t = await tr(); if (trace.length < 12) trace.push(t); return t.ammo === 0 || t.rel > 0 }, 240000)   // combat time can run far behind wall time in a headless browser (dt clamped)
  if (!emptied) console.log('  trace', JSON.stringify(trace))
  await sleep(120); await p.screenshot({ path: `${out}/${L}-6-fire.png` })
  await lift()
  const tw = await p.evaluate(() => (window as any).__fpGun.twins())
  const hands = (await p.evaluate(() => (window as any).__fpGun.hands())).slice(h0.length)
  ok(emptied, `${L}: held, the clip of 4 empties into the reload`)
  ok(hands.length >= 4 && hands.startsWith('lrlr') && !/ll|rr|-/.test(hands), `${L}: rounds alternate guns, left first (${hands})`)
  ok(!!tw && tw.at.left > 0 && tw.at.right > 0, `${L}: each gun kicked on its own round (at L ${Math.round(tw?.at?.left ?? 0)}, R ${Math.round(tw?.at?.right ?? 0)})`)
  ok(await poll(async () => { const t = await tr(); return t.rel === 0 && t.ammo === t.clip }, 120000), `${L}: the reload brings both guns back full (${JSON.stringify(await tr())})`)
  await p.close()
}
try { for (const phone of legs) await leg(phone) } catch (e) { ok(false, String(e).slice(0, 300)) }
ok(errs.length === 0, `page errors: ${errs.slice(0, 4).join(' | ') || 0}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
