// ── BETA M131 s1: ROOTWALKERS GRAYBOX ON THE LIVE PAGE (?rootwalkers=1; default OFF for everyone) ──────────────────────────────────
// A fresh profile (born in the Glade), then the Wilds at ring 1's edge nearest Greg's waymark (lib/wilds-tp.mts, the game's own travel):
//   1. with ?rootwalkers=1: a horde wakes ON the edge (every body within 8 m of it), 6-9 strong, drifting (its anchor moves)
//   2. the keeper stands by it: SLAM and SNATCH both fire (the sim's counters + events), the keeper kept topped up
//   3. a kill (a body's hp to 0, the sim's own kill path) leaves grey matter where it stood and counts as settled
//   4. a BARE url on the same spot: no Rootwalker (no roots hook, no root body) after 20 s
//   5. 1280x800, 0 page errors. Run on the EliteDesk only (the Wilds): tools/edesk-check.sh scripts/m131-rootwalker-check.mts
//   npx tsx scripts/m131-rootwalker-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { wildsAt } from './lib/wilds-tp.mts'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m131')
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
  for (let t = 0; t < 45000 && !(await p.evaluate(() => (window as any).__ather.zone() === 'glade')); t += 500) { await p.evaluate(() => document.querySelector<HTMLElement>('[data-creator-done]')?.click()); await sleep(500) }
  await p.waitForFunction(() => (window as any).__ather.zone() === 'glade', { timeout: 60000 })
  // the creator ("Who are you?") opens BORN_HOLD_MS (2.8 s) AFTER the Glade is already the zone, so the loop above leaves before it
  // and every shot sat under it: wait for it, then the real Looks good tap (glade-cluster-check's way), and see it gone
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 20000)) {
    const done = await p.$('[data-creator-done]'); if (done) await done.click()
    ok(await poll(() => p.evaluate(() => !document.querySelector('[data-creator-done]') && !document.querySelector('[data-panel="birth-look"]')), 15000), '0. Looks good closed the creator ("Who are you?")')
  } else console.log('   (no creator showed: a born profile)')
  // ring 1's edge nearest Greg's waymark, a point 40 m inside it (the horde wakes within 110 m of the edge and spawns 55 m along it)
  const r0 = await poll(async () => !!(await R()), 30000)
  ok(r0, '0. ?rootwalkers=1: the roots hook is live (combat.roots set)')
  const ring = (await R())?.ring ?? { cx: -1970, cz: -880, r1: 3500 }
  const gx = -300, gz = 300, a = Math.atan2(gz - ring.cz, gx - ring.cx), rin = ring.r1 - 40
  const sx = ring.cx + Math.cos(a) * rin, sz = ring.cz + Math.sin(a) * rin
  const at = await wildsAt(p, sx, sz)
  console.log(`   at the edge: ${JSON.stringify(at)}`)
  // ── 1. the horde ──
  ok(await poll(async () => ((await R())?.hordes?.length ?? 0) >= 1, 60000), '1. a horde woke by the keeper')
  const h1 = await R(); const n1 = h1?.bodies?.length ?? 0, offs = (h1?.bodies ?? []).map((b: any) => b.off)
  console.log(`   horde: ${n1} bodies, off the edge ${offs.join(' ')} m, hordes ${JSON.stringify(h1?.hordes)}`)
  ok(n1 >= 6 && n1 <= 9, `   ${n1} strong (6-9)`)
  ok(offs.length > 0 && offs.every((o: number) => o < 8), '   every body on ring 1\'s edge (< 8 m off it)')
  { const b = h1.bodies[0]; await aimAt(p, b.x, b.z, 1.2).catch(() => {}); await sleep(1500); await shot('m131-horde.png') }
  const ang0 = h1?.hordes?.[0]?.ang
  await sleep(12000)
  const ang1 = (await R())?.hordes?.[0]?.ang
  ok(typeof ang0 === 'number' && typeof ang1 === 'number' && ang1 !== ang0, `   it drifts along the edge (anchor ${ang0?.toFixed?.(5)} -> ${ang1?.toFixed?.(5)} rad)`)
  // ── 2. slam + snatch: stand 6.5 m off a member (snatch range), kept topped up ──
  {
    const b = (await R()).bodies.find((q: any) => q.role === 'horde') ?? (await R()).bodies[0]
    const kx = b.x + 6.5 * Math.cos(a), kz = b.z + 6.5 * Math.sin(a)   // on the inside of the edge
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
  // ── 3. a kill leaves grey matter ──
  {
    const r = await p.evaluate(() => new Promise<any>(res => {
      const C = (window as any).__ather.combat(), h = C.hollows.find((q: any) => q.root), d0 = C.drops.length, s0 = C.roots.settled
      if (!h) return res(null)
      const at = { x: h.x, z: h.z }; h.hp = 0
      const t0 = performance.now(), iv = setInterval(() => { C.keeper.hp = C.keeper.maxHp
        if (C.roots.settled > s0 || performance.now() - t0 > 20000) { clearInterval(iv); const d = C.drops.slice(d0).find((q: any) => Math.hypot(q.x - at.x, q.z - at.z) < 1.5)
          res({ settled: C.roots.settled - s0, drop: d ? { amount: d.amount, x: +d.x.toFixed(1), z: +d.z.toFixed(1) } : null, gone: !C.hollows.includes(h), drops: C.drops.length - d0 }) } }, 50)
    }))
    console.log(`   kill: ${JSON.stringify(r)}`)
    ok(!!r && r.settled === 1 && r.gone, '3. a Rootwalker beaten: settled and gone')
    ok(!!r?.drop && r.drop.amount >= 2, `   left grey matter where it stood (x${r?.drop?.amount})`)
  }
  // ── 4. flag off on the same spot ──
  {
    await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await wildsAt(p, sx, sz)
    await sleep(20000)
    const off = await p.evaluate(() => { const A = (window as any).__ather; return { hook: typeof A.roots, roots: !!A.combat?.()?.roots, bodies: (A.combat?.()?.hollows ?? []).filter((h: any) => h.root).length } })
    console.log(`   bare url: ${JSON.stringify(off)}`)
    ok(off.hook === 'undefined' && !off.roots && off.bodies === 0, '4. BARE url at the same edge: no Rootwalkers (no hook, no roots, no body)')
    await shot('m131-flag-off.png')
  }
  ok(errs.length === 0, `5. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} catch (e) { console.log('✗ threw', String(e).slice(0, 400)); fails++ }
finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
