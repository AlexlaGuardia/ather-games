// ── BETA M358 s1: THE HOLLOWS PASS ON THE LIVE PAGE (?hollows2=1) ──────────────────────────────────────────────────
// A fresh profile (born in the Glade, out by the gate's E, m120's route), the Wilds on a BARE url (M358 + M357 flipped ON for every keeper 12-02):
//   0. the shipped default reached the fight (combat.hollows2 === true; __flags().local champ2 + hollows2 true with no param)
//   1. packs are 4-6 strong with at most two flits (the strays as populate rings them)
//   2. THE RISE: a walker on the keeper 30 m out sinks into the ground, then comes up 6.5-9 m from the keeper (sim, live frame loop)
//   3. THE TELL CAP: five walkers round the keeper, never more than two winding up at once
//   (s2: leg 2 is a PACK member's rise: a lone walker is a stray now, leg 5)
//   5. s2 THE STRAY: a lone walker 12 m out sinks and comes up close (stray.riseR 1.8-2.6), then winds up at once (its rise was the tell)
//   6. s2 THE BROOD: a wandering pooler 4 m from a brood mate that is on the keeper wakes with it
//   8. s4 POOLERS NEVER FUSE; CRAWLERS (the champion's sheds) DO: three that bump = one stalker (mass 3, drawn as the walker body),
//      three more = the final form (warden, mass 6), which drops a crawler every ~5 s as it moves (3-4 in 20 s sim; the page runs
//      bare: champ2 + hollows2 are the default since 12-02)
//   7. s2 THE RISE ON THE WIRE: two pages in a throwaway party (H hosts, both bare urls): H's walker sinks; N's copy of it goes
//      under its ground (y < -0.8) and stands again. Skip with --no-guest.
//   4. 1280x800, 0 page errors. Run on the EliteDesk only (the Wilds): tools/edesk-check.sh scripts/m358-hollows2-check.mts
//   npx tsx scripts/m358-hollows2-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { gateToWilds, GATE_PROMPT } from './lib/glade-gate.mts'
import { aimAt } from './lib/aim.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
// M172: E at the Glade's gate opens the fold map; the Wilds is a stop on it
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp')
mkdirSync(out, { recursive: true })   // s2: a missing --out dir silently ate every shot (screenshot().catch)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // the first top-up of strays, read the frame it happens: where the CAMERA (the sim's keeper) and the WALKER were, and how far each stray is
  await p.evaluateOnNewDocument(() => { const W = window as any, f = () => { try { const A = W.__ather, C = A?.combat?.(); if (C?.hollows.length && A.zone() === 'wilds' && !W.__firstUp) { const a = A.state(), c = A.camAim(); W.__firstUp = { keeper: [a.px | 0, a.pz | 0], cam: [c.cx | 0, c.cz | 0], strays: C.hollows.map((h: any) => Math.hypot(h.x - a.px, h.z - a.pz) | 0) } } } catch {} requestAnimationFrame(f) }; requestAnimationFrame(f) })
  const poll = async (fn: () => Promise<boolean>, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(300) } return false }
  const stt = () => p.evaluate(() => { const a = (window as any).__ather.state(); return { x: a.px, y: a.py, z: a.pz } }) as Promise<{ x: number; y: number; z: number }>
  // ── fresh profile: born in the Glade, out by the gate (node-check's route) ──
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2000)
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
  { const gate = { x: -212, z: 212 }, sx = gate.x + 2.4, sz = gate.z - 0.4
    // gladeAt is an ARRIVAL, and the game drops one sent while another's veil is still up (zone() already says 'glade' behind it):
    // ask until the keeper really stands at the gate with its prompt showing. E itself is pressed once.
    const yaw = Math.atan2(-(gate.x - sx), -(gate.z - sz))
    const atGate = () => p.evaluate((x, z, g) => { const a = (window as any).__ather.state(); return Math.hypot(a.px - x, a.pz - z) < 1 && new RegExp(g).test(document.body.innerText) }, sx, sz, GATE_PROMPT.source)
    for (let k = 0; k < 8 && !(await atGate()); k++) { if (k) console.log(`   gate ask ${k + 1}: the last arrival was dropped or is still veiled`); await p.evaluate((x, z, y) => (window as any).__ather.gladeAt(x, z, y), sx, sz, yaw); await poll(atGate, 8000) }
    ok(await atGate(), '0. at the Glade gate, its prompt showing')
    await p.keyboard.press('KeyE'); await gateToWilds(p) }
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 90000 })
  console.log('in the Wilds')
  // play-M358shots: the shots are for Alex's look, so each is AIMED at its Hollow (they used to show the gate) with the desktop
  // "Click to play" card's node hidden for the shot only. The helper must leave the game as it found it: run 1201-192417 did the real
  // canvas click (pointer lock = played) and left the camera pitched down after the ring shot, and legs 5 + 6 stopped passing. So no
  // click, the card is put back, and the camera looks back along its old heading, level. The asserts never read the aim.
  const shot = async (pg: any, name: string, pick: string) => {
    const h = await pg.evaluate(`(() => { const C = window.__ather.combat(); const h = ${pick}; return h ? { x: h.x, z: h.z } : null })()`).catch(() => null)
    const f0 = await pg.evaluate('window.__ather.camAim()').catch(() => null) as { x: number; z: number; cx: number; cz: number } | null
    if (h) await aimAt(pg, h.x, h.z, 0.9).catch(() => {})
    await pg.evaluate(() => { for (const d of document.querySelectorAll<HTMLElement>('div')) if ([...d.childNodes].some(n => n.nodeType === 3 && /Click to play/i.test(n.textContent ?? ''))) { let c: HTMLElement = d; for (let k = 0; k < 4 && c.parentElement && c.parentElement !== document.body && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(c).backgroundColor); k++) c = c.parentElement; c.dataset.m358hid = c.style.visibility; c.style.visibility = 'hidden' } }).catch(() => {})
    await pg.screenshot({ path: `${out}/${name}` }).catch(() => {})
    await pg.evaluate(() => { for (const c of document.querySelectorAll<HTMLElement>('[data-m358hid]')) { c.style.visibility = c.dataset.m358hid ?? ''; delete c.dataset.m358hid } }).catch(() => {})
    // __ather.spawn(dx, dz) walks the camera's world direction UNNORMALISED: a camera left pitched down at a Hollow put the next
    // leg's '12 m' stray inside its 9 m sink reach (run 1201-193838: alone, never sank). Look back along the old heading, level.
    if (f0) { const hl = Math.hypot(f0.x, f0.z) || 1; await aimAt(pg, f0.cx + (f0.x / hl) * 20, f0.cz + (f0.z / hl) * 20, 1.6).catch(() => {}) }
  }
  const C = (f: string) => p.evaluate(`(() => { const C = window.__ather.combat(); ${f} })()`) as Promise<any>
  ok(await C('return C.hollows2 === true'), '0. the bare url\'s default (hollows2 on) reached the fight (combat.hollows2)')
  { const lf = await p.evaluate(() => (window as any).__flags?.()?.local) as { champ2?: boolean; hollows2?: boolean } | undefined
    ok(lf?.champ2 === true && lf?.hollows2 === true, `0. BARE url -> this page's own flags champ2 ${lf?.champ2} hollows2 ${lf?.hollows2} (want true: the 12-02 default)`) }
  // ── 1. packs ──
  const clear = () => C('C.hollows.length = 0; C.spits.length = 0; C.keeper.hp = C.keeper.maxHp; C.packs = {}')
  // ★ play-M358shots: s3's broods FUSE (3 bits -> 1 body), so a count of bodies (the old 'hollows.length >= 6' poll) no longer
  // reads a top-up, and on a loaded edesk the sim runs ~0.15x real time (run 1201-190824: clock 4.8 s in 30 s wall; n 4 -> 3 as a
  // brood fused). Judge each TOP-UP on the frame it is drawn, before anything moves: clear, then catch the first frame the ring is back.
  const topUp = () => p.evaluate(() => new Promise<any>(res => {
    const C = (window as any).__ather.combat(), w0 = performance.now(), t0 = C.clock ?? 0
    C.hollows.length = 0; C.spits.length = 0; C.packs = {}; C.keeper.hp = C.keeper.maxHp
    const f = () => { if (C.hollows.length) return res({ dt: +((C.clock ?? 0) - t0).toFixed(2), hs: C.hollows.map((h: any) => ({ kind: h.kind, pack: h.pack ?? 0 })) })
      if (performance.now() - w0 > 90000) return res(null); requestAnimationFrame(f) }
    requestAnimationFrame(f) }))
  const samples: { n: number; f: number }[][] = []
  let bodies = 0
  for (let k = 0; k < 6 && !samples.some(ps => ps.some(q => q.n >= 4)); k++) {
    const r = await topUp(); if (!r) { console.log(`   top-up ${k + 1}: none in 90 s wall`); continue }
    const packs = new Map<number, { n: number; f: number }>()
    for (const h of r.hs as { kind: string; pack: number }[]) if (h.pack) { const q = packs.get(h.pack) ?? { n: 0, f: 0 }; q.n++; if (h.kind === 'floater') q.f++; packs.set(h.pack, q) }
    const ps = [...packs.values()]; samples.push(ps); bodies += r.hs.length
    console.log(`   top-up ${k + 1} (${r.dt} s sim): ${r.hs.length} bodies (${r.hs.filter((h: any) => h.kind === 'pooler').length} brood bits), packs ${ps.map(q => `${q.n}/${q.f}`).join(' ') || '-'}`)
  }
  const all = samples.flat()
  ok(samples.length >= 1 && all.every(q => q.n <= 6 && q.f <= 2), `1. ${samples.length} fresh top-ups (${bodies} bodies): every pack <= 6 with <= 2 flits (${all.map(q => `${q.n}/${q.f}`).join(' ')})`)
  ok(all.some(q => q.n >= 4), `   a pack of 4+ (flag off packs are 3-5)`)
  // ── 2. the rise ──
  {
    let rec: any = null
    for (let tryN = 1; tryN <= 3 && !(rec?.risen); tryN++) {
      await clear()
      await p.evaluate(() => (window as any).__ather.spawn(0, -30, 'shambler'))
      rec = await p.evaluate(() => new Promise(res => {
        const C = (window as any).__ather.combat(), h = C.hollows[C.hollows.length - 1], y0 = h.y, a0 = (window as any).__ather.state()
        h.state = 'chase'
        // s2: a pack member (a lone walker is a stray, leg 5): its mate wanders far off
        const m = (window as any).__ather.spawn(50, -60, 'shambler') ?? C.hollows[C.hollows.length - 1]; const mate = C.hollows[C.hollows.length - 1]
        mate.state = 'wander'; h.pack = mate.pack = 9999; void m
        const r: any = { id: h.id, d0: Math.hypot(h.x - a0.px, h.z - a0.pz), sank: false, minDy: 0, risen: false, d1: -1, t0: C.clock ?? 0 }
        const iv = setInterval(() => {
          const a = (window as any).__ather.state(), dy = h.y - y0
          if (h.rise !== undefined && dy < r.minDy) r.minDy = dy
          if (h.rise !== undefined && dy < -1) r.sank = true
          if (h.rose && h.rise === undefined && !r.risen) { r.risen = true; r.d1 = Math.hypot(h.x - a.px, h.z - a.pz); r.dt = (C.clock ?? 0) - r.t0 }
          if (r.risen || (C.clock ?? 0) - r.t0 > 8 || !C.hollows.includes(h)) { clearInterval(iv); res(r) }
        }, 30)
      }))
      console.log(`   rise try ${tryN}: ${JSON.stringify(rec)}`)
    }
    ok(rec?.sank, `2. the rise: it sank into the ground first (deepest ${rec?.minDy?.toFixed(2)} m)`)
    ok(rec?.risen && rec.d1 >= 5.5 && rec.d1 <= 10, `   and came up ${rec?.d1?.toFixed(1)} m from the keeper (from ${rec?.d0?.toFixed(1)} m; want 6.5-9 +- 1)`)
    await shot(p, 'm358-rise.png', `C.hollows.find(q => q.id === ${rec?.id})`)
  }
  // ── 3. the tell cap ──
  {
    await clear()
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; await p.evaluate((x, z) => (window as any).__ather.spawn(x, z, 'shambler'), Math.sin(a) * 2.6, -Math.cos(a) * 2.6 - 0.01) }
    const most = await p.evaluate(() => new Promise(res => {
      const C = (window as any).__ather.combat(), t0 = C.clock ?? 0; let m = 0, frames = 0
      for (const h of C.hollows) { h.state = 'chase'; h.pack = undefined }
      const iv = setInterval(() => { C.keeper.hp = C.keeper.maxHp; frames++
        m = Math.max(m, C.hollows.filter((h: any) => h.state === 'windup' || h.state === 'lunge').length)
        if ((C.clock ?? 0) - t0 > 5 || frames > 400) { clearInterval(iv); res(m) } }, 25)
    })) as number
    ok(most >= 1 && most <= 2, `3. five walkers round the keeper: at most ${most} winding up at once (want 1-2)`)
    await shot(p, 'm358-ring.png', 'C.hollows.find(q => q.state === "windup") ?? C.hollows[0]')
  }
  // ── 5. the stray ──
  {
    await clear()
    await p.evaluate(() => (window as any).__ather.spawn(0, -12, 'shambler'))
    const r = await p.evaluate(() => new Promise(res => {
      const C = (window as any).__ather.combat(), h = C.hollows[C.hollows.length - 1], y0 = h.y, t0 = C.clock ?? 0
      const pre = { pack: h.pack ?? null, st: h.state, others: C.hollows.filter((q: any) => q !== h).map((q: any) => `${q.kind[0]}${q.pack ? 'p' : ''}:${q.state}@${Math.hypot(q.x - h.x, q.z - h.z) | 0}`) }
      h.state = 'chase'; h.pack = undefined
      const r: any = { sank: false, risen: false, d1: -1, wound: false, pre }
      const iv = setInterval(() => { const a = (window as any).__ather.state(); C.keeper.hp = C.keeper.maxHp
        if (h.rise !== undefined && h.y - y0 < -1) r.sank = true
        if (h.rises && h.rise === undefined && !r.risen) { r.risen = true; r.d1 = Math.hypot(h.x - a.px, h.z - a.pz); r.st = h.state }
        if (r.risen && (h.state === 'windup' || h.state === 'lunge')) r.wound = true
        if ((r.risen && (r.wound || (C.clock ?? 0) - t0 > 6)) || (C.clock ?? 0) - t0 > 8 || !C.hollows.includes(h)) { clearInterval(iv); Object.assign(r, { why: { dt: +((C.clock ?? 0) - t0).toFixed(2), listed: C.hollows.includes(h), same: (window as any).__ather.combat() === C, st: h.state, d: +Math.hypot(h.x - a.px, h.z - a.pz).toFixed(1), lone: h.lone ?? null, rises: h.rises ?? null, n: C.hollows.length, walk: !!document.querySelector('[data-walk-advance]'), yaw: +a.yaw.toFixed(2) } }); res(r) } }, 25)
    })) as any
    console.log(`   stray: ${JSON.stringify(r)}`)
    ok(r.sank && r.risen && r.d1 <= 3.4, `5. the stray: a lone walker 12 m out sank and came up ${r.d1?.toFixed?.(1)} m off (want <= 2.6 + 0.8)`)
    ok(r.wound, `   and sprang out of its rise (state on surfacing: ${r.st})`)
    await shot(p, 'm358-stray.png', 'C.hollows[C.hollows.length - 1]')
  }
  // ── 6. the brood ──
  {
    await clear()
    await p.evaluate(() => { const A = (window as any).__ather; A.spawn(0, -18, 'pooler'); A.spawn(4, -22, 'pooler') })
    const woke = await p.evaluate(() => new Promise(res => {
      const C = (window as any).__ather.combat(), [a, b] = C.hollows.slice(-2), t0 = C.clock ?? 0
      a.state = 'chase'; b.state = 'wander'; b.t = 99
      const iv = setInterval(() => { if (b.state === 'chase' || (C.clock ?? 0) - t0 > 2) { clearInterval(iv); res(b.state) } }, 25)
    }))
    ok(woke === 'chase', `6. the brood: a wandering pooler beside a chasing one wakes with it (${woke})`)
  }
  // ── 8. s4 (Magii f4c3c2f CORRECTED): POOLERS NEVER FUSE; CRAWLERS DO. Three crawlers that bump = one body of mass 3, the stalker
  // (drawn as the walker body); three more = the FINAL FORM (warden, mass 6), which drops a crawler every ~5 s while it moves ──
  {
    await clear()
    const pl = await p.evaluate(() => new Promise<any>(res => {
      const A = (window as any).__ather, C = A.combat(), t0 = C.clock ?? 0
      for (let i = 0; i < 3; i++) A.spawn(i * 0.3, -26, 'pooler')
      const iv = setInterval(() => { if ((C.clock ?? 0) - t0 > 2) { clearInterval(iv); const ps = C.hollows.filter((h: any) => h.kind === 'pooler'); const d = ps[0] ? A.drained(ps[0].x, ps[0].z) : null
        res({ n: ps.length, mass: ps.reduce((a: number, h: any) => a + (h.mass ?? 1), 0), forms: ps.filter((h: any) => h.form).length, lurch: ps.some((h: any) => h.lurch > 0), drained: d }) } }, 30)
    }))
    console.log(`   poolers: ${JSON.stringify(pl)}`)
    ok(pl.mass === 3 && pl.forms === 0 && !pl.lurch && (pl.n === 3 || pl.drained === true), `8. poolers never fuse: 3 bumped -> ${pl.n} bodies, no form, no lurch (drained here: ${pl.drained}; only drained ground pools them, M120)`)
    await clear()
    const r = await p.evaluate(() => new Promise<any>(res => {
      const A = (window as any).__ather, C = A.combat(), t0 = C.clock ?? 0
      for (let i = 0; i < 3; i++) A.spawn(i * 0.3, -26, 'crawler')
      const seen: any = { forms: [] as string[], crawlers: C.hollows.filter((h: any) => h.shed).length }
      const iv = setInterval(() => {
        const ps = C.hollows.filter((h: any) => h.shed), big = ps.reduce((b: any, h: any) => (!b || (h.mass ?? 1) > (b.mass ?? 1) ? h : b), null)
        if (big?.form && !seen.forms.includes(big.form)) seen.forms.push(big.form)
        if (big?.lurch > 0) seen.lurch = true
        if (big?.form === 'stalker' && !seen.stalker) seen.stalker = { n: ps.length, mass: big.mass, hp: big.hp, drawn: !!A.walker(big.id) }
        if (seen.stalker || (C.clock ?? 0) - t0 > 8) { clearInterval(iv); res(seen) }
      }, 30)
    }))
    await poll(() => p.evaluate(() => { const A = (window as any).__ather, h = A.combat().hollows.find((q: any) => q.form === 'stalker'); return !!h && !!A.walker(h.id) }), 5000)
    await shot(p, 'm358-stalker.png', 'C.hollows.find(q => q.form === "stalker")')
    Object.assign(r, await p.evaluate((seen: any) => new Promise<any>(res => {
      const A = (window as any).__ather, C = A.combat(), t0 = C.clock ?? 0
      if (seen.stalker) for (let i = 0; i < 3; i++) A.spawn(0.5 + i * 0.3, -26, 'crawler')   // beside it (spawn takes the keeper-relative spot the first three took)
      const iv = setInterval(() => {
        const ps = C.hollows.filter((h: any) => h.shed), big = ps.reduce((b: any, h: any) => (!b || (h.mass ?? 1) > (b.mass ?? 1) ? h : b), null)
        if (big?.form && !seen.forms.includes(big.form)) seen.forms.push(big.form)
        if (big?.form === 'warden' || (C.clock ?? 0) - t0 > 8) { clearInterval(iv); seen.warden = big?.form === 'warden' ? { n: ps.length, mass: big.mass, hp: big.hp, drawn: !!A.walker(big.id) } : null; res(seen) }
      }, 30)
    }), r))
    console.log(`   fusion: ${JSON.stringify(r)}`)
    ok(r.stalker?.n === 1 && r.stalker.mass === 3 && r.stalker.hp >= 180 && r.lurch, `8. crawlers fuse: 3 -> one body mass ${r.stalker?.mass} (${r.stalker?.hp} hp), it evolves (stalker), lurched (${!!r.lurch})`)
    await sleep(400)
    ok(r.warden?.mass === 6 && r.warden.n === 1, `   three more -> the final form (warden, mass ${r.warden?.mass}, ${r.warden?.hp} hp)`)
    const drawn = await p.evaluate(() => { const A = (window as any).__ather, h = A.combat().hollows.find((q: any) => q.form === 'warden'); return h ? !!A.walker(h.id) : false })
    ok(drawn, `   the final form is drawn as the walker body (__ather.walker: ${drawn})`)
    await shot(p, 'm358-warden.png', 'C.hollows.find(q => q.form === "warden")')
    // the drops: it walks off away from the keeper for 20 s of sim (the edesk sim runs slow: up to 300 s wall); every crawler that
    // appears is counted by id (a drop may fuse with another drop, so live counts undercount)
    const dr = await p.evaluate(() => new Promise<any>(res => {
      const A = (window as any).__ather, C = A.combat(), w = C.hollows.find((q: any) => q.form === 'warden')
      if (!w) return res(null)
      const k = C.keeper.at ?? { x: 0, z: 0 }, dx = w.x - k.x, dz = w.z - k.z, l = Math.hypot(dx, dz) || 1
      const ids = new Set<number>(), t0 = C.clock ?? 0, x0 = w.x, z0 = w.z, w0 = Date.now()
      const iv = setInterval(() => {
        if (w.hp > 0) { w.state = 'wander'; w.wx = w.x + (dx / l) * 30; w.wz = w.z + (dz / l) * 30; w.t = 99 }   // keep it walking away
        for (const h of C.hollows) if (h.shed && h !== w) ids.add(h.id)
        const t = (C.clock ?? 0) - t0
        if (t >= 20 || Date.now() - w0 > 300000) { clearInterval(iv); res({ drops: ids.size, secs: +t.toFixed(1), walked: +Math.hypot(w.x - x0, w.z - z0).toFixed(1), alive: w.hp > 0, wall: Math.round((Date.now() - w0) / 1000) }) }
      }, 30)
    }))
    console.log(`   drops: ${JSON.stringify(dr)}`)
    ok(dr && dr.secs >= 20 && dr.walked > 6 && dr.drops >= 3 && dr.drops <= 4, `8. the final form drops a crawler every ~5 s as it moves: ${dr?.drops} in ${dr?.secs} s sim (walked ${dr?.walked} m; want 3-4, cap 10 by mass)`)
  }
  await clear()
  ok(errs.length === 0, `4. 1280x800, 0 page errors${errs.length ? `: ${errs.join(' | ')}` : ''}`)
  // ── 7. the rise on the wire (two pages, one throwaway party) ──
  if (!process.argv.includes('--no-guest')) {
    await p.close()
    const CODE = 'HR' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
    const base = { 'open.works.v1': { v: 1, rooms: [], chests: [], pieces: [] }, 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
    const open = async (tag: string, id: string) => {
      const q = await (await br.createBrowserContext()).newPage()
      await q.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })   // two swiftshader pages must stay cheap (m156-host-wilds)
      q.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
      await q.evaluateOnNewDocument('window.__name = (f) => f')
      await q.evaluateOnNewDocument((c: string, id: string, s: string) => {
        if (location.protocol !== 'https:') return
        if (sessionStorage.getItem('m358g')) return; sessionStorage.setItem('m358g', '1')
        localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
        for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, JSON.stringify(v))
      }, CODE, id, JSON.stringify(base))
      await q.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
      await q.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
      await sleep(2500)
      for (let i = 0; i < 30 && (await q.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) {
        await q.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
        await q.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) }
      return q
    }
    const H = await open('H', 'p_zz' + Math.random().toString(36).slice(2, 8)); await sleep(3000)
    const N = await open('N', 'p_aa' + Math.random().toString(36).slice(2, 8))
    const isGuest = () => N.evaluate(() => !!(window as any).__ather.combat().remote)
    ok(await poll(isGuest, 60000), '7. N is the fight guest (its Hollows are H\'s word)')
    let rec: any = null
    for (let tryN = 1; tryN <= 3 && !(rec?.under && rec?.stood); tryN++) {
      await H.evaluate(() => { const C = (window as any).__ather.combat(); C.hollows.length = 0; C.packs = {}; (window as any).__ather.spawn(0, -30, 'shambler') })
      const id = await H.evaluate(() => { const C = (window as any).__ather.combat(), h = C.hollows[C.hollows.length - 1]; h.state = 'chase'; h.pack = undefined; return h.id })
      rec = await N.evaluate((id: number) => new Promise(res => {
        // play-M358shots: 60 s wall, not 12: run 1201-190824 had the HOST's sim at ~0.12x (1.4 s sim per 12 s try) and its Hollow still
        // mid-rise (rise 0.16 s left, sink 0.52 m) when the guest gave up. Stood is still judged the same way (sink gone, at its ground).
        const C = (window as any).__ather.combat(), t0 = performance.now(); const r: any = { seen: false, minY: 0, under: false, stood: false }
        const iv = setInterval(() => { const h = C.hollows.find((q: any) => q.id === id)
          if (h) { r.seen = true; const g = h.y - (h.sink ? -h.sink : 0); r.minY = Math.min(r.minY, h.y - g); if (h.y - g < -0.8) r.under = true; if (r.under && !h.sink && h.y - g > -0.05) r.stood = true }
          if (r.stood || performance.now() - t0 > 60000) { clearInterval(iv); res(r) } }, 30)
      }), id)
      console.log(`   guest rise try ${tryN}: ${JSON.stringify(rec)}`)
      // evidence for run 1's 'never stood': the host's own copy after the try (did H's sim run? did its Hollow rise, or go?)
      console.log(`   host side: ${JSON.stringify(await H.evaluate((id: number) => { const A = (window as any).__ather, C = A.combat(), h = C.hollows.find((q: any) => q.id === id), a = A.state()
        return { vis: document.visibilityState, clock: +(C.clock ?? 0).toFixed(2), remote: !!C.remote, bubbles: !!C.bubbles, n: C.hollows.length, h: h ? { st: h.state, rise: h.rise ?? null, rose: !!h.rose, sink: h.sink ?? null, d: +Math.hypot(h.x - a.px, h.z - a.pz).toFixed(1), hp: h.hp } : null } }, id))}`)
      if (rec?.under && !rec?.stood) await shot(N, 'm358-guest-under.png', `C.hollows.find(q => q.id === ${id})`)
    }
    ok(rec?.seen && rec?.under, `7. the guest's copy went under its ground (deepest ${rec?.minY?.toFixed?.(2)} m; want < -0.8)`)
    ok(rec?.stood, '   and stood up again (no pop)')
    await shot(N, 'm358-guest-risen.png', 'C.hollows[C.hollows.length - 1]')
    ok(errs.length === 0, `7. two pages, 0 page errors${errs.length ? `: ${errs.join(' | ')}` : ''}`)
  }
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
