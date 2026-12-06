// ── BETA M440 TIDAL ARMS = A GRAPPLING HOOK (Alex 12-05) ── the Wilds never render in the box browser: run on the EliteDesk
//   tools/edesk-check.sh scripts/m440-grapple-check.mts [--url https://ather.games] [--shots dir]
// Two anonymous keepers in one private party: A (born with Tidal Arms, ?hollowtest=4 so Hollows stand round) and B (a chord mate).
//   1. A's Q plate names Tidal Arms
//   2. A finds a face (preferring a ledge: a lip within reach above it) with the READ-only __grapple.probe, faces it, casts Q
//   3. the line latches (__grapple.log latched +1) and reels her: she ends at the face (feet within 1.6 m of it horizontally), and on
//      a ledge, ON its top (feet at the lip)
//   4. B sees A where she landed (her synced position moved with the reel)
//   5. A aims at a Hollow and casts: the Hollow is yanked toward her and SHE is not reeled
//   6. 0 page errors
// Before M440: 3 / 4 fail (a miss caught nothing), 2 has no probe.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', 'docs/looks/m440-2026-12-05')
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const launch = () => puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 400) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }
const CODE = `m440${Math.random().toString(36).slice(2, 8)}`
type Anchor = { x: number; y: number; z: number; face: boolean; lip: number | null; dist: number }
type Log = { casts: number; latched: number; yanks: number; ends: string[]; lip: number | null; anchor: { x: number; y: number; z: number; face: boolean } | null; live: boolean }

const brs = [await launch(), await launch()]
const mp = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__mp?.[k]?.(), f)
const G = (p: Page) => p.evaluate(() => (window as any).__grapple?.log?.() ?? null) as Promise<Log | null>
const feet = (p: Page) => p.evaluate(() => (window as any).__grapple?.feet?.() ?? null) as Promise<{ x: number; y: number; z: number } | null>
const probe = (p: Page, yaw: number, pitch: number) => p.evaluate((y: number, q: number) => (window as any).__grapple?.probe?.(y, q) ?? null, yaw, pitch) as Promise<Anchor | null>
const look = (p: Page, yaw: number, pitch: number) => p.evaluate((y: number, q: number) => (window as any).__ather.look(y, q), yaw, pitch)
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
async function page(tag: string, br: (typeof brs)[number], party: boolean, born: boolean, w = 800, h = 500): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: w, height: h })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: { code: string; party: boolean; born: boolean }) => {
    if (s.born) localStorage.setItem('ather:shimmer:birthRune', 'star')
    if (s.party) localStorage.setItem('ather:mp:party', s.code)
  }, { code: CODE, party, born })
  return p
}
async function toWilds(p: Page, tag: string, q: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds' && !!(await p.evaluate(() => (window as any).__fight)), 240000), `0. ${tag}: live in the Wilds`)
  await sleep(1500); await p.mouse.click(400, 250); await sleep(600)
}
/** wait until Q is ready (off cooldown, mana for it): the desk refills slowly */
async function qReady(p: Page) { return poll(async () => { const h = await p.evaluate(() => (window as any).__casts?.hud?.() ?? []) as { key: string; cool: number; tooDear: boolean }[]
  const q = h.find(c => c.key === 'Q'); return !!q && q.cool <= 0 && !q.tooDear }, 90000, 500) }
/** wait until no cast is pending and no reel is live (3 s of the same log) */
async function quiet() { let last = ''; let same = 0
  for (const t0 = Date.now(); Date.now() - t0 < 30000 && same < 6; await sleep(500)) { const l = await G(a0!); const k = JSON.stringify(l); if (k === last && !l?.live) same++; else { same = 0; last = k } } }
let a0: Page | null = null
/** wait for a cast to resolve and its reel (if any) to end: the log's ends grow past n0, or it never latched */
async function reelEnds(a: Page, l0: Log, shotMid?: string): Promise<Log | null> {
  let mid = false
  await poll(async () => {
    const l = await G(a); if (!l) return false
    if (l.live && shotMid && !mid) { mid = true; await a.screenshot({ path: `${shots}/${shotMid}`, type: 'jpeg', quality: 85 }) }
    return l.ends.length > l0.ends.length || (l.casts > l0.casts && l.latched === l0.latched && !l.live)
  }, 60000, 60)
  return G(a)
}

try {
  // A: born with Tidal Arms, then into the Wilds (hosting the Hollows: ?hollowtest=4)
  const a = await page('A', brs[0], false, false, 1280, 800); a0 = a
  await a.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await a.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '0. A: the birth gate shows')
  // Tidal Arms is a Fluid move: the kit offers it to a keeper born Fluid (water wheel)
  await sleep(800); await a.click('button[aria-label="Water"]').catch(() => {}); await sleep(400)
  for (let i = 0; i < 6; i++) { if (await a.evaluate(() => [...document.querySelectorAll('button')].some(b => /Be born Fluid/i.test(b.textContent ?? '')))) break
    await a.click('button[aria-label="next rune"]').catch(() => {}); await sleep(350) }
  ok(await a.evaluate(() => [...document.querySelectorAll('button')].some(b => /Be born Fluid/i.test(b.textContent ?? ''))), '0. A: the Fluid rune is up')
  await tapText(a, /^Be born Fluid/)
  ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '0. A: the look follows the birth')
  await (await a.$('[data-creator-done]'))?.click()
  ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')), 20000), '0. A: the kit follows the look')
  await a.click('[data-kit-move="tidal-arms"]'); await sleep(400)
  await (await a.$('[data-kit-done]'))?.click()
  await poll(() => a.evaluate(() => !document.querySelector('[data-panel="birth-kit"]')), 15000); await sleep(2500)
  await a.evaluate((c: string) => localStorage.setItem('ather:mp:party', c), CODE)
  await toWilds(a, 'A', '&hollowtest=4')
  const b = await page('B', brs[1], true, true)
  await toWilds(b, 'B', '')
  const ida = await a.evaluate(() => localStorage.getItem('ather:mp:id'))
  const peerA = async () => { const q = (((await mp(b, 'peers')) ?? []) as { id: string; x?: number; z?: number; tx?: number; tz?: number }[]).find(q => q.id === ida); return q ? { ...q, x: q.tx ?? q.x, z: q.tz ?? q.z } : null }
  ok(await poll(async () => !!(await peerA()), 60000), `0. B sees A (${ida})`)
  ok(await poll(async () => (await a.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')).includes('Tidal Arms'), 30000), '1. A: the Q plate names Tidal Arms')

  // 5. a Hollow: yanked toward A, A stays put
  type H = { id: number; x: number; y: number; z: number; hp: number; kind: string }
  const near = async () => { const f = await feet(a), hs = ((await a.evaluate(() => (window as any).__fight?.ids?.() ?? [])) as H[]).filter(h => h.hp > 0)
    return f ? hs.map(h => ({ h, d: Math.hypot(h.x - f.x, h.z - f.z) })).filter(o => o.d > 6.5 && o.d < 12).sort((p, q) => p.d - q.d)[0] ?? null : null }
  let tgt: { h: H; d: number } | null = null
  console.log(`   hollows on A: ${JSON.stringify(await a.evaluate(() => (window as any).__fight?.ids?.() ?? []))} feet ${JSON.stringify(await feet(a))} host ${await a.evaluate(() => (window as any).__fight?.host?.())}`)
  // the test Hollows may idle out of reach: step A to 9 m off the nearest one (on its side toward her)
  if (!(await near())) { const f = await feet(a), hs = ((await a.evaluate(() => (window as any).__fight?.ids?.() ?? [])) as H[]).filter(h => h.hp > 0)
    const h = f && hs.sort((p, q) => Math.hypot(p.x - f.x, p.z - f.z) - Math.hypot(q.x - f.x, q.z - f.z))[0]
    if (f && h) { const d = Math.hypot(f.x - h.x, f.z - h.z) || 1
      await a.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), h.x + (f.x - h.x) / d * 9, h.z + (f.z - h.z) / d * 9); await sleep(3000) } }
  ok(await poll(async () => !!(tgt = await near()), 90000, 500), `5. a Hollow 6.5-12 m from A (the yank is 5 m) (${(tgt as { d: number } | null)?.d?.toFixed(1)})`)
  if (tgt) {
    let hit = false
    for (let tries = 0; tries < 4 && !hit; tries++) {
      const t = (await near()) ?? tgt, f = await feet(a), eye = await a.evaluate(() => (window as any).__fight.eye()) as { x: number; y: number; z: number }
      if (!f) break
      const cy = t.h.kind === 'floater' ? t.h.y : t.h.y + 1.2, dx = t.h.x - eye.x, dz = t.h.z - eye.z
      await look(a, Math.atan2(-dx, -dz), Math.atan2(cy - eye.y, Math.hypot(dx, dz))); await sleep(150)
      await qReady(a)
      const l0 = (await G(a))!, before = Math.hypot(t.h.x - f.x, t.h.z - f.z)
      await a.keyboard.press('KeyQ')
      // the desk's software GL draws a frame every 1-3 s: wait for the cast to resolve (the Hollow moved, or the line was asked for)
      await poll(async () => { const h = ((await a.evaluate(() => (window as any).__fight?.ids?.() ?? [])) as H[]).find(o => o.id === t.h.id), l = await G(a)
        return !!l && (l.yanks > l0.yanks || l.casts > l0.casts) }, 20000, 250)
      await quiet()
      const after = ((await a.evaluate(() => (window as any).__fight?.ids?.() ?? [])) as H[]).find(h => h.id === t.h.id), f2 = await feet(a), l1 = await G(a)
      const da = after && f2 ? Math.hypot(after.x - f2.x, after.z - f2.z) : Infinity
      console.log(`   hollow ${t.h.id} ${before.toFixed(2)} -> ${da.toFixed(2)} m; log casts ${l0.casts}->${l1?.casts} latched ${l0.latched}->${l1?.latched}`)
      if (l1 && l1.yanks > l0.yanks) { hit = true; ok(da < before - 2 && l1.latched === l0.latched && l1.casts === l0.casts && !!f2 && Math.hypot(f2.x - f.x, f2.z - f.z) < 1, `5. the bolt caught the Hollow: it came ${(before - da).toFixed(2)} m toward A, and A was not reeled (latched ${l0.latched}->${l1.latched})`) }
      else await sleep(4000)
    }
    ok(hit, '5. a Tidal Arms hit on a Hollow yanks it toward A')
  }
  await sleep(4000); await quiet()   // the cooldown (3.5 s), and nothing of leg 5 still in flight
  // 2. find a face (a ledge first) round A within reach
  await sleep(3000)
  let best: { yaw: number; pitch: number; a: Anchor; score: number } | null = null
  const scan = async () => { let bb: typeof best = null
    for (const pitch of [0, -0.12, 0.12, -0.25, 0.25]) for (let i = 0; i < 32; i++) {
      const yaw = (i / 32) * Math.PI * 2, an = await probe(a, yaw, pitch)
      if (!an || an.dist < 4) continue
      const score = (an.face ? 10 : 0) + (an.face && an.lip !== null ? 10 : 0) + an.dist / 10
      if (!bb || score > bb.score) bb = { yaw, pitch, a: an, score }
    }
    return bb }
  best = await scan()
  // no face round Greg's waymark: step A out (a spiral, read-only probes at each stop) until a face is in reach
  const home = await feet(a)
  for (let k = 0; home && !(best?.a.face) && k < 24; k++) {
    const ang = k * 2.4, r = 18 + k * 6
    await a.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), home.x + Math.cos(ang) * r, home.z + Math.sin(ang) * r)
    await sleep(2500)
    const bb = await scan(); if (bb && (!best || bb.score > best.score)) best = bb
    if (best?.a.face) console.log(`   a face from stop ${k} (${JSON.stringify(await feet(a))})`)
  }
  console.log(`   probe best ${JSON.stringify(best)}`)
  ok(!!best && best.a.face, `2. A: a face to latch within reach (${best?.a.face ? (best.a.lip !== null ? 'a ledge' : 'a wall') : 'none'})`)
  if (best) {
    ok(await qReady(a), '2. Q is ready (cooldown + mana)')
    await look(a, best.yaw, best.pitch); await sleep(600)
    const f0 = await feet(a), l0 = (await G(a))!, pa0 = await peerA()
    await a.keyboard.press('KeyQ')
    const l1 = await reelEnds(a, l0, 'a-mid-reel.jpg')
    await sleep(2500)
    const f1 = await feet(a)
    console.log(`   reel ${JSON.stringify(l1)} feet ${JSON.stringify(f0)} -> ${JSON.stringify(f1)}`)
    ok(!!l1 && l1.latched === l0.latched + 1, `3. the line latched (${l1?.latched})`)
    ok(!!l1 && l1.ends.length > l0.ends.length && ['arrived', 'blocked'].includes(l1.ends[l1.ends.length - 1]), `3. the reel ended at the anchor (${l1?.ends.slice(-1)})`)
    const an = l1?.anchor
    const hd = an && f1 ? Math.hypot(an.x - f1.x, an.z - f1.z) : Infinity, moved = f0 && f1 ? Math.hypot(f1.x - f0.x, f1.z - f0.z) : 0
    ok(hd < 1.6 && moved > 2, `3. A ends at it: ${hd.toFixed(2)} m from the latch, carried ${moved.toFixed(2)} m`)
    if (best.a.lip !== null && f1) {   // standing ON it: above the lip (a rock's top may rise past it), and settled there (the desk's walker steps at most 1/20 s a frame: wait out frames, not seconds)
      let f2 = f1, prev = f1; await poll(async () => { prev = f2; f2 = (await feet(a)) ?? f2; return Math.abs(f2.y - prev.y) < 0.02 && Math.hypot(f2.x - prev.x, f2.z - prev.z) < 0.02 }, 60000, 3000)
      ok(!!f2 && f2.y >= best.a.lip - 0.3 && Math.abs(f2.y - f1.y) < 0.05 && l1?.lip !== null, `3. on the ledge: feet ${f1.y.toFixed(2)} -> ${f2?.y.toFixed(2)} (settled), its lip ${best.a.lip.toFixed(2)}, hop ${l1?.lip?.toFixed(2)}`) }
    else console.log('   (no ledge in reach here: the wall leg only)')
    await a.screenshot({ path: `${shots}/b-landed.jpg`, type: 'jpeg', quality: 85 })
    // 4. B sees her there
    if (f1 && f0) {
      const moved2 = Math.hypot(f1.x - f0.x, f1.z - f0.z)
      const seen = await poll(async () => { const q = await peerA(); return !!q && typeof q.x === 'number' && Math.hypot(q.x - f1.x, (q.z ?? 0) - f1.z) < 1.5 }, 15000, 300)
      const q = await peerA()
      ok(seen && moved2 > 2, `4. B sees A where she landed (B: ${q?.x?.toFixed?.(2)}, ${q?.z?.toFixed?.(2)}; was ${pa0?.x?.toFixed?.(2)}, ${pa0?.z?.toFixed?.(2)})`)
    }
  }

  ok(errs.length === 0, `6. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { for (const br of brs) await br.close().catch(() => {}) }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
