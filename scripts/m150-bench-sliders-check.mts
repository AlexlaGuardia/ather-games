// M150 s5 (Alex 11-27): A) THE GUN BENCH (owner, desktop 1280): all 8 guns listed (the 6 + DB2 Twins + M9 Grinder); every gun has
// GAMEPLAY dials (damage, head damage, round speed, clip, reload; pellets / burst / charge where the gun has them; its fire-rate dial)
// and DIMENSION dials (overall length, barrel, stock where it has one, body height, width + the s4 build dials); each moves the gun
// or its numbers (window.__gunBench, the gun in hand) and saves (open:gun-stats.v1 / open:gun-build.v1); a reload keeps them.
// B) LIVE (fresh non-owner profile, phone 390x844, every POST stubbed), M245's numbers (M265 11-28: Alex's bench, Lance 98.1 / 209.9,
// Charred 68.5 / 133.7; the lines below keep the M245 wording): a Shambler spawns at 150 hp; the Lance hits
// 108 body / 216 head (head = body x 2.0, NO headKill rule): its HEADSHOT drops the full 150 Shambler in one only because 216 > 150,
// its body shot does not (150 -> 42); the Charred Rifle hits 77 body / 154 head (150 -> 73). 0 page errors. Shots to --out.
// C) M266 TWINS (owner, desktop 1280, --only twins or with bench): a LEFT gun and a RIGHT gun placement section, six dials each
// (x / y / z / yaw / pitch / roll); untouched = the pair as before; a left dial moves only the left gun and a right dial only the
// right (window.__gunBench.twins.centres), the model redraws, saved to open:twins-place.v1, Copy values carries TWINS_PLACE {left,
// right}; a reload keeps both; reset per gun forgets it.
// M268: the Aim section shows a LEFT + RIGHT aim placement (six dials each); at the hip they do nothing, in the sights (ADS) each twin
// goes to its own aim spot and back on release; saved in open:twins-place.v1 (aim), Copy carries TWINS_PLACE.aim; a reload keeps it;
// the glove x sliders (L_DX, R_DX) read +-0.6.
//   OWNER_KEY=... npx tsx scripts/m150-bench-sliders-check.mts [--url https://ather.games] [--out docs/looks/guns-2026-11-27b] [--only bench|live|twins]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/guns-2026-11-27b'), only = flag('--only', '')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (f: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(200) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
let bad = 0
const say = (ok: boolean, m: string) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m) }

async function bench() {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 760 })
  p.on('pageerror', e => errs.push('bench: ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const KEY = process.env.OWNER_KEY; if (!KEY) { say(false, 'OWNER_KEY not set'); return }
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
  const load = async (q: string) => {
    await p.goto(`${url}/shimmer/dev/guns?${q}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__fpGun && !!(window as any).__fpGun.key() && !!(window as any).__gunBench, { timeout: 240000 })
    await sleep(1200)
  }
  const set = (attr: string, k: string, v: number) => p.evaluate((attr, k, v) => {
    const el = document.querySelector(`[${attr}="${k}"]`) as HTMLInputElement | null; if (!el) return false
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); return true
  }, attr, k, v)
  const read = () => p.evaluate(() => ({ b: (window as any).__gunBench as Record<string, any>, key: (window as any).__fpGun.key() as string,
    stats: [...document.querySelectorAll('[data-stat-knob]')].map(e => e.getAttribute('data-stat-knob')!),
    builds: [...document.querySelectorAll('[data-build-knob]')].map(e => e.getAttribute('data-build-knob')!),
    rate: [...document.querySelectorAll('[data-rhythm] [data-knob]')].map(e => e.getAttribute('data-knob')!),
    opts: [...document.querySelectorAll('[data-gun] option')].map(o => (o as HTMLOptionElement).value),
    savedS: localStorage.getItem('open:gun-stats.v1'), savedB: localStorage.getItem('open:gun-build.v1'), values: document.querySelector('[data-values]')?.textContent ?? '' }))
  await p.evaluate(() => { localStorage.removeItem('open:gun-stats.v1'); localStorage.removeItem('open:gun-build.v1') })
  const GUNS = ['backbone', 'charred-rifle', 'lance', 'spitter', 'repeater', 'roar', 'twins', 'grinder']
  for (const g of GUNS) {
    await load(`gun=${g}&set=new&preview=hip`)
    let r = await read()
    say(r.opts.length === 8 && r.opts.includes(g) && r.b.id === g && r.b.preview, `${g}: listed (${r.opts.length} on the bench), new model in hand`)
    const wantStats = ['damage', 'crit', 'projSpeed', 'clip', 'reloadTime', ...(g === 'roar' || g === 'twins' ? ['pellets'] : []), ...(g === 'backbone' ? ['burst'] : []), ...(g === 'charred-rifle' ? ['charge'] : [])]
    say(wantStats.every(k => r.stats.includes(k)) && r.stats.length === wantStats.length, `${g}: gameplay dials ${r.stats.join(',')}`)
    const hasStock = !['repeater', 'twins'].includes(g)
    const wantDims = ['length', 'barrel', 'height', 'width', 'scale', ...(hasStock ? ['stock'] : [])]
    say(wantDims.every(k => r.builds.includes(k)) && r.builds.includes('stock') === hasStock && r.rate.length >= 1, `${g}: dimension dials ${r.builds.filter(k => ['length', 'barrel', 'stock', 'height', 'width'].includes(k)).join(',')} + fire rate ${r.rate.join(',')}`)
    if (g === 'twins' || g === 'grinder') await p.screenshot({ path: `${out}/${g}-in-hand.png` })
    if (g === 'twins' || g === 'grinder') await (await p.$('[data-compare]'))?.screenshot({ path: `${out}/${g}-today-vs-new.png` })
    // gameplay: damage, round speed, the fire rate
    const b0 = r.b
    await set('data-stat-knob', 'damage', 30); await sleep(300); r = await read()
    say(r.b.damage === 30 && b0.damage !== 30 && Math.abs(r.b.dps - b0.dps * 30 / b0.damage) < 1e-6 && JSON.parse(r.savedS ?? '{}')[g]?.damage === 30 && r.values.includes('"STATS"'), `${g}: damage ${b0.damage} -> 30 moves the numbers with it (dps ${b0.dps.toFixed(1)} -> ${r.b.dps.toFixed(1)} = x${(30 / b0.damage).toFixed(3)}), saved, in Copy values`)   // M245: Lance 108 / Charred 77 sit above 30, so dps falls for them
    await set('data-stat-knob', 'projSpeed', 150); await sleep(300); r = await read(); say(r.b.projSpeed === 150, `${g}: round speed 150`)
    const rk = r.rate[r.rate.length - 1]; const cd0 = r.b.fireCd
    await set('data-knob', rk, rk === 'BURST_GAP' ? 0.12 : rk === 'BURST_DELAY' ? 0.75 : 0.4); await sleep(400); r = await read()
    say(r.b.fireCd !== cd0 || rk === 'BURST_GAP', `${g}: fire rate dial ${rk} moves it (${cd0} -> ${r.b.fireCd})`)
    // dimensions
    const k0 = r.key, f0 = r.b.front, bk0 = r.b.back, t0 = r.b.top
    await set('data-build-knob', 'length', 1.2); await sleep(500); r = await read()
    say(r.key !== k0 && Math.abs(r.b.front - f0 * 1.2 / (b0.build?.length ?? 1)) < 0.002 && JSON.parse(r.savedB ?? '{}')[g]?.length === 1.2, `${g}: length 1.2 redraws (front ${f0.toFixed(3)} -> ${r.b.front.toFixed(3)}), saved`)
    const f1 = r.b.front, bk1 = r.b.back
    await set('data-build-knob', 'barrel', 1.75); await sleep(500); r = await read()   // M265: 1.5 -> 1.75 (the Backbone is baked at 1.41)
    say(r.b.front < f1 - 0.01 && Math.abs(r.b.back - bk1) < 1e-6, `${g}: barrel 1.75 reaches further forward (${f1.toFixed(3)} -> ${r.b.front.toFixed(3)}), the back stays`)
    if (hasStock) { const bb = r.b.back; await set('data-build-knob', 'stock', 1.6); await sleep(500); r = await read(); say(r.b.back > bb + 0.01, `${g}: stock 1.6 reaches further back (${bb.toFixed(3)} -> ${r.b.back.toFixed(3)})`) }
    await set('data-build-knob', 'height', 1.25); await sleep(500); r = await read(); say(r.b.top > t0 * 1.2, `${g}: height 1.25 lifts the rail (${t0.toFixed(3)} -> ${r.b.top.toFixed(3)})`)
    const kw = r.key; await set('data-build-knob', 'width', 0.8); await sleep(500); r = await read(); say(r.key !== kw, `${g}: width 0.8 redraws`)
    void bk0
    if (g === 'grinder' || g === 'twins' || g === 'lance') await p.screenshot({ path: `${out}/${g}-dialled.png` })
  }
  // reload keeps a gun's moves; reset forgets them
  await load('gun=grinder&set=new&preview=hip'); let r = await read()
  say(r.b.damage === 30 && r.b.projSpeed === 150 && Math.abs(r.b.front) > 0 && JSON.parse(r.savedB ?? '{}').grinder?.barrel === 1.75, 'reload: the Grinder comes back with its stats and dimensions')
  await p.click('[data-stats-reset]'); await sleep(400); await p.click('[data-build-reset]'); await sleep(600); r = await read()
  say(Math.abs(r.b.damage - 30.5 * r.b.fireCd / 0.32) < 1e-6 && !JSON.parse(r.savedS ?? '{}').grinder && !JSON.parse(r.savedB ?? '{}').grinder && Math.abs(r.b.build.barrel - 1) < 1e-9 && Math.abs(r.b.build.width - 1.41) < 1e-9, `reset: the Grinder's stats + build back to its baked row (M265: damage ${r.b.damage.toFixed(2)} = Alex's 30.5 at 0.32 s, on its still-dialled ${r.b.fireCd} s rhythm, which keeps DPS; build = his width 1.41)`)
  await load('gun=twins&set=new&preview=hip'); r = await read()
  say(r.b.damage === 30 && JSON.parse(r.savedB ?? '{}').twins?.width === 0.8, 'reload: the Twins keep theirs too')
  await p.evaluate(() => { localStorage.removeItem('open:gun-stats.v1'); localStorage.removeItem('open:gun-build.v1'); localStorage.removeItem('open:gun-tune.v2') })
  await p.close()
}

// ── C: M266, each twin placed on its own ──
async function twins() {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 760 })
  p.on('pageerror', e => errs.push('twins: ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const KEY = process.env.OWNER_KEY; if (!KEY) { say(false, 'OWNER_KEY not set'); return }
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
  const load = async () => {
    await p.goto(`${url}/shimmer/dev/guns?gun=twins&preview=hip`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__fpGun?.key() && !!(window as any).__gunBench?.twins, { timeout: 240000 })
    await sleep(1200)
  }
  const set = (k: string, v: number) => p.evaluate((k, v) => {
    const el = document.querySelector(`[data-twin-knob="${k}"]`) as HTMLInputElement | null; if (!el) return false
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); return true
  }, k, v)
  const read = () => p.evaluate(() => ({ t: (window as any).__gunBench.twins as { place: any; centres: { left: number[]; right: number[] }; grip: number[]; fore: number[] }, key: (window as any).__fpGun.key() as string,
    knobs: [...document.querySelectorAll('[data-twin-knob]')].map(e => e.getAttribute('data-twin-knob')!),
    saved: localStorage.getItem('open:twins-place.v1'), values: document.querySelector('[data-values]')?.textContent ?? '' }))
  const same = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6)
  await p.evaluate(() => localStorage.removeItem('open:twins-place.v1'))
  await load(); let r = await read()
  const want = ['left', 'right'].flatMap(s => ['x', 'y', 'z', 'yaw', 'pitch', 'roll'].map(k => `${s}.${k}`))
  say(want.every(k => r.knobs.includes(k)) && r.knobs.length === 12, `twins: LEFT gun + RIGHT gun placement dials (${r.knobs.length}: ${r.knobs.join(',')})`)
  let c0 = r.t.centres, k0 = r.key
  // M266 bake (meaning MOVED: untouched was all zero until Alex tuned, 11-28 18:04): untouched = his TWINS_PLACE, hip + aim, word for word
  const TP = JSON.parse(readFileSync('docs/looks/m266-2026-11-28/alex-twins-values.json', 'utf8')).TWINS_PLACE
  const asTP = (pl: any) => ['left', 'right'].every(s => ['x', 'y', 'z', 'yaw', 'pitch', 'roll'].every(k => Math.abs(pl?.[s]?.[k] - TP[s][k]) < 1e-9 && Math.abs(pl?.aim?.[s]?.[k] - TP.aim[s][k]) < 1e-9))
  say(r.saved === null && asTP(r.t.place) && c0.left[0] < c0.right[0], `twins: untouched = Alex's baked placement (left x ${r.t.place.left.x}, right x ${r.t.place.right.x}; centres ${c0.left[0]} / ${c0.right[0]})`)
  await p.screenshot({ path: `${out}/m266-twins-baked.png` })
  // the dial legs below move each gun from the pair AS DRAWN (all zero, a keeper's own save), so the old relative reads still hold
  const cB = c0
  await p.evaluate(() => { const z = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }; localStorage.setItem('open:twins-place.v1', JSON.stringify({ left: z, right: z, aim: { left: z, right: z } })) })
  await load(); r = await read(); c0 = r.t.centres; k0 = r.key
  say(Object.values(r.t.place.left).every(v => v === 0) && c0.left[0] < c0.right[0], `twins: a zero save draws the pair as before (left x ${c0.left[0]}, right x ${c0.right[0]})`)
  await p.screenshot({ path: `${out}/m266-twins-before.png` })
  // the LEFT gun: out to the left, a touch up, turned in
  await set('left.x', -0.06); await set('left.y', 0.01); await set('left.yaw', 0.15); await sleep(600); r = await read()
  say(r.t.centres.left[0] < c0.left[0] - 0.05 && same(r.t.centres.right, c0.right) && r.key !== k0, `twins: left dials move ONLY the left gun (left x ${c0.left[0]} -> ${r.t.centres.left[0]}, right stays ${r.t.centres.right[0]}), redrawn`)
  const c1 = r.t.centres, k1 = r.key
  // the RIGHT gun: out to the right, rolled
  await set('right.x', 0.05); await set('right.roll', -0.3); await sleep(600); r = await read()
  say(r.t.centres.right[0] > c1.right[0] + 0.03 && same(r.t.centres.left, c1.left) && r.key !== k1, `twins: right dials move ONLY the right gun (right x ${c1.right[0]} -> ${r.t.centres.right[0]}, left stays ${r.t.centres.left[0]}), redrawn`)
  const gap = r.t.centres.right[0] - r.t.centres.left[0]
  say(gap > c0.right[0] - c0.left[0] + 0.1, `twins: two separate guns (centre gap ${(c0.right[0] - c0.left[0]).toFixed(3)} -> ${gap.toFixed(3)} m)`)
  await p.screenshot({ path: `${out}/m266-twins-placed.png` })
  const sv = JSON.parse(r.saved ?? '{}'), cp = (() => { try { return JSON.parse(r.values).TWINS_PLACE } catch { return null } })()
  say(sv.left?.x === -0.06 && sv.left?.yaw === 0.15 && sv.right?.x === 0.05 && sv.right?.roll === -0.3, `twins: saved to open:twins-place.v1 (${r.saved})`)
  say(!!cp && cp.left.x === -0.06 && cp.left.y === 0.01 && cp.right.x === 0.05 && cp.right.roll === -0.3 && Object.keys(cp.left).length === 6 && Object.keys(cp.right).length === 6, `twins: Copy values carries both sets (TWINS_PLACE ${JSON.stringify(cp)})`)
  const c2 = r.t.centres
  await load(); r = await read()
  say(same(r.t.centres.left, c2.left) && same(r.t.centres.right, c2.right) && r.t.place.right.roll === -0.3, 'twins: a reload keeps both guns where they were put')
  await p.click('[data-twin-reset="left"]'); await sleep(600); r = await read()
  say(same(r.t.centres.left, cB.left) && same(r.t.centres.right, c2.right) && JSON.parse(r.saved ?? '{}').left?.x === TP.left.x, 'twins: Reset left gun puts only the left back (to the baked placement, M266 bake)')
  // ── M268: the Twins' AIM placement (added to each twin's placement in the sights) ──
  const c3 = r.t.centres
  const aimSet = (k: string, v: number) => p.evaluate((k, v) => {
    const el = document.querySelector(`[data-twin-aim-knob="${k}"]`) as HTMLInputElement | null; if (!el) return false
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); return true
  }, k, v)
  const aimRead = () => p.evaluate(() => ({ aimKnobs: [...document.querySelectorAll('[data-twin-aim-knob]')].map(e => e.getAttribute('data-twin-aim-knob')!),
    ldx: (document.querySelector('[data-knob="L_DX"]') as HTMLInputElement | null)?.min, ldxMax: (document.querySelector('[data-knob="L_DX"]') as HTMLInputElement | null)?.max,
    rdx: (document.querySelector('[data-knob="R_DX"]') as HTMLInputElement | null)?.min, aimE: (window as any).__gunBench.twins?.aimE as number, ads: (window as any).__fpGun.ads() as number }))
  let a = await aimRead()
  say(want.every(k => a.aimKnobs.includes(k)) && a.aimKnobs.length === 12, `twins aim: LEFT + RIGHT aim dials in the Aim section (${a.aimKnobs.length}: ${a.aimKnobs.join(',')})`)
  say(a.ldx === '-0.6' && a.ldxMax === '0.6' && a.rdx === '-0.6', `glove x reach: L_DX min ${a.ldx} max ${a.ldxMax}, R_DX min ${a.rdx}`)
  await aimSet('left.x', 0.1); await aimSet('right.y', 0.04); await aimSet('right.pitch', -0.1)   // M266 bake: -0.1 (was -0.2): Alex's longer Twins build (scale 1.28, barrel 1.42) makes a -0.2 pitch drop the barrel centre past the +0.04 y
  await p.click('[data-preview="hip"]'); await sleep(1200); r = await read(); a = await aimRead()
  say(a.aimE === 0 && same(r.t.centres.left, c3.left) && same(r.t.centres.right, c3.right), `twins aim: at the hip the aim dials do nothing (aimE ${a.aimE}, left x ${r.t.centres.left[0]})`)
  const kHip = r.key
  await p.click('[data-preview="aim"]'); await sleep(1500); r = await read(); a = await aimRead()
  const ca = r.t.centres
  say(a.ads > 0.99 && a.aimE === 1 && Math.abs(ca.left[0] - (c3.left[0] + 0.1)) < 2e-3 && ca.right[1] > c3.right[1] + 0.01 && Math.abs(ca.right[2] - c3.right[2]) > 1e-3 && r.key !== kHip,   // y +0.04 less the -0.2 pitch about the grip lowering the barrel's centre; the pitch moves z
   
    `twins aim: in the sights each twin moves to its aim spot (ads ${a.ads.toFixed(2)}, left x ${c3.left[0]} -> ${ca.left[0]}, right y ${c3.right[1]} -> ${ca.right[1]}, z ${c3.right[2]} -> ${ca.right[2]}), redrawn`)
  await p.screenshot({ path: `${out}/m268-twins-aim.png` })
  await p.click('[data-preview="hip"]'); await sleep(1500); r = await read(); a = await aimRead()
  say(a.aimE === 0 && same(r.t.centres.left, c3.left) && same(r.t.centres.right, c3.right), `twins aim: released, both back at the hip placement (left x ${r.t.centres.left[0]})`)
  const sva = JSON.parse(r.saved ?? '{}').aim, cpa = (() => { try { return JSON.parse(r.values).TWINS_PLACE?.aim } catch { return null } })()
  say(sva?.left?.x === 0.1 && sva?.right?.y === 0.04 && sva?.right?.pitch === -0.1, `twins aim: saved in open:twins-place.v1 (aim ${JSON.stringify(sva)})`)
  say(!!cpa && cpa.left.x === 0.1 && cpa.right.y === 0.04 && cpa.right.pitch === -0.1 && Object.keys(cpa.left).length === 6 && Object.keys(cpa.right).length === 6, `twins aim: Copy values carries TWINS_PLACE.aim (${JSON.stringify(cpa)})`)
  await load(); await p.click('[data-preview="aim"]'); await sleep(1500); r = await read()
  say(r.t.place.aim?.left?.x === 0.1 && same(r.t.centres.left, ca.left) && same(r.t.centres.right, ca.right), 'twins aim: a reload keeps the aim placement (same aim spots)')
  // ── M269: the Twins ALTERNATE fire: left, right, left, each from its own muzzle, only that gun kicks + flashes, DPS unchanged ──
  await p.evaluate(() => localStorage.removeItem('open:twins-place.v1')); await load(); await p.click('[data-preview="hip"]'); await sleep(800)
  const dps0 = await p.evaluate(() => (window as any).__gunBench.dps as number)
  await p.click('[data-preview="fire"]'); await sleep(400)
  // swiftshader draws a few frames a second, so a shot is found by its gun's own fire stamp (at), not by a kick jump between frames
  // (the kick decays inside the frame it lands in); the interval is read on the preview's own clock (__gunTuner.times)
  const fx = await p.evaluate(() => new Promise<any>(res => {
    const W = window as any, ev: { side: string; k: number; ok: number; flash: number; oflash: number; okUp: boolean }[] = []
    let aL = W.__fpGun.twins()?.at.left, aR = W.__fpGun.twins()?.at.right, pL = 0, pR = 0, both = 0, rig = 0, mz: any = null, frames = 0; const t0 = performance.now()
    const f = () => {
      const tw = W.__fpGun.twins(); if (!tw) return res({ none: true }); frames++
      const nL = tw.at.left !== aL, nR = tw.at.right !== aR; aL = tw.at.left; aR = tw.at.right; rig = Math.max(rig, tw.rigKick); mz = tw.muzzle
      if (nL && nR) both++
      if (nL) ev.push({ side: 'l', k: tw.kick.left, ok: tw.kick.right, flash: tw.flash.left, oflash: tw.flash.right, okUp: tw.kick.right > pR + 1e-9 })
      if (nR) ev.push({ side: 'r', k: tw.kick.right, ok: tw.kick.left, flash: tw.flash.right, oflash: tw.flash.left, okUp: tw.kick.left > pL + 1e-9 })
      pL = tw.kick.left; pR = tw.kick.right
      if ((ev.length < 8 || W.__gunTuner?.times?.length < 8) && performance.now() - t0 < 60000) requestAnimationFrame(f)
      else res({ ev, both, rig, mz, frames, vis: document.visibilityState, hands: W.__gunTuner?.hands, times: W.__gunTuner?.times, fireCd: W.__gunTuner?.fireCd, dps: W.__gunBench.dps })
    }; requestAnimationFrame(f) }))
  await p.screenshot({ path: `${out}/m269-twins-fire.png` })
  const seq = (fx.ev ?? []).map((e: any) => e.side).join(''), tm: number[] = fx.times ?? [], gaps = tm.slice(1).map((t, i) => t - tm[i])
  const meanGap = gaps.length ? gaps.reduce((x: number, y: number) => x + y, 0) / gaps.length : 0
  say(!fx.none && seq.length >= 6 && !/ll|rr/.test(seq) && !/ll|rr/.test(fx.hands ?? 'll'), `twins fire: rounds alternate guns (kicks ${seq}, rounds ${fx.hands}; ${fx.frames} frames, ${fx.vis})`)
  say(fx.both === 0 && fx.rig < 1e-6 && seq.length >= 6 && (fx.ev ?? []).every((e: any) => !e.okUp && e.k > e.ok && e.flash > e.oflash), `twins fire: each gun kicks + flashes ONLY on its own shot (both-at-once ${fx.both}, whole-rig kick ${fx.rig}, ${seq.length} shots; ${(fx.ev ?? []).map((e: any) => `${e.side} k${e.k.toFixed(2)}/${e.ok.toFixed(2)} f${e.flash}/${e.oflash}${e.okUp ? ' UP' : ''}`).join(' ')})`)
  say(!!fx.mz && fx.mz.left[0] < fx.mz.right[0] - 0.05, `twins fire: the flashes sit at two muzzles, left of screen and right (${JSON.stringify(fx.mz)})`)
  say(Math.abs(meanGap - fx.fireCd) < fx.fireCd * 0.25, `twins fire: one fire interval between consecutive shots of EITHER gun (mean ${meanGap.toFixed(3)} s on the preview clock, interval ${fx.fireCd} s; ${gaps.map(g => g.toFixed(2)).join(' ')})`)
  say(Math.abs(fx.fireCd - 0.54) < 1e-9, `twins fire: on the baked interval (${fx.fireCd} s = Alex's 0.54, M266 bake)`)
  say(Math.abs(fx.dps - dps0) < 1e-6 && dps0 > 0, `twins fire: DPS read-out unchanged (${dps0.toFixed(1)} -> ${fx.dps.toFixed(1)})`)
  await p.evaluate(() => localStorage.removeItem('open:twins-place.v1'))
  await p.close()
}

// ── B: LIVE, a fresh non-owner keeper at 390 ──
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const LO = { v: 1, kael: true, vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }
async function live(gunId: string) {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
  p.on('pageerror', e => errs.push(`live ${gunId}: ` + String(e).slice(0, 200))); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m150s5')) return; sessionStorage.setItem('m150s5', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut)); localStorage.setItem('open.loadout.v1', JSON.stringify(s.lo)) }, { tut: TUT, lo: { ...LO, guns: [gunId], primary: gunId, secondary: null } })
  await p.goto(`${url}/shimmer/open/ather?hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p); await sleep(1000)
  const g = () => p.evaluate(() => { const c = (window as any).__ather.combat(); return { id: c.gun.id, dmg: c.gun.damage, crit: c.gun.crit, headKill: !!c.gun.headKill, stance: (window as any).__ather.stance().kind } })
  const tapR = async () => { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await sleep(1500) }
  await tapR(); if (!(await poll(async () => { const x = await g(); return x.id === gunId && x.stance === 'weapon' }, 8000))) await tapR()
  const held = await g()
  say(held.id === gunId && held.stance === 'weapon', `live ${gunId}: in hand (${held.id}, damage ${held.dmg}, crit ${held.crit}, headKill ${held.headKill})`)
  // keep the field to ONE still shambler 3.5 m ahead; the keeper cannot die
  await p.evaluate(() => { const W = window as any; W.__keep = null; W.__hits = []
    const f = () => { const c = W.__ather.combat(); c.keeper.hp = c.keeper.maxHp; c.keeper.reloading = 0; if (c.keeper.ammo < 1) c.keeper.ammo = 1
      for (let i = c.hollows.length - 1; i >= 0; i--) { const h = c.hollows[i]; if (h.id !== W.__keep) c.hollows.splice(i, 1); else { h.state = 'recover'; h.t = 9; h.x = W.__at.x; h.z = W.__at.z } }
      for (const e of c.events) if (e.kind === 'hit') W.__hits.push(e)
      requestAnimationFrame(f) }; W.__at = { x: 0, z: 0 }; requestAnimationFrame(f) })
  const fireAt = await p.evaluate(() => { const r = document.querySelector('[data-touch="fire"]')!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  const cdp = await p.createCDPSession()
  const shoot = async (zone: 'head' | 'body') => {
    const id = await p.evaluate(() => { const W = window as any, A = W.__ather, a = A.camAim(); A.spawn(0, -3.5); const h = A.combat().hollows.at(-1)
      W.__keep = h.id; W.__at = { x: h.x, z: h.z }; h.hp = h.maxHp; W.__hits = []; return h.id })
    await sleep(500)
    const b = await p.evaluate(id => { const A = (window as any).__ather, h = A.combat().hollows.find((x: any) => x.id === id), a = A.camAim(); return h ? { x: h.x, y: h.y, z: h.z, cx: a.cx, cy: a.cy, cz: a.cz, hp: h.hp } : null }, id)
    if (!b) return null
    const dx = b.x - b.cx, dz = b.z - b.cz, dist = Math.hypot(dx, dz), aimY = b.y + (zone === 'head' ? 1.55 : 0.85) + 0.08 * 0   // HEAD_Y / BODY_Y
    await p.evaluate((y, q) => (window as any).__ather.look(y, q), Math.atan2(-dx, -dz), Math.atan2(aimY - b.cy, dist)); await sleep(600)
    await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.ammo = c.gun.clip; c.keeper.bloom = 0; c.keeper.sinceShot = 99 })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [fireAt] }); await sleep(120); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await sleep(900)
    return p.evaluate((id, hp0) => { const W = window as any, h = W.__ather.combat().hollows.find((x: any) => x.id === id), hits = W.__hits.filter((e: any) => e.id === id)
      return { hp0, hp: h ? h.hp : 0, gone: !h, head: hits.some((e: any) => e.head), body: hits.some((e: any) => !e.head), killed: hits.some((e: any) => e.killed) } }, id, b.hp)
  }
  const tries = async (zone: 'head' | 'body') => { for (let i = 0; i < 4; i++) { const r = await shoot(zone); if (r && (zone === 'head' ? r.head : r.body)) return r } return null }
  if (gunId === 'lance') {
    say(Math.abs(held.dmg - 98.1) < 1e-6 && Math.abs(held.crit - 209.9) < 1e-6 && !held.headKill, `live lance: M265 numbers in hand (body ${held.dmg} == 98.1, head ${held.crit} == 209.9, headKill ${held.headKill} == false)`)
    const h = await tries('head')
    say(!!h && h.head && h.killed && h.hp0 === 150, `live lance: a HEADSHOT (209.9) drops a full 150 hp shambler in one (${JSON.stringify(h)})`)
    await p.screenshot({ path: `${out}/live-lance-390.png` })
    const b = await tries('body')
    say(!!b && b.body && !b.killed && b.hp0 === 150 && Math.abs(b.hp0 - b.hp - 98.1) < 0.01, `live lance: a BODY shot (98.1) does not (${b?.hp0} -> ${b?.hp}, want 150 -> 51.9)`)
  } else {
    say(Math.abs(held.dmg - 68.5) < 1e-6 && Math.abs(held.crit - 133.7) < 1e-6 && !held.headKill, `live charred-rifle: M265 numbers in hand (body ${held.dmg} == 68.5, head ${held.crit} == 133.7)`)
    const b = await tries('body')
    say(!!b && b.body && !b.killed && b.hp0 === 150 && Math.abs(b.hp0 - b.hp - 68.5) < 0.01, `live charred-rifle: a body shot takes 68.5 (${b?.hp0} -> ${b?.hp}, want 150 -> 81.5)`)
  }
  await p.close()
}
try {
  if (only !== 'live' && only !== 'twins') await bench().catch(e => say(false, 'bench: ' + String(e).slice(0, 300)))
  if (only !== 'live') await twins().catch(e => say(false, 'twins: ' + String(e).slice(0, 300)))
  if (only !== 'bench' && only !== 'twins') for (const id of ['lance', 'charred-rifle']) await live(id).catch(e => say(false, `live ${id}: ` + String(e).slice(0, 300)))
} finally {
  say(errs.length === 0, `page errors: ${errs.slice(0, 4).join(' | ') || 0}`)
  console.log(bad ? 'FAIL' : 'ALL PASS'); await br.close(); process.exit(bad ? 1 : 0)
}
