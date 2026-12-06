// ── M428 s3 WALL SYNC, on the live page (play lane 12-05, Alex 12-04: "line, then sync walls in multiplayer") ─────────────────
// Two anonymous keepers in ONE party (a private instance: the check never lands beside a real player) in the Wilds, one browser
// each (a background tab throttles rAF and closes its socket). B opens the Wilds FIRST (the party starter = the fight's host, so
// B's sim runs the Hollows: ?hollowtest=4, the M361 harness). A is born Star with Firewall in the kit (the m428 flow, no party
// code until after the birth so A never stands longer in the lobby), then joins B. A faces north and presses Q: a Firewall LINE.
// PASS =
//   1. both live in the Wilds, each sees the other; B hosts
//   2. A's wall stands on A (a line, moveId firewall)
//   3. within ~1 s B has the SAME wall (a heard field, from = A): centre within 0.5 m, the same line angle/length/width, and the same
//      seconds left (read together, within 0.5 s)
//   4. B plays the move's look along it (window.__moveFx.remote: live, laid on the line, re-firing)
//   5. B's own sim obeys it: a Hollow B runs, put on the wall's centre, is slowed; one 15 m off its face is not
//   6. it ends on B after the seconds it had left (B's combat clock, within 0.5 s); the real-time gap between the two ends is printed
//      (each page's combat clock runs at its own frame rate on the EliteDesk's software GL, so the wall-time gap is information)
//   7. 0 page errors
// Before s3 (Wilds casts never relayed): 3 / 4 / 5 / 6 fail.
// Runs on the EliteDesk (the Wilds never render in the box browser): tools/edesk-check.sh scripts/m428s3-wall-sync-check.mts
//   npx tsx scripts/m428s3-wall-sync-check.mts [--url https://ather.games] [--out docs/looks/m428-s3-2026-12-05]
import { mkdirSync } from 'node:fs'
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m428-s3-2026-12-05')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'WS' + Math.random().toString(36).slice(2, 8).toUpperCase()
const launch = () => puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const brs = [await launch(), await launch()]
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 500) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }
const mp = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__mp?.[k]?.(), f)
const F = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__fight?.[k]?.(), f)
const nudge = (p: Page) => p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' }))).catch(() => {})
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
type Wall = { x: number; z: number; left: number; clock: number; from: string | null; line: { ang: number; len: number; w: number } | null }
const wallOn = (p: Page, heard: boolean) => p.evaluate((hd: boolean) => { const C = (window as any).__ather?.combat(); if (!C) return null
  const f = (C.fields ?? []).find((x: any) => x.moveId === 'firewall' && x.wall && !!x.from === hd)
  return f ? { x: f.x, z: f.z, left: f.until - C.clock, clock: C.clock, from: f.from ?? null, line: f.line ?? null } : null }, heard) as Promise<Wall | null>
async function page(tag: string, br: (typeof brs)[number], party: boolean, born: boolean): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 800, height: 500 })   // two software-GL browsers on one desk: 1280 each ran ~1 frame/s (m248)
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
  ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds' && !!(await p.evaluate(() => (window as any).__fight)), 240000), `1. ${tag}: live in the Wilds`)
  await sleep(1500); await p.mouse.click(400, 250); await sleep(600)
}
try {
  mkdirSync(out, { recursive: true })
  // B first: the party starter, the host
  const b = await page('B', brs[1], true, true)
  await toWilds(b, 'B', '&hollowtest=4')
  // A: born with Firewall in the kit (no party yet), then the party, then the Wilds
  const a = await page('A', brs[0], false, false)
  await a.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await a.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '0. A: the birth gate shows')
  await sleep(800); await tapText(a, /^BE BORN/)
  ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '0. A: the look follows the birth')
  await (await a.$('[data-creator-done]'))?.click()
  ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')), 20000), '0. A: the kit follows the look')
  await a.click('[data-kit-move="firewall"]'); await sleep(400)
  ok(await a.evaluate(() => document.querySelector('[data-kit-move="firewall"]')?.getAttribute('aria-pressed') === 'true'), '0. A: picked Firewall')
  await (await a.$('[data-kit-done]'))?.click()
  await poll(() => a.evaluate(() => !document.querySelector('[data-panel="birth-kit"]')), 15000); await sleep(2500)
  await a.evaluate((c: string) => localStorage.setItem('ather:mp:party', c), CODE)
  await toWilds(a, 'A', '')
  const ida = await a.evaluate(() => localStorage.getItem('ather:mp:id')), idb = await b.evaluate(() => localStorage.getItem('ather:mp:id'))
  const sees = async (p: Page, id: string | null) => (((await mp(p, 'peers')) ?? []) as { id: string }[]).some(q => q.id === id)
  ok(await poll(async () => (await sees(a, idb)) && (await sees(b, ida)), 60000), `1. each sees the other (A ${ida}, B ${idb})`)
  ok(await poll(async () => (await F(b, 'host')) === true && (await F(a, 'host')) === false, 30000), `1. B hosts the Hollows (A host ${await F(a, 'host')}, B host ${await F(b, 'host')})`)
  ok(await poll(async () => (await a.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')).includes('Firewall'), 30000), '2. A: the Q plate names Firewall')
  // A: face north, look a little down, Q
  for (let k = 0; k < 3; k++) { await a.evaluate(() => (window as any).__ather.look(0, -0.3)); await sleep(300) }
  await a.keyboard.press('KeyQ'); const tCast = Date.now()
  let tStood = -1   // the sync is timed from the wall STANDING on A (the cast lands on A's next frame: ~3 fps on the desk's software GL)
  ok(await poll(async () => { if (await wallOn(a, false)) { tStood = Date.now(); return true } return false }, 5000, 100), '2. A: Firewall stands (a wall field on A)')
  let tSeen = -1
  await poll(async () => { await nudge(b); if (await wallOn(b, true)) { tSeen = Date.now(); return true } return false }, 10000, 100)
  const [wa, wb] = await Promise.all([wallOn(a, false), wallOn(b, true)])
  console.log(`   A ${JSON.stringify(wa)}\n   B ${JSON.stringify(wb)}  (seen ${tSeen < 0 ? 'never' : tSeen - tCast + ' ms'} after Q, A's wall stood ${tStood - tCast} ms after Q)`)
  ok(tSeen > 0 && tStood > 0 && tSeen - tStood <= 1500, `3. B has the wall within ~1 s of it standing on A (${tSeen < 0 ? 'never' : tSeen - tStood + ' ms'})`)
  ok(!!wa?.line && !!wb && wb.from === ida, `3. it is A's (from ${wb?.from}) and a line`)
  ok(!!wa && !!wb && Math.hypot(wa.x - wb.x, wa.z - wb.z) <= 0.5, `3. the same centre (${wa && wb ? Math.hypot(wa.x - wb.x, wa.z - wb.z).toFixed(2) : '-'} m apart)`)
  ok(!!wa?.line && !!wb?.line && Math.abs(wa.line.ang - wb.line.ang) < 0.01 && Math.abs(wa.line.len - wb.line.len) < 0.05 && Math.abs(wa.line.w - wb.line.w) < 0.05, `3. the same line (A ${JSON.stringify(wa?.line)}, B ${JSON.stringify(wb?.line)})`)
  ok(!!wa && !!wb && Math.abs(wa.left - wb.left) <= 0.5, `3. the same seconds left (A ${wa?.left.toFixed(2)}, B ${wb?.left.toFixed(2)})`)
  // 4. B's look
  // the look re-fires every max(150 ms, life x 0.6) (Firewall ~1.8 s): wait for its second burst
  await poll(async () => { await nudge(b); return b.evaluate(() => ((((window as any).__moveFx?.remote ?? []).slice(-1)[0]?.emits) ?? 0) >= 2) }, 6000, 250)
  const rl = await b.evaluate(() => ((window as any).__moveFx?.remote ?? []).slice(-1)[0] ?? null)
  ok(!!rl && rl.live && rl.key === 'keeper:firewall' && rl.spots >= 2 && rl.emits >= 2 && !!wb && Math.hypot(rl.x - wb.x, rl.z - wb.z) < 0.5, `4. B plays Firewall's look along the wall (${JSON.stringify(rl)})`)
  await b.screenshot({ path: `${out}/b-sees-a-wall.png` }); await a.screenshot({ path: `${out}/a-cast.png` })
  // 5. B's sim obeys it: put two of B's Hollows, one on the centre, one 15 m off the face
  if (wb) {
    const pick = await b.evaluate(() => ((window as any).__ather.combat().hollows as any[]).filter(h => h.hp > 0).map(h => h.id))
    ok(pick.length >= 2, `5. B runs Hollows (${pick.length})`)
    if (pick.length >= 2) {
      const L = wb.line!, fx = Math.sin(L.ang), fz = -Math.cos(L.ang)
      await b.evaluate((ids: number[], x: number, z: number, ox: number, oz: number) => { const hs = (window as any).__ather.combat().hollows as any[]
        for (const [i, a, c] of [[ids[0], x, z], [ids[1], ox, oz]]) { const h = hs.find(o => o.id === i); if (h) { h.x = a; h.z = c; h.fx = { ...(h.fx ?? {}), slowed: 0 } } } },
        pick, wb.x, wb.z, wb.x + fx * 15, wb.z + fz * 15)
      const got = await poll(async () => { await nudge(b); return b.evaluate((id: number) => { const h = ((window as any).__ather.combat().hollows as any[]).find(o => o.id === id); return (h?.fx?.slowed ?? 0) > 0 }, pick[0]) }, 5000, 200)
      const offS = await b.evaluate((id: number) => { const h = ((window as any).__ather.combat().hollows as any[]).find(o => o.id === id); return h ? { d: 0, slowed: (h.fx?.slowed ?? 0) > 0 } : null }, pick[1])
      ok(got, '5. B\'s Hollow on A\'s wall is slowed (B\'s own sim)')
      ok(!!offS && !offS.slowed, `5. one 15 m off its face is not (${JSON.stringify(offS)})`)
    }
  }
  // 6. ends: on B after the seconds it had left (B's combat clock); the real-time gap printed
  let endA = -1, endB = -1
  const c0 = wb?.clock ?? 0, left0 = wb?.left ?? 0
  let cEnd = 0
  await poll(async () => {
    await nudge(a); await nudge(b)
    if (endA < 0 && !(await wallOn(a, false))) endA = Date.now()
    if (endB < 0 && !(await wallOn(b, true))) { endB = Date.now(); cEnd = await b.evaluate(() => (window as any).__ather.combat().clock) }
    return endA > 0 && endB > 0 }, 300000, 150)
  ok(endB > 0 && Math.abs((cEnd - c0) - left0) <= 0.5, `6. B's wall ended on its clock (+${(cEnd - c0).toFixed(2)} s of ${left0.toFixed(2)} left)`)
  console.log(`   real-time end gap B - A: ${endA > 0 && endB > 0 ? ((endB - endA) / 1000).toFixed(2) + ' s' : '-'}`)
  ok(await poll(() => b.evaluate(() => (((window as any).__moveFx?.remote ?? []).slice(-1)[0]?.live) === false), 15000), '6. B\'s look stopped')
  console.log(`   wallSync A ${JSON.stringify(await a.evaluate(() => (window as any).__wallSync?.get?.() ?? null))} B ${JSON.stringify(await b.evaluate(() => (window as any).__wallSync?.get?.() ?? null))}`)
  ok(errs.length === 0, `7. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { for (const br of brs) await br.close().catch(() => {}) }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
