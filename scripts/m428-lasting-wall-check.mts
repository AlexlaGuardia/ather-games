// ── M428 LASTING WALLS, on the live page at 1280 (play lane 12-04) ───────────────────────────────────────────────────────
// A fresh profile born of Star (the wheel starts there), Looks good, the KIT: pick Firewall in the tactical row, Ready. Firewall's
// bundled Workbench entry (move-fx.json) is saved Targeting=Location, Duration N s (the M426 check wrote 10). The Wilds
// (?waymark=greg&hollowtest=4, the M361 harness: Hollows keep coming, the keeper cannot go down): wait for a Hollow in reach, aim at its
// feet, press Q. Asserts: a WALL field (combat fields, moveId firewall, wall=true) stands at the spot for its Duration on the combat
// clock; the look holds there (window.__moveFx.held live, anchored: its spot does not follow the keeper); at t = 5 s a Hollow from
// OUTSIDE is walked into the wall (its x/z set to the wall's centre, as if it walked in) and is slowed within a beat, while the
// farthest Hollow (never near) is not; after the Duration the field is gone, the look has stopped. 0 page errors.
// Before M428 Firewall laid its statuses ONCE at the cast and left no field: 3 / 5 / 6 fail.
// M428 s2 (Alex 12-05, FIREWALL IS A LINE): the keeper faces NORTH (-z) and casts: the wall is an EAST-WEST line (field.line, its axis
// along x) at the aim point; at t = 5 s a Hollow put on its MIDDLE is slowed, one 3 m past an END is not, one 3 m off its FACE is not
// (a 4.5 m disc would hold it); a spit on the line stops, one 3 m off its face flies on. Before s2 (a 4.5 m disc): 3c / 6c / 6d / 6e fail.
// Runs on the EliteDesk (the Wilds never render in the box browser): tools/edesk-check.sh scripts/m428-lasting-wall-check.mts
//   npx tsx scripts/m428-lasting-wall-check.mts [--url https://ather.games] [--out docs/looks/m428-2026-12-04]
import { mkdirSync } from 'node:fs'
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m428-s2-2026-12-05')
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
  await sleep(800)
  ok(await tapText(p, /^BE BORN/), '1. tapped BE BORN (Star)')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '1. the look follows the birth')
  await (await p.$('[data-creator-done]'))?.click()
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')), 20000), '2. the KIT follows the look')
  const tacs = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-kit-row="tactical"] [data-kit-move]')].map(e => e.dataset.kitMove!))
  ok(tacs.includes('firewall'), `2. the tactical row offers Firewall (${tacs})`)
  await p.click('[data-kit-move="firewall"]'); await sleep(400)
  ok(await p.evaluate(() => document.querySelector('[data-kit-move="firewall"]')?.getAttribute('aria-pressed') === 'true'), '2. picked Firewall')
  await (await p.$('[data-kit-done]'))?.click()
  ok(await poll(() => p.evaluate(() => !document.querySelector('[data-panel="birth-kit"]')), 15000), '2. Ready closes the kit')
  await sleep(3000)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&hollowtest=4`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000 })
  await sleep(4000); await p.mouse.click(640, 400); await sleep(800)
  ok(await poll(async () => (await plates(p)).includes('Firewall'), 30000), `3. the Q plate names Firewall ("${await plates(p)}")`)
  let tgt: { id: number; d: number; n: number } | null = null
  for (const t0 = Date.now(); Date.now() - t0 < 90000; await sleep(1500)) {
    await nudge(p)
    tgt = await p.evaluate(() => { const A = (window as any).__ather, st = A.state(), hs = A.combat().hollows as { id: number; x: number; z: number; hp: number }[]
      let b: { id: number; d: number; x: number; z: number } | null = null
      for (const h of hs) { const d = Math.hypot(h.x - st.px, h.z - st.pz); if (h.hp > 0 && (!b || d < b.d)) b = { id: h.id, d, x: h.x, z: h.z } }
      if (b && b.d > 7) { const ux = (st.px - b.x) / b.d, uz = (st.pz - b.z) / b.d; A.tp(b.x + ux * 5, b.z + uz * 5); return { id: -1, d: b.d, n: hs.length } }
      return b && b.d > 2 ? { id: b.id, d: b.d, n: hs.length } : { id: -1, d: b?.d ?? -1, n: hs.length } })
    if (tgt && tgt.id >= 0) break
    console.log(`   waiting: ${tgt?.n} Hollows, nearest ${tgt?.d.toFixed(1)} m`)
  }
  if (tgt && tgt.id < 0) tgt = null
  ok(!!tgt, `4. a Hollow came within reach (${tgt?.d.toFixed(1)} m)`)
  if (tgt) {
    for (let k = 0; k < 4; k++) {
      await p.evaluate((id: number) => { const A = (window as any).__ather, e = (window as any).__fight.eye(), h = (A.combat().hollows as any[]).find(o => o.id === id)
        const dx = h.x - e.x, dz = h.z - e.z, dy = h.y - e.y; A.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))) }, tgt.id)
      await sleep(400)
    }
    // M428 s2: face NORTH (-z), looking down at the ground a few metres ahead (yaw 0 = -z: A.look(atan2(-dx, -dz), pitch))
    for (let k = 0; k < 3; k++) { await p.evaluate(() => (window as any).__ather.look(0, -0.3)); await sleep(300) }
    const mana0 = await p.evaluate(() => (window as any).__ather.mana())
    await p.keyboard.press('KeyQ')
    const wallUp = await poll(() => p.evaluate(() => ((window as any).__ather.combat().fields ?? []).some((f: any) => f.moveId === 'firewall' && f.wall)), 4000)
    const mana1 = await p.evaluate(() => (window as any).__ather.mana())
    const read = () => p.evaluate(() => { const C = (window as any).__ather.combat(), f = (C.fields ?? []).find((x: any) => x.moveId === 'firewall'), H = (window as any).__moveFx?.held
      return { clock: C.clock as number, f: f ? { x: f.x, z: f.z, r: f.r, left: f.until - C.clock, wall: !!f.wall, shots: f.stopsShots, dps: f.dps, line: f.line ?? null } : null,
        held: H ? { live: H.live, x: H.x, z: H.z, secs: H.secs, emits: H.emits } : null,
        hs: (C.hollows as any[]).filter(h => h.hp > 0).map(h => ({ id: h.id, d: f ? Math.hypot(h.x - f.x, h.z - f.z) : 99, slowed: (h.fx?.slowed ?? 0) > 0 })) } })
    const r0 = await read()
    console.log(`   wall ${JSON.stringify(r0.f)} held ${JSON.stringify(r0.held)} (mana ${Number(mana0).toFixed(0)} -> ${Number(mana1).toFixed(0)})`)
    ok(wallUp && !!r0.f && r0.f.wall && r0.f.shots && r0.f.dps === 0, `3. Q cast Firewall: a wall stands (eats shots, no damage)`)
    const SECS = r0.f ? r0.f.left : 0
    const LN = r0.f?.line as { ang: number; len: number; w: number } | null | undefined
    ok(!!LN && Math.abs(Math.cos(LN.ang)) > 0.98 && LN.len > LN.w * 2, `3c. cast facing north: an EAST-WEST line (${JSON.stringify(LN)})`)
    ok(!!r0.held && r0.held.live && !!r0.f && Math.hypot(r0.held.x - r0.f.x, r0.held.z - r0.f.z) < 1.5, `3. the look holds at the wall (${r0.held && r0.f ? Math.hypot(r0.held.x - r0.f.x, r0.held.z - r0.f.z).toFixed(2) : '-'} m off)`)
    await p.screenshot({ path: `${out}/a-wall-cast.png` })
    // walk the keeper away a few metres: the wall (and its look) stays put
    const spot0 = r0.held ? { x: r0.held.x, z: r0.held.z } : null
    await p.evaluate(() => { const A = (window as any).__ather, st = A.state(); A.tp(st.px + 3, st.pz + 3) })
    // the look runs on the WALL clock (the field on the combat clock, which lags on the EliteDesk's slow software-GL frame): read it 4 s in
    const w0 = Date.now(); await sleep(4000 - (Date.now() - w0))
    const h4 = await p.evaluate(() => { const H = (window as any).__moveFx?.held; return H ? { live: H.live, x: H.x, z: H.z, emits: H.emits } : null })
    ok(!!h4 && !!spot0 && h4.live && h4.emits >= 2 && Math.hypot(h4.x - spot0.x, h4.z - spot0.z) < 0.01, `4b. 4 s on, the look still re-fires at the same spot though the keeper moved (${JSON.stringify(h4)})`)
    // t = 5 s on the combat clock: walk an outside Hollow into the wall
    const c0 = r0.clock
    await poll(async () => { await nudge(p); return p.evaluate((c: number) => (window as any).__ather.combat().clock - c >= 5, c0) }, 240000)
    const mid = await read()
    console.log(`   t=5: ${JSON.stringify({ f: mid.f, held: mid.held })}`)
    ok(!!mid.f && mid.f.left > 0, `5. still standing at t = 5 s (left ${mid.f?.left.toFixed(1)} s of ${SECS.toFixed(1)})`)
    ok(!!mid.held && !!spot0 && Math.hypot(mid.held.x - spot0.x, mid.held.z - spot0.z) < 0.01 && Math.abs(mid.held.secs - SECS) < 1.5, `5. the look is anchored at the cast spot and runs the wall's Duration (${mid.held?.secs} s)`)
    // s2: Hollows chase the keeper across the wall, so any may be slowed by t = 5: each one placed is cleared first (slowed 0) and the
    // one that "stays out" is put 15 m off the wall's far face, so every read below is about where it now stands
    const pick = mid.f ? [...mid.hs].sort((a, b) => b.d - a.d) : []
    const walker = pick[0], stay = pick.length > 1 ? pick[1] : null
    ok(!!walker, `5. a Hollow to walk in (${pick.length} alive)`)
    if (walker && mid.f) {
      const L1 = mid.f.line as { ang: number } | null, fx = L1 ? Math.sin(L1.ang) : 0, fz = L1 ? -Math.cos(L1.ang) : -1
      await p.evaluate((id: number, x: number, z: number, sid: number, sx: number, sz: number) => { const hs = (window as any).__ather.combat().hollows as any[]
        for (const [i, a, b] of [[id, x, z], [sid, sx, sz]]) { const h = hs.find(o => o.id === i); if (h) { h.x = a; h.z = b; h.fx = { ...(h.fx ?? {}), slowed: 0 } } } },
        walker.id, mid.f.x, mid.f.z, stay?.id ?? -1, mid.f.x - fx * 15, mid.f.z - fz * 15)
      await sleep(600); await nudge(p)
      const got = await poll(() => p.evaluate((id: number) => { const h = ((window as any).__ather.combat().hollows as any[]).find(o => o.id === id); return (h?.fx?.slowed ?? 0) > 0 }, walker.id), 5000)
      const now = await read()
      ok(got, `6. the Hollow that walked in at t=5 s is slowed (${JSON.stringify(now.hs.find(h => h.id === walker.id))})`)
      const far = stay && now.hs.find(h => h.id === stay.id)
      ok(!!far && !far.slowed && far.d > (now.f?.r ?? 0) + 1.5, `6. a Hollow outside is not (${JSON.stringify(far)})`)
      await p.screenshot({ path: `${out}/b-wall-t5-walked-in.png` })
      // M428 s2: one 3 m past an END and one 3 m off the FACE (both outside a line, both inside a 4.5 m disc's +0.5 for the face one)
      const L2 = now.f?.line as { ang: number; len: number; w: number } | null | undefined
      const spare = pick.filter(h => h.id !== walker.id && h.id !== stay?.id)
      const ux = L2 ? Math.cos(L2.ang) : 1, uz = L2 ? Math.sin(L2.ang) : 0, half = L2 ? L2.len / 2 : (now.f?.r ?? 4.5)
      const endAt = { x: now.f!.x + ux * (half + 3), z: now.f!.z + uz * (half + 3) }, faceAt = { x: now.f!.x + uz * 3, z: now.f!.z - ux * 3 }
      const endH = spare[0] ?? stay, faceH = spare[1] ?? (spare[0] ? stay : null)
      ok(!!endH && !!faceH, `6c. two more unslowed Hollows to place (${spare.length} spare)`)
      if (endH && faceH) {
        await p.evaluate((a: number, ax: number, az: number, b: number, bx: number, bz: number) => { const hs = (window as any).__ather.combat().hollows as any[]
          for (const [id, x, z] of [[a, ax, az], [b, bx, bz]]) { const h = hs.find(o => o.id === id); if (h) { h.x = x; h.z = z; h.fx = { ...(h.fx ?? {}), slowed: 0 } } } }, endH.id, endAt.x, endAt.z, faceH.id, faceAt.x, faceAt.z)
        await sleep(350); await nudge(p)
        const st2 = await p.evaluate((a: number, b: number) => { const hs = (window as any).__ather.combat().hollows as any[]
          const g = (id: number) => { const h = hs.find(o => o.id === id); return h ? { x: +h.x.toFixed(2), z: +h.z.toFixed(2), slowed: (h.fx?.slowed ?? 0) > 0 } : null }; return { end: g(a), face: g(b) } }, endH.id, faceH.id)
        ok(!!st2.end && !st2.end.slowed, `6d. a Hollow 3 m past the line's END is not slowed (${JSON.stringify(st2.end)})`)
        ok(!!st2.face && !st2.face.slowed, `6e. a Hollow 3 m off its FACE is not slowed (${JSON.stringify(st2.face)})`)
      }
      // shots: a spit on the line is eaten, one 3 m off its face flies on (read within a beat, before it falls to the ground)
      const shotsRes = await p.evaluate((ax: number, az: number, bx: number, bz: number) => {
        const C = (window as any).__ather.combat(), y = C.hollows[0]?.y ?? 0
        C.spits.push({ x: ax, y: y + 1.2, z: az, vx: 0, vy: 0, vz: 0, life: 3, dmg: 0, m428: 'on' }, { x: bx, y: y + 1.2, z: bz, vx: 0, vy: 0, vz: 0, life: 3, dmg: 0, m428: 'off' })
        return new Promise<string[]>(res => setTimeout(() => res((C.spits as any[]).filter(s => s.m428).map(s => s.m428)), 250)) },
        now.f!.x + ux * 1.5, now.f!.z + uz * 1.5, faceAt.x, faceAt.z)
      ok(!shotsRes.includes('on') && shotsRes.includes('off'), `6f. a spit crossing the line stops, one off its face flies on (left: ${JSON.stringify(shotsRes)})`)
    }
    const gone = await poll(async () => { await nudge(p); return p.evaluate(() => !((window as any).__ather.combat().fields ?? []).some((f: any) => f.moveId === 'firewall')) }, 240000)
    const c1 = await p.evaluate(() => (window as any).__ather.combat().clock)
    ok(gone && c1 - c0 >= SECS - 0.5 && c1 - c0 <= SECS + 3, `7. the wall ended on time (combat +${(c1 - c0).toFixed(1)} s of ${SECS.toFixed(1)})`)
    const held = await poll(() => p.evaluate(() => (window as any).__moveFx?.held?.live === false), 30000)
    ok(held, '7. the look stopped re-firing')
    await sleep(1500)
    await p.screenshot({ path: `${out}/c-after.png` })
  }
  ok(errs.length === 0, `8. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
