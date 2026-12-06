// ── BETA M131 s1 + s2a: ROOTWALKERS GRAYBOX ON THE LIVE PAGE (?rootwalkers=1; default OFF for everyone) ───────────────────────────
// A fresh profile (born in the Glade), then the Wilds at ring 1's edge nearest Greg's waymark (lib/wilds-tp.mts, the game's own travel):
//   0. s2a: the served bundle carries the MEASURED rim (wilds-rim.ts: 1355 points, ~76 km), not s1's r 3500 m circle
//   0b. (M131 s2b fix) the stand: the rim nearest Greg's waymark walked on to a stretch CLEAR of the void (cloud voids + lost zones;
//      scripts/lib/rim-stand.mts), and the keeper still stands there after the drift (never fell into the fog and home)
//   1. with ?rootwalkers=1: a horde wakes ON the edge (every body within 8 m of the rim) and ON LAND (each body's cell read from the
//      served tile's .biome, not water), 6-9 strong, drifting (its anchor moves along the rim)
//   1b. s2a: a keeper who backs STRAIGHT off each slam (0.35 s after its wind-up starts, at walking pace 4.2 m/s) takes >= 1 in N
//   1c. s2b VARIANTS: the horde carries >= 1 VINE and >= 1 ROLLER; a vine links a keeper 6 m off and drains (its counter), and the
//      link BREAKS when the keeper is put 14 m off; a roller curls, rolls, BURSTS on the keeper and RALLIES (a body's rally timer > 0)
//   2. the keeper stands by it: SLAM and SNATCH both fire (the sim's counters + events), the keeper kept topped up
//   3. a kill (a variant's hp to 0 when there is one, the sim's own kill path) leaves grey matter where it stood and counts as settled
//   4. a BARE url on the same spot: no Rootwalker (no roots hook, no root body) after 20 s
//   5. 1280x800, 0 page errors. Run on the EliteDesk only (the Wilds): tools/edesk-check.sh scripts/m131-rootwalker-check.mts
//   npx tsx scripts/m131-rootwalker-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { wildsAt } from './lib/wilds-tp.mts'
import { aimAt } from './lib/aim.mts'
import { pickSrc, recheckSrc } from './lib/rim-stand.mts'   // M131 s2b fix
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { WILDS_URL } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m131')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const errs: string[] = []
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const poll = async (fn: () => Promise<boolean>, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
  const shot = async (name: string) => {
    await p.evaluate(() => { for (const d of document.querySelectorAll<HTMLElement>('div')) if ([...d.childNodes].some(n => n.nodeType === 3 && /Click to play/i.test(n.textContent ?? ''))) d.style.visibility = 'hidden' }).catch(() => {})
    await p.screenshot({ path: `${out}/${name}` }).catch(() => {})
  }
  const R = () => p.evaluate(() => (window as any).__ather?.roots?.() ?? null) as Promise<any>
  await p.goto(`${url}/shimmer/open/ather?hour=13&rootwalkers=1`, { waitUntil: 'load', timeout: 240000 })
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
  // M131 s2b fix (12-03): the rim nearest Greg's waymark, walked on until the whole stretch is off the void (cloud voids + LOST zones,
  // which grow as the spread runs: that spot went lost between 10:32 and 11:04 and the keeper fell home, 786 m off the horde)
  const E = await p.evaluate(pickSrc(gx, gz)) as any
  ok(!!E.pick, `0. a rim stretch clear of the void (cloud voids + lost zones) found ${E.pick ? `${E.pick.tried} pick(s) out from Greg's waymark's rim point (s ${E.e.s.toFixed(0)} -> ${E.pick.s.toFixed(0)})` : E.noProbe ? '(no __ather.voidAt probe on this build)' : 'NONE'}`)
  const at0 = E.pick?.at ?? E.e, I = E.I, sx = at0.x + I.x * 40, sz = at0.z + I.z * 40
  console.log(`   the rim stand: (${at0.x.toFixed(0)}, ${at0.z.toFixed(0)}), inward (${I.x.toFixed(2)}, ${I.z.toFixed(2)}); keeper 40 m in`)
  const bio = new Map<string, Uint8Array>()
  const landAt = async (x: number, z: number) => { const tx = Math.floor((x + 500) / 1000), ty = Math.floor((z + 500) / 1000), name = tx === 0 && ty === 0 ? 'first-wilds' : `w${tx}_${ty}`
    if (!bio.has(name)) { const r = await fetch(`${url}${WILDS_URL}/${name}.biome`); bio.set(name, r.ok ? new Uint8Array(await r.arrayBuffer()) : new Uint8Array(0)) }
    const b = bio.get(name)!; if (b.length !== 62500) return false
    const i = Math.floor((x - tx * 1000 + 500) / 4), j = Math.floor((z - ty * 1000 + 500) / 4); return b[j * 250 + i] !== 0 }
  const at = await wildsAt(p, sx, sz)
  console.log(`   at the edge: ${JSON.stringify(at)}`)
  if (E.pick) {   // the lost zones are read off the tiles held: with the stand's tiles in now, the stretch must still be clear
    const again = await p.evaluate(recheckSrc(E.pick.s))
    ok(again === true, '   with its tiles in, the stretch is still clear of the void')
  }
  // ── 1. the horde ──
  ok(await poll(async () => ((await R())?.hordes?.length ?? 0) >= 1, 60000), '1. a horde woke by the keeper')
  const h1 = await R(); const n1 = h1?.bodies?.length ?? 0, offs = (h1?.bodies ?? []).map((b: any) => b.off)
  console.log(`   horde: ${n1} bodies, off the edge ${offs.join(' ')} m, hordes ${JSON.stringify(h1?.hordes)}`)
  ok(n1 >= 6 && n1 <= 9, `   ${n1} strong (6-9)`)
  ok(offs.length > 0 && offs.every((o: number) => o < 8), '   every body on ring 1\'s edge (< 8 m off the measured rim)')
  const dry = await Promise.all((h1?.bodies ?? []).map((b: any) => landAt(b.x, b.z)))
  ok(dry.length > 0 && dry.every(Boolean), `   every body ON LAND (the served .biome cell under it: ${dry.map(d => d ? 'land' : 'WATER').join(' ')})`)
  { const b = h1.bodies[0]; await aimAt(p, b.x, b.z, 1.2).catch(() => {}); await sleep(1500); await shot('m131-horde.png') }
  const s0 = h1?.hordes?.[0]?.s, c0 = h1?.clock
  await p.evaluate(() => { (window as any).__ather.combat().__m131 = 1 })
  for (let i = 0; i < 6; i++) { await sleep(2000); console.log('   (drift) ' + JSON.stringify(await p.evaluate(() => { const A = (window as any).__ather, C = A.combat(), r = A.roots?.(); const K = A.state(); return { same: C.__m131 === 1, kx: Math.round(K.px ?? K.x), kz: Math.round(K.pz ?? K.z), n: C.hollows.length, clock: +(C.clock ?? 0).toFixed(1), hp: C.keeper.hp, zone: A.zone?.(), hordes: r?.hordes?.length, bodies: r?.bodies?.map((b: any) => `${b.v ?? 'p'}:${b.hp}:${b.state}`).join(',') } }))) }
  { const K = await p.evaluate(() => { const S = (window as any).__ather.state(); return { x: S.px ?? S.x, z: S.pz ?? S.z, fall: (window as any).__ather.falling?.() } })
    ok(Math.hypot(K.x - sx, K.z - sz) < 10, `   the keeper still stands at the rim (${Math.hypot(K.x - sx, K.z - sz).toFixed(1)} m off: never fell into the fog and home)`) }
  const h2 = await R(), s1 = h2?.hordes?.[0]?.s, c1 = h2?.clock
  // (the sim clock, not the wall: swiftshader runs the sim slower than real time)
  ok(typeof s0 === 'number' && typeof s1 === 'number' && Math.abs(s1 - s0) > 0.5, `   it drifts along the rim (anchor ${s0?.toFixed?.(1)} -> ${s1?.toFixed?.(1)} m along it in ${(c1 - c0).toFixed(1)} sim s)`)

  // ── 1c. s2b: the variants in the horde: a vine's link drains + breaks past 10 m; a roller's burst rallies ──
  {
    const hb = (await R()).bodies, vs = hb.filter((b: any) => b.v === 'vine'), rs = hb.filter((b: any) => b.v === 'roller')
    console.log(`   variants: ${vs.length} vine, ${rs.length} roller, ${hb.length - vs.length - rs.length} plain`)
    ok(vs.length >= 1 && rs.length >= 1, `1c. s2b: the horde has a VINE (${vs.length}) and a ROLLER (${rs.length}) mixed in`)
    // each vine in turn until one links: a vine whose keeper spot 6 m in sits > 4 m above / below it or out of its sight never links
    // (stepVine's own rule), and the rim's banks put one of a horde's vines there now and then (12-03 run 2: 'no link' 10 sim s)
    let vine: any = null
    for (const vid of [...vs.map((v: any) => v.id), -1].slice(0, Math.max(1, vs.length))) {
    vine = await p.evaluate((vid, ix, iz) => new Promise<any>(res => {
      const A = (window as any).__ather, C = A.combat(), R = C.roots, w0 = performance.now(), out: any = { links0: R.links, breaks0: R.breaks, drained0: R.drained }
      let phase = 'near', t0 = C.clock ?? 0
      const iv = setInterval(() => {
        const v = C.hollows.find((h: any) => h.id === vid), now = C.clock ?? 0
        if (!v || performance.now() - w0 > 240000) { clearInterval(iv); return res({ ...out, why: v ? 'wall cap' : 'vine gone' }) }
        if (C.keeper.hp < C.keeper.maxHp * 0.5) C.keeper.hp = C.keeper.maxHp
        if (phase === 'near') { A.tp(v.x + ix * 6, v.z + iz * 6); if (v.root.link) { out.linkedAt = +(now - t0).toFixed(2); out.lx = v.root.lx; phase = 'drain'; t0 = now } else if (now - t0 > 10) { clearInterval(iv); return res({ ...out, why: 'no link' }) } return }
        if (phase === 'drain') { A.tp(v.x + ix * 6, v.z + iz * 6); if (now - t0 > 2) { out.drained = R.drained - out.drained0; out.linkHeld = !!v.root.link; phase = 'far'; t0 = now } return }
        if (phase === 'far') { A.tp(v.x + ix * 14, v.z + iz * 14); if (!v.root.link && R.breaks > out.breaks0) { out.broke = true; out.breakD = 14; out.drainedAfter = R.drained; phase = 'after'; t0 = now } else if (now - t0 > 6) { clearInterval(iv); return res({ ...out, why: 'no break' }) } return }
        if (phase === 'after') { A.tp(v.x + ix * 14, v.z + iz * 14); if (now - t0 > 1.5) { clearInterval(iv); out.drainAfter = R.drained - out.drainedAfter; res(out) } }
      }, 50)
    }), vid, I.x, I.z)
    if (vine.why === 'no link') { const w = await p.evaluate((id) => { const A = (window as any).__ather, C = A.combat(), v = C.hollows.find((h: any) => h.id === id), S = A.state(); return v ? { dy: +((S.py ?? S.y) - v.y).toFixed(1), d: +Math.hypot((S.px ?? S.x) - v.x, (S.pz ?? S.z) - v.z).toFixed(1), st: v.state } : null }, vid); console.log(`   (vine ${vid} never linked: ${JSON.stringify(w)}; next vine)`) }
    else break
    }
    console.log(`   vine: ${JSON.stringify(vine)}`)
    ok(vine.linkedAt !== undefined && vine.drained >= 2, `   a vine 6 m off LINKS the keeper and drains (${vine.drained} hp in 2 sim s)`)
    ok(!!vine.broke && vine.drainAfter === 0, `   put 14 m off, the link BREAKS (breaks +1) and the drain stops (${vine.drainAfter} after)`)
    // a look: the keeper 6 m off a vine, linked
    { const v = (await R()).bodies.find((b: any) => b.v === 'vine'); if (v) { await p.evaluate((x, z) => (window as any).__ather.tp(x, z), v.x + I.x * 6, v.z + I.z * 6); await poll(async () => !!(await R()).bodies.find((b: any) => b.id === v.id)?.link, 30000); await aimAt(p, v.x, v.z, 1.2).catch(() => {}); await shot('m131-vine-link.png') } }
    const roll = await p.evaluate((rid, ix, iz) => new Promise<any>(res => {
      const A = (window as any).__ather, C = A.combat(), R = C.roots, w0 = performance.now(), b0 = R.bursts, r0 = R.rolls
      // a roller READY to roll (its rollAt passed): one that already burst (e.g. on the keeper during the vine leg) waits rally.every
      // (30 sim s, ~5 wall min on the edesk's swiftshader) before it rolls again, past this leg's wall cap
      const now0 = C.clock ?? 0, all = C.hollows.filter((h: any) => h.root?.v === 'roller' && h.hp > 0)
      const r = all.find((h: any) => (h.root.rollAt ?? -1e9) <= now0) ?? all.sort((a: any, b: any) => (a.root.rollAt ?? -1e9) - (b.root.rollAt ?? -1e9))[0] ?? C.hollows.find((h: any) => h.id === rid)
      if (!r) return res({ why: 'roller gone' })
      // s2c: no roller ready (prod 124805: the horde's one roller had burst on the keeper in the vine leg, so its next roll and rally
      // wait 30 sim s, ~5 wall min here): the harness clears ITS cooldowns, as it tops the keeper's hp (the 30 s gate is the unit sim's)
      const reset = (r.root.rollAt ?? -1e9) > now0
      if (reset) { r.root.rollAt = now0; r.root.rallyAt = now0 }
      const fx = r.x + ix * 9, fz = r.z + iz * 9; A.tp(fx, fz)
      let shot = false, lastT = 0
      const trace: any[] = [], c0 = C.clock ?? 0   // s2c diag: the roller's state every ~5 wall s (131024: sawRoll but 0 rolls in 240 s)
      const iv = setInterval(() => {
        if (performance.now() - lastT > 5000) { lastT = performance.now(); const cl = C.clock ?? 0
          trace.push({ t: +(cl - c0).toFixed(1), st: r.state, act: r.root.act ?? '', d: +Math.hypot(r.x - fx, r.z - fz).toFixed(1), ra: +((r.root.rollAt ?? -1e9) - cl).toFixed(1), hp: Math.round(r.hp), rolls: R.rolls - r0, o: C.hollows.filter((h: any) => h.root?.v === 'roller' && h !== r).map((h: any) => `${h.state}/${h.root.act ?? ''}`).join(',') }) }
        C.keeper.hp = C.keeper.maxHp; A.tp(fx, fz)
        if (r.state === 'charge' && !shot) shot = true
        if (R.bursts > b0 || performance.now() - w0 > 240000) {
          clearInterval(iv)
          res({ trace, id: r.id, reset, rolls: R.rolls - r0, bursts: R.bursts - b0, rallies: R.rallies, rallied: R.rallied, ralliedNow: C.hollows.filter((h: any) => h.root && (h.root.rally ?? 0) > (C.clock ?? 0)).length, sawRoll: shot })
        }
      }, 30)
    }), rs[0]?.id ?? -1, I.x, I.z)
    console.log(`   roller: ${JSON.stringify(roll)}`)
    ok(roll.rolls >= 1 && roll.bursts >= 1, `   a roller curls, ROLLS (${roll.rolls}) and BURSTS on the keeper (${roll.bursts})`)
    ok(roll.ralliedNow >= 1 && roll.rallied >= 1, `   its burst RALLIES the Rootwalkers near it (${roll.ralliedNow} rallied now)`)
    { const q = (await R()).bodies.find((b: any) => b.v === 'roller'); if (q) { await aimAt(p, q.x, q.z, 1.2).catch(() => {}); await shot('m131-roller-burst.png') } }
  }
  // ── 2. slam + snatch: stand 6.5 m off a member (snatch range), kept topped up ──
  {
    const b = (await R()).bodies.find((q: any) => q.role === 'horde') ?? (await R()).bodies[0]
    const kx = b.x + 6.5 * I.x, kz = b.z + 6.5 * I.z   // on the inside of the edge
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), kx, kz)
    const s0 = await R()
    const got = await p.evaluate(() => new Promise<any>(res => {
      const C = (window as any).__ather.combat(), t0 = C.clock ?? 0, seen = { slam: 0, snatch: 0, slamHit: 0, snatchHit: 0, wound: 0 }
      const iv = setInterval(() => { C.keeper.hp = C.keeper.maxHp
        for (const h of C.hollows) if (h.root && h.state === 'windup') seen.wound++
        const R = C.roots; if ((R.slams >= 1 && R.snatches >= 1) || (C.clock ?? 0) - t0 > 60) { clearInterval(iv); res({ ...seen, slams: R.slams, snatches: R.snatches, dt: (C.clock ?? 0) - t0, immune: R.immuneUntil }) } }, 50)
    }))
    console.log(`   fight: ${JSON.stringify(got)} (before: slams ${s0.slams} snatches ${s0.snatches})`)
    ok(got.snatches >= 1, `2. SNATCH fired (${got.snatches})`)
    ok(got.slams >= 1, `   SLAM fired (${got.slams})`)
    const w = (await R()).bodies.find((q: any) => q.state === 'windup') ?? (await R()).bodies[0]
    if (w) { await aimAt(p, w.x, w.z, 1.2).catch(() => {}); await shot('m131-attack.png') }
  }
  // ── 1b. s2a: back straight off each slam (a human's 0.35 s, then walking pace along its line) ──
  {
    const N = 6
    const r = await p.evaluate((N, ix, iz) => new Promise<any>(res => {
      const A = (window as any).__ather, C = A.combat(), log: any[] = []
      let k = 0, phase = 'place', b: any = null, t0 = 0, ax = 0, az = 0, hp0 = 0, worst = 0, fx = 0, fz = 0, last = 0, w0 = performance.now()
      const iv = setInterval(() => {
        const now = C.clock ?? 0   // SIM seconds (the edesk's swiftshader runs the sim slower than the wall)
        if (performance.now() - w0 > 240000) k = N
        if (k >= N || C.keeper.hp <= 0) { clearInterval(iv); return res({ log, hits: log.filter(l => l.hit).length }) }
        if (phase === 'place') {   // 4.5 m in front of a living one, on the land side
          const K = A.state(), kx = K.px ?? K.x, kz = K.pz ?? K.z
          b = C.hollows.filter((h: any) => h.root && h.hp > 0 && h.state !== 'windup').sort((p: any, q: any) => Math.hypot(p.x - kx, p.z - kz) - Math.hypot(q.x - kx, q.z - kz))[0]; if (!b) return
          C.keeper.hp = C.keeper.maxHp; fx = b.x + ix * 4.5; fz = b.z + iz * 4.5; A.tp(fx, fz); t0 = now; phase = 'wait'; return
        }
        if (phase === 'wait') {
          C.keeper.hp = C.keeper.maxHp
          if (b.hp <= 0 || now - t0 > 8) { log.push({ k, hit: false, why: 'no slam', st: b.state, act: b.root?.act ?? null, d: +Math.hypot(b.x - fx, b.z - fz).toFixed(1), kd: +Math.hypot(b.x - (A.state().px ?? A.state().x), b.z - (A.state().pz ?? A.state().z)).toFixed(1) }); k++; phase = 'place'; return }
          if (b.state === 'windup' && b.root?.act === 'slam') { ax = b.root.ax; az = b.root.az; hp0 = C.keeper.hp; worst = 0; t0 = now; last = now; phase = 'back' }
          return
        }
        if (phase === 'back') {
          const s = now - t0
          if (s > 0.35) { fx += ax * 4.2 * (now - last); fz += az * 4.2 * (now - last); A.tp(fx, fz) }   // straight off along its line
          last = now
          worst = Math.max(worst, hp0 - C.keeper.hp)
          if (b.state !== 'windup' || s > 2) { log.push({ k, hit: worst >= 8, lost: +worst.toFixed(1), d: +Math.hypot(b.x - fx, b.z - fz).toFixed(1) }); k++; C.keeper.hp = C.keeper.maxHp; t0 = now; phase = 'rest' }
          return
        }
        if (phase === 'rest' && now - t0 > 1.5) phase = 'place'
      }, 50)
    }), N, I.x, I.z)
    console.log(`   back-off tries: ${JSON.stringify(r)}`)
    ok(r.hits >= 1, `1b. s2a: backing straight off a slam, ${r.hits}/${N} caught (>= 1)`)
  }
  // ── 3. a kill leaves grey matter ──
  {
    const r = await p.evaluate(() => new Promise<any>(res => {
      const C = (window as any).__ather.combat(), h = C.hollows.find((q: any) => q.root?.v) ?? C.hollows.find((q: any) => q.root), d0 = C.drops.length, s0 = C.roots.settled
      if (!h) return res(null)
      const at = { x: h.x, z: h.z }; h.hp = 0
      const t0 = performance.now(), iv = setInterval(() => { C.keeper.hp = C.keeper.maxHp
        if (C.roots.settled > s0 || performance.now() - t0 > 20000) { clearInterval(iv); const d = C.drops.slice(d0).find((q: any) => Math.hypot(q.x - at.x, q.z - at.z) < 1.5)
          res({ v: h.root?.v ?? null, settled: C.roots.settled - s0, drop: d ? { amount: d.amount, x: +d.x.toFixed(1), z: +d.z.toFixed(1) } : null, gone: !C.hollows.includes(h), drops: C.drops.length - d0 }) } }, 50)
    }))
    console.log(`   kill: ${JSON.stringify(r)}`)
    ok(!!r && r.settled === 1 && r.gone, `3. a Rootwalker beaten (${r?.v ?? 'plain'}): settled and gone`)
    ok(!!r?.drop && r.drop.amount >= 2, `   left grey matter where it stood (x${r?.drop?.amount})`)
  }
  // ── 4. flag off on the same spot ──
  {
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await wildsAt(p, sx, sz)
    await sleep(20000)
    const off = await p.evaluate(() => { const A = (window as any).__ather; return { hook: typeof A.roots, roots: !!A.combat?.()?.roots, bodies: (A.combat?.()?.hollows ?? []).filter((h: any) => h.root).length } })
    console.log(`   bare url: ${JSON.stringify(off)}`)
    ok(off.hook === 'undefined' && !off.roots && off.bodies === 0, '4. BARE url at the same edge: no Rootwalkers (no hook, no roots, no body)')
    await shot('m131-flag-off.png')
  }
  ok(errs.length === 0, `5. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} catch (e) { console.log('✗ threw', String(e).slice(0, 400), '| page errors:', errs.slice(0, 5).join(' | ')); fails++ }
finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
