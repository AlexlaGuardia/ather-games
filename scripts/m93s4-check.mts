// Check (BETA M93 s4): a fitted sigil TUNES the gun. (A) Wilds: a keeper (birth Star) whose Repeater carries [star, life]: the
// Armory window shows the sigil, the tuned reload time and half the M78 reload mana (Star first = the birth rune); drawn, the
// combat gun IS the tuned gun (reloadTime, reloadPay) and a reload spends exactly reloadPay. (B) Enchant Temple: RE-CUT with a new
// blank replaces the sigil ([star, life] -> [stone]); the blank is spent, Stone's letter too, the old letters do not come back.
//   npx tsx scripts/m93s4-check.mts  (URL= to point elsewhere; prod via tools/edesk-check.sh). Writes /tmp/m93s4-<n>.png
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorByKey } from '../src/app/shimmer/open/business/doors'
import { letterItem } from '../src/app/shimmer/open/business/letters'
import { newInv, give } from '../src/app/shimmer/open/shared/inventory'
import { DOOR_ASK } from '../src/app/shimmer/open/continent/door-talk'
import { SIGIL_CUT_FEE } from '../src/app/shimmer/open/business/idris'
import { IDRIS_LINES_02E } from '../src/app/shimmer/open/business/idris-lines'
import { RANGE_GUNS } from '../src/app/shimmer/open/shared/gunplay'
import { armedGun } from '../src/app/shimmer/open/shared/gun-sigil'
import { ECON } from '../src/app/shimmer/open/shared/vitals-economy'
import { gunMoveMult } from '../src/app/shimmer/open/shared/gun-sigil'
import { STOWED_SPEED } from '../src/app/shimmer/open/shared/stance'
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const LO = { v: 1, guns: ['charred-rifle', 'repeater'], primary: 'repeater', secondary: null, kael: true,
  vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove',
  fit: { repeater: { sigil: ['star', 'life'] } } }
const rep = RANGE_GUNS.find(g => g.id === 'repeater')!, want = armedGun(rep, LO as never, 'star')
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const URL = process.env.URL ?? 'https://ather.games'
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
let fails = 0, shot = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await wait(500) } return false }
ok(want.reloadTime < rep.reloadTime && Math.abs(want.reloadPay! - ECON.reloadMana / 2) < 1e-9, `expected tuning: reload ${rep.reloadTime} -> ${want.reloadTime.toFixed(3)} s, mana ${ECON.reloadMana} -> ${want.reloadPay}`)

// ── (A) the Wilds: Armory + the gun in hand ──
{
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 760 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((lo: string) => { if (sessionStorage.getItem('s4')) return; sessionStorage.setItem('s4', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.loadout.v1', lo) }, JSON.stringify(LO))
  await p.goto(`${URL}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat, { timeout: 240000 }); await wait(4000)
  await p.keyboard.press('KeyP'); await wait(1500)
  const card = await p.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-gun-stats="repeater"]'); if (!e) return null
    return { sigil: e.querySelector('[data-stat-sigil]')?.getAttribute('data-stat-sigil'), mana: Number(e.querySelector('[data-stat-sigil]')?.getAttribute('data-reload-mana')), reload: e.querySelector('[data-stat="reload"]')?.textContent, tuned: [...e.querySelectorAll<HTMLElement>('[data-tuned]')].map(t => t.dataset.tuned) } })
  ok(card?.sigil === 'star,life', `Armory: the sigil shows (${card?.sigil})`)
  ok(card?.mana === want.reloadPay, `Armory: reload mana ${card?.mana} (half the dial: Star first)`)
  ok(!!card?.reload?.includes(String(+want.reloadTime.toFixed(2))), `Armory: tuned reload time (${card?.reload})`)
  ok(!!card?.tuned.includes('reloadSpeed') && !!card?.tuned.includes('velocity'), `Armory: the tuned stats listed (${card?.tuned.join(',')})`)
  await p.screenshot({ path: `/tmp/m93s4-${++shot}.png` })
  await p.keyboard.press('KeyP'); await wait(900)
  await p.mouse.click(640, 380); await wait(800)
  await p.keyboard.down('KeyR'); await wait(80); await p.keyboard.up('KeyR'); await wait(1200)
  const G = () => p.evaluate(() => { const c = (window as any).__ather.combat(); return { id: c.gun.id, reloadTime: c.gun.reloadTime, pay: c.gun.reloadPay, projSpeed: c.gun.projSpeed } })
  ok(await poll(async () => (await G()).id === 'repeater'), `drawn: the combat gun is the Repeater (${(await G()).id})`)
  const g = await G()
  ok(Math.abs(g.reloadTime - want.reloadTime) < 1e-9 && g.pay === want.reloadPay && Math.abs(g.projSpeed - want.projSpeed) < 1e-9, `in hand: tuned (reload ${g.reloadTime}, pay ${g.pay}, speed ${g.projSpeed})`)
  // a reload spends exactly reloadPay from the keeper's bar
  const spent = await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.ammo = 0; c.keeper.reloading = 0; const m = c.mana; const before = m.cur; c.events.length = 0
    const host = (window as any).__ather; return { before, has: typeof host.reloadNow === 'function' } })
  await p.keyboard.down('KeyE'); await wait(100); await p.keyboard.up('KeyE'); await wait(600)   // M176 (ef995b63): E reloads, R is the stance's
  const after = await p.evaluate(() => (window as any).__ather.combat().mana.cur)
  ok(Math.abs(spent.before - after - want.reloadPay!) < 1e-6, `a reload spent ${(spent.before - after).toFixed(3)} mana (want ${want.reloadPay})`)
  await p.close()
}

// ── (C) M93 s5: MOBILITY. A Repeater with [breeze] (+Mobility): the Armory shows it in play and the walker's speed with the gun
//    drawn is the sigil's moveMult (stowed = STOWED_SPEED; drawn = moveMult; same frame stats both sides, so the ratio is exact) ──
{
  const LOM = { ...LO, fit: { repeater: { sigil: ['breeze'] } } }, mv = gunMoveMult(LOM as never, 'repeater', 'star')
  ok(mv > 1, `expected mobility: Breeze -> moveMult ${mv}`)
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 760 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((lo: string) => { if (sessionStorage.getItem('s5')) return; sessionStorage.setItem('s5', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.loadout.v1', lo) }, JSON.stringify(LOM))
  await p.goto(`${URL}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat, { timeout: 240000 }); await wait(4000)
  await p.keyboard.press('KeyP'); await wait(1500)
  const card = await p.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-gun-stats="repeater"]'); if (!e) return null
    const m = e.querySelector<HTMLElement>('[data-tuned="mobility"]')
    return { move: Number(e.querySelector('[data-stat-sigil]')?.getAttribute('data-move-mult')), mob: m?.textContent ?? null, mult: Number(m?.dataset.mult) } })
  ok(card?.move === mv, `Armory: move mult ${card?.move} (want ${mv})`)
  ok(!!card?.mob && !card.mob.includes('soon') && Math.abs(card.mult - mv) < 1e-3, `Armory: mobility listed in play (${card?.mob})`)
  await p.screenshot({ path: `/tmp/m93s4-${++shot}.png` })
  await p.keyboard.press('KeyP'); await wait(900)
  await p.mouse.click(640, 380); await wait(800)
  const S = () => p.evaluate(() => { const a = (window as any).__ather; return { kind: a.stance().kind as string, mult: a.speedMult() as number } })
  const s0 = await S()
  await p.keyboard.down('KeyR'); await wait(80); await p.keyboard.up('KeyR'); await wait(1200)
  ok(await poll(async () => (await S()).kind === 'weapon' && (await p.evaluate(() => (window as any).__ather.combat().gun.id)) === 'repeater'), 'drawn: the Repeater is out')
  const s1 = await S()
  // M93 s6: speedMult() is the page's LIVE lc.speedMult (no re-derivation). Stowed = STOWED_SPEED x frame; a gun out = 1 x frame
  // x the sigil's moveMult, so Breeze (+10%) makes the keeper FASTER with the gun out than the same gun with no sigil (frame x 1),
  // still under hands-free (the stowed bonus is the larger, by design).
  // M369 A (Alex 12-03, the play3d math): a drawn gun is the hands-free baseline x its hipMove, so drawn / stowed = hipMove x moveMult
  // (was mv / STOWED_SPEED under the old 'drawn = 1' rule). Breeze still beats the same gun with no sigil (baseline x hipMove).
  const hip = RANGE_GUNS.find(g => g.id === 'repeater')!.hipMove
  ok(s1.mult > s0.mult * hip + 1e-6, `walker: drawn with Breeze ${s1.mult.toFixed(4)} beats drawn with no sigil ${(s0.mult * hip).toFixed(4)}`)
  ok(s0.kind === 'stowed' && Math.abs(s1.mult / s0.mult - mv * hip) < 1e-9, `walker: stowed ${s0.mult.toFixed(4)} -> drawn ${s1.mult.toFixed(4)} (ratio ${(s1.mult / s0.mult).toFixed(4)}, want ${(mv * hip).toFixed(4)} = moveMult x hipMove)`)
  await p.close()
}

// ── (B) the Temple: re-cut with a new blank ──
{
  let inv = newInv(); inv = give(inv, 'sigil_blank', 1).inv; inv = give(inv, letterItem('stone'), 1).inv
  // M93 s6: seed BEFORE any page script, in a fresh context (as A/C do). The old seed wrote the bag from a loaded /ather page and
  // that page's own bag save landed after it, so the Temple saw no Stone letter and no blank: no pick, no cut (leg B, 11-23 on).
  const p: Page = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((invJson: string, loJson: string) => { if (sessionStorage.getItem('s4b')) return; sessionStorage.setItem('s4b', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.inv.v1', invJson); localStorage.setItem('open.loadout.v1', loJson); localStorage.removeItem('ather:trade:trial-ledger'); localStorage.setItem('open.idris.met', '1') }, JSON.stringify(inv), JSON.stringify(LO))
  await p.setViewport({ width: 1280, height: 800 })
  await p.goto(`${URL}/shimmer/open/continent?hour=12`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market, { timeout: 240000 }); await wait(2000)
  await p.keyboard.press('KeyW'); await wait(500)
  const key = 'front:enchant-temple'
const goTo = async () => {
  const d = doorByKey(R, key)!, fx = Math.cos(d.b.yaw), fz = Math.sin(d.b.yaw), yaw = Math.atan2(fx, fz)
  await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), d.at.x, d.at.z); await wait(6000)
  await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), d.at.x + fx, d.at.z + fz, yaw); await wait(3000)
  ok(await poll(async () => await p.evaluate(() => (window as any).__market.reach()) === 'front:enchant-temple'), 'the Temple door in reach')
  await p.keyboard.press('KeyE')
}
const marks = () => p.evaluate(() => JSON.parse(localStorage.getItem('ather:trade:trial-ledger') ?? '{"marks":1500}').marks ?? 1500)
const bagHas = (id: string) => p.evaluate((id) => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots as any[]).filter(Boolean).filter(s => s.id === id).reduce((a, s) => a + s.n, 0), id)
const sigil = () => p.evaluate(() => JSON.parse(localStorage.getItem('open.loadout.v1') ?? '{}').fit?.repeater?.sigil ?? null)
const answers = () => p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').replace('›', '').trim()))
const answer = async (label: string) => { await p.evaluate((l) => ([...document.querySelectorAll<HTMLElement>('[data-talk-option]')].find(e => (e.textContent ?? '').includes(l)))?.click(), label); await wait(900) }
const lines = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-panel="idris-panel"] [data-idris-line]')].map(e => e.dataset.idrisLine))
const click = (sel: string) => p.evaluate((s) => { const b = document.querySelector<HTMLElement>(`${s} button`) ?? document.querySelector<HTMLElement>(s); if (!b || (b as HTMLButtonElement).disabled) return false; b.click(); return true }, sel)
const openIdris = async () => {
  await goTo()
  ok(await poll(async () => (await answers()).includes(DOOR_ASK.idris), 15000), `the Temple's answers carry Idris: ${(await answers()).join(' / ')}`)
  await answer(DOOR_ASK.idris)
  await answer('…')   // 89c91694: Idony's reply bubble (DOOR_REPLY.idris) stands between the ask and Idris's panel
  ok(await poll(async () => !!(await p.$('[data-panel="idris-panel"]')), 15000), "Idris's counter opens")
}
  const startMarks = await marks()
  await openIdris()
  ok(JSON.stringify(await sigil()) === '["star","life"]', 'the Repeater arrives with [star, life]')
  const had = { blank: await bagHas('sigil_blank'), stone: await bagHas(letterItem('stone')) }
  ok(had.blank === 1 && had.stone === 1, `the bag arrives with 1 blank + 1 Stone letter (${had.blank}, ${had.stone})`)
  ok(await click('[data-idris-recut]'), 'New sigil pressed'); await wait(400)
  ok(!!(await p.$('[data-idris-recut="on"]')) && !!(await p.$('[data-idris-recut-note]')), 're-cut on: the warning shows')
  // lark batch 12-02e (SIGNED 03c93a0): Idris says idris.recut in place of greet.repeat + the bark while re-cut is on
  const say = await p.evaluate(() => ({ recut: document.querySelector('[data-idris-line="idris.recut"]')?.textContent ?? '', repeat: !!document.querySelector('[data-idris-line="idris.greet.repeat"]'), bark: !!document.querySelector('[data-idris-bark]') }))
  ok(say.recut.includes(IDRIS_LINES_02E['idris.recut']!) && !say.repeat && !say.bark, `re-cut on: Idris says the re-cut line, no repeat greet / bark (${JSON.stringify(say)})`)
  const pickedStone = await click('[data-idris-letter="stone"]')
  ok(pickedStone, `pick Stone (letters shown: ${await p.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('[data-idris-letter]')].map(b => b.dataset.idrisLetter + (b.disabled ? '(off)' : '')).join(',') || 'none')})`); await wait(300)
  ok(await click('[data-idris-cut]'), 'Cut it'); await wait(400)
  ok(await p.evaluate(() => (document.querySelector('[data-idris-confirm]')?.textContent ?? '').includes('replaces the old sigil')), 'confirm names the replacement')
  await p.screenshot({ path: `/tmp/m93s4-${++shot}.png` })
  ok(await click('[data-idris-do]'), 'confirmed'); await wait(1200)
  ok(JSON.stringify(await sigil()) === '["stone"]', `re-cut: the sigil is now ${JSON.stringify(await sigil())}`)
  // M93 s6: SPENT means it was there and the cut took it: the bag held 1 of each before, the sigil changed, now 0 (a bag that never
  // had them read 0 too, which let this pass with no cut at all)
  const now = { blank: await bagHas('sigil_blank'), stone: await bagHas(letterItem('stone')), star: await bagHas(letterItem('star')), life: await bagHas(letterItem('life')) }
  ok(pickedStone && had.blank === 1 && had.stone === 1 && JSON.stringify(await sigil()) === '["stone"]' && now.blank === 0 && now.stone === 0 && now.star === 0 && now.life === 0,
    `the blank + Stone spent (${had.blank}->${now.blank}, ${had.stone}->${now.stone}), the old letters not returned (star ${now.star}, life ${now.life})`)
  ok((await marks()) === startMarks - SIGIL_CUT_FEE, `one fee (${startMarks} -> ${await marks()})`)
  await p.screenshot({ path: `/tmp/m93s4-${++shot}.png` })
}
ok(errs.length === 0, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails ? `FAIL (${fails})` : 'PASS')
await br.close()
process.exit(fails ? 1 : 0)
