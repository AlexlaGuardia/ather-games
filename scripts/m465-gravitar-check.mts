// M465 Gravitar check (prod, owner: Gravitar is tier back-room). 1280x800 desktop + 390x844 phone.
// Desktop: mouse hold on the canvas starts + burns (#6), the "thrust to fly" start button is clickable (#6),
// Esc / P / blur pause with the paused card and the sim clock holds (#7), M mutes, R restarts, the coast path is drawn
// and T toggles it (#1), the shield takes the first world hit after the grace (#2), Enter and thrust on the
// over card fly again (#7). Phone: tap the start button + hold the deck thrust.
// Usage: OWNER_KEY=... npx tsx scripts/m465-gravitar-check.mts [outdir]   (box browser lock)
import './lib/arcade-post-guard.mts' // arcade POSTs refused by default; --allow-post to send
import puppeteer from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m465-2026-12-06'; mkdirSync(out, { recursive: true })
const url = process.env.BASE ?? 'https://ather.games'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const ok = (n: string, c: boolean, extra = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${extra ? '  ' + extra : ''}`) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })

const state = (p: any) => p.evaluate(() => {
  const c = document.querySelector('canvas') as HTMLCanvasElement | null
  const t = document.body.innerText
  const fuelBar = [...document.querySelectorAll('div')].find(d => /background:\s*rgb\(255, 210, 74\)|background:\s*rgb\(255, 93, 158\)/.test(d.getAttribute('style') ?? '') && /width:/.test(d.getAttribute('style') ?? ''))
  return {
    t: c?.dataset.t != null ? Number(c.dataset.t) : null,
    path: c?.dataset.path != null ? Number(c.dataset.path) : null,
    ship: c?.dataset.ship ?? null,
    near: c?.dataset.near ?? null, // M465 s3: the nearest world (seeded layouts have none fixed at the origin)
    title: /gravity never lets go/i.test(t),
    paused: !!document.querySelector('[data-pause]'),
    over: /dashed on the rocks/i.test(t),
    shield: (document.querySelector('[data-gv-shield]') as HTMLElement | null)?.dataset.gvShield ?? null,
    mute: (document.querySelector('[data-gv-mute]') as HTMLElement | null)?.dataset.gvMute ?? ([...document.querySelectorAll('button')].find(b => /^(snd|son|sound|muted)$/i.test(b.textContent?.trim() ?? ''))?.textContent ?? null),
    fuel: document.querySelector('[data-gv-fuel]') ? Number((document.querySelector('[data-gv-fuel]') as HTMLElement).dataset.gvFuel) : fuelBar ? parseFloat(/width:\s*([\d.]+)%/.exec(fuelBar.getAttribute('style') ?? '')?.[1] ?? 'NaN') : null,
  }
})
const canvasBox = async (p: any) => { const b = await (await p.$('canvas')).boundingBox(); return b }

async function fresh(ctx: any, mobile: boolean) {
  const p = await ctx.newPage()
  if (!mobile) await p.setViewport({ width: 1280, height: 800 })
  else await p.emulate({ viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const errs: string[] = []; p.on('pageerror', (e: any) => errs.push(String(e).slice(0, 200)))
  await p.goto(`${url}/gravitar`, { waitUntil: 'networkidle2', timeout: 120000 })
  await sleep(1000)
  return { p, errs }
}

// steer the spark at the nearest world and burn (to reach a crash quickly); returns when over or after capMs
async function diveUntil(p: any, until: (s: any) => boolean, capMs: number) {
  const t0 = Date.now(); let s = await state(p), prev: any = null
  while (Date.now() - t0 < capMs && !until(s)) {
    const [x, y, a] = (s.ship ?? '0,0,0').split(',').map(Number)
    const [nx, ny] = (s.near ?? '0,0').split(',').map(Number)
    // M465 s3: steer the velocity (not the nose) onto the world, so a sideways orbit cannot carry the spark past it
    //   (sim of this driver over 60 seeded maps: nose-aim missed the first hit in 25 s on 11, velocity-aim on 1)
    let vx = 0, vy = 0
    if (prev) { const [px, py] = (prev.ship ?? '0,0,0').split(',').map(Number); const dtS = Number(s.t) - Number(prev.t); if (dtS > 0.02) { vx = (x - px) / dtS; vy = (y - py) / dtS } }
    const dx = nx - x, dy = ny - y, dd = Math.hypot(dx, dy) || 1
    const want = Math.atan2(dy / dd * 150 - vy, dx / dd * 150 - vx)
    const da = Math.atan2(Math.sin(want - a), Math.cos(want - a))
    const key = da > 0 ? 'ArrowRight' : 'ArrowLeft'
    if (Math.abs(da) > 0.15) { await p.keyboard.down(key); await sleep(Math.min(120, Math.abs(da) / 3.3 * 1000)); await p.keyboard.up(key) }
    await p.keyboard.down('ArrowUp'); await sleep(140); await p.keyboard.up('ArrowUp')
    prev = s; s = await state(p)
  }
  return s
}

// ── desktop 1280 ──
{
  const ctx = await br.createBrowserContext()
  const o = await ctx.newPage(); await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await o.close()
  let { p, errs } = await fresh(ctx, false)
  console.log('== desktop 1280, on', await p.evaluate(() => location.pathname))
  // #6a mouse hold on the canvas starts and burns
  let s0 = await state(p)
  ok('desktop: title card up on load', s0.title)
  const cb = await canvasBox(p)
  await p.mouse.move(cb.x + cb.width * 0.5, cb.y + cb.height * 0.85)
  await p.mouse.down(); await sleep(900); await p.mouse.up(); await sleep(200)
  let s1 = await state(p)
  ok('desktop #6: mouse hold on the field starts the run', !s1.title && s1.t !== null && s1.t > 0.3, JSON.stringify({ title: s1.title, t: s1.t }))
  ok('desktop #6: ...and burns fuel', s1.fuel !== null && s1.fuel < 99, `fuel ${s1.fuel}`)
  await p.screenshot({ path: `${out}/desktop-b-flying.png` })
  // #1 coast path drawn, T toggles it
  ok('desktop #1: coast path drawn (~2 s of points)', (s1.path ?? 0) >= 20, `path ${s1.path}`)
  // the path length is layout-dependent: predict() stops at the first predicted world hit (seeded wells, M465 s3), so a
  //   spark closing on a well draws < 20 points. The toggle's meaning is drawn -> none -> drawn again, measured live.
  const waitPath = async (want: (n: number) => boolean, capMs = 1000) => { const t0 = Date.now(); let s = await state(p); while (!want(s.path ?? -1) && Date.now() - t0 < capMs) { await sleep(50); s = await state(p) } return s }
  const sPre = await state(p)
  await p.keyboard.press('t'); const sT = await waitPath(n => n === 0)
  await p.keyboard.press('t'); const sT2 = await waitPath(n => n > 0)
  ok('desktop #1: T hides the path, T again shows it', (sPre.path ?? 0) > 0 && sT.path === 0 && (sT2.path ?? 0) > 0, `${sPre.path} -> ${sT.path} -> ${sT2.path}`)
  // #7 Esc / P / blur pause, clock holds
  for (const k of ['Escape', 'p'] as const) {
    await p.keyboard.press(k); await sleep(250); const a = await state(p); await sleep(700); const b = await state(p)
    if (k === 'Escape') await p.screenshot({ path: `${out}/desktop-c-paused.png` })
    ok(`desktop #7: ${k} pauses (card + clock holds)`, a.paused && b.paused && a.t === b.t, `t ${a.t} -> ${b.t}`)
    await p.keyboard.press(k); await sleep(500); const c = await state(p)
    ok(`desktop #7: ${k} again resumes`, !c.paused && (c.t ?? 0) > (b.t ?? 0), `t ${b.t} -> ${c.t}`)
  }
  await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(400)
  const sb = await state(p); ok('desktop #7: window blur pauses', sb.paused)
  await p.click('[data-pause-resume]').catch(() => {}); await sleep(300)
  ok('desktop #7: resume button resumes', !(await state(p)).paused)
  // M mute
  const m0 = (await state(p)).mute; await p.keyboard.press('m'); await sleep(200); const m1 = (await state(p)).mute
  ok('desktop #7: M toggles mute', m0 !== m1 && m1 !== null, `${m0} -> ${m1}`)
  await p.keyboard.press('m'); await sleep(100)
  // R restart
  await sleep(600); const r0 = await state(p); await p.keyboard.press('r'); await sleep(250); const r1 = await state(p)
  ok('desktop #7: R restarts (fresh run clock)', r1.t !== null && r0.t !== null && r1.t < r0.t && r1.t < 1, `t ${r0.t} -> ${r1.t}`)
  // #2 shield: past the grace, dive at the central world until the shield is spent, then until the run ends
  await sleep(2300)
  const sh0 = await state(p)
  ok('desktop #2: shield lit after the start grace', sh0.shield === '1', `shield ${sh0.shield}`)
  const sh1 = await diveUntil(p, (s) => s.shield === '0' || s.over, 25000)
  ok('desktop #2: the first world hit spends the shield, the run lives', sh1.shield === '0' && !sh1.over, JSON.stringify({ shield: sh1.shield, over: sh1.over }))
  await p.screenshot({ path: `${out}/desktop-d-shield-spent.png` })
  const sh2 = await diveUntil(p, (s) => s.over, 30000)
  ok('desktop #2: the next hit ends the run', sh2.over)
  await sleep(500); await p.screenshot({ path: `${out}/desktop-e-over.png` })
  // #7 Enter on the over card flies again
  await p.keyboard.press('Enter'); await sleep(400); const e1 = await state(p)
  ok('desktop #7: Enter on the over card flies again', !e1.over && !e1.title && e1.t !== null && e1.t < 2, JSON.stringify({ over: e1.over, t: e1.t }))
  // thrust (ArrowUp) on the over card flies again
  await sleep(2300); await diveUntil(p, (s) => s.shield === '0' || s.over, 25000); const e2 = await diveUntil(p, (s) => s.over, 30000)
  if (e2.over) { await sleep(500); await p.keyboard.press('ArrowUp'); await sleep(400); const e3 = await state(p); ok('desktop #7: thrust (ArrowUp) on the over card flies again', !e3.over && e3.t !== null && e3.t < 2, JSON.stringify({ over: e3.over, t: e3.t })) }
  else ok('desktop #7: thrust (ArrowUp) on the over card flies again', false, 'never reached the over card')
  await p.close()
  // #6b the start button itself (a click, fresh load)
  ;({ p, errs: errs } = await fresh(ctx, false) as any)
  await p.screenshot({ path: `${out}/desktop-a-start.png` })
  const btn = await p.$('[data-gv-fly]') ?? (await p.$$('div')).at(-1)
  const fly = await p.evaluateHandle(() => document.querySelector('[data-gv-fly]') ?? [...document.querySelectorAll('div')].find(d => d.textContent?.trim() === 'thrust to fly'))
  const fb = await (fly as any).boundingBox?.()
  if (fb) { await p.mouse.click(fb.x + fb.width / 2, fb.y + fb.height / 2); await sleep(700) }
  const s2 = await state(p)
  ok('desktop #6: clicking "thrust to fly" starts the run', !!fb && !s2.title && (s2.t ?? 0) > 0.2, JSON.stringify({ title: s2.title, t: s2.t }))
  void btn
  ok('desktop: no page errors', errs.length === 0, errs.slice(0, 2).join(' | '))
  await ctx.close()
}

// ── phone 390 ──
{
  const ctx = await br.createBrowserContext()
  const o = await ctx.newPage(); await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await o.close()
  const { p, errs } = await fresh(ctx, true)
  console.log('== phone 390, on', await p.evaluate(() => location.pathname))
  const fly = await p.$('[data-gv-fly]')
  const fb = fly ? await fly.boundingBox() : null
  if (fb) { await p.touchscreen.touchStart(fb.x + fb.width / 2, fb.y + fb.height / 2); await sleep(500); await p.touchscreen.touchEnd(); await sleep(400) }
  const s1 = await state(p)
  ok('phone #6: tapping "thrust to fly" starts the run', !!fb && !s1.title && (s1.t ?? 0) > 0.2, JSON.stringify({ title: s1.title, t: s1.t }))
  const thr = await p.evaluateHandle(() => [...document.querySelectorAll('button')].find(b => /▲ thrust/i.test(b.textContent ?? '') || /^thrust$/i.test(b.getAttribute('aria-label') ?? ''))) // M479: the cabinet deck button (aria-label)
  const tb = await (thr as any).boundingBox()
  const f0 = (await state(p)).fuel
  // sample DURING the hold: a seeded layout can put a core on the path, and a core refills (+46, cap 100) mid-burn,
  //   so end-vs-start can read higher (seen 90.4 -> 92.4). A burn is any falling step between samples.
  const fs: (number | null)[] = [f0]
  await p.touchscreen.touchStart(tb.x + tb.width / 2, tb.y + tb.height / 2)
  for (let i = 0; i < 7; i++) { await sleep(100); fs.push((await state(p)).fuel) }
  await p.touchscreen.touchEnd(); await sleep(200)
  const s2 = await state(p)
  const burned = fs.some((f, i) => i > 0 && f !== null && fs[i - 1] !== null && f < (fs[i - 1] as number))
  ok('phone: deck thrust burns fuel', burned, fs.join(' -> '))
  ok('phone: shield HUD shows', s2.shield === '1')
  await p.screenshot({ path: `${out}/phone-b-flying.png` })
  ok('phone: no page errors', errs.length === 0, errs.slice(0, 2).join(' | '))
  await ctx.close()
}
await br.close()
console.log(`\nM465 gravitar check: ${pass} PASS, ${fail} FAIL -> ${fail ? 'RED' : 'GREEN'}`)
process.exit(fail ? 1 : 0)
