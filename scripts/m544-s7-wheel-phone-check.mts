// M544 s7: the WHEEL screen on a phone (390 portrait, touch) behind ?lives=1. Owed since the s4d re-review ('390 wheel
// cropped / back below the fold', folded into s6, not built there). Non-owner, a fresh profile (its own device store).
// T  390x844 touch (hasTouch + isMobile): hatch a 14-letter name (the name field's max), open the wheel;
//    the whole screen fits with NO scroll; 'back' sits top-left in the first viewport and a tap on it lands on it; the cut
//    is fully on screen, nothing covers it (legend below it), and it is bigger than the s4d phone cut (>= 330 px tall);
//    the header name does not run under 'back'; it still opens zoomed on the own spoke; picking a node keeps the cut the
//    same size (no jump) and the picked panel + its buy button + every refusal line sit in the first viewport
// S  the same page at 390x700 (a phone with browser bars): still no scroll, back + buy in view, the cut >= 160 px
// s7b (12-12, review FAIL of s7 at 390x700: the root node sliced at the cut's bottom, only the top half of the wheel shown):
//    at 390x844 AND 390x700, open AND picked: the WHOLE wheel is inside the cut (zoom 1, the root = the own niche node, every
//    node, the outer rim); a tap that misses a hit disc still picks the nearest node; a 2-refusal-line pick fits its panel.
//    The s7 'opens zoomed on the own spoke' assert is MOVED to 'opens whole' (s4d's phone zoom was what cut the root off).
// Run: npx tsx scripts/m544-s7-wheel-phone-check.mts [--url https://ather.games] [--shots docs/looks/m544-s7-2026-12-12]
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
type R = { t: number; b: number; l: number; r: number; w: number; h: number }
const rect = (p: Page, sel: string) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height } }, sel) as Promise<R | null>
const tap = async (p: Page, sel: string) => { const r = await rect(p, sel); if (!r) throw new Error(`no ${sel}`); await p.touchscreen.tap(r.l + r.w / 2, r.t + r.h / 2); await sleep(250) }
const inView = (r: R | null, H: number, W = 390) => !!r && r.t >= -0.5 && r.b <= H + 0.5 && r.l >= -0.5 && r.r <= W + 0.5
// the whole wheel inside the cut: zoom 1, the outer rim (+ its stroke) and every node's hit disc (the root included)
const whole = (p: Page) => p.evaluate(() => {
  ;(globalThis as unknown as { __name?: unknown }).__name ??= (f: unknown) => f
  const svg = document.querySelector('[data-vx-wheel-cut]') as SVGSVGElement, c = svg.getBoundingClientRect()
  const sw = (svg.getScreenCTM()?.a ?? 0) * 5 * Number(svg.getAttribute('data-vx-zoom'))
  const rim = (document.querySelector('[data-vx-rim]') ?? svg.querySelector('circle[stroke-width="10"]'))!.getBoundingClientRect() // pre-s7b builds: the rim's 10-wide stroke
  const ins = (r: DOMRect, pad = 0) => r.left - pad >= c.left - 0.5 && r.right + pad <= c.right + 0.5 && r.top - pad >= c.top - 0.5 && r.bottom + pad <= c.bottom + 0.5
  const out = [...document.querySelectorAll('[data-vx-node]')].filter((n) => !ins(n.querySelector('[data-vx-hit]')!.getBoundingClientRect())).map((n) => n.getAttribute('data-vx-node'))
  const root = document.querySelector('[data-vx-node^="niche:"][data-vx-node="niche:' + document.querySelector('[data-vx-wheel]')!.getAttribute('data-vx-wheel') + '"] [data-vx-hit]')!.getBoundingClientRect()
  return { z: Number(svg.getAttribute('data-vx-zoom')), rimIn: ins(rim, sw), rootIn: ins(root), out, rim: `${rim.left.toFixed(0)},${rim.top.toFixed(0)}..${rim.right.toFixed(0)},${rim.bottom.toFixed(0)}`, cut: `${c.left.toFixed(0)},${c.top.toFixed(0)}..${c.right.toFixed(0)},${c.bottom.toFixed(0)}`, d: rim.width }
})
const wholeOk = async (p: Page, tag: string) => {
  const v = await whole(p)
  ok(v.z === 1 && v.rootIn && v.rimIn && v.out.length === 0, `${tag}: the whole wheel inside the cut: zoom ${v.z}, root node in ${v.rootIn}, outer rim in ${v.rimIn} (rim ${v.rim}, cut ${v.cut}), nodes out ${v.out.length}${v.out.length ? ` (${v.out.slice(0, 3).join(' ')})` : ''}`)
  return v
}
const S4D_CUT_H = 323 // the s4d phone cut (aspect 0.86 column minus its header), measured on prod 12-12 before s7 (fail-before run)

// the layout facts at the current viewport
const measure = async (p: Page, H: number) => {
  const scroll = await p.evaluate(() => { const w = document.querySelector('[data-vx-wheel]')!; return { sh: w.scrollHeight, ch: w.clientHeight } })
  const back = await rect(p, '[data-vx-wheel-back]'), cut = await rect(p, '[data-vx-wheel-cut]'), legend = await rect(p, '[data-vx-legend]')
  const name = await p.evaluate(() => { const e = document.querySelector('[data-vx-wheel-name]')!; const rg = document.createRange(); rg.selectNodeContents(e); const r = rg.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height } })
  const backHit = !!back && await p.evaluate((x, y) => !!document.elementFromPoint(x, y)?.closest('[data-vx-wheel-back]'), back.l + back.w / 2, back.t + back.h / 2)
  return { scroll, back, cut, legend, name, backHit, H }
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  const p = await browser.newPage()
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  await p.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  await p.goto(`${URL0}/voranyx?lives=1&probe=1`, { waitUntil: 'networkidle2', timeout: 60_000 })
  await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
  await sleep(800)
  console.log('T 390x844 touch')
  ok(await p.evaluate(() => window.matchMedia('(pointer: coarse)').matches), 'T: the page reads a coarse pointer')
  await tap(p, '[data-vx-open="0"]')
  await p.type('[data-vx-name]', 'Ossellandrinex')
  await tap(p, '[data-vx-niche="water"]'); await tap(p, '[data-vx-hatch="0"]'); await sleep(300)
  ok((await call(p, '__vxLifeGrant', 0, { points: 0, legacy: 3 })) === true, 'T: legacy 3, points 0 (probe; the s4d look state)')
  if (!(await has(p, '[data-vx-wheel-open="0"]')) && (await has(p, '[data-vx-slot="0"]'))) await tap(p, '[data-vx-slot="0"]')
  await tap(p, '[data-vx-wheel-open="0"]'); await sleep(700)
  ok(await has(p, '[data-vx-wheel]'), 'T: the wheel opens')
  const m = await measure(p, 844)
  ok(m.scroll.sh <= m.scroll.ch + 1, `T: the wheel screen fits with no scroll (content ${m.scroll.sh} of ${m.scroll.ch})`)
  ok(inView(m.back, 844) && m.backHit, `T: 'back' in the first viewport and a tap lands on it (${m.back ? `${m.back.t.toFixed(0)}..${m.back.b.toFixed(0)}` : '-'} of 844)`)
  ok(!!m.back && m.back.t < 80 && m.back.l < 40, `T: 'back' sits top-left (${m.back ? `x ${m.back.l.toFixed(0)} y ${m.back.t.toFixed(0)}` : '-'})`)
  ok(inView(m.cut, 844), `T: the cut is fully on screen (${m.cut ? `${m.cut.t.toFixed(0)}..${m.cut.b.toFixed(0)}` : '-'})`)
  ok(!!m.cut && !!m.legend && m.legend.t >= m.cut.b - 0.5, `T: nothing covers the cut: the legend starts below it (${m.legend?.t.toFixed(0)} >= ${m.cut?.b.toFixed(0)})`)
  ok(!!m.cut && m.cut.h >= 330 && m.cut.h > S4D_CUT_H, `T: the cut is taller than the s4d phone cut (${m.cut?.h.toFixed(0)} px > ${S4D_CUT_H}, >= 330)`)
  ok(!!m.back && (m.name.t >= m.back.b - 0.5 || m.name.l >= m.back.r), `T: the 14-letter name clears 'back' (name ${m.name.l.toFixed(0)}..${m.name.r.toFixed(0)} y ${m.name.t.toFixed(0)}, back ends y ${m.back?.b.toFixed(0)})`)
  ok(m.name.l >= 0 && m.name.r <= 390, `T: the name fits the width (${m.name.l.toFixed(0)}..${m.name.r.toFixed(0)})`)
  await wholeOk(p, 'T open 844')
  await shot(p, 'a-844-open')
  // s7b: a tap that misses shed 5's hit disc (10 px further out along the own spoke, up) still picks it (nearest node)
  {
    const r5 = await rect(p, '[data-vx-node="shed:water:5"] [data-vx-hit]')
    if (!r5) throw new Error('no shed:water:5')
    await p.touchscreen.tap(r5.l + r5.w / 2, r5.t + r5.h / 2 - 10); await sleep(300)
    const got = await p.evaluate(() => document.querySelector('[data-vx-wheel-sel]')?.getAttribute('data-vx-wheel-sel'))
    ok(got === 'shed:water:5' && r5.h / 2 < 10, `T: a tap 10 px off shed 5 (hit disc r ${(r5.h / 2).toFixed(1)} px) picks it by reach (${got})`)
  }

  // pick: the s4d look node (shed 2: not reached, 2 refusal lines) by a touch tap on its hollow
  const h = await rect(p, '[data-vx-node="shed:water:2"] [data-vx-hit]')
  if (!h) throw new Error('no shed:water:2')
  await p.touchscreen.tap(h.l + h.w / 2, h.t + h.h / 2); await sleep(300)
  ok((await p.evaluate(() => document.querySelector('[data-vx-wheel-sel]')?.getAttribute('data-vx-wheel-sel'))) === 'shed:water:2', 'T: a tap picks shed 2')
  const cut2 = await rect(p, '[data-vx-wheel-cut]')
  ok(!!cut2 && !!m.cut && Math.abs(cut2.h - m.cut.h) < 1 && Math.abs(cut2.t - m.cut.t) < 1, `T: picking keeps the cut still (h ${m.cut?.h.toFixed(0)} -> ${cut2?.h.toFixed(0)})`)
  const sel = await rect(p, '[data-vx-wheel-sel]'), buy = await rect(p, '[data-vx-buy="shed:water:2"]')
  const whys = await p.evaluate(() => [...document.querySelectorAll('[data-vx-why] > *')].map((e) => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, txt: e.textContent } }))
  const selFits = await p.evaluate(() => { const e = document.querySelector('[data-vx-wheel-sel]')!; return e.scrollHeight <= e.clientHeight + 1 })
  ok(inView(sel, 844) && inView(buy, 844), `T: the picked panel + its buy button in the first viewport (panel ${sel?.t.toFixed(0)}..${sel?.b.toFixed(0)}, buy ${buy?.t.toFixed(0)}..${buy?.b.toFixed(0)})`)
  ok(whys.length >= 1 && whys.every((w) => w.t >= 0 && w.b <= 844) && selFits, `T: every refusal line shows, the panel needs no inner scroll (${whys.map((w) => w.txt).join(' / ')})`)
  const m2 = await measure(p, 844)
  ok(m2.scroll.sh <= m2.scroll.ch + 1, `T: still no scroll with a node picked (${m2.scroll.sh} of ${m2.scroll.ch})`)
  await wholeOk(p, 'T picked 844')
  await shot(p, 'b-844-picked')
  // s7b: the 2-refusal-line panel (s7 left it unverified): shed 1 at 0 points = 'not enough points' + 'legacy can't buy a shed'
  {
    const h1 = await rect(p, '[data-vx-node="shed:water:1"] [data-vx-hit]')
    await p.touchscreen.tap(h1!.l + h1!.w / 2, h1!.t + h1!.h / 2); await sleep(300)
    const w2 = await p.evaluate(() => [...document.querySelectorAll('[data-vx-why] > *')].map((e) => e.textContent))
    const fit2 = await p.evaluate(() => { const e = document.querySelector('[data-vx-wheel-sel]')!; return { sh: e.scrollHeight, ch: e.clientHeight } })
    const b1 = await rect(p, '[data-vx-buy="shed:water:1"]')
    ok(w2.length === 2 && fit2.sh <= fit2.ch + 1 && inView(b1, 844), `T: a 2-refusal-line pick fits the panel, no inner scroll (${w2.join(' / ')}; ${fit2.sh} of ${fit2.ch})`)
    await shot(p, 'b2-844-picked-2lines')
    const h2 = await rect(p, '[data-vx-node="shed:water:2"] [data-vx-hit]')
    await p.touchscreen.tap(h2!.l + h2!.w / 2, h2!.t + h2!.h / 2); await sleep(300)
  }

  console.log('S 390x700 (browser bars)')
  await p.setViewport({ width: 390, height: 700, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await sleep(700)
  const s = await measure(p, 700)
  const buyS = await rect(p, '[data-vx-buy="shed:water:2"]')
  ok(s.scroll.sh <= s.scroll.ch + 1, `S: no scroll at 700 (${s.scroll.sh} of ${s.scroll.ch})`)
  ok(inView(s.back, 700) && s.backHit && inView(buyS, 700), `S: back + buy in view (back ${s.back?.t.toFixed(0)}, buy ${buyS?.t.toFixed(0)}..${buyS?.b.toFixed(0)} of 700)`)
  ok(!!s.cut && s.cut.h >= 160 && inView(s.cut, 700), `S: the cut stays on screen, >= 160 px (the column's 260 px floor less its ~100 px header) (${s.cut?.h.toFixed(0)})`)
  await wholeOk(p, 'S picked 700')
  await shot(p, 'd-700-picked')
  {
    const h1 = await rect(p, '[data-vx-node="shed:water:1"] [data-vx-hit]')
    await p.touchscreen.tap(h1!.l + h1!.w / 2, h1!.t + h1!.h / 2); await sleep(300)
    const fit2 = await p.evaluate(() => { const e = document.querySelector('[data-vx-wheel-sel]')!; return { sh: e.scrollHeight, ch: e.clientHeight } })
    const b1 = await rect(p, '[data-vx-buy="shed:water:1"]')
    ok(fit2.sh <= fit2.ch + 1 && inView(b1, 700), `S: the 2-refusal-line panel fits at 700 too (${fit2.sh} of ${fit2.ch})`)
  }
  // deselect (a tap on the hub at the wheel's centre: empty floor, every node past reach): the open wheel at 700
  {
    const c = await rect(p, '[data-vx-wheel-cut]')
    const cx = c!.l + c!.w / 2, cy = c!.t + c!.h / 2
    const at = await p.evaluate((x, y) => { const e = document.elementFromPoint(x, y); return `${e?.tagName}${e?.getAttribute('data-vx-node') ?? ''}` }, cx, cy)
    await p.touchscreen.tap(cx, cy); await sleep(300)
    const none = await p.evaluate(() => document.querySelector('[data-vx-wheel-sel]')?.getAttribute('data-vx-wheel-sel'))
    const s2 = await measure(p, 700)
    ok(none === '' && s2.scroll.sh <= s2.scroll.ch + 1 && !!s.cut && !!s2.cut && Math.abs(s2.cut.h - s.cut.h) < 1 && Math.abs(s2.cut.t - s.cut.t) < 1, `S: a floor tap deselects, the cut stays still at 700 (h ${s.cut?.h.toFixed(0)} -> ${s2.cut?.h.toFixed(0)}; tapped ${at}, sel '${none}')`)
    await wholeOk(p, 'S open 700')
    await shot(p, 'c-700-open')
  }
  await p.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await sleep(500)

  await tap(p, '[data-vx-wheel-back]'); await sleep(300)
  ok(!(await has(p, '[data-vx-wheel]')) && (await has(p, '[data-vx-hall]')), "T: a tap on 'back' returns to the hall")
  ok(errs.length === 0, `no page errors (${errs.length}${errs.length ? `: ${errs[0]}` : ''})`)
} finally {
  await browser.close()
}
console.log(`\nM544 s7 wheel phone: ${fails ? `FAIL ${fails}` : 'PASS'}`)
process.exit(fails ? 1 : 0)
