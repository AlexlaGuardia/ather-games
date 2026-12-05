// M427 s1: play Voranyx on prod at 1280x800 (mouse) and 390x844 phone (touch stick), throwaway contexts.
// Shots: start card, a run, a death; layout boxes, overflow, fps, page errors. Usage: npx tsx scripts/m427-voranyx-audit.mts <outdir>
// M427 s3 (?probe=1 hooks; a probed run never saves a best): the crested head on you + every rival, the first-node
// marking after a seed, fps with a giant (length ~1000) serpent, + a desktop shot per sheet skin (?skin=).
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? '/tmp/m427'; mkdirSync(out, { recursive: true })
const url = process.env.BASE ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
// the exact rules ArcadeCabinet's `@media (hover: hover) and (pointer: fine)` block writes on a real desktop
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = ':root{--ac-reserve:116px;--ac-wscale:2.2;--ac-vwcap:94vw} .ac-deck.ac-has-keys{display:none} .ac-keys{display:flex !important}'; document.head.appendChild(st) })`
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const fpsProbe = (p: any) => p.evaluate(() => new Promise<{ fps: number; worst: number }>(res => { let n = 0, last = performance.now(), worst = 0; const s = last; const f = () => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; if (t - s < 2000) requestAnimationFrame(f); else res({ fps: Math.round(n / ((t - s) / 1000)), worst: Math.round(worst) }) }; requestAnimationFrame(f) }))
const hud = (p: any) => p.evaluate(() => { const t = document.body.innerText; return { len: t.match(/length\s*(\d+)/i)?.[1], best: t.match(/best\s*(\d+)/i)?.[1], over: /scattered/i.test(t) } })
const layout = (p: any) => p.evaluate(() => {
  const r = (el: Element | null) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
  const btn = [...document.querySelectorAll('button')].find(b => /boost/i.test(b.getAttribute('aria-label') ?? ''))
  return { vw: innerWidth, vh: innerHeight, scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth, canvas: r(document.querySelector('canvas')), boostBtn: r(btn ?? null), deckShown: btn ? btn.getBoundingClientRect().width > 0 : false }
})
const clickText = (p: any, re: string) => p.evaluate((re: string) => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(re, 'i').test(x.textContent ?? '')); (b as HTMLButtonElement | undefined)?.click(); return !!b }, re)

for (const dev of ['desktop', 'phone'] as const) {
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
for (const skin of ['banded', 'speckled']) {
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
await br.close()
console.log(fails ? `FAILS ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
