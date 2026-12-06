// ── BETA M131 s2 art: ROOTWALKER BODY C IN GAME (?rootwalkers=1) ────────────────────────────────────────────────────────────────
// The fresh-profile route + ring-1 edge of m131-rootwalker-check.mts, then:
//   1. the model loaded (5000 tris) and the horde (6-9) is drawn as it (model bodies live = the horde, not the graybox)
//   2. the acts PLAY: walk (the horde drifting), SLAM and SNATCH (the keeper stood by it), SETTLE (a kill: a settling copy drawn)
//   3. frame time with the horde on screen: the model, then the s1 graybox (?rootmodel=0) on the SAME page load's spot and session
//      (reported, not asserted: the edesk's swiftshader fps swings; draw calls and tris are the steady numbers)
//   4. a BARE url: no Rootwalker body (no hook, the model never loads); 5. 1280x800, 0 page errors
//   EliteDesk only (the Wilds): tools/edesk-check.sh scripts/m131-model-check.mts   ·   shots in --out (game camera)
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { wildsAt } from './lib/wilds-tp.mts'
import { pickSrc, recheckSrc } from './lib/rim-stand.mts'   // M131 s2b fix
import { aimAt } from './lib/aim.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { WILDS_URL } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m131-model')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const poll = async (fn: () => Promise<boolean>, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
  const shot = async (name: string) => {
    await p.evaluate(() => { for (const d of document.querySelectorAll<HTMLElement>('div')) if ([...d.childNodes].some(n => n.nodeType === 3 && /Click to play/i.test(n.textContent ?? ''))) d.style.visibility = 'hidden' }).catch(() => {})
    await p.screenshot({ path: `${out}/${name}` }).catch(() => {})
  }
  const R = () => p.evaluate(() => (window as any).__ather?.roots?.() ?? null) as Promise<any>
  await p.goto(`${url}/shimmer/open/ather?hour=13&rootwalkers=1${process.env.ROOTMODEL === '0' ? '&rootmodel=0' : ''}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2000)
  // ── fresh profile: born in the Glade, out by the gate (node-check's route) ──
  for (let t = 0; t < 90000 && !(await p.evaluate(() => (window as any).__ather.zone() === 'glade' || !!document.querySelector('[data-panel="birth"]') || !!document.querySelector('[data-creator-done]'))); t += 500) await sleep(500)
  if (await p.evaluate(() => !!document.querySelector('[data-panel="birth"]'))) {
    const box = await p.evaluate(() => { let best: DOMRect | null = null, area = Infinity
      for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) { const t = (e.innerText ?? '').trim(); if (!t || !/^BE BORN/i.test(t) || t.length > 40) continue
        const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; if (r.width * r.height < area) { area = r.width * r.height; best = r } }
      return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 } })
    if (box) await p.mouse.click(box.x, box.y)
  }
  for (let t = 0; t < 45000 && !(await p.evaluate(() => (window as any).__ather.zone() === 'glade')); t += 500) { await p.evaluate(() => document.querySelector<HTMLElement>('[data-creator-done]')?.click()).then(() => passBirthKit(p, 0)); await sleep(500) }
  await p.waitForFunction(() => (window as any).__ather.zone() === 'glade', { timeout: 60000 })
  // the creator ("Who are you?") opens BORN_HOLD_MS (2.8 s) AFTER the Glade is already the zone, so the loop above leaves before it
  // and every shot sat under it: wait for it, then the real Looks good tap (glade-cluster-check's way), and see it gone
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 20000)) {
    const done = await p.$('[data-creator-done]'); if (done) await done.click().then(() => passBirthKit(p))
    ok(await poll(() => p.evaluate(() => !document.querySelector('[data-creator-done]') && !document.querySelector('[data-panel="birth-look"]')), 15000), '0. Looks good closed the creator ("Who are you?")')
  } else console.log('   (no creator showed: a born profile)')
  // ring 1's edge nearest Greg's waymark, a point 40 m inside it (the horde wakes within 110 m of the edge and spawns 55 m along it)
  const r0 = await poll(async () => !!(await R()), 30000)
  ok(r0, '0. ?rootwalkers=1: the roots hook is live (combat.roots set)')
  const ring = (await R())?.ring
  console.log(`   ring: ${JSON.stringify(ring)}`)
  ok(ring?.rimN === 1355 && Math.abs((ring?.rimLen ?? 0) - 75972) < 5 && ring?.r1 === undefined, `0. s2a: the measured rim is served (${ring?.rimN} points, ${((ring?.rimLen ?? 0) / 1000).toFixed(1)} km)`)
  const gx = -300, gz = 300
  // M131 s2b fix (12-03): walked on from the rim nearest Greg's waymark to a stretch clear of the void (cloud voids + LOST zones: that
  // spot went lost by 11:04 and the keeper fell home, 786 m off, so the strays' cull dropped the horde mid-check; scripts/lib/rim-stand.mts)
  const E = await p.evaluate(pickSrc(gx, gz)) as any
  ok(!!E.pick, `0. a rim stretch clear of the void found ${E.pick ? `(s ${E.e.s.toFixed(0)} -> ${E.pick.s.toFixed(0)}, ${E.pick.tried} pick(s))` : E.noProbe ? '(no __ather.voidAt on this build)' : 'NONE'}`)
  const at0 = E.pick?.at ?? E.e, I = E.I, sx = at0.x + I.x * 40, sz = at0.z + I.z * 40
  console.log(`   the rim stand: (${at0.x.toFixed(0)}, ${at0.z.toFixed(0)}), inward (${I.x.toFixed(2)}, ${I.z.toFixed(2)}); keeper 40 m in`)
  const bio = new Map<string, Uint8Array>()
  const landAt = async (x: number, z: number) => { const tx = Math.floor((x + 500) / 1000), ty = Math.floor((z + 500) / 1000), name = tx === 0 && ty === 0 ? 'first-wilds' : `w${tx}_${ty}`
    if (!bio.has(name)) { const r = await fetch(`${url}${WILDS_URL}/${name}.biome`); bio.set(name, r.ok ? new Uint8Array(await r.arrayBuffer()) : new Uint8Array(0)) }
    const b = bio.get(name)!; if (b.length !== 62500) return false
    const i = Math.floor((x - tx * 1000 + 500) / 4), j = Math.floor((z - ty * 1000 + 500) / 4); return b[j * 250 + i] !== 0 }
  const at = await wildsAt(p, sx, sz)
  console.log(`   at the edge: ${JSON.stringify(at)}`)
  if (E.pick) ok((await p.evaluate(recheckSrc(E.pick.s))) === true, '   with its tiles in, the stretch is still clear of the void')
  const M = () => p.evaluate(() => (window as any).__rootModel?.() ?? null) as Promise<any>
  ok(await poll(async () => ((await R())?.bodies?.length ?? 0) >= 6, 60000), '1. a horde woke by the keeper (6+)')
  ok(await poll(async () => (await M())?.load === 'ok', 60000), `1. the model loaded (${JSON.stringify(await M())})`)
  const m1 = await M(), nb = (await R()).bodies.filter((q: any) => !q.v).length   // the variants (vine, roller) are play's own bodies
  ok(m1?.tris === 5000, `   body C: ${m1?.tris} tris (<= 5000)`)
  ok(await poll(async () => (await M()).live === (await R()).bodies.filter((q: any) => !q.v).length, 15000), `   the horde drawn as the model: ${(await M()).live} model bodies for ${nb} base Rootwalkers (variants are play's)`)
  // a view of the horde: the keeper 9 m inside the edge from its middle, looking at it
  const mid = async () => { const b = (await R()).bodies; return { x: b.reduce((a: number, q: any) => a + q.x, 0) / b.length, z: b.reduce((a: number, q: any) => a + q.z, 0) / b.length } }
  // the keeper 9 m inside the edge from ONE body (a tp to the horde's middle can land on unloaded ground and fall home); look at the middle
  const look = async () => { const c = await mid(), b = (await R()).bodies[0]; await p.evaluate((x, z) => (window as any).__ather.tp(x, z), b.x + 9 * I.x, b.z + 9 * I.z); await sleep(800); await aimAt(p, c.x, c.z, 1.2).catch(() => {})
    ok(await p.evaluate(() => (window as any).__ather.zone()) === 'wilds' && ((await R())?.bodies?.length ?? 0) > 0, '   (the keeper still in the Wilds by the horde)') }
  const frames = (secs: number) => p.evaluate((secs) => new Promise<any>(res => { const ts: number[] = []; let last = performance.now(); const t0 = last
    const f = () => { const n = performance.now(); ts.push(n - last); last = n; if (n - t0 < secs * 1000) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); const m = (window as any).__rootModel?.()
      res({ n: ts.length, avg: +(ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(1), p50: +ts[Math.floor(ts.length / 2)].toFixed(1), p95: +ts[Math.floor(ts.length * 0.95)].toFixed(1), calls: m?.calls, tris: m?.frameTris, live: m?.live, poseMs: m?.poseMs != null ? +m.poseMs.toFixed(3) : null, onScreen: (window as any).__ather.roots().bodies.length }) } }
    requestAnimationFrame(f) }), secs)
  await p.evaluate(() => { const C = (window as any).__ather.combat(); (window as any).__keepUp = setInterval(() => { C.keeper.hp = C.keeper.maxHp }, 100) })
  await look(); const w0 = (await M()).seen.walk; await sleep(4000)
  const fModel = await frames(12)
  console.log(`   frame time, MODEL horde: ${JSON.stringify(fModel)}`)
  await shot('m131-model-horde.png')
  ok((await M()).seen.walk > w0, `2. WALK plays (${(await M()).seen.walk - w0} walk poses in 4 s + the timing)`)
  // the fight: stand 6 m in front of one; SLAM + SNATCH poses must be drawn
  { const s0 = (await M()).seen
    const b = (await R()).bodies[0]; await p.evaluate((x, z) => (window as any).__ather.tp(x, z), b.x + 6.5 * I.x, b.z + 6.5 * I.z)
    let slamShot = false, snatchShot = false
    for (let t = 0; t < 90000; t += 250) {
      const r = await R(), w = r.bodies.find((q: any) => q.state === 'windup')
      if (w && !slamShot && w.act === 'slam') { await aimAt(p, w.x, w.z, 1.4, 2).catch(() => {}); await shot('m131-model-slam.png'); slamShot = true }
      if (w && !snatchShot && w.act === 'snatch') { await aimAt(p, w.x, w.z, 1.4, 2).catch(() => {}); await shot('m131-model-snatch.png'); snatchShot = true }
      const s = (await M()).seen; if (s.slam - s0.slam > 10 && s.snatch - s0.snatch > 10 && slamShot && snatchShot) break
      await sleep(250)
    }
    const s1 = (await M()).seen
    ok(s1.slam - s0.slam > 10, `2. SLAM plays (${s1.slam - s0.slam} slam poses drawn)`)
    ok(s1.snatch - s0.snatch > 10, `   SNATCH plays (${s1.snatch - s0.snatch} snatch poses drawn)`)
  }
  // a kill: it settles where it fell (a settling copy drawn ~1.6 s)
  { const s0 = (await M())
    // s2c: when each settle pose is DRAWN (wall ms), sampled in-page: the settle's length is SETTLE_S (1.6 s) of wall time, so the
    // number of poses drawn is that length x the frame rate (prod 120329: 5 drawn at ~439 ms a frame on the edesk's swiftshader)
    await p.evaluate(() => { const w = window as any, t: number[] = []; let n = w.__rootModel?.().seen.settle ?? 0; w.__settleTs = t
      w.__settleIv = setInterval(() => { const m = w.__rootModel?.().seen.settle ?? 0; for (; n < m; n++) t.push(performance.now()) }, 15) })
    const k = await p.evaluate(() => { const C = (window as any).__ather.combat(), h = C.hollows.find((q: any) => q.root && !q.root.v); if (!h) return null; h.hp = 0; return { x: h.x, z: h.z } })
    console.log(`   kill: ${JSON.stringify(k)} bodies ${(await R())?.bodies?.length}`)
    if (k) { await sleep(250); await aimAt(p, k.x, k.z, 0.4, 2).catch(() => {}); await sleep(250); await shot('m131-model-settle.png') }
    await poll(async () => (await M()).settles > s0.settles, 10000); console.log(`   gone: ${JSON.stringify((await M()).gone)}`)
    ok(await poll(async () => (await M()).settles > s0.settles, 10000), `2. SETTLE: the beaten one settles (${(await M()).settles - s0.settles} settling)`)
    await sleep(2500)   // past SETTLE_S (1.6 s) + a frame: the settle has played out
    const st = await p.evaluate(() => { const w = window as any; clearInterval(w.__settleIv); const t: number[] = w.__settleTs ?? []; return { n: t.length, span: t.length ? Math.round(t[t.length - 1] - t[0]) : 0, gaps: t.slice(1).map((v, i) => Math.round(v - t[i])) } })
    const gap = st.gaps.length ? st.gaps.reduce((a: number, b: number) => a + b, 0) / st.gaps.length : 0
    console.log(`   settle drawn: ${JSON.stringify(st)} (mean frame ${gap.toFixed(0)} ms)`)
    // s2c (assert MOVED, named): was 'settle poses drawn > 5', a FRAME count, i.e. the edesk's fps x 1.6 s (it read 5 at ~439 ms a
    // frame with the settle playing in full). Now: the settle is drawn ACROSS its length (first to last pose >= SETTLE_S less two
    // frames: a cut-short settle fails) and at least 3 poses
    ok(st.n >= 3 && st.span >= 1600 - 2 * gap, `   settle plays its full length: ${st.n} poses drawn over ${st.span} ms (SETTLE_S 1600 ms, frame ${gap.toFixed(0)} ms)`)
  }
  // ── 3. the graybox on the same spot, same session (?rootmodel=0) ──
  { const here = await p.evaluate(() => { const A = (window as any).__ather, K = A.state(); return { x: K.px ?? K.x, z: K.pz ?? K.z } })
    await p.goto(`${url}/shimmer/open/ather?hour=13&rootwalkers=1&rootmodel=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await wildsAt(p, sx, sz)
    ok(await poll(async () => ((await R())?.bodies?.length ?? 0) >= 6, 60000), '3. graybox A/B: a horde woke (?rootmodel=0)')
    ok((await M())?.live === 0, `   drawn as the graybox (model bodies ${(await M())?.live})`)
    await p.evaluate(() => { const C = (window as any).__ather.combat(); (window as any).__keepUp = setInterval(() => { C.keeper.hp = C.keeper.maxHp }, 100) })
    await look(); await sleep(4000)
    const fGray = await frames(12)
    console.log(`   frame time, GRAYBOX horde: ${JSON.stringify(fGray)}`)
    await shot('m131-graybox-horde.png')
    console.log(`   pose work (CPU, all model bodies): ${fModel.poseMs} ms/frame`)
    console.log(`   A/B: model avg ${fModel.avg} ms p95 ${fModel.p95} (calls ${fModel.calls}, tris ${fModel.tris}, ${fModel.onScreen} bodies) vs graybox avg ${fGray.avg} ms p95 ${fGray.p95} (calls ${fGray.calls}, tris ${fGray.tris}, ${fGray.onScreen} bodies)`)
    // swiftshader frame time swings 2x between page loads (11-29 note): the steady asserts are draw calls + tris + the model's own CPU work
    ok(fModel.calls <= fGray.calls + 2 && fModel.tris <= fGray.tris * 1.1, `3. draw calls ${fModel.calls} vs ${fGray.calls}, tris ${fModel.tris} vs ${fGray.tris} (model not heavier)`)
    ok(fModel.poseMs != null && fModel.poseMs < 2, `   the model's pose work ${fModel.poseMs} ms/frame for ${fModel.live} bodies (< 2 ms)`)
    console.log(`   frame time (reported, not asserted): model ${fModel.avg} ms vs graybox ${fGray.avg} ms (${(fModel.avg - fGray.avg).toFixed(1)})`)
    void here
  }
  // ── 4. flag off ──
  {
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await wildsAt(p, sx, sz); await sleep(15000)
    const off = await p.evaluate(() => { const A = (window as any).__ather, m = (window as any).__rootModel?.(); return { hook: typeof A.roots, bodies: (A.combat?.()?.hollows ?? []).filter((h: any) => h.root).length, load: m?.load ?? null, live: m?.live ?? 0 } })
    console.log(`   bare url: ${JSON.stringify(off)}`)
    ok(off.hook === 'undefined' && off.bodies === 0 && off.live === 0 && off.load !== 'ok' && off.load !== 'loading', '4. BARE url: no Rootwalker, the model never loads')
  }
  ok(errs.length === 0, `5. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} catch (e) { console.log('✗ threw', String(e).slice(0, 400)); fails++ }
finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
