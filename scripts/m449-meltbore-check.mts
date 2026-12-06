// ── BETA M449 MELTBORE = DEFENCE BREAKER (Alex 12-05: "a projectile that sticks to the target and does continuous damage"; "if the
// enemy uses a stone wall the meltbore is the answer") ──
// The Wilds never render in the box browser: run on the EliteDesk
//   tools/edesk-check.sh scripts/m449-meltbore-check.mts [--url https://ather.games] [--shots dir]
// A = an anonymous Magma-born keeper who picked Meltbore (ather:shimmer:birthMove), ?hollowtest=4, alone
//   1. A's Q plate names Meltbore
//   2. HOLLOW: at a held Hollow (automation-only __fight.hold) the bolt flies (__fight.bolts), STICKS on the Hollow (__fight.sticks: on
//      'hollow'), and burns it OVER TIME: hp falls between two readings while stuck, the stick ends 'spent' having paid dps x stick
//      time, and the Hollow's hp fell by that burn (x the Hollows' 10/3 cast scale)
// A2 (Magma, Meltbore) + C (a Star-born party mate holding Firewall) in one private party:
//   3. FIREWALL (C without ?solidtest: Firewall is NOT solid, Alex 12-05): C's Firewall reaches A2; A2's Meltbore at it does NOT stick
//      on it (no 'wall' stick), the wall still stands
//   4. STONEWALL (C reloaded with ?solidtest=1: her Firewall stands as a SOLID line, the M435 stand-in for Stonewall, as m441's check):
//      A2's Meltbore sticks on the wall ('wall'), and after the wall-break time the wall BREAKS: gone from A2's __solidWalls, and gone
//      on C too (her copy ended by the relayed break: C heard >= 1) well before its 8 s Duration
//   5. 0 page errors
// Before M449: 2 / 3 / 4 fail (Meltbore was a held channel: no bolt, no __fight.sticks).
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', 'docs/looks/m449-2026-12-05')
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const launch = () => puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 300) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }

type H = { id: number; kind: string; x: number; y: number; z: number; hp: number }
type Stick = { id: number; on: { kind: string; id?: number; field?: number }; born: number; until: number; dps: number; paid: number; x: number; y: number; z: number }
type Ended = { id: number; on: string; why: string; paid: number; born: number; at: number; field: number | null }
type Sticks = { live: Stick[]; log: Ended[]; sent: number; heard: number; clock: number }
type Slab = { id: number; cx: number; cz: number; base: number; ang: number; w: number; t: number; h: number }
const sticks = (p: Page) => p.evaluate(() => (window as any).__fight?.sticks?.() ?? null) as Promise<Sticks | null>
const launched = (p: Page) => p.evaluate(() => (window as any).__fight?.bolts?.()?.launched ?? 0) as Promise<number>
const hollows = async (p: Page) => ((await p.evaluate(() => (window as any).__fight?.ids?.() ?? [])) as H[]).filter(h => h.hp > 0)
const eyeOf = (p: Page) => p.evaluate(() => (window as any).__fight.eye()) as Promise<{ x: number; y: number; z: number }>
const look = (p: Page, yaw: number, pitch: number) => p.evaluate((y: number, q: number) => (window as any).__ather.look(y, q), yaw, pitch)
const plate = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')
const slabs = (p: Page) => p.evaluate(() => (window as any).__solidWalls?.() ?? []) as Promise<Slab[]>
/** the Firewall field this page holds (its own: heard = false; a mate's: heard = true) */
const wallOn = (p: Page, heard: boolean) => p.evaluate((hd: boolean) => { const C = (window as any).__ather?.combat(); if (!C) return null
  const f = [...(C.fields ?? [])].reverse().find((x: any) => x.moveId === 'firewall' && x.wall && !!x.from === hd && x.until > C.clock)   // the newest
  return f ? { id: f.id as number, x: f.x as number, y: f.y as number, z: f.z as number, left: (f.until - C.clock) as number, solid: (f.solid ?? null) as number | null } : null }, heard)
async function qReady(p: Page) { return poll(async () => { const h = await p.evaluate(() => (window as any).__casts?.hud?.() ?? []) as { key: string; cool: number; tooDear: boolean }[]
  const q = h.find(c => c.key === 'Q'); return !!q && q.cool <= 0 && !q.tooDear }, 120000, 500) }
/** Q until a bolt leaves (a first press can land before the page takes keys) */
async function castQ(p: Page) {
  await qReady(p); const n0 = await launched(p)
  for (let k = 0; k < 3; k++) { await p.keyboard.press('KeyQ'); if (await poll(async () => (await launched(p)) > n0, 4000, 100)) return true; await p.mouse.click(640, 400); await sleep(400) }
  return false
}
async function newPage(br: Awaited<ReturnType<typeof launch>>, tag: string, store: Record<string, string>) {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: Record<string, string>) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, store)
  return p
}
async function toWilds(p: Page, tag: string, q = '') {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => !!(await p.evaluate(() => (window as any).__fight?.sticks && (window as any).__ather?.look)), 240000), `0. ${tag}: live in the Wilds (with __fight.sticks)`)
  await sleep(2500); await p.mouse.click(640, 400); await sleep(600)
}
/** aim at a point */
async function aimAtPt(p: Page, x: number, y: number, z: number) {
  const e = await eyeOf(p), dx = x - e.x, dz = z - e.z
  await look(p, Math.atan2(-dx, -dz), Math.atan2(y - e.y, Math.hypot(dx, dz))); await sleep(250)
}
const MAGMA = { 'ather:shimmer:birthRune': 'magma', 'ather:shimmer:birthMove': JSON.stringify({ birth: 'magma', tactical: 'meltbore' }) }

const brs: Awaited<ReturnType<typeof launch>>[] = []
try {
  // ── A: the Hollow leg ──
  brs.push(await launch())
  const a = await newPage(brs[0], 'A', MAGMA)
  await toWilds(a, 'A', '&hollowtest=4')
  ok(await poll(async () => (await plate(a)).includes('Meltbore'), 30000), `1. A: the Q plate names Meltbore (${(await plate(a)).replace(/\s+/g, ' ').slice(0, 80)})`)
  await poll(async () => (await hollows(a)).length >= 1, 180000, 1000)
  let t: H | null = null
  { const e = await eyeOf(a), hs = await hollows(a)
    t = hs.map(h => ({ h, d: Math.hypot(h.x - e.x, h.z - e.z) })).filter(o => o.d > 5 && o.d < 16).sort((p, q) => p.d - q.d)[0]?.h ?? null
    if (!t && hs[0]) { const h = hs[0], dd = Math.hypot(e.x - h.x, e.z - h.z) || 1
      await a.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), h.x + (e.x - h.x) / dd * 9, h.z + (e.z - h.z) / dd * 9); await sleep(4000); t = h } }
  ok(!!t, `2. a Hollow to burn (${t ? `#${t.id}` : 'none'})`)
  if (t) {
    for (const o of await hollows(a)) await a.evaluate((id: number) => (window as any).__fight.hold(id, true), o.id)   // all still: nothing walks into the line
    await sleep(800)
    t = (await hollows(a)).find(h => h.id === t!.id) ?? t
    await aimAtPt(a, t.x, t.kind === 'floater' ? t.y : t.y + 1.05, t.z)
    const s0 = (await sticks(a))!
    // up to 3 casts (a bolt that lands short on a rise in the ground is a miss, said and re-aimed): the leg is about what a STUCK bolt does
    let stuckOn = false, loosed = false
    for (let k = 0; k < 3 && !stuckOn; k++) {
      t = (await hollows(a)).find(h => h.id === t!.id) ?? t
      await aimAtPt(a, t.x, t.kind === 'floater' ? t.y : t.y + 1.05 + 0.3 * k, t.z)
      loosed = (await castQ(a)) || loosed
      stuckOn = await poll(async () => ((await sticks(a))?.live ?? []).some(s => s.on.kind === 'hollow'), 20000, 100)   // any HELD Hollow (all are held): the one in the line takes it
      if (!stuckOn) console.log(`   cast ${k + 1} missed: landed ${JSON.stringify((await a.evaluate(() => (window as any).__fight.bolts().log)).slice(-1))} · Hollow ${JSON.stringify(t)} · eye ${JSON.stringify(await eyeOf(a))}`)
    }
    ok(loosed, '2. A: Q loosed a Meltbore bolt (__fight.bolts launched)')
    const st = (await sticks(a))!.live.find(s => s.on.kind === 'hollow')
    ok(stuckOn && !!st, `2. it STUCK on a held Hollow (#${st?.on.id}; aimed #${t.id})`)
    if (!st) throw new Error('no stick on the Hollow')
    t = (await hollows(a)).find(h => h.id === st.on.id) ?? t   // measure the Hollow it rides
    const hp1 = (await hollows(a)).find(h => h.id === t!.id)?.hp ?? 0
    await sleep(700); await a.screenshot({ path: `${shots}/a-stuck-burning.jpg`, type: 'jpeg', quality: 85 })
    ok(await poll(async () => { const s = await sticks(a); return !!s && (s.live.find(x => x.id === st.id)?.paid ?? 0) > 0 }, 60000, 200), '2. it burns while stuck (paid > 0)')
    const hpMid = (await hollows(a)).find(h => h.id === t!.id)?.hp ?? 0
    ok(hpMid < hp1, `2. the Hollow's hp falls OVER TIME while stuck (${hp1} -> ${hpMid})`)
    ok(await poll(async () => ((await sticks(a))?.log ?? []).some(e => e.id === st.id), 180000, 300), '2. the stick ends')
    const end = (await sticks(a))!.log.find(e => e.id === st.id)!, hp2 = (await hollows(a)).find(h => h.id === t!.id)?.hp ?? 0
    const total = st.dps * (st.until - st.born)
    console.log(`   HOLLOW stick ${JSON.stringify(st)} end ${JSON.stringify(end)} hp ${hp1} -> ${hpMid} -> ${hp2} (log before ${s0.log.length})`)
    ok(end.why === 'spent' && Math.abs(end.paid - total) < 0.05, `2. it burned dps x stick time and was spent (${end.why}, paid ${end.paid} of ${total.toFixed(2)})`)
    ok(Math.abs((hp1 - hp2) - total * 10 / 3) <= 2, `2. the Hollow lost that burn (${hp1 - hp2} hp, want ~${(total * 10 / 3).toFixed(1)})`)
  }
  await a.close().catch(() => {}); await brs[0].close().catch(() => {}); brs.length = 0

  // ── A2 + C: the walls ──
  brs.push(await launch(), await launch())
  const CODE = 'MB' + Math.random().toString(36).slice(2, 8).toUpperCase()
  const a2 = await newPage(brs[0], 'A2', { ...MAGMA, 'ather:mp:party': CODE })
  const c = await newPage(brs[1], 'C', { 'ather:shimmer:birthRune': 'star', 'ather:shimmer:birthMove': JSON.stringify({ birth: 'star', tactical: 'firewall' }), 'ather:mp:party': CODE })
  await toWilds(a2, 'A2'); await toWilds(c, 'C')
  /** C lays her Firewall west, 7 m off; A2 receives it; A2 aims at its middle, Q; returns what A2's sticks did */
  async function boreAt(leg: string) {
    await c.evaluate(() => (window as any).__ather.look(Math.PI / 2, -0.3)); await sleep(600)
    let laid = false
    for (let k = 0; k < 3 && !laid; k++) { await qReady(c); await c.keyboard.press('KeyQ'); laid = await poll(async () => !!(await wallOn(c, false)), 3000, 100); if (!laid) { await c.mouse.click(640, 400); await sleep(400) } }
    ok(laid, `${leg}. C: her Firewall stands`)
    ok(await poll(async () => !!(await wallOn(a2, true)), 10000, 150), `${leg}. A2: the wall reached her`)
    const w = await wallOn(a2, true)
    if (!w) return null
    await aimAtPt(a2, w.x, w.y + 1.1, w.z)
    const s0 = (await sticks(a2))!
    ok(await castQ(a2), `${leg}. A2: Q loosed a Meltbore bolt at it`)
    return { w, s0 }
  }
  // 3. FIREWALL (not solid)
  {
    const r = await boreAt('3')
    if (r) {
      ok(r.w.solid === null, `3. this Firewall is not solid (solid ${r.w.solid})`)
      await sleep(4000)
      const s = (await sticks(a2))!, onWall = [...s.live.filter(x => x.on.kind === 'wall'), ...s.log.slice(r.s0.log.length).filter(e => e.on === 'wall')]
      ok(onWall.length === 0, `3. FIREWALL: the Meltbore did not stick on it (${JSON.stringify(onWall)})`)
      ok(!!(await wallOn(a2, true)) || (await wallOn(c, false)) === null, '3. the Firewall was not broken by it (it stands, or ran its own time out)')
    }
    await poll(async () => !(await wallOn(c, false)) && !(await wallOn(a2, true)), 120000, 500)
  }
  // 4. STONEWALL (a SOLID line: C reloads with ?solidtest=1)
  // a NEW net id for C: her wall ids restart on a reload, and a mate keeps each (caster, id) it heard once (wall-sync wallKey), so the
  // reloaded C under her old id would be heard as the old wall again and dropped
  console.log(`   C mp ids dropped: ${await c.evaluate(() => { const ks = Object.keys(localStorage).filter(k => k.includes('mp:id')); ks.forEach(k => localStorage.removeItem(k)); return ks.join(',') })}`)
  await toWilds(c, 'C (solid)', '&solidtest=1')
  await sleep(5000)   // C back in the party room
  {
    const r = await boreAt('4')
    if (r) {
      ok(r.w.solid !== null && (await slabs(a2)).length > 0, `4. a SOLID wall stands on A2 (solid ${r.w.solid}, slabs ${(await slabs(a2)).length})`)
      const leftC0 = (await wallOn(c, false))?.left ?? 0
      ok(await poll(async () => ((await sticks(a2))?.live ?? []).some(s => s.on.kind === 'wall'), 30000, 100), '4. STONEWALL: the Meltbore STUCK on the solid wall')
      const st = (await sticks(a2))!.live.find(s => s.on.kind === 'wall')
      await sleep(400); await a2.screenshot({ path: `${shots}/b-boring-wall.jpg`, type: 'jpeg', quality: 85 })
      ok(await poll(async () => ((await sticks(a2))?.log ?? []).some(e => e.id === st?.id), 120000, 200), '4. the bore ends')
      const end = (await sticks(a2))!.log.find(e => e.id === st?.id)
      console.log(`   WALL stick ${JSON.stringify(st)} end ${JSON.stringify(end)} · C's wall had ${leftC0.toFixed(2)} s left at the stick`)
      ok(!!end && !!st && end.why === 'broke' && Math.abs((end.at - st.born) - (st.until - st.born)) < 0.25, `4. it BROKE the wall at the wall-break time (${end?.why}, after ${end && st ? (end.at - st.born).toFixed(2) : '?'} s, break ${st ? (st.until - st.born).toFixed(2) : '?'} s)`)
      // the BORED wall by its own field id (run 1205-234521: A2 still ran leg 3's NON-solid 30 s Firewall on its own clock, which crawls at
      // swiftshader frame rates (dt capped 1/20 a frame), so "no heard Firewall at all" named the wrong wall)
      const bored = st?.on.field ?? -1
      const standsOnA2 = (id: number) => a2.evaluate((i: number) => { const C = (window as any).__ather.combat(); return (C.fields ?? []).some((f: any) => f.id === i && f.until > C.clock) }, id)
      const goneA2 = await poll(async () => (await slabs(a2)).length === 0 && !(await standsOnA2(bored)), 5000, 100)
      if (!goneA2) console.log(`   A2 still holds: slabs ${JSON.stringify(await slabs(a2))} fields ${JSON.stringify(await a2.evaluate(() => { const C = (window as any).__ather.combat(); return (C.fields ?? []).map((f: any) => ({ id: f.id, m: f.moveId, from: f.from, rid: f.rid, left: +(f.until - C.clock).toFixed(2), solid: f.solid ?? null })) }))}`)
      ok(goneA2 && bored >= 0, `4. the wall is gone on A2 (no slab, no field #${bored})`)
      ok(await poll(async () => !(await wallOn(c, false)), 15000, 100) && ((await sticks(c))?.heard ?? 0) >= 1 && (await sticks(a2))!.sent >= 1, `4. ...and gone on C by the relayed break (C heard ${(await sticks(c))?.heard}, A2 sent ${(await sticks(a2))?.sent}) with ${leftC0.toFixed(1)} s of its own left`)
      await sleep(600); await a2.screenshot({ path: `${shots}/c-wall-broken.jpg`, type: 'jpeg', quality: 85 })
    }
  }
  ok(errs.length === 0, `5. 0 page errors (${errs.length}: ${errs.slice(0, 3).join(' | ')})`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally { for (const b of brs) await b.close().catch(() => {}) }
console.log(fails ? `M449 meltbore check: ${fails} FAIL` : 'M449 meltbore check: ALL PASS')
process.exit(fails ? 1 : 0)
