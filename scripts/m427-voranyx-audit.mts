// M427 s1: play Voranyx on prod at 1280x800 (mouse) and 390x844 phone (touch stick), throwaway contexts.
// Shots: start card, a run, a death; layout boxes, overflow, fps, page errors. Usage: npx tsx scripts/m427-voranyx-audit.mts <outdir>
// M427 s4: zoom eases + clamps, AFK runs then stops on input, score = peak after a shrink (death card peak + final).
// M427 s3 (?probe=1 hooks; a probed run never saves a best): the crested head on you + every rival, the first-node
// marking after a seed, fps with a giant (length ~1000) serpent, + a desktop shot per sheet skin (?skin=).
// M427 s5 (desktop): skins unlock by peak 1000/2000/3000 (fresh = default open + 3 locked with lengths; a run past
// 1000 opens tier 1, it survives reload + is pickable + persists) and the daily streak (1 after a run; seeded
// yesterday -> 2; seeded 2 days ago -> 1). ONLY=s5 runs just that leg.
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? '/tmp/m427'; mkdirSync(out, { recursive: true })
const url = process.env.BASE ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
// the exact rules ArcadeCabinet's `@media (hover: hover) and (pointer: fine)` block writes on a real desktop
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = ':root{--ac-reserve:116px;--ac-wscale:2.2;--ac-vwcap:94vw} .ac-deck.ac-has-keys{display:none} .ac-keys{display:flex !important}'; document.head.appendChild(st) })`
const ONLY_S5 = process.env.ONLY === 's5'
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const fpsProbe = (p: any) => p.evaluate(() => new Promise<{ fps: number; worst: number }>(res => { let n = 0, last = performance.now(), worst = 0; const s = last; const f = () => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; if (t - s < 2000) requestAnimationFrame(f); else res({ fps: Math.round(n / ((t - s) / 1000)), worst: Math.round(worst) }) }; requestAnimationFrame(f) }))
const hud = (p: any) => p.evaluate(() => { const t = document.body.innerText; return { len: t.match(/length\s*(\d+)/i)?.[1], peak: t.match(/peak\s*(\d+)/i)?.[1], best: t.match(/best\s*(\d+)/i)?.[1], over: /scattered/i.test(t), card: t.match(/peak length\s*(\d+)/i)?.[1], final: t.match(/final\s*(\d+)/i)?.[1] } })
const layout = (p: any) => p.evaluate(() => {
  const r = (el: Element | null) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
  const btn = [...document.querySelectorAll('button')].find(b => /boost/i.test(b.getAttribute('aria-label') ?? ''))
  return { vw: innerWidth, vh: innerHeight, scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth, canvas: r(document.querySelector('canvas')), boostBtn: r(btn ?? null), deckShown: btn ? btn.getBoundingClientRect().width > 0 : false }
})
const clickText = (p: any, re: string) => p.evaluate((re: string) => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(re, 'i').test(x.textContent ?? '')); (b as HTMLButtonElement | undefined)?.click(); return !!b }, re)

for (const dev of (ONLY_S5 ? [] : ['desktop', 'phone']) as ('desktop' | 'phone')[]) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (dev === 'desktop') { await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS) } // headless chromium answers hover:none/pointer:none (CDP cannot override it), so apply the cabinet's desktop block as a real mouse would
  else await p.emulate({ viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const shot = (n: string) => p.screenshot({ path: `${out}/${dev}-${n}.png` })
  const t0 = Date.now()
  await p.goto(`${url}/voranyx?probe=1`, { waitUntil: 'networkidle2', timeout: 120000 }); console.log(`\n== ${dev} load ms ${Date.now() - t0}`)
  await sleep(1500); await shot('a-start')
  const L = await layout(p); console.log('layout', JSON.stringify(L))
  ok(L.scrollW <= L.vw + 1, `${dev}: no horizontal overflow (scrollW ${L.scrollW} vs ${L.vw})`)
  ok(!!L.canvas && L.canvas.y + L.canvas.h <= L.vh, `${dev}: whole canvas on screen (bottom ${L.canvas && L.canvas.y + L.canvas.h} vs ${L.vh})`)
  if (dev === 'desktop') ok(!L.deckShown && L.canvas!.w > 450, `desktop: desktop mode (deck hidden, screen ${L.canvas!.w} px wide)`)
  if (dev === 'phone') ok(!!L.boostBtn && L.boostBtn.y + L.boostBtn.h <= L.vh, `phone: boost button on screen (bottom ${L.boostBtn && L.boostBtn.y + L.boostBtn.h} vs ${L.vh})`)
  const c = L.canvas!; const cx = c.x + c.w / 2, cy = c.y + c.h / 2
  ok(await clickText(p, '▶\\s*START'), `${dev}: start button found`)
  await sleep(600)
  // M427 s3: every serpent drawn on the crested skeleton; blank head before the first node, the element's marking after
  const look = (): Promise<any> => p.evaluate(() => (window as any).__vxLook?.())
  const L0 = await look()
  const you0 = L0?.drawn?.find((d: any) => d.isPlayer)
  console.log('look', JSON.stringify({ n: L0?.drawn?.length, you: you0, element: L0?.element }))
  ok(!!L0 && L0.drawn.length >= 2 && L0.drawn.every((d: any) => d.head === 'crested'), `${dev}: crested head on you + ${L0 ? L0.drawn.length - 1 : 0} rivals (all ${L0 ? [...new Set(L0.drawn.map((d: any) => d.head))].join('/') : '?'})`)
  ok(!!you0 && you0.marking === (L0.element ? L0.expect : 'none'), `${dev}: before a seed your head marking is ${you0?.marking} (element ${L0?.element})`)
  const firstEl = L0?.element ?? (dev === 'desktop' ? 'storm' : 'water')
  const want: Record<string, string> = { mana: 'diamond', storm: 'bolts', earth: 'chevrons', water: 'crescents' }
  await p.evaluate((e: string) => (window as any).__vxSeed?.(e), dev === 'desktop' ? 'storm' : 'water')
  await sleep(700)
  const L1 = await look(); const you1 = L1?.drawn?.find((d: any) => d.isPlayer)
  ok(!!you1 && L1.element === firstEl && you1.marking === want[firstEl], `${dev}: after the first seed (${firstEl}) the head draws ${you1?.marking} (want ${want[firstEl]})`)
  await shot('a2-first-seed')
  const fps: unknown[] = []
  const tRun = Date.now()
  if (dev === 'desktop') {
    // M427 s2 turn-smoothness leg: hold D (heading 0), then switch to S (a 90 deg key turn) and sample the
    // player's heading + turn rate every frame. The turn must RAMP (rate changes by <= TURN_ACCEL per second,
    // several frames at an in-between rate), never jump from 0 to full and stop dead.
    await p.keyboard.down('d'); await sleep(700); await p.keyboard.up('d'); await p.keyboard.down('s')
    const smp: { a: number; v: number; t: number }[] = await p.evaluate(() => new Promise(res => { const out: any[] = []; const s0 = performance.now(); const f = () => { const r = (window as any).__vxTurn?.(); if (r) out.push(r); if (performance.now() - s0 < 1000) requestAnimationFrame(f); else res(out) }; requestAnimationFrame(f) }))
    await p.keyboard.up('s')
    let maxAcc = 0, mid = 0, topV = 0
    for (let i = 1; i < smp.length; i++) { const dt = smp[i].t - smp[i - 1].t; if (dt > 1e-4) maxAcc = Math.max(maxAcc, Math.abs(smp[i].v - smp[i - 1].v) / dt); const av = Math.abs(smp[i].v); topV = Math.max(topV, av); if (av > 0.3 && av < 3.0) mid++ }
    console.log(`turn: ${smp.length} samples, max accel ${maxAcc.toFixed(1)} rad/s^2, top rate ${topV.toFixed(2)}, in-between frames ${mid}`)
    ok(smp.length > 10 && topV > 1, `desktop: a key turn happened (probe ${smp.length} samples, top rate ${topV.toFixed(2)})`)
    ok(maxAcc <= 26 * 1.05 && mid >= 4, `desktop: the turn eases (max accel ${maxAcc.toFixed(1)} <= 27.3 rad/s^2, ${mid} in-between frames >= 4)`)
    // circle the cursor around the head for ~25 s (a grazing loop), boosting a little, then go straight until the run ends
    for (let i = 0; i < 100; i++) {
      const a = i * 0.25; await p.mouse.move(cx + Math.cos(a) * 160, cy + Math.sin(a) * 160)
      if (i === 40) await p.mouse.down(); if (i === 46) await p.mouse.up()
      await sleep(220)
      if (i === 30) fps.push(await fpsProbe(p))
      if (i === 60) await shot('b-run')
    }
    console.log('hud mid', JSON.stringify(await hud(p)))
    await p.mouse.move(cx + 300, cy - 20)
  } else {
    const gate = await p.evaluate(() => { const g = [...document.querySelectorAll('div')].find(d => d.style.width === '120px' && d.style.height === '120px'); const b = g?.getBoundingClientRect(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null })
    ok(!!gate, 'phone: stick gate found'); console.log('stick', JSON.stringify(gate))
    if (gate) {
      await p.touchscreen.touchStart(gate.x, gate.y)
      for (let i = 0; i < 100; i++) {
        const a = i * 0.25; await p.touchscreen.touchMove(gate.x + Math.cos(a) * 45, gate.y + Math.sin(a) * 45)
        await sleep(220)
        if (i === 30) fps.push(await fpsProbe(p))
        if (i === 60) await shot('b-run')
      }
      console.log('hud mid', JSON.stringify(await hud(p)))
      await p.touchscreen.touchMove(gate.x + 50, gate.y - 5)
    }
  }
  fps.push(await fpsProbe(p))
  let h = await hud(p)
  for (let k = 0; k < 120 && !h.over; k++) { await sleep(1000); h = await hud(p) }
  const runS = Math.round((Date.now() - tRun) / 1000)
  console.log(`run ended=${h.over} after ~${runS}s, hud ${JSON.stringify(h)}`)
  ok(h.over, `${dev}: run reached the death screen`)
  await sleep(400); await shot('c-death')
  if (dev === 'phone') { try { await p.touchscreen.touchEnd() } catch {} }
  const L2 = await layout(p); console.log('layout at death', JSON.stringify(L2))
  ok(await clickText(p, 'dive again'), `${dev}: dive again button`)
  await sleep(800); h = await hud(p); ok(!h.over, `${dev}: restart clears the death screen`)
  // M427 s3 perf: a giant (length ~1000) on screen holds the frame rate
  await clickText(p, '▶\\s*START') // dive again relaunches straight into a live run; a start card only if one shows
  await sleep(400)
  // ── M427 s4 legs ──────────────────────────────────────────────────────────────
  // zoom (desktop wheel / phone has none: desktop-only game): eased, clamped, client-only
  if (dev === 'desktop') {
    const z = (): Promise<any> => p.evaluate(() => (window as any).__vxZoom?.())
    await p.mouse.move(cx, cy)
    const z0 = await z()
    await p.mouse.wheel({ deltaY: -300 }) // three notches in
    const zs: any[] = await p.evaluate(() => new Promise(res => { const out: any[] = []; const s0 = performance.now(); const f = () => { out.push((window as any).__vxZoom()); if (performance.now() - s0 < 900) requestAnimationFrame(f); else res(out) }; requestAnimationFrame(f) }))
    const tgt = zs[zs.length - 1].target, mids = zs.filter(q => q.user > z0.user + 0.02 && q.user < tgt - 0.02).length
    console.log('zoom', JSON.stringify({ z0, tgt, mids, end: zs[zs.length - 1] }))
    ok(tgt > z0.target && mids >= 4 && Math.abs(zs[zs.length - 1].user - tgt) < 0.02, `desktop: wheel zoom eases in (target ${z0.target.toFixed(2)} -> ${tgt.toFixed(2)}, ${mids} in-between frames, lands ${zs[zs.length - 1].user.toFixed(3)})`)
    for (let i = 0; i < 12; i++) await p.mouse.wheel({ deltaY: -200 })
    await sleep(900); const zi = await z()
    for (let i = 0; i < 16; i++) await p.keyboard.press('-')
    await sleep(900); const zo = await z()
    console.log('zoom clamps', JSON.stringify({ zi, zo }))
    ok(Math.abs(zi.user - 1.6) < 0.01 && Math.abs(zo.user - 0.5) < 0.01, `desktop: zoom clamps in at ${zi.user.toFixed(2)} (1.6) and out at ${zo.user.toFixed(2)} (0.5, the - key)`)
    await p.screenshot({ path: `${out}/desktop-e-zoomed-out.png` })
    for (let i = 0; i < 5; i++) await p.keyboard.press('=')
  }
  // AFK: F (desktop) / the deck button (phone) starts the loop autopilot; the worm keeps moving; an input ends it
  const tapBtn = async (re: string) => { const b = await p.evaluate((re: string) => { const x = [...document.querySelectorAll('button')].find(q => new RegExp(re, 'i').test(q.getAttribute('aria-label') ?? '')); const r = x?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null }, re); if (b) await p.touchscreen.tap(b.x, b.y); return !!b }
  if (dev === 'desktop') await p.keyboard.press('f')
  else ok(await tapBtn('^afk'), 'phone: AFK deck button found')
  const a0 = await p.evaluate(() => ({ afk: (window as any).__vxAfk?.(), turn: (window as any).__vxTurn?.() }))
  await sleep(3000)
  const a1 = await p.evaluate(() => ({ afk: (window as any).__vxAfk?.(), turn: (window as any).__vxTurn?.() }))
  await shot('f-afk')
  console.log('afk', JSON.stringify({ a0, a1 }))
  ok(a0.afk?.on && a1.afk?.on && a1.afk.left < a0.afk.left && a0.afk.left > 290 && Math.abs(a1.turn.a - a0.turn.a) > 0.2, `${dev}: AFK runs (left ${a0.afk?.left?.toFixed(1)} -> ${a1.afk?.left?.toFixed(1)} s of 300, heading moved ${(a1.turn?.a - a0.turn?.a).toFixed(2)} rad)`)
  if (dev === 'desktop') await p.keyboard.press('w')
  else await tapBtn('boost')
  await sleep(300)
  const a2 = await p.evaluate(() => (window as any).__vxAfk?.())
  ok(a2 && !a2.on, `${dev}: AFK stops on input (${dev === 'desktop' ? 'W key' : 'boost'}): on=${a2?.on}`)
  // score = peak: grow, shrink, then end the run; the HUD + the death card read the peak, the card shows the final
  await p.evaluate(() => (window as any).__vxMass?.(240)); await sleep(500)
  await p.evaluate(() => (window as any).__vxMass?.(90)); await sleep(500)
  const hs = await hud(p), sc = await p.evaluate(() => (window as any).__vxScore?.())
  console.log('peak', JSON.stringify({ hs, sc }))
  // the worm may swallow a dross in the 500 ms at 240 (a 12-05 run read 241): the peak is what it reached, >= 240
  ok(sc?.peak >= 240 && sc?.peak <= 246 && sc?.length <= 96 && hs.peak === String(sc?.peak), `${dev}: score = peak after a shrink (peak ${sc?.peak}, length ${sc?.length}, HUD peak ${hs.peak})`)
  await p.evaluate(() => (window as any).__vxKill?.()); await sleep(1500)
  const hd = await hud(p)
  console.log('death card', JSON.stringify(hd))
  await shot('g-peak-death')
  ok(hd.over && hd.card === String(sc?.peak) && !!hd.final && +hd.final < 240, `${dev}: death card shows peak ${hd.card} + final ${hd.final}`)
  // back to a fresh live run for the giant leg
  ok(await clickText(p, 'dive again'), `${dev}: dive again after the peak run`)
  await sleep(500); await clickText(p, '▶\\s*START'); await sleep(400)
  const baseF = await fpsProbe(p) // same-session baseline: the box's headless fps swings with peer load
  ok(await p.evaluate(() => (window as any).__vxGiant?.(1000)), `${dev}: giant probe armed`)
  await sleep(1500)
  const gf = await fpsProbe(p)
  const LG = await look(); const youG = LG?.drawn?.find((d: any) => d.isPlayer)
  console.log('giant', JSON.stringify({ fps: gf, mass: LG?.mass, beads: youG?.beads }))
  await shot('d-giant')
  ok((LG?.mass ?? 0) >= 950 && (youG?.beads ?? 0) > 300 && youG?.head === 'crested', `${dev}: giant drawn (mass ${LG?.mass}, ${youG?.beads} beads, ${youG?.head} head)`)
  ok(gf.fps >= 55 || gf.fps >= baseF.fps - 3, `${dev}: giant holds ${gf.fps} fps headless (>= 55, or within 3 of the same-session length-16 run ${baseF.fps}; worst frame ${gf.worst} ms)`)
  console.log('fps', JSON.stringify(fps))
  console.log('perf', JSON.stringify(await p.evaluate(() => ({ nodes: document.querySelectorAll('*').length, heap: (performance as any).memory?.usedJSHeapSize, transferKB: Math.round(performance.getEntriesByType('resource').reduce((a, r: any) => a + (r.transferSize || 0), 0) / 1024) }))))
  ok(errs.length === 0, `${dev}: 0 page errors ${JSON.stringify(errs.slice(0, 3))}`)
  await ctx.close()
}
// M427 s3: the two sheet skins as data on the one skeleton (desktop, preview param; not unlockable yet)
for (const skin of ONLY_S5 ? [] : ['banded', 'speckled']) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/voranyx?probe=1&skin=${skin}`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  await clickText(p, '▶\\s*START'); await sleep(400)
  await p.evaluate(() => (window as any).__vxSeed?.('earth')); await sleep(2500)
  const L = await p.evaluate(() => (window as any).__vxLook?.())
  const you = L?.drawn?.find((d: any) => d.isPlayer)
  ok(you?.skin === skin && you?.head === 'crested' && you?.marking === 'chevrons', `skin ${skin}: your serpent wears it on the crested skeleton, head keeps the earth chevrons (${JSON.stringify(you)})`)
  await p.screenshot({ path: `${out}/desktop-skin-${skin}.png` })
  await ctx.close()
}
// ── M427 s5: skin unlocks by peak length + the daily streak (desktop 1280, fresh profiles) ──────────────────
{
  const skins = (p: any) => p.evaluate(() => [...document.querySelectorAll('[data-skin]')].map((b) => ({ id: b.getAttribute('data-skin'), locked: b.getAttribute('data-locked') === '1', on: /bg-\[#37e6ff\]/.test(b.className), text: (b.textContent ?? '').trim() })))
  const prog = (p: any) => p.evaluate(() => (window as any).__vxProgress?.())
  const text = (p: any) => p.evaluate(() => document.body.innerText)
  const page = async (ctx: any) => { const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS); await p.evaluateOnNewDocument('window.__name = (f) => f'); return p }
  const load = async (p: any) => { await p.goto(`${url}/voranyx?probe=1`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200) }
  // one finished run: start, set the length (a probe), end it (head past the ring), wait for the card
  const run = async (p: any, mass: number) => { await clickText(p, '▶\\s*START'); await sleep(500); if (mass) { await p.evaluate((m: number) => (window as any).__vxMass?.(m), mass); await sleep(600) } await p.evaluate(() => (window as any).__vxKill?.()); await sleep(1800) }
  const ctx = await br.createBrowserContext(); const p = await page(ctx)
  const errs: string[] = []; p.on('pageerror', (e: unknown) => errs.push(String(e).slice(0, 200)))
  await load(p)
  const S0 = await skins(p); console.log('s5 fresh skins', JSON.stringify(S0))
  await p.screenshot({ path: `${out}/desktop-s5-a-fresh.png` })
  const lockedNeeds = S0.filter((s: any) => s.locked).map((s: any) => s.text.match(/\d+/)?.[0])
  ok(S0.length === 4 && S0[0].id === 'default' && !S0[0].locked && S0[0].on, `s5: fresh profile, default open + picked (${S0.length} skins)`)
  ok(lockedNeeds.join() === '1000,2000,3000', `s5: fresh profile, 3 locked showing their lengths (${lockedNeeds.join()})`)
  const P0 = await prog(p)
  ok(P0?.top === 0 && P0?.streak === 0 && !/streak \d/.test(await text(p)), `s5: fresh profile, top 0, streak 0, no streak line (${JSON.stringify(P0)})`)
  await run(p, 1200)
  const T1 = await text(p), P1 = await prog(p); console.log('s5 after 1200 run', JSON.stringify(P1))
  await p.screenshot({ path: `${out}/desktop-s5-b-unlock-card.png` })
  ok(P1?.top >= 1200 && /skin unlocked: banded/.test(T1), `s5: a run peaking past 1000 unlocks tier 1 (top ${P1?.top}, card says '${T1.match(/skin unlocked: [^\n]*/)?.[0]}')`)
  ok(P1?.streak === 1 && /streak 1 day/.test(T1), `s5: streak 1 after a run (store ${P1?.streak}, card '${T1.match(/streak \d+ days?/)?.[0]}')`)
  await load(p)
  const S1 = await skins(p); console.log('s5 reload skins', JSON.stringify(S1))
  ok(S1.find((s: any) => s.id === 'banded')?.locked === false && S1.find((s: any) => s.id === 'speckled')?.locked === true, 's5: after reload banded is open, speckled still locked')
  ok(/streak 1 day/.test(await text(p)), 's5: the start card shows streak 1 day')
  await p.evaluate(() => (document.querySelector('[data-skin="banded"]') as HTMLButtonElement)?.click()); await sleep(300)
  await p.evaluate(() => (document.querySelector('[data-skin="speckled"]') as HTMLButtonElement)?.click()); await sleep(300) // locked: refused
  ok((await prog(p))?.skin === 'banded', 's5: banded is pickable and a locked pick is refused')
  await load(p)
  const S2 = await skins(p), P2 = await prog(p)
  await p.screenshot({ path: `${out}/desktop-s5-c-picked.png` })
  ok(P2?.skin === 'banded' && P2?.wearing === 'banded' && S2.find((s: any) => s.id === 'banded')?.on, `s5: the pick persists across reload (${JSON.stringify(P2)})`)
  await clickText(p, '▶\\s*START'); await sleep(700)
  const you = (await p.evaluate(() => (window as any).__vxLook?.()))?.drawn?.find((d: any) => d.isPlayer)
  ok(you?.skin === 'banded', `s5: your serpent wears the picked skin in game (${you?.skin})`)
  ok(errs.length === 0, `s5: 0 page errors ${JSON.stringify(errs.slice(0, 3))}`)
  await ctx.close()
  // seeded streaks: yesterday -> 2, two days ago -> 1 (local dates, computed in the page)
  for (const [back, n0, want] of [[1, 1, 2], [2, 5, 1]] as const) {
    const c = await br.createBrowserContext(); const q = await page(c)
    await load(q)
    await q.evaluate((back: number, n: number) => { const d = new Date(); d.setDate(d.getDate() - back); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; localStorage.setItem('voranyx.streak', JSON.stringify({ last: k, n })) }, back, n0)
    await load(q)
    const before = (await prog(q))?.streak
    await run(q, 0)
    const after = await prog(q), T = await text(q)
    if (want === 2) await q.screenshot({ path: `${out}/desktop-s5-d-streak2.png` })
    ok(before === (back === 1 ? n0 : 0) && after?.streak === want && new RegExp(`streak ${want} days?`).test(T), `s5: seeded ${back} day(s) ago (n ${n0}) reads ${before} before, ${after?.streak} after a run (want ${want}; ${after?.streakRaw})`)
    await c.close()
  }
}
await br.close()
console.log(fails ? `FAILS ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
