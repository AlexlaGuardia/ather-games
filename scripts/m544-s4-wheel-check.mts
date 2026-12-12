// M544 s4: the Voranyx WHEEL screen behind ?lives=1 (desktop 1280). Non-owner, a fresh browser profile (its own device store).
// off  /voranyx (no flag): no hall, no wheel (the arcade as today)
// f    hatch Ossel (water): the hall slot opens the wheel; all 76 nodes (72 + the 4 M557 spare skins) cut into the floor; own niche lit, foreign spokes
//      locked; shed 1 the only open node at 1 point; look shot `a-fresh`
// b    buy with points through the UI: shed 1 L1 -> L3 (stage `hatchling`), shed 2, forage, the water-mana second color
// j    a SECOND junction pair is refused (earth-water locked once water-mana is bought)
// l    legacy can't buy a shed (points 0, legacy 6: shed 2 refused `legacy`), but buys forage (legacy spent first)
// r    a reload keeps every level, the legacy left, the locked pair; look shot `b-mid`
// s4b  (review clarity fix) each node state carries its own class + a face that differs by SHAPE/fill (signature =
//      r/fill/stroke/width/dash); the legend shows the same 6 faces; costs >= 12 px on screen; the picked node gets a
//      bright ring; refusal order: 'not enough points' first, then 'legacy can't buy a shed'; a 390x844 portrait leg + shot
// s4d  (2nd review) 'can buy' only when affordable NOW: 0 points + 0 legacy -> zero open nodes; 0 points + legacy -> every
//      open node is legacy-paid and its price wears the legacy mark; a partly bought node's panel shows `L1 / 3 → L2`, a full
//      one `L3 / 3` + signed 'full', its cup a dark wedge; the own feed + coils named on the wheel (signed); 390x844: the cut
//      opens zoomed on the own spoke, every visible node a >= 24 px tap target, prices >= 11 px, the legend fully on screen
// n    a second serpent near radiant (4 sheds, shed 5 at L2, coils, a bolder second color) for the look shot `c-near-radiant`
// Run: npx tsx scripts/m544-s4-wheel-check.mts [--url https://ather.games] [--shots docs/looks/m544-s4-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const shot = async (p: Page, n: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 86 }) }
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => (window as unknown as Record<string, (...x: unknown[]) => unknown>)[f](...args), fn, a)
const has = (p: Page, sel: string) => p.evaluate((s) => !!document.querySelector(s), sel)
const attr = (p: Page, sel: string, a: string) => p.evaluate((s, k) => document.querySelector(s)?.getAttribute(k) ?? null, sel, a)
const text = (p: Page, sel: string) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel)
const lvl = async (p: Page, id: string) => Number(await attr(p, `[data-vx-node="${id}"]`, 'data-level'))
const st = (p: Page, id: string) => attr(p, `[data-vx-node="${id}"]`, 'data-state')
const pts = async (p: Page) => Number(await attr(p, '[data-vx-wheel-points]', 'data-vx-wheel-points'))
const leg = async (p: Page) => Number(await attr(p, '[data-vx-wheel-legacy]', 'data-vx-wheel-legacy'))
const pick = async (p: Page, id: string) => {
  // click the hollow itself (the <g> box can include the price label)
  const h = await p.$(`[data-vx-node="${id}"] circle:nth-of-type(2)`)
  if (!h) throw new Error(`no node ${id}`)
  await h.click(); await sleep(120)
}
const buy = async (p: Page, id: string) => {
  await pick(p, id)
  const before = await lvl(p, id)
  const dis = await p.evaluate((s) => (document.querySelector(s) as HTMLButtonElement | null)?.disabled ?? true, `[data-vx-buy="${id}"]`)
  if (dis) return { ok: false, why: await attr(p, `[data-vx-buy="${id}"]`, 'data-why') }
  await p.click(`[data-vx-buy="${id}"]`); await sleep(150)
  return { ok: (await lvl(p, id)) === before + 1, why: '' }
}

// s4b: the face signature of every node state on screen + the legend faces
const faces = (p: Page) => p.evaluate(() => {
  ;(globalThis as unknown as { __name?: unknown }).__name ??= (f: unknown) => f // tsx keepNames shim inside the page
  const sig = (c: Element | null) => c ? ['r', 'fill', 'stroke', 'stroke-width', 'stroke-dasharray'].map((a) => c.getAttribute(a) ?? '-').join('|') : 'none'
  const wheel: Record<string, string[]> = {}
  let classOk = true
  for (const g of document.querySelectorAll('[data-vx-node]')) {
    const st = g.getAttribute('data-state')!
    if (!g.classList.contains(`vx-node--${st}`)) classOk = false
    if (st === 'niche' || g.getAttribute('data-vx-node')!.startsWith('niche:')) continue
    const s = sig(g.querySelector(':scope > circle[data-face]'))
    ;(wheel[st] ??= []).includes(s) || wheel[st].push(s)
  }
  const legend: Record<string, string> = {}
  for (const it of document.querySelectorAll('[data-vx-legend-item]')) legend[it.getAttribute('data-vx-legend-item')!] = sig(it.querySelector('circle[data-face]'))
  return { wheel, legend, classOk }
})
const minCostPx = (p: Page) => p.evaluate(() => {
  const ts = [...document.querySelectorAll('[data-vx-cost]')].map((t) => parseFloat(getComputedStyle(t).fontSize) * ((t as SVGGraphicsElement).getScreenCTM()?.a ?? 0))
  return ts.length ? Math.min(...ts) : 0
})

// s4f: every on-wheel name sits off every cup, level pip and price (screen boxes, 1 px slack); a pre-s4f name is a bare
// <text data-vx-label> inside its node, so the selector still finds it and the assert can fail
const labelClear = (p: Page) => p.evaluate(() => {
  ;(globalThis as unknown as { __name?: unknown }).__name ??= (f: unknown) => f // tsx keepNames shim inside the page
  const box = (e: Element) => e.getBoundingClientRect()
  const hit = (a: DOMRect, b: DOMRect) => a.left + 1 < b.right && b.left + 1 < a.right && a.top + 1 < b.bottom && b.top + 1 < a.bottom
  const labs = [...document.querySelectorAll('[data-vx-label-text], text[data-vx-label]')]
  const obs = [...document.querySelectorAll('[data-vx-node] circle[data-face], [data-vx-node] [data-vx-pip], [data-vx-cost], [data-vx-node] > circle:first-of-type')]
  const bad: string[] = []
  for (const l of labs) for (const o of obs) if (hit(box(l), box(o))) bad.push(`${l.textContent}~${o.closest('[data-vx-node]')?.getAttribute('data-vx-node') ?? '?'}`)
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) if (hit(box(labs[i]), box(labs[j]))) bad.push(`${labs[i].textContent}~${labs[j].textContent}`)
  return { n: labs.length, bad }
})
// M544 smalls: the picked node's corner brackets never touch its own level pips or its price (screen boxes of each bracket leg, stroke
// included, vs each pip diamond's box); review s4f saw a pip sit on the lower legs
const selPipClear = (p: Page, id: string) => p.evaluate((id) => {
  ;(globalThis as unknown as { __name?: unknown }).__name ??= (f: unknown) => f
  const mk = document.querySelector(`[data-vx-sel-mark="${id}"]`) as SVGGElement | null
  const pips = [...document.querySelectorAll(`[data-vx-node="${id}"] [data-vx-pip]`)].map((e) => e.getBoundingClientRect())
  const price = [...document.querySelectorAll(`[data-vx-node="${id}"] [data-vx-cost], [data-vx-node="${id}"] [data-vx-legacy-mark]`)].map((e) => e.getBoundingClientRect())
  if (!mk) return { pips: pips.length, price: price.length, legs: 0, touch: -1 }
  const M = mk.getScreenCTM()!, hw = 1.5 * Math.hypot(M.a, M.b)
  const legs: { x0: number; y0: number; x1: number; y1: number }[] = []
  for (const path of mk.querySelectorAll('path')) {
    const n = (path.getAttribute('d')!.match(/-?[\d.]+/g) ?? []).map(Number)
    const q = [0, 2, 4].map((i) => new DOMPoint(n[i], n[i + 1]).matrixTransform(M))
    for (let i = 0; i < 2; i++) legs.push({ x0: Math.min(q[i].x, q[i + 1].x) - hw, x1: Math.max(q[i].x, q[i + 1].x) + hw, y0: Math.min(q[i].y, q[i + 1].y) - hw, y1: Math.max(q[i].y, q[i + 1].y) + hw })
  }
  let touch = 0
  for (const b of [...pips, ...price]) for (const l of legs) if (b.left < l.x1 && l.x0 < b.right && b.top < l.y1 && l.y0 < b.bottom) touch++
  return { pips: pips.length, price: price.length, legs: legs.length, touch }
}, id)
// s4f: the picked marker vs the can-buy face: no ring (unfilled circle) added to the picked node, a bracket shape instead
const selMark = (p: Page, id: string) => p.evaluate((id) => {
  ;(globalThis as unknown as { __name?: unknown }).__name ??= (f: unknown) => f // tsx keepNames shim inside the page
  // rings drawn AROUND the cup (unfilled, r > 16 = NODE_R + 4), not counting the can-buy pulse (it animates)
  const rings = (g: Element | null) => g ? [...g.querySelectorAll('circle')].filter((c) => c.getAttribute('fill') === 'none' && Number(c.getAttribute('r')) > 16 && !c.querySelector('animate')).length : -1
  const all = document.querySelectorAll('[data-vx-sel-mark]'), mk = all[0] ?? null, halo = document.querySelector('[data-vx-sel-halo]')
  const node = document.querySelector(`[data-vx-node="${id}"]`)
  const twin = [...document.querySelectorAll(`[data-vx-node][data-state="${node?.getAttribute('data-state')}"]`)].find((g) => g !== node && g.getAttribute('data-vx-node')!.split(':')[0] === id.split(':')[0]) ?? null
  return {
    marks: all.length, forId: mk?.getAttribute('data-vx-sel-mark') ?? '', shape: mk?.getAttribute('data-shape') ?? '', markCircles: mk ? mk.querySelectorAll('circle').length : -1,
    markStroke: mk?.querySelector('path')?.getAttribute('stroke') ?? '', haloFill: halo?.getAttribute('fill') ?? 'none', haloFor: halo?.getAttribute('data-vx-sel-halo') ?? '',
    rings: rings(node), twinRings: rings(twin), state: node?.getAttribute('data-state') ?? '', oldRing: document.querySelectorAll('[data-vx-sel-ring]').length,
  }
}, id)

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', DESK] })
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []
  p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) })
  const open = async (q: string) => {
    await p.goto(`${URL0}/voranyx?${q}`, { waitUntil: 'networkidle2', timeout: 60_000 })
    await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
    await sleep(700)
  }

  // ---- off ----
  await open('probe=1')
  ok(!(await has(p, '[data-vx-hall]')) && !(await has(p, '[data-vx-wheel]')) && !(await has(p, '[data-vx-wheel-open]')), 'off: no hall, no wheel without the flag')

  // ---- f: fresh serpent ----
  await open('lives=1&probe=1')
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Ossel')
  await p.click('[data-vx-niche="water"]'); await sleep(120)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  ok(await has(p, '[data-vx-wheel-open="0"]'), 'f: a living slot has the wheel button')
  ok(!(await has(p, '[data-vx-wheel-open="1"]')), 'f: an empty slot has no wheel button')
  await p.click('[data-vx-wheel-open="0"]'); await sleep(500)
  ok((await attr(p, '[data-vx-wheel]', 'data-vx-wheel')) === 'water', 'f: the wheel opens for the water serpent')
  ok((await p.$$('[data-vx-node]')).length === 76, `f: 76 nodes cut into the floor (72 + 4 M557 spare skins) (got ${(await p.$$('[data-vx-node]')).length})`)
  ok((await text(p, '[data-vx-wheel-name]')) === 'Ossel', 'f: the serpent name heads the wheel')
  ok((await st(p, 'niche:water')) === 'niche' && (await st(p, 'niche:mana')) === 'locked', 'f: own niche lit, a foreign niche locked')
  ok((await st(p, 'shed:earth:1')) === 'locked' && (await st(p, 'coil:storm:1')) === 'locked', 'f: foreign sheds + coils locked (bridges)')
  ok((await st(p, 'shed:water:1')) === 'short' && (await st(p, 'shed:water:2')) === 'far', 'f: 0 points: shed 1 short, shed 2 far')
  ok((await p.$$('[data-state="open"]')).length === 0, 's4d f: 0 points 0 legacy: zero can-buy nodes')
  {
    const lab = await p.evaluate(() => [...document.querySelectorAll('[data-vx-label]')].map((e) => `${e.getAttribute('data-vx-label')}=${e.textContent}`).sort().join(' '))
    // M557 s2 (a1082b954) names the spare skin on the wheel too (signed 12-11k 'spare skin'): 4 names since, not 3
    ok(lab === 'coil:water:1=coil coil:water:2=deep coil feed:inner:water-mana:water=water feed skin:water=spare skin', `s4d f: own feed + coils + spare skin named once on the wheel (${lab})`)
    const lc = await labelClear(p)
    ok(lc.n === 4 && lc.bad.length === 0, `s4f f: the 4 names sit off every cup, pip and price, never on each other (${lc.n} names; ${lc.bad.join(' ') || 'clear'})`)
  }
  {
    const z = await p.evaluate(() => [...document.querySelectorAll('[data-vx-zoom-btn]')].map((b) => `${b.textContent}:${b.getAttribute('aria-label')}:${b.getAttribute('title')}`).join(' '))
    ok(z === '+:zoom in:zoom in −:zoom out:zoom out', `s4f: zoom glyphs stay, named by signed 12-11h (${z})`)
    const lg = (await text(p, '[data-vx-legend-legacy]')).replace(/\s+/g, ' ').trim()
    ok(lg === '2legacy pays it' || lg === '2 legacy pays it', `s4f: legend row = diamond, 2, signed legacy pays it (${lg})`)
    ok(!lg.includes('=') && (await has(p, '[data-vx-legend-legacy] .rotate-45')), 's4f: no =, the hollow diamond sample stays')
  }
  // own spoke drawn upward from the hub
  const up = await p.evaluate(() => {
    const a = document.querySelector('[data-vx-node="shed:water:5"] circle:nth-of-type(2)')!.getBoundingClientRect()
    const b = document.querySelector('[data-vx-node="shed:water:1"] circle:nth-of-type(2)')!.getBoundingClientRect()
    return a.top < b.top && Math.abs(a.left - b.left) < 3
  })
  ok(up, 'f: the own spoke points up (shed 5 straight above shed 1)')
  await pick(p, 'shed:water:1')
  ok((await attr(p, '[data-vx-buy="shed:water:1"]', 'data-why')) === 'points', 'f: shed 1 with 0 points: buy refused (points)')
  ok((await attr(p, '[data-vx-node="shed:water:1"] [data-vx-cost]', 'data-vx-cost')) === 'dim', 's4b: a short node\'s price shows dimmer')
  await shot(p, 'a-fresh')
  await p.click('[data-vx-wheel-back]'); await sleep(250)
  ok(!(await has(p, '[data-vx-wheel]')) && (await has(p, '[data-vx-hall]')), 'f: back -> the hall')

  // ---- b: buy with points ----
  ok((await call(p, '__vxLifeGrant', 0, { points: 20, seeds: { mana: 150 } })) === true, 'b: grant 20 points + 150 mana seeds (probe)')
  await p.click('[data-vx-wheel-open="0"]'); await sleep(400)
  ok((await pts(p)) === 20, 'b: the wheel reads 20 points')
  ok((await st(p, 'shed:water:1')) === 'open', 'b: shed 1 open')
  ok(await has(p, '[data-vx-node="shed:water:1"] animate'), 's4b: the open node pulses')
  {
    // s4f: picking a CAN-BUY node: its face is unchanged (same rings) and the marker is the bracket, so picked != can buy
    const r0 = (await selMark(p, 'shed:water:1')).rings
    await pick(p, 'shed:water:1')
    const m = await selMark(p, 'shed:water:1')
    ok(m.state === 'open' && m.rings === r0 && m.forId === 'shed:water:1' && m.shape === 'bracket' && m.markCircles === 0,
      `s4f: a picked can-buy node keeps its own face (rings ${r0} -> ${m.rings}) + wears the bracket marker (${m.shape})`)
  }
  ok((await attr(p, '[data-vx-node="shed:water:1"] [data-vx-cost]', 'data-vx-cost')) === 'bright', 's4b: an open node\'s price is bright')
  let b = await buy(p, 'shed:water:1')
  ok(b.ok && (await pts(p)) === 19, `b: buy shed 1 L1 with points (20 -> ${await pts(p)})`)
  await buy(p, 'shed:water:1'); b = await buy(p, 'shed:water:1')
  ok(b.ok && (await lvl(p, 'shed:water:1')) === 3 && (await pts(p)) === 16, 'b: shed 1 L3 = the first shed (16 points left)')
  ok((await text(p, '[data-vx-wheel-stage]')) === 'hatchling', 'b: stage word `hatchling` (signed)')
  for (const id of ['shed:water:2', 'feed:inner:water-mana:water', 'perk:inner:water-mana:water']) ok((await buy(p, id)).ok, `b: buy ${id}`)
  ok((await pts(p)) === 10, `b: 10 points left (${await pts(p)})`)
  b = await buy(p, 'junction:inner:water-mana')
  ok(b.ok && (await pts(p)) === 5, 'b: buy second color water-mana L1 (5)')

  // ---- j: a second junction pair refused ----
  ok((await st(p, 'junction:inner:earth-water')) === 'locked', 'j: earth-water second color locked once water-mana is bought')
  await pick(p, 'junction:inner:earth-water')
  ok((await attr(p, '[data-vx-buy="junction:inner:earth-water"]', 'data-why')) === 'locked', 'j: buy refused (locked)')
  ok((await st(p, 'junction:outer:earth-water')) === 'locked', 'j: and its bolder second color')

  // ---- l: legacy refused on a shed ----
  ok((await call(p, '__vxLifeGrant', 0, { points: 0, legacy: 6 })) === true, 'l: points 0, legacy 6 (probe)')
  await sleep(200)
  ok((await leg(p)) === 6 && (await pts(p)) === 0, 'l: the wheel reads legacy 6, points 0')
  await pick(p, 'shed:water:2')
  // s4b: was data-why === 'legacy' alone (it hid 'not enough points'); now both, points first
  ok((await attr(p, '[data-vx-buy="shed:water:2"]', 'data-why')) === 'points legacy', `l: shed 2 L2 refused: points, then legacy (${await attr(p, '[data-vx-buy="shed:water:2"]', 'data-why')})`)
  const whyOrder = await p.evaluate(() => [...document.querySelectorAll('[data-vx-why-line]')].map((e) => e.textContent))
  ok(whyOrder.length === 2 && whyOrder[0] === 'not enough points' && /legacy/.test(whyOrder[1] ?? ''), `s4b l: refusal order points -> legacy (${whyOrder.join(' / ')})`)
  ok((await lvl(p, 'shed:water:2')) === 1, 'l: shed 2 still L1')
  {
    const pay = await p.evaluate(() => [...document.querySelectorAll('[data-state="open"]')].map((g) => ({ id: g.getAttribute('data-vx-node'), pay: g.getAttribute('data-pay'), mark: !!g.querySelector('[data-vx-legacy-mark]'), cost: Number(g.querySelector('[data-vx-cost]')?.textContent ?? 99) })))
    ok(pay.length > 0 && pay.every((o) => o.pay === 'legacy' && o.mark && o.cost <= 6), `s4d l: 0 points, legacy 6: every can-buy node is legacy-paid + marked + <= 6 (${pay.map((o) => `${o.id}:${o.pay}:${o.cost}`).join(' ')})`)
    ok(!pay.some((o) => o.id!.startsWith('shed:')), 's4d l: no shed wears can-buy on legacy')
  }
  b = await buy(p, 'feed:inner:water-mana:water')
  ok(b.ok && (await leg(p)) === 3 && (await lvl(p, 'feed:inner:water-mana:water')) === 2, 'l: legacy buys forage (feed L2, legacy 6 -> 3)')
  // s4d: shed 1 full, shed 2 partly bought
  await pick(p, 'shed:water:1')
  ok((await attr(p, '[data-vx-sel-level]', 'data-vx-sel-level')) === '3/3' && (await text(p, '[data-vx-sel-level]')) === 'level 3 of 3' && (await text(p, '[data-vx-sel-full]')) === 'full', `s4f: a full node's panel: signed level 3 of 3 + full (${await text(p, '[data-vx-sel-level]')} / ${await text(p, '[data-vx-sel-full]')})`)
  ok(!(await has(p, '[data-vx-node="shed:water:1"] [data-vx-wedge]')), 's4d: a full cup has no wedge')
  await pick(p, 'shed:water:2')
  ok((await attr(p, '[data-vx-sel-level]', 'data-vx-sel-level')) === '1/3' && (await text(p, '[data-vx-sel-level]')) === 'level 1 of 3', `s4f: a partly bought node's panel: signed level 1 of 3, no arrow (${await text(p, '[data-vx-sel-level]')})`)
  ok((await attr(p, '[data-vx-node="shed:water:2"] [data-vx-wedge]', 'data-vx-wedge')) === '1/3', 's4d: a partly bought cup shows the unbought wedge (1/3)')
  ok((await p.$$('[data-vx-node="shed:water:2"] [data-vx-pip="on"]')).length === 1 && (await p.$$('[data-vx-node="shed:water:2"] [data-vx-pip="off"]')).length === 2, 's4d: shed 2 pips 1 on, 2 off')
  {
    const F = await faces(p)
    const present = Object.keys(F.wheel)
    ok(F.classOk, 's4b: every node carries vx-node--<its state>')
    ok(present.every((k) => F.wheel[k].length === 1), `s4b: one face per state (${present.map((k) => `${k}:${F.wheel[k].length}`).join(' ')})`)
    const sigs = present.map((k) => F.wheel[k][0])
    ok(new Set(sigs).size === present.length && present.length >= 5, `s4b: ${present.length} states on the mid wheel, all faces distinct (${present.join(',')})`)
    for (const st of ['short', 'locked', 'far', 'owned']) ok(!!F.wheel[st], `s4b: mid wheel shows a ${st} node`)
    // gated is rare on this path: its face is read off the legend (the legend draws the wheel's own NodeCup)
    const L = F.legend, cut = (s: string) => (s ?? '').split('|')
    ok(new Set(Object.values(L)).size === 6, `s4b: the 6 legend faces are all distinct`)
    ok(cut(L.short)[4] === '-' && cut(L.gated)[4] !== '-', 's4b: short solid ring, gated dashed')
    ok(cut(L.far)[1] === 'none' && cut(L.short)[1] !== 'none', 's4b: far hollow, short filled dark')
    ok(Number(cut(L.locked)[0]) < Number(cut(L.short)[0]), 's4b: locked cup smaller than short')
    ok(Object.keys(F.legend).length === 6 && Object.keys(F.legend).every((k) => !F.wheel[k] || F.wheel[k][0] === F.legend[k]), `s4b: legend shows the 6 states with the wheel's own faces (${Object.keys(F.legend).join(',')})`)
    const px = await minCostPx(p)
    ok(px >= 12, `s4b: smallest price on the wheel ${px.toFixed(1)} px (>= 12)`)
    const m = await selMark(p, 'shed:water:2')
    ok(m.marks === 1 && m.forId === 'shed:water:2' && m.haloFor === 'shed:water:2', `s4f: exactly one picked marker, on shed 2 (${m.marks} / ${m.forId})`)
    ok(m.shape === 'bracket' && m.markCircles === 0 && m.oldRing === 0, `s4f: the picked marker is corner brackets, no ring (circles in it ${m.markCircles}, old rings ${m.oldRing})`)
    ok(m.haloFill !== 'none' && m.markStroke.toLowerCase() !== '#fff1d8', `s4f: a filled halo (${m.haloFill}) + panel-amber brackets (${m.markStroke}), not the can-buy white`)
    ok(m.rings === 0, `s4f: picking adds no ring around the cup (rings around picked ${m.state} shed 2: ${m.rings})`)
    const sp = await selPipClear(p, 'shed:water:2')
    ok(sp.pips === 3 && sp.price >= 1 && sp.legs === 8 && sp.touch === 0, `smalls: the picked node's brackets clear its 3 level pips + its price (${sp.pips} pips, ${sp.price} price, ${sp.legs} legs, ${sp.touch} touching)`)
    const lc = await labelClear(p)
    ok(lc.n === 4 && lc.bad.length === 0, `s4f mid: the 4 names clear of cups, pips, prices (${lc.n} names; ${lc.bad.join(' ') || 'clear'})`)
  }
  await shot(p, 'b-mid')

  // ---- r: reload keeps it ----
  await open('lives=1&probe=1')
  await p.click('[data-vx-wheel-open="0"]'); await sleep(500)
  ok((await lvl(p, 'shed:water:1')) === 3 && (await lvl(p, 'shed:water:2')) === 1, 'r: sheds kept after a reload')
  ok((await lvl(p, 'junction:inner:water-mana')) === 1 && (await lvl(p, 'feed:inner:water-mana:water')) === 2, 'r: second color + forage kept')
  ok((await leg(p)) === 3 && (await pts(p)) === 0, 'r: legacy 3, points 0 kept')
  ok((await st(p, 'junction:inner:earth-water')) === 'locked', 'r: the other pair still locked')
  ok((await p.$$('[data-state="open"][data-pay="points"]')).length === 0, 's4d r: points 0: no node can buy with points')
  ok((await text(p, '[data-vx-wheel-stage]')) === 'hatchling', 'r: stage kept')
  await p.click('[data-vx-wheel-back]'); await sleep(250)

  // ---- n: near radiant (look) ----
  await p.click('[data-vx-open="1"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Tamsk')
  await p.click('[data-vx-niche="storm"]'); await sleep(120)
  await p.click('[data-vx-hatch="1"]'); await sleep(400)
  ok((await call(p, '__vxLifeShed', 1, 4)) === true, 'n: Tamsk to 4 sheds (probe)')
  await call(p, '__vxLifeGrant', 1, { points: 70, seeds: { earth: 160 } })
  await p.click('[data-vx-wheel-open="1"]'); await sleep(500)
  const plan = ['shed:storm:5', 'shed:storm:5', 'coil:storm:1', 'coil:storm:1', 'coil:storm:1', 'coil:storm:2', 'coil:storm:2',
    'feed:inner:mana-storm:storm', 'feed:inner:mana-storm:storm', 'perk:inner:mana-storm:storm',
    'feed:inner:storm-earth:storm', 'perk:inner:storm-earth:storm', 'junction:inner:storm-earth', 'junction:inner:storm-earth',
    'feed:outer:storm-earth:storm', 'perk:outer:storm-earth:storm', 'junction:outer:storm-earth']
  let all = true
  for (const id of plan) { const r = await buy(p, id); if (!r.ok) { all = false; console.log(`  .. ${id}: ${r.why}`) } }
  ok(all, `n: 17 buys through the UI (points left ${await pts(p)})`)
  ok((await text(p, '[data-vx-wheel-stage]')) === 'glowing', 'n: stage `glowing` (4 sheds)')
  await pick(p, 'shed:storm:5')
  ok((await st(p, 'shed:storm:5')) === 'owned' && (await attr(p, '[data-vx-buy="shed:storm:5"]', 'data-why')) === '', 'n: the radiant shed is one buy away')
  ok((await text(p, '[data-vx-fx]')) === 'lets you grow bigger. the third level is a shed', `s4b: the picked shed says its signed 12-11f effect (${await text(p, '[data-vx-fx]')})`)
  ok((await text(p, '[data-vx-buy="shed:storm:5"]')) === 'buy', 's4b: buy button = signed voranyx.ui.buy')
  await shot(p, 'c-near-radiant')

  // ---- s4b: 390x844 portrait holds ----
  await p.click('[data-vx-wheel-back]'); await sleep(250)
  // open the wheel, then turn the viewport to 390 portrait (the hall's own 390 layout is not this check's subject)
  // the coming home screen (M544 s5) opens the wheel of the SELECTED slot: pick slot 0 first when its button isn't up
  if (!(await has(p, '[data-vx-wheel-open="0"]')) && (await has(p, '[data-vx-slot="0"]'))) { await p.click('[data-vx-slot="0"]'); await sleep(250) }
  await p.click('[data-vx-wheel-open="0"]'); await sleep(400)
  await p.setViewport({ width: 390, height: 844 })
  await sleep(800)
  const port = await p.evaluate(() => {
    const c = document.querySelector('[data-vx-wheel-cut]')!.getBoundingClientRect()
    const pan = document.querySelector('[data-vx-legend]')!.getBoundingClientRect()
    return { cw: c.width, ch: c.height, cl: c.left, cr: c.right, pw: pan.width, sw: document.documentElement.clientWidth }
  })
  ok(port.cl >= 0 && port.cr <= port.sw + 1 && Math.min(port.cw, port.ch) >= 300, `s4b 390: the cut fits the width (${port.cw.toFixed(0)}x${port.ch.toFixed(0)})`)
  ok(port.pw <= port.sw, `s4b 390: the legend fits (${port.pw.toFixed(0)} <= ${port.sw})`)
  const ppx = await minCostPx(p)
  ok(ppx >= 12, `s4b 390: smallest price ${ppx.toFixed(1)} px (>= 12)`)
  {
    const m = await p.evaluate(() => {
      ;(globalThis as unknown as { __name?: unknown }).__name ??= (f: unknown) => f
      const c = document.querySelector('[data-vx-wheel-cut]')!.getBoundingClientRect()
      const inView = (r: DOMRect) => r.left >= c.left && r.right <= c.right && r.top >= c.top && r.bottom <= c.bottom
      const hits = [...document.querySelectorAll('[data-vx-node] [data-vx-hit]')].map((h) => h.getBoundingClientRect()).filter(inView)
      const own = ['shed:water:1', 'shed:water:2', 'shed:water:3', 'shed:water:4', 'shed:water:5', 'coil:water:1', 'coil:water:2']
        .map((id) => document.querySelector(`[data-vx-node="${id}"] [data-vx-hit]`)!.getBoundingClientRect())
      const lg = document.querySelector('[data-vx-legend]')!.getBoundingClientRect()
      const items = [...document.querySelectorAll('[data-vx-legend-item], [data-vx-legend-legacy]')].map((e) => e.getBoundingClientRect())
      return {
        n: hits.length, all: document.querySelectorAll('[data-vx-node] [data-vx-hit]').length, minHit: Math.min(...hits.map((r) => Math.min(r.width, r.height))), ownIn: own.every(inView),
        lg: { t: lg.top, b: lg.bottom, l: lg.left, r: lg.right }, itemsIn: items.every((r) => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth),
        zoom: Number(document.querySelector('[data-vx-wheel-cut]')!.getAttribute('data-vx-zoom')), sh: innerHeight, sw: innerWidth,
      }
    })
    // s7b (12-12) MOVED: s4d opened a phone cut zoomed on the own spoke (>= 24 px hit discs), which cut the root node off at
    // 390x700; the wheel now opens WHOLE and a miss picks the nearest node within 12 px (a 24 px reach where the floor allows)
    ok(m.zoom === 1 && m.ownIn && m.n === m.all, `s7b 390: opens whole (zoom ${m.zoom}, ${m.n} of ${m.all} nodes in the cut, own spoke in: ${m.ownIn})`)
    {
      const r5 = await p.evaluate(() => { const r = document.querySelector('[data-vx-node="shed:water:5"] [data-vx-hit]')!.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.height / 2 } })
      await p.mouse.click(r5.x, r5.y - 10); await sleep(200)
      const got = await attr(p, '[data-vx-wheel-sel]', 'data-vx-wheel-sel')
      ok(r5.r < 10 && got === 'shed:water:5', `s7b 390: a click 10 px off shed 5 (hit disc r ${r5.r.toFixed(1)} px) still picks it (${got})`)
    }
    const vpx = await p.evaluate(() => {
      ;(globalThis as unknown as { __name?: unknown }).__name ??= (f: unknown) => f
      const c = document.querySelector('[data-vx-wheel-cut]')!.getBoundingClientRect()
      const ts = [...document.querySelectorAll('[data-vx-cost]')].filter((t) => { const r = t.getBoundingClientRect(); return r.left >= c.left && r.right <= c.right && r.top >= c.top && r.bottom <= c.bottom })
        .map((t) => parseFloat(getComputedStyle(t).fontSize) * ((t as SVGGraphicsElement).getScreenCTM()?.a ?? 0))
      return ts.length ? Math.min(...ts) : 0
    })
    ok(vpx >= 11, `s4d 390: visible prices >= 11 px (${vpx.toFixed(1)})`)
    ok(m.lg.t >= 0 && m.lg.b <= m.sh && m.lg.l >= 0 && m.lg.r <= m.sw && m.itemsIn, `s4d 390: the legend fully in the first viewport (${m.lg.t.toFixed(0)}..${m.lg.b.toFixed(0)} of ${m.sh})`)
    await p.click('[data-vx-zoom-btn="−"]'); await sleep(150)
    const z2 = Number(await attr(p, '[data-vx-wheel-cut]', 'data-vx-zoom'))
    ok(z2 < m.zoom, `s4d 390: the zoom-out button zooms out (${m.zoom} -> ${z2})`)
    await p.click('[data-vx-zoom-btn="+"]'); await sleep(150)
  }
  await pick(p, 'shed:water:2')
  {
    // s4d: the phone column stacks without overlap. s7 (12-12) MOVED 'back' from the bottom to the top of the column
    // (it fell below the fold at 390x844): back, cut, legend, points, picked node
    // s7b (12-12) MOVED: points + legacy sit on the back row (right of 'back'); with a node picked its panel takes the
    // legend's slot (legend hidden), so the column is back, cut, picked node, and points never overlaps 'back'
    const ov = await p.evaluate(() => ['[data-vx-wheel-back]', '[data-vx-wheel-cut]', '[data-vx-wheel-sel]']
      .map((q) => { const box = document.querySelector(q)!.getBoundingClientRect(); return [box.top, box.bottom] }))
    const stacked = ov.every((r, i) => i === 0 || r[0] >= ov[i - 1][1] - 1)
    const bk = await p.evaluate(() => { const b = document.querySelector('[data-vx-wheel-back]')!.getBoundingClientRect(), q = document.querySelector('[data-vx-wheel-points]')!.parentElement!.getBoundingClientRect(), l = document.querySelector('[data-vx-legend]')!.getBoundingClientRect()
      return { side: q.left >= b.right && q.bottom <= b.bottom + 4 && q.right <= innerWidth, legendHidden: l.height === 0 } })
    ok(stacked && bk.side && bk.legendHidden, `s7b 390: no overlap down the column (${ov.map((r) => `${r[0].toFixed(0)}-${r[1].toFixed(0)}`).join(' ')}), points beside back ${bk.side}, legend yields to the pick ${bk.legendHidden}`)
  }
  await shot(p, 'd-portrait-390')

  ok(errs.length === 0, `no page errors (${errs.length})`)
} finally {
  await browser.close()
}
console.log(`\nM544 s4 wheel: ${fails ? `FAIL ${fails}` : 'PASS'}`)
process.exit(fails ? 1 : 0)
