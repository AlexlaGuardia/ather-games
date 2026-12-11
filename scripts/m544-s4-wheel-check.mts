// M544 s4: the Voranyx WHEEL screen behind ?lives=1 (desktop 1280). Non-owner, a fresh browser profile (its own device store).
// off  /voranyx (no flag): no hall, no wheel (the arcade as today)
// f    hatch Ossel (water): the hall slot opens the wheel; all 72 nodes cut into the floor; own niche lit, foreign spokes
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
  ok((await p.$$('[data-vx-node]')).length === 72, `f: 72 nodes cut into the floor (got ${(await p.$$('[data-vx-node]')).length})`)
  ok((await text(p, '[data-vx-wheel-name]')) === 'Ossel', 'f: the serpent name heads the wheel')
  ok((await st(p, 'niche:water')) === 'niche' && (await st(p, 'niche:mana')) === 'locked', 'f: own niche lit, a foreign niche locked')
  ok((await st(p, 'shed:earth:1')) === 'locked' && (await st(p, 'coil:storm:1')) === 'locked', 'f: foreign sheds + coils locked (bridges)')
  ok((await st(p, 'shed:water:1')) === 'short' && (await st(p, 'shed:water:2')) === 'far', 'f: 0 points: shed 1 short, shed 2 far')
  ok((await p.$$('[data-state="open"]')).length === 0, 's4d f: 0 points 0 legacy: zero can-buy nodes')
  {
    const lab = await p.evaluate(() => [...document.querySelectorAll('[data-vx-label]')].map((e) => `${e.getAttribute('data-vx-label')}=${e.textContent}`).sort().join(' '))
    ok(lab === 'coil:water:1=coil coil:water:2=deep coil feed:inner:water-mana:water=water feed', `s4d f: own feed + coils named once on the wheel (${lab})`)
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
  ok((await attr(p, '[data-vx-sel-level]', 'data-vx-sel-level')) === '3/3' && (await text(p, '[data-vx-sel-level]')) === 'L3 / 3' && (await text(p, '[data-vx-sel-full]')) === 'full', `s4d: a full node's panel: L3 / 3 + signed full (${await text(p, '[data-vx-sel-level]')} / ${await text(p, '[data-vx-sel-full]')})`)
  ok(!(await has(p, '[data-vx-node="shed:water:1"] [data-vx-wedge]')), 's4d: a full cup has no wedge')
  await pick(p, 'shed:water:2')
  ok((await attr(p, '[data-vx-sel-level]', 'data-vx-sel-level')) === '1/3' && (await text(p, '[data-vx-sel-level]')) === 'L1 / 3 → L2', `s4d: a partly bought node's panel shows its level (${await text(p, '[data-vx-sel-level]')})`)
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
    ok(await has(p, '[data-vx-node="shed:water:2"] [data-vx-sel-ring]'), 's4b: the picked node wears the bright ring')
    ok((await p.$$('[data-vx-sel-ring]')).length === 1, 's4b: exactly one picked ring')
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
        n: hits.length, minHit: Math.min(...hits.map((r) => Math.min(r.width, r.height))), ownIn: own.every(inView),
        lg: { t: lg.top, b: lg.bottom, l: lg.left, r: lg.right }, itemsIn: items.every((r) => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth),
        zoom: Number(document.querySelector('[data-vx-wheel-cut]')!.getAttribute('data-vx-zoom')), sh: innerHeight, sw: innerWidth,
      }
    })
    ok(m.zoom > 1 && m.ownIn, `s4d 390: opens zoomed on the own spoke (zoom ${m.zoom}, sheds 1-5 + coils in the cut: ${m.ownIn})`)
    ok(m.n >= 12 && m.minHit >= 24, `s4d 390: every visible node a >= 24 px tap target (${m.n} visible, min ${m.minHit.toFixed(1)} px)`)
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
    // s4d: the phone column stacks without overlap: cut, legend, points, picked node, back
    const ov = await p.evaluate(() => ['[data-vx-wheel-cut]', '[data-vx-legend]', '[data-vx-wheel-points]', '[data-vx-wheel-sel]', '[data-vx-wheel-back]']
      .map((q) => { const e = document.querySelector(q)!; const box = (q === '[data-vx-wheel-points]' ? e.parentElement! : e).getBoundingClientRect(); return [box.top, box.bottom] }))
    const stacked = ov.every((r, i) => i === 0 || r[0] >= ov[i - 1][1] - 1)
    ok(stacked, `s4d 390: no overlap down the column (${ov.map((r) => `${r[0].toFixed(0)}-${r[1].toFixed(0)}`).join(' ')})`)
  }
  await shot(p, 'd-portrait-390')

  ok(errs.length === 0, `no page errors (${errs.length})`)
} finally {
  await browser.close()
}
console.log(`\nM544 s4 wheel: ${fails ? `FAIL ${fails}` : 'PASS'}`)
process.exit(fails ? 1 : 0)
