// ── M406 s3 OPEN-WORLD HIDE, on the live page at 1280 (play lane 12-04) ─────────────────────────────────────────────────
// A fresh profile born of Mist picks Monsoon Veil on the glove. In the Wilds (?waymark=greg&hollowtest=4, the M361 harness: the keeper
// cannot go down) a Hollow chases the keeper; X lays the storm cloud 5 m away; the keeper steps INTO it: the chaser loses track and no
// Hollow outside hunts while the keeper stays in. A Hollow put inside the cloud (harness move) still hunts. When the hide ends (5 s
// on the combat clock since M406 s4, Alex 12-08; was the storm's 12 s), tracking resumes. EliteDesk only (the Wilds never render in the box browser):
//   tools/edesk-check.sh scripts/m406s3-hide-check.mts   [--url https://ather.games] [--out docs/looks/m406-s3-2026-12-04]
import { mkdirSync } from 'node:fs'
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m406-s4-2026-12-09')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const tapText = async (p: Page, re: RegExp) => {
  const box = await p.evaluate((src: string) => {
    const rx = new RegExp(src, 'i'); let best: DOMRect | null = null, area = Infinity
    for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) {
      const t = (e.innerText ?? '').trim(); if (!t || !rx.test(t) || t.length > 40) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue
      if (r.width * r.height < area) { area = r.width * r.height; best = r }
    }
    return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 }
  }, re.source)
  if (!box) return false
  await p.mouse.click(box.x, box.y); return true
}
const ls = (p: Page) => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])) as Record<string, string>)
const plates = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')
const nudge = (p: Page) => p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' }))).catch(() => {})
try {
  mkdirSync(out, { recursive: true })
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '1. the birth gate shows')
  await sleep(800); await p.keyboard.press('ArrowLeft'); await sleep(600)   // Mana -> (wrap) Water; the wheel's middle is Mist
  ok(await tapText(p, /^BE BORN/), '1. tapped BE BORN')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '1. the look follows the birth')
  const birth = Object.entries(await ls(p)).find(([k]) => k.endsWith('ather:shimmer:birthRune'))?.[1] ?? ''
  ok(birth === 'mist', `1. born of Mist (${birth})`)
  await (await p.$('[data-creator-done]'))?.click()
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')), 20000), '2. the KIT follows the look')
  await p.click('[data-kit-move="monsoon-veil"]').catch(() => {}); await sleep(400)
  ok(await p.evaluate(() => document.querySelector('[data-kit-move="monsoon-veil"]')?.getAttribute('aria-pressed') === 'true'), '2. picked Monsoon Veil on the glove')
  await (await p.$('[data-kit-done]'))?.click()
  ok(await poll(() => p.evaluate(() => !document.querySelector('[data-panel="birth-kit"]')), 15000), '2. Ready closes the kit')
  await sleep(3000)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&hollowtest=4`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000 })
  await sleep(4000); await p.mouse.click(640, 400); await sleep(800)
  ok(await poll(async () => (await plates(p)).includes('Monsoon Veil'), 30000), `3. the X plate names Monsoon Veil ("${await plates(p)}")`)
  // a Hollow CHASING the keeper: step to 10 m from the nearest and wait for it to notice
  let chaser = -1
  for (const t0 = Date.now(); Date.now() - t0 < 120000 && chaser < 0; await sleep(1500)) {
    await nudge(p)
    const r = await p.evaluate(() => { const A = (window as any).__ather, st = A.state(), hs = (A.combat().hollows as any[]).filter(h => h.hp > 0 && !h.root)
      const ch = hs.find(h => h.state === 'chase' && Math.hypot(h.x - st.px, h.z - st.pz) > 7)
      if (ch) return { id: ch.id, d: Math.hypot(ch.x - st.px, ch.z - st.pz), n: hs.length }
      let b: any = null; for (const h of hs) { const d = Math.hypot(h.x - st.px, h.z - st.pz); if (!b || d < b.d) b = { h, d } }
      if (b && (b.d > 14 || b.d < 8)) { const ux = (st.px - b.h.x) / b.d, uz = (st.pz - b.h.z) / b.d; A.tp(b.h.x + ux * 11, b.h.z + uz * 11) }
      return { id: -1, d: b?.d ?? -1, n: hs.length } })
    if (r.id >= 0) chaser = r.id
    else console.log(`   waiting for a chase: ${r.n} Hollows, nearest ${Number(r.d).toFixed(1)} m`)
  }
  ok(chaser >= 0, `4. a Hollow is chasing the keeper (id ${chaser})`)
  if (chaser >= 0) {
    // cast the cloud 5 m out on the side AWAY from the chaser, from outside it
    const P = await p.evaluate((id: number) => { const A = (window as any).__ather, st = A.state(), h = (A.combat().hollows as any[]).find(o => o.id === id)
      const d = Math.hypot(st.px - h.x, st.pz - h.z) || 1; return { x: st.px + (st.px - h.x) / d * 5.5, z: st.pz + (st.pz - h.z) / d * 5.5 } }, chaser)
    for (let k = 0; k < 4; k++) {
      await p.evaluate((P: { x: number; z: number }) => { const A = (window as any).__ather, e = (window as any).__fight.eye()
        const dx = P.x - e.x, dz = P.z - e.z
        const gy = (window as any).__ather.state().py ?? (e.y - 1.6)
        A.look(Math.atan2(-dx, -dz), Math.atan2(gy - e.y, Math.hypot(dx, dz))) }, P)
      await sleep(400)
    }
    const castClock: number = await p.evaluate(() => (window as any).__ather.combat().clock ?? 0)   // M406 s4: game time at the cast
    await p.keyboard.press('KeyX')
    const laid = await poll(() => p.evaluate(() => ((window as any).__ather.combat().hides ?? []).length > 0), 5000)
    const read = () => p.evaluate((id: number) => { const A = (window as any).__ather, C = A.combat(), st = A.state(), z = (C.hides ?? [])[0]
      const h = (C.hollows as any[]).find(o => o.id === id)
      return { clock: C.clock, hp: C.keeper.hp, z: z ? { x: z.x, z: z.z, r: z.r, left: z.until - C.clock, move: z.moveId } : null,
        meIn: z ? Math.hypot(st.px - z.x, st.pz - z.z) <= z.r : false,
        ch: h ? { state: h.state, d: Math.hypot(h.x - st.px, h.z - st.pz), inZ: z ? Math.hypot(h.x - z.x, h.z - z.z) <= z.r : false } : null,
        outChasing: z ? (C.hollows as any[]).filter(o => o.hp > 0 && !o.root && Math.hypot(o.x - z.x, o.z - z.z) > z.r && o.state !== 'wander').length : -1 } }, chaser)
    let r = await read()
    console.log(`   cloud ${JSON.stringify(r)}`)
    const zUntil = r.z ? r.z.left + r.clock : -1, hideS = zUntil - castClock
    ok(laid && !!r.z && r.z.move === 'monsoon-veil' && Math.abs(r.z.r - 3.5) < 1e-6, `5. X laid Monsoon Veil's hiding cloud, r ${r.z?.r} (openAreaRadius), ${r.z?.left.toFixed(1)} s left`)
    ok(hideS >= 5 - 1e-6 && hideS <= 5.5, `5. M406 s4: the hide lasts 5 s of game time from the cast (until - clock at X = ${hideS.toFixed(2)} s; was 12)`)
    ok(!r.meIn && r.ch?.state !== 'wander', `5. the keeper is OUTSIDE the cloud and the Hollow still hunts (${r.ch?.state})`)
    await p.screenshot({ path: `${out}/a-cloud-laid.png` })
    // step INTO the cloud
    await p.evaluate((Z: { x: number; z: number }) => (window as any).__ather.tp(Z.x, Z.z), r.z!)
    // M406 s4: this wait counts GAME time (the combat clock), not wall: at 1-3 fps 8 s of wall was ~1 s of game (M487)
    const tpClock: number = (await read()).clock
    let lostIt = false
    for (const w0 = Date.now(); Date.now() - w0 < 120000; await sleep(300)) {
      await nudge(p); const q = await read()
      if (q.meIn && q.ch?.state === 'wander') { lostIt = true; break }
      if (q.clock - tpClock > 2) break
    }
    r = await read(); console.log(`   inside ${JSON.stringify(r)}`)
    ok(lostIt, `6. stepped into the cloud: the chasing Hollow lost track (${r.ch?.state}, ${r.ch?.d.toFixed(1)} m, in cloud ${r.ch?.inZ})`)
    await p.screenshot({ path: `${out}/b-hidden-in-cloud.png` })
    let reacq = 0, samples = 0
    // M406 s4: GAME time (M487). A Hollow outside mid lunge/recover finishes it before the lost-rule drops it to wander: let up to
    // 1.5 s of game time clear those, then take 8 samples at least 0.15 s of game apart; every one must show no hunter outside.
    const outStates = () => p.evaluate(() => { const C = (window as any).__ather.combat(), z = (C.hides ?? [])[0]; if (!z) return ''
      return (C.hollows as any[]).filter(o => o.hp > 0 && !o.root && Math.hypot(o.x - z.x, o.z - z.z) > z.r && o.state !== 'wander').map(o => `${o.id}:${o.state}`).join(',') })
    { const s0 = (await read()).clock
      for (const w0 = Date.now(); Date.now() - w0 < 60000; await sleep(300)) { await nudge(p); const q = await read(); if (!q.z || q.outChasing === 0 || q.clock - s0 > 1.5) break }
      console.log(`   settled +${((await read()).clock - s0).toFixed(2)} s game, outside [${await outStates()}]`) }
    for (let i = 0, last = -1; i < 8;) {
      await nudge(p); await sleep(150); const q = await read(); if (!q.z || !q.meIn) break
      if (q.clock - last < 0.15) continue
      last = q.clock; i++; samples++; if (q.outChasing > 0) { reacq++; console.log(`   sample ${i} @${q.clock.toFixed(2)}: outside [${await outStates()}]`) }
    }
    ok(samples >= 4 && reacq === 0, `6. while hidden no Hollow outside the cloud hunts (${samples} samples, ${reacq} with a hunter outside)`)
    // a Hollow INSIDE the cloud still sees the keeper: walk the chaser in (harness move) and watch it wind up
    await p.evaluate((id: number) => { const A = (window as any).__ather, C = A.combat(), st = A.state(), h = (C.hollows as any[]).find(o => o.id === id)
      if (h) { h.x = st.px + 1.8; h.z = st.pz; h.state = 'wander'; h.t = 0 } }, chaser)
    let attacked = false
    for (const t0 = Date.now(); Date.now() - t0 < 15000 && !attacked; await sleep(250)) {
      await nudge(p); const q = await read(); if (!q.z) break
      if (q.ch && q.ch.inZ && (q.ch.state === 'windup' || q.ch.state === 'lunge' || q.ch.state === 'chase')) attacked = true
    }
    r = await read(); console.log(`   inside foe ${JSON.stringify(r)}`)
    ok(attacked, `7. a Hollow INSIDE the cloud still hunts the keeper (${r.ch?.state})`)
    await p.screenshot({ path: `${out}/c-foe-inside-hunts.png` })
    // move it back out, far enough to be outside but inside notice range: it must drop again
    await p.evaluate((id: number) => { const A = (window as any).__ather, C = A.combat(), st = A.state(), h = (C.hollows as any[]).find(o => o.id === id)
      if (h) { h.x = st.px + 9; h.z = st.pz; h.state = 'chase'; h.t = 0 } }, chaser)
    const dropped = await poll(async () => { await nudge(p); const q = await read(); return !q.z || q.ch?.state === 'wander' }, 6000)
    r = await read()
    ok(dropped && !!r.z, `7b. back outside, it loses the keeper again (${r.ch?.state}, cloud up ${!!r.z})`)
    // the cloud ends (areaSecs on the COMBAT clock): tracking resumes
    const c0 = r.clock, w0 = Date.now()
    const gone = await poll(async () => { await nudge(p); return p.evaluate(() => !((window as any).__ather.combat().hides ?? []).length) }, 240000)
    r = await read()
    console.log(`   cloud gone after +${(r.clock - c0).toFixed(1)} s combat clock (${((Date.now() - w0) / 1000).toFixed(1)} s wall)`)
    ok(gone, '8. the cloud ended')
    ok(gone && r.clock >= zUntil - 0.05 && r.clock - zUntil < 1, `8. M406 s4: it ended at its 5 s mark (combat clock ${r.clock.toFixed(2)}, until ${zUntil.toFixed(2)}, ${(r.clock - castClock).toFixed(2)} s after the cast)`)
    await p.evaluate((id: number) => { const A = (window as any).__ather, C = A.combat(), st = A.state(), h = (C.hollows as any[]).find(o => o.id === id)
      if (h && Math.hypot(h.x - st.px, h.z - st.pz) > 14) { h.x = st.px + 9; h.z = st.pz } }, chaser)
    const resumed = await poll(async () => { await nudge(p); return p.evaluate(() => { const A = (window as any).__ather, st = A.state()
      return (A.combat().hollows as any[]).some(o => o.hp > 0 && !o.root && o.state !== 'wander' && Math.hypot(o.x - st.px, o.z - st.pz) < 24) }) }, 20000)
    r = await read()
    ok(resumed, `8. after the cloud, tracking resumes (chaser ${r.ch?.state}, ${r.ch?.d.toFixed(1)} m)`)
    await p.screenshot({ path: `${out}/d-after-tracking.png` })
  }
  ok(errs.length === 0, `9. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
