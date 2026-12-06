// BETA M413 FIX (Alex 12-06 "this is a third person perspective.. what we need is the first person view of the player with the
// table in front of them and the other players sitting around it"). Guest only, a solo table (nothing saved but local play coins).
//   desk 1280x800 + 1920x1080 (?table3d=1): ★ the camera IS at your seat (eye over seat 0, at the seated head height, looking down
//         at the table); ★ the three others SIT (lifted onto the stool, feet on the floor) at seats 1-3, all in view; your own body is
//         not drawn; ★ cards legible: your hand >= 90 px tall, each opponent's discard slot >= 60 px, the three panels apart and on
//         screen; a drag looks round and SPRINGS BACK to the play view; shots a-start (+ b-mid at 1280).
//   match (1280): ★ a full quick match plays over the 3D table to the Play Again screen; ★ (s3) once the across player has a
//         discard, their face (middle 60% of the head) is clear of their name plate, hand and discard card (also asserted at start).
//   phone 390 + flag: still the 2D phone table, no canvas, not the desktop-only card.        0 page errors.
//   M490 FIX (12-06): your own turn now goes OVERHEAD (and the match starts on your turn), so the legibility block reads the
//   overhead view at the start, and the first-person + face asserts read your SEAT after your first discard (the camera's way back);
//   the pile assert now asks the 2D draw button to sit over the 3D pile (the old "between the across panel and your slot" was the
//   seated 2D layout's). Same asserts otherwise.
//   npx tsx scripts/m413-fix-firstperson-check.mts [--url https://ather.games] [--out docs/looks/m413-fix-2026-12-06] [--leg all|desk|match|phone]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m413-fix-2026-12-06'), leg = flag('--leg', 'all')
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-webgl'] })
let fail = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = []

async function sitDown(p: Page, phone: boolean) {
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(1000)
  for (const el of await p.$$('button')) {
    if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await el.tap() : await el.click(); break }
  }
  return p.waitForSelector('[data-testid="magii-draw"]', { timeout: 30000 }).then(() => true, () => false)
}
async function open(w: number, h: number, phone: boolean, q: string) {
  const p = await br.newPage()
  await skipMagiTutorial(p)
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  p.on('pageerror', e => errs.push(`${w}${q}: ${e}`))
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: w, height: h })
  await p.goto(`${url}/magi${q}`, { waitUntil: 'networkidle2', timeout: 90000 })
  return p
}
type V3 = { x: number; y: number; z: number }
type T3 = { keepers: number; seats?: number[]; cam(): V3 & { yaw: number; pitch: number; fx: number; fy: number; fz: number }; seat?(i: number): { x: number; z: number }
  eye?(): V3; sitLift?: number; tableTop?: number; pose?(): { y: number; footY: number }[]; onScreen(): { x: number; y: number; inView: boolean }[]; drags(): number; calls(): number; tris(): number; fps(): number }
const t3 = <R,>(p: Page, f: (t: T3) => R) => p.evaluate(`(${f.toString()})(window.__magiTable3d)`) as Promise<R>
// M413 s3: the across player's face (the middle 60% of their head on screen) is not under their name plate, hand or discard card
async function acrossFace(p: Page) {
  return p.evaluate(() => {
    const t = (window as unknown as { __magiTable3d?: { faces?(): ({ seat: number; l: number; t: number; r: number; b: number } | null)[] } }).__magiTable3d
    const f = t?.faces?.().find(q => q?.seat === 2); if (!f) return null
    const w = f.r - f.l, h = f.b - f.t, inner = { l: f.l + w * 0.2, t: f.t + h * 0.2, r: f.r - w * 0.2, b: f.b - h * 0.2 }
    const across = document.querySelector('[data-magi-opps] > :nth-child(2)')!
    const disc = across.querySelector('[data-testid="m376-seat-discard"]')!
    const parts = [across.children[0], across.children[1], disc.lastElementChild!].map(e => e.getBoundingClientRect())
    const hit = parts.filter(r => r.width > 0 && r.left < inner.r && r.right > inner.l && r.top < inner.b && r.bottom > inner.t)
    const hasDiscard = !!disc.querySelector('img, [data-card], button') || disc.lastElementChild!.className.indexOf('border-dashed') < 0
    const clipT = document.querySelector('.magii-table')!.getBoundingClientRect().top, nameT = across.children[0].getBoundingClientRect().top
    return { nameShown: nameT >= clipT - 0.5, face: [f.l, f.t, f.r, f.b].map(Math.round), onScr: f.l >= 0 && f.t >= 0 && f.r <= innerWidth && f.b <= innerHeight, hit: hit.map(r => [r.left, r.top, r.right, r.bottom].map(Math.round)), hasDiscard }
  })
}

/** M490 FIX: wait (every frame) for the view blend to settle at `ov` (0 your seat, 1 overhead) */
const viewAt = (p: Page, ov: number, ms: number) => p.waitForFunction((o: number) => (window as unknown as { __magiTable3d?: { view?(): { ov: number } } }).__magiTable3d?.view?.().ov === o, { timeout: ms, polling: 'raf' }, ov).then(() => true, () => false)
async function oneTurn(p: Page) {
  await p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 60000, polling: 100 }).catch(() => {})
  await (await p.$('[data-testid="magii-draw"]'))?.click()
  await p.waitForSelector('[data-testid="magii-pending-card"] button', { timeout: 10000 }).catch(() => {})
  await sleep(400)
  await (await p.$('[data-testid="magii-pending-card"] button'))?.click(); await sleep(250)
  const disc = await p.$('[data-testid="m388-discard"]')
  if (disc) await disc.click(); else await (await p.$('[data-testid="magii-pending-card"] button'))?.click()
}

async function desk(w: number, h: number) {
  console.log(`── desk ${w}x${h}, ?table3d=1`)
  const p = await open(w, h, false, '?table3d=1')
  ok(await sitDown(p, false), `${w}: seated, the board is up`)
  ok(await p.waitForSelector('[data-testid="magi-table3d-canvas"]', { timeout: 30000 }).then(() => true, () => false), `${w}: the 3D canvas mounts`)
  ok(await viewAt(p, 1, 20000), `${w}: (M490 FIX) your turn at the start: the overhead view`)
  await sleep(1500)
  // legibility
  const L = await p.evaluate(() => {
    const hand = [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => e.getBoundingClientRect().height)
    const disc = [...document.querySelectorAll('[data-testid="m376-seat-discard"]')].map(e => { const c = e.lastElementChild!.getBoundingClientRect(); return { h: c.height, x: c.left + c.width / 2, y: c.top + c.height / 2 } })
    const panels = [...document.querySelectorAll('[data-magi-opps] > *')].map(e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } })
    const handTop = Math.min(...[...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => e.getBoundingClientRect().top))
    const pr = document.querySelector('[data-magi-pile] button, [data-magi-pile] [data-testid="magii-draw"]')?.getBoundingClientRect() ?? document.querySelector('[data-magi-pile]')!.getBoundingClientRect()
    const sr = document.querySelector('[data-testid="m376-pending-slot"]')!.getBoundingClientRect(), ar = document.querySelector('[data-magi-opps] > :nth-child(2)')!.getBoundingClientRect()
    const pile = { t: pr.top, b: pr.bottom, l: pr.left, r: pr.right, h: pr.height, slotT: sr.top, acrossB: ar.bottom }
    const dr = document.querySelector('[data-testid="magii-draw"]')!.getBoundingClientRect(), hit = document.elementFromPoint(dr.left + dr.width / 2, dr.top + dr.height / 2)
    const drawOnTop = !!hit && !!hit.closest('[data-testid="magii-draw"]')
    return { hand, disc, panels, handTop, pile, drawOnTop, vw: innerWidth, vh: innerHeight }
  })
  ok(L.handTop > L.vh * 0.72, `★ ${w}: your hand sits along the bottom of the screen, under the table (top ${Math.round(L.handTop)} of ${L.vh})`)
  const pile3 = await t3(p, t => (t as unknown as { cards(): { pile: { x: number; y: number; visible: boolean } } }).cards().pile)
  const pc = { x: (L.pile.l + L.pile.r) / 2, y: (L.pile.t + L.pile.b) / 2 }
  ok(pile3.visible && Math.hypot(pile3.x - pc.x, pile3.y - pc.y) < 24 && L.pile.b <= L.pile.slotT && L.pile.h >= 60, `★ ${w}: (M490 FIX) the draw button sits over the 3D pile on the table, above your choice slot, >= 60 px (button ${Math.round(pc.x)},${Math.round(pc.y)} vs pile ${Math.round(pile3.x)},${Math.round(pile3.y)}; ${Math.round(L.pile.t)}-${Math.round(L.pile.b)}, slot top ${Math.round(L.pile.slotT)})`)
  ok(L.drawOnTop, `${w}: nothing covers the draw pile (a click lands on it)`)
  ok(L.hand.length >= 8 && Math.min(...L.hand) >= 90, `★ ${w}: your hand is legible (${L.hand.length} cards, min ${Math.round(Math.min(...L.hand))} px tall)`)
  ok(L.disc.length === 3 && L.disc.every(d => d.h >= 60), `★ ${w}: each opponent's discard slot >= 60 px tall (${L.disc.map(d => Math.round(d.h)).join(',')})`)
  const apart = L.panels.length === 3 && L.panels.every((a, i) => L.panels.every((b, j) => i >= j || a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t))
  const onScr = L.panels.every(a => a.l >= 0 && a.r <= L.vw && a.t >= 0 && a.b <= L.vh)
  ok(apart && onScr, `★ ${w}: the three opponent panels sit apart and on screen ${JSON.stringify(L.panels.map(a => [a.l, a.t, a.r, a.b].map(Math.round)))}`)
  ok(L.disc.length === 3 && L.disc[0].x < L.vw / 2 && L.disc[2].x > L.vw / 2 && L.disc[1].y < Math.min(L.disc[0].y, L.disc[2].y), `${w}: left panel on the left, right on the right, across further up the table`)
  await p.screenshot({ path: `${out}/${w}-a-start.png` })
  // M490 FIX: your seat comes back after your discard: the first-person asserts read it there
  await oneTurn(p)
  ok(await viewAt(p, 0, 10000), `${w}: (M490 FIX) after your discard: back at your seat`)
  const k = await t3(p, t => ({ n: t.keepers, seats: t.seats ?? null, cam: t.cam(), eye: t.eye?.() ?? null, s0: t.seat?.(0) ?? null, lift: t.sitLift ?? 0, top: t.tableTop ?? 0, pose: t.pose?.() ?? null, scr: t.onScreen(), calls: t.calls(), tris: t.tris() }))
  k.cam.fx ??= NaN; k.cam.fy ??= NaN; k.cam.fz ??= NaN
  console.log(`   cam ${JSON.stringify(k.cam)} · seat0 ${JSON.stringify(k.s0)} · calls ${k.calls} tris ${k.tris}`)
  const atSeat = !!k.eye && !!k.s0 && Math.hypot(k.cam.x - k.s0.x, k.cam.z - k.s0.z) < 0.7 && Math.abs(k.cam.x - k.eye.x) < 0.02 && Math.abs(k.cam.z - k.eye.z) < 0.02 && Math.abs(k.cam.y - k.eye.y) < 0.02
  ok(atSeat, `★ ${w}: FIRST PERSON: the camera is at your seat (eye ${JSON.stringify(k.eye)}, within 0.7 m of seat 0's stool)`)
  ok(k.cam.y > k.top + 0.2 && k.cam.y < k.top + 0.9, `${w}: at a seated eye height over the table (eye y ${k.cam.y.toFixed(2)}, table top ${k.top.toFixed(2)})`)
  ok(k.cam.fz < -0.8 && k.cam.fy < -0.05 && Math.abs(k.cam.fx) < 0.05, `★ ${w}: looking across the table and down onto it (fwd ${k.cam.fx.toFixed(2)}, ${k.cam.fy.toFixed(2)}, ${k.cam.fz.toFixed(2)})`)
  ok(k.n === 3 && JSON.stringify(k.seats) === '[1,2,3]', `★ ${w}: three others at seats 1-3, your own body not drawn (${k.n} ${JSON.stringify(k.seats)})`)
  ok(!!k.pose && k.lift > 0 && k.pose.every(q => Math.abs(q.y - k.lift) < 1e-6 && q.footY < 0.2), `★ ${w}: all three SIT (on the stool, feet on the floor) ${JSON.stringify(k.pose)}`)
  ok(k.scr.length === 3 && k.scr.every(s => s.inView), `★ ${w}: all three in view (${JSON.stringify(k.scr.map(s => [Math.round(s.x), Math.round(s.y)]))})`)
  ok(k.calls > 0 && k.calls <= 80, `${w}: <= 80 draw calls (${k.calls})`)
  const F = await acrossFace(p)
  ok(!!F && F.onScr && F.hit.length === 0, `★ ${w}: the across player's face is in view and clear of their panel (face ${JSON.stringify(F?.face)}, covered by ${JSON.stringify(F?.hit)})`)
  ok(!!F?.nameShown, `${w}: the across name plate is not clipped off the top of the board`)
  await p.screenshot({ path: `${out}/${w}-a-seated.png` })
  // look round: a drag on open space (left margin) turns the head; let go and it springs back to the play view
  const ox = 12, oy = Math.round(h * 0.55)
  await p.mouse.move(ox, oy); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(ox + i * 20, oy - i * 3); await sleep(16) }
  const mid = await t3(p, t => t.cam())
  await p.mouse.up()
  ok(Math.abs(mid.yaw) > 0.3, `${w}: a drag looks round (yaw ${mid.yaw}, pitch ${mid.pitch})`)
  await sleep(3500)
  const back = await t3(p, t => t.cam())
  ok(back.yaw === 0 && back.pitch === 0, `★ ${w}: let go and the view springs back to the play view (yaw ${back.yaw}, pitch ${back.pitch})`)
  return p
}

async function playMatch(p: Page) {
  let turns = 0, over = false, midShot = false, faceSeen: Awaited<ReturnType<typeof acrossFace>> = null
  const t0 = Date.now()
  while (Date.now() - t0 < 480000 && turns < 70) {
    const r = await p.waitForFunction(() => {
      if (/Play Again/.test(document.body.innerText) || document.querySelector('[data-testid="f2-magi-moment"]')) return 'over'
      const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null
      return b && !b.disabled ? 'turn' : false
    }, { timeout: 90000, polling: 100 }).then(h => h.jsonValue(), () => 'stuck')
    if (r === 'over') { over = await p.waitForFunction(() => /Play Again/.test(document.body.innerText), { timeout: 10000 }).then(() => true, () => false); break }
    if (r === 'stuck') { console.log('stuck: no turn, no game over in 90 s'); break }
    turns++
    await (await p.$('[data-testid="magii-draw"]'))?.click()
    await p.waitForSelector('[data-testid="magii-pending-card"] button', { timeout: 10000 }).catch(() => {})
    await sleep(400)
    if (turns === 3 && !midShot) { await p.screenshot({ path: `${out}/1280-b-mid-hand.png` }); midShot = true }
    const complete = await p.$eval('[data-testid="m376-call"]', e => e.className.includes('bg-gold')).catch(() => false)
    if (complete) { await (await p.$('[data-testid="m376-call"]'))?.click(); await sleep(500); continue }
    await (await p.$('[data-testid="magii-pending-card"] button'))?.click(); await sleep(250)
    const disc = await p.$('[data-testid="m388-discard"]')
    if (disc) await disc.click(); else await (await p.$('[data-testid="magii-pending-card"] button'))?.click()
    await sleep(300)
    // M490 FIX: the face is read at your seat (after the discard), not overhead
    if (!faceSeen?.hasDiscard && await viewAt(p, 0, 6000)) { const F = await acrossFace(p); if (F?.hasDiscard) faceSeen = F }
  }
  if (!over) over = await p.evaluate(() => /Play Again/.test(document.body.innerText))
  await sleep(1500)
  await p.screenshot({ path: `${out}/1280-c-end.png` })
  ok(!!faceSeen && faceSeen.onScr && faceSeen.hit.length === 0, `★ once the across player has a discard, their face stays clear of their panel (face ${JSON.stringify(faceSeen?.face)}, covered by ${JSON.stringify(faceSeen?.hit)})`)
  ok(over, `★ a full quick match plays over the 3D table to Play Again (${turns} of my turns, ${Math.round((Date.now() - t0) / 1000)} s)`)
}

try {
  if (leg === 'all' || leg === 'desk' || leg === 'match') {
    const p = await desk(1280, 800)
    if (leg !== 'desk') await playMatch(p)
    await p.close()
  }
  if (leg === 'all' || leg === 'desk') { const p = await desk(1920, 1080); await p.close() }
  if (leg === 'all' || leg === 'phone') {
    console.log('── phone 390, ?table3d=1')
    const p = await open(390, 844, true, '?table3d=1')
    ok(await sitDown(p, true), 'seated (phone table)')
    ok(await p.waitForSelector('[data-testid="m376-phone-table"]', { timeout: 15000 }).then(() => true, () => false), '★ 390: still the 2D phone table')
    await sleep(2000)
    ok(!(await p.$('canvas')) && !(await p.$('[data-magi-table3d]')), '390 + flag: no canvas, no 3D host')
    ok(new URL(p.url()).pathname === '/magi' && !/desktop-only/.test(p.url()), `390: not sent to the desktop-only card (${p.url()})`)
    await p.screenshot({ path: `${out}/390-phone.png` })
    await p.close()
  }
  ok(errs.length === 0, `0 page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
