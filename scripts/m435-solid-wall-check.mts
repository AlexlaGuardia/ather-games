// ── BETA M435 SOLID LINE (Alex 12-05, building Stonewall: "instant cover"; redirect: the M428 LINE gets a Height + a Solid toggle) ──
// BENCH leg (default; OWNER, desktop 1280x800, this box = prod's cwd):
//   1. the workbench opens; keeper:stonewall, Targeting = Location
//   2. Shape Line shows Length / Width / HEIGHT sliders and a SOLID toggle
//   3. Solid on: the preview stands a slab (window.__moveBench.plan.solid = { len, w, h }); Height moves h; Solid off: no slab
//   4. saved as a VARIANT (keeper:stonewall~n: bench only, so Alex's Stonewall is never authored here): the route keeps
//      wallShape line, lineSolid true, lineHeight; the variant is removed after (move-fx.json back as it was)
// GAME leg (--game; the Wilds never render in the box browser: tools/edesk-check.sh scripts/m435-solid-wall-check.mts --game):
//   two anonymous keepers in one private party, B hosts (?hollowtest=4); both pages carry ?solidtest=1 (use-casts: Firewall casts as a
//   saved SOLID line 6 x 0.8 m, 2.5 m tall, 8 s, through the same benchCastSpec path a save takes). A is born with Firewall, faces north, Q.
//   5. A: a solid wall stands across the aim (field solid 2.5, line east-west), __solidWalls lists it
//   6. A walks north into it (W held): she stops at its face, never crosses it
//   7. a shot line through it (A's eye -> 6 m behind it, the query rounds and spit stop on) is cut on A; over its top it is clear
//   8. B (the chord mate) has the same solid wall: same centre / line / height, in B's __solidWalls, and B's query is cut by it too
//   9. it is gone after its Duration on both (8 s), and the cut clears
//  10. 0 page errors
// Before M435: 2 / 3 / 5 / 6 / 7 / 8 fail.
//   OWNER_KEY=... npx tsx scripts/m435-solid-wall-check.mts [--url https://ather.games] [--shots dir]
//   npx tsx scripts/m435-solid-wall-check.mts --game [--url https://ather.games] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), GAME = process.argv.includes('--game')
const shots = flag('--shots', GAME ? 'docs/looks/m435-2026-12-05/game' : 'docs/looks/m435-2026-12-05/bench'), KEY = process.env.OWNER_KEY
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const launch = () => puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 400) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }

async function bench() {
  if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
  const MOVE = 'keeper:stonewall', FILE = 'src/app/shimmer/open/shared/move-fx.json'
  const fileBefore = readFileSync(FILE, 'utf8')
  const br = await launch()
  try {
    const P: Page = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
    P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
    await P.evaluateOnNewDocument('window.__name = (f) => f')
    await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
    await sleep(1500)
    await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
      window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-moves')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
      navigator.sendBeacon = () => true })
    const shot = (n: string) => P.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 82 })
    type Plan = { targeting: string; line?: { len: number; w: number } | null; solid?: { len: number; w: number; h: number } | null }
    const plan = () => P.evaluate(() => ((window as unknown as { __moveBench?: { plan?: unknown } }).__moveBench?.plan ?? null)) as Promise<Plan | null>
    const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
      const el = document.querySelector(sel) as HTMLInputElement | null; if (!el) return false
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); return true
    }, sel, v)
    const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel)
    const saves = () => P.evaluate(async () => (await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves ?? {}) as Promise<Record<string, Record<string, unknown>>>
    await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
    await dismissStartCard(P).catch(() => {})
    ok(await poll(async () => !!(await plan()) && await P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000), '1. the workbench opened and plays')
    ok(await tap(`[data-move="${MOVE}"]`), `1. picked ${MOVE}`); await sleep(1500)
    await tap('[data-targeting="location"]'); await sleep(800)
    await tap('[data-shape-pick="line"]'); await sleep(1000)
    const ui = await P.evaluate(() => { const s = document.querySelector('[data-move-setup] [data-wall-shape]')
      return { shape: s?.getAttribute('data-wall-shape'), len: !!s?.querySelector('[data-knob="lineLen"]'), wid: !!s?.querySelector('[data-knob="lineWidth"]'),
        hgt: !!s?.querySelector('[data-knob="lineHeight"]'), solid: !!s?.querySelector('[data-knob="lineSolid"]'), text: (s?.textContent ?? '').replace(/\s+/g, ' ') } })
    console.log('   ui', JSON.stringify(ui))
    ok(ui.shape === 'line' && ui.len && ui.wid && ui.hgt && ui.solid && /Height/.test(ui.text) && /Solid/.test(ui.text), `2. Line: Length / Width / Height + Solid (${ui.text})`)
    ok(!(await plan())?.solid, '3. Solid off: no slab in the preview')
    await setInput('[data-knob="lineLen"]', '7'); await setInput('[data-knob="lineWidth"]', '1'); await sleep(300)
    await tap('[data-knob="lineSolid"]'); await sleep(600)
    await setInput('[data-knob="lineHeight"]', '3'); await sleep(1200)
    const S = (await plan())?.solid
    ok(!!S && S.len === 7 && S.w === 1 && S.h === 3, `3. Solid on: the preview stands a slab 7 x 1, 3 m tall (${JSON.stringify(S)})`)
    await shot('bench-a-solid-7x1x3')
    await setInput('[data-knob="lineHeight"]', '1.5'); await sleep(1000)
    ok((await plan())?.solid?.h === 1.5, `3. Height moves it (${(await plan())?.solid?.h})`)
    await setInput('[data-knob="lineHeight"]', '3'); await sleep(600)
    // 4. saved as a variant (bench only: Alex's own Stonewall is his to author), read back, removed
    const before = await saves()
    await tap('[data-act="variant"]')
    ok(await poll(async () => (await P.evaluate(() => document.querySelector('[data-msg]')?.textContent ?? '')).startsWith('saved variant'), 20000), '4. saved as a variant')
    const after = await saves(), vk = Object.keys(after).find(k => k.startsWith(`${MOVE}~`) && !before[k])
    const v = vk ? after[vk] : null
    console.log(`   ${vk} ${JSON.stringify(v && { targeting: v.targeting, areaSecs: v.areaSecs, wallShape: v.wallShape, lineLen: v.lineLen, lineWidth: v.lineWidth, lineHeight: v.lineHeight, lineSolid: v.lineSolid })}`)
    ok(!!v && v.wallShape === 'line' && v.lineSolid === true && v.lineHeight === 3 && v.lineLen === 7 && v.lineWidth === 1 && v.targeting === 'location', `4. route: ${vk} a solid line 7 x 1 x 3`)
    await sleep(1200); await shot('bench-b-saved-variant')
    if (vk) { await tap('[data-act="remove-variant"]'); await poll(async () => !(await saves())[vk], 15000) }
    ok(vk && !(await saves())[vk], `4. variant removed (${vk})`)
    ok(JSON.stringify(before[MOVE] ?? null) === JSON.stringify((await saves())[MOVE] ?? null), '4. Stonewall\'s own save untouched')
    await sleep(500)
    const fileAfter = readFileSync(FILE, 'utf8')
    console.log(`   ${FILE}: ${fileAfter === fileBefore ? 'byte-identical' : 'CHANGED'} after the variant round trip`)
    ok(errs.length === 0, `10. page errors: ${errs.length} ${errs.join(' | ')}`)
  } finally { await br.close() }
}

async function game() {
  const brs = [await launch(), await launch()]
  const CODE = 'SW' + Math.random().toString(36).slice(2, 8).toUpperCase()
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
  type Wall = { x: number; y: number; z: number; left: number; from: string | null; solid: number | null; line: { ang: number; len: number; w: number } | null; slabs: number }
  const wallOn = (p: Page, heard: boolean) => p.evaluate((hd: boolean) => { const C = (window as any).__ather?.combat(); if (!C) return null
    const f = (C.fields ?? []).find((x: any) => x.moveId === 'firewall' && x.wall && !!x.from === hd)
    const slabs = ((window as any).__solidWalls?.() ?? []).length
    return f ? { x: f.x, y: f.y, z: f.z, left: f.until - C.clock, from: f.from ?? null, solid: f.solid ?? null, line: f.line ?? null, slabs } : null }, heard) as Promise<Wall | null>
  const pos = (p: Page) => p.evaluate(() => { const g = (window as any).__ather?.wmGround?.(); return g ? { x: g.x as number, z: g.z as number } : null })
  const cut = (p: Page, a: number[], b: number[]) => p.evaluate((a: number[], b: number[]) => (window as any).__fight?.solidCut?.(a[0], a[1], a[2], b[0], b[1], b[2]) ?? null, a, b) as Promise<number | null>
  async function page(tag: string, br: (typeof brs)[number], party: boolean, born: boolean): Promise<Page> {
    const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 800, height: 500 })
    p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument((s: { code: string; party: boolean; born: boolean }) => {
      if (s.born) localStorage.setItem('ather:shimmer:birthRune', 'star')
      if (s.party) localStorage.setItem('ather:mp:party', s.code)
    }, { code: CODE, party, born })
    return p
  }
  async function toWilds(p: Page, tag: string, q: string) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&solidtest=1${q}`, { waitUntil: 'load', timeout: 240000 })
    await dismissStartCard(p).catch(() => {})
    ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds' && !!(await p.evaluate(() => (window as any).__fight)), 240000), `0. ${tag}: live in the Wilds`)
    await sleep(1500); await p.mouse.click(400, 250); await sleep(600)
  }
  try {
    const b = await page('B', brs[1], true, true)
    await toWilds(b, 'B', '&hollowtest=4')
    const a = await page('A', brs[0], false, false)
    await a.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await a.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
    ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000), '0. A: the birth gate shows')
    await sleep(800); await tapText(a, /^BE BORN/)
    ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000), '0. A: the look follows the birth')
    await (await a.$('[data-creator-done]'))?.click()
    ok(await poll(() => a.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')), 20000), '0. A: the kit follows the look')
    await a.click('[data-kit-move="firewall"]'); await sleep(400)
    await (await a.$('[data-kit-done]'))?.click()
    await poll(() => a.evaluate(() => !document.querySelector('[data-panel="birth-kit"]')), 15000); await sleep(2500)
    await a.evaluate((c: string) => localStorage.setItem('ather:mp:party', c), CODE)
    await toWilds(a, 'A', '')
    const ida = await a.evaluate(() => localStorage.getItem('ather:mp:id')), idb = await b.evaluate(() => localStorage.getItem('ather:mp:id'))
    const sees = async (p: Page, id: string | null) => (((await mp(p, 'peers')) ?? []) as { id: string }[]).some(q => q.id === id)
    ok(await poll(async () => (await sees(a, idb)) && (await sees(b, ida)), 60000), `0. each sees the other (A ${ida}, B ${idb})`)
    ok(await poll(async () => (await a.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')).includes('Firewall'), 30000), '0. A: the Q plate names Firewall')
    // A: face north, look a little down, Q
    for (let k = 0; k < 3; k++) { await a.evaluate(() => (window as any).__ather.look(0, -0.3)); await sleep(300) }
    const p0 = await pos(a)
    await a.keyboard.press('KeyQ')
    ok(await poll(async () => !!(await wallOn(a, false)), 6000, 100), '5. A: the wall stands')
    const wa = await wallOn(a, false)
    console.log(`   A wall ${JSON.stringify(wa)}  keeper ${JSON.stringify(p0)}`)
    ok(!!wa && wa.solid === 2.5 && !!wa.line && wa.line.len === 6 && wa.line.w === 0.8 && Math.abs(Math.cos(wa.line.ang)) > 0.95 && wa.slabs === 1, '5. a SOLID line 6 x 0.8, 2.5 m tall, east-west across the aim, in __solidWalls')
    await sleep(600); await a.screenshot({ path: `${shots}/a-wall-stands.png` })
    // 6. A walks north into it: stops at its face
    let minAcross = Infinity
    if (wa && p0) {
      // the desk's software GL runs a few frames a second (the walker and the wall's clock both step per frame): walk until she is at the
      // face (or the wall is gone), then keep pushing a few seconds more; every reading taken while the wall still stands
      const tW = Date.now(); let reached = -1
      await a.keyboard.down('KeyW')
      while (Date.now() - tW < 120000) {
        const [q, w] = [await pos(a), await wallOn(a, false)]; if (!w) break
        if (q) minAcross = Math.min(minAcross, q.z - wa.z)
        if (reached < 0 && minAcross < 1.6) reached = Date.now()
        if (reached > 0 && Date.now() - reached > 6000) break
        await sleep(150) }
      await a.keyboard.up('KeyW')
      const q = await pos(a)
      console.log(`   A walked from z ${p0.z.toFixed(2)} to ${q?.z.toFixed(2)} (wall z ${wa.z.toFixed(2)}); closest ${minAcross.toFixed(2)} m from its centre line`)
      ok(!!q && q.z < p0.z - 2 && minAcross > 0.4 && minAcross < 1.6, `6. A walked up to its face and never through it (closest ${minAcross.toFixed(2)} m)`)
      await a.screenshot({ path: `${shots}/a-stopped-at-wall.png` })
    }
    // 7. the query a round / spit stops on: cut through it, clear over its top
    if (wa && p0) {
      const eye = await F(a, 'eye') as { x: number; y: number; z: number }
      const t = await cut(a, [eye.x, wa.y + 1.2, eye.z], [wa.x, wa.y + 1.2, wa.z - 6]), over = await cut(a, [eye.x, wa.y + 3.4, eye.z], [wa.x, wa.y + 3.4, wa.z - 6])
      ok(t !== null && over === null, `7. A: a shot line through it is cut (t ${t}), one over its top is clear (${over})`)
    }
    // 8. B has the same solid wall, and it blocks on B's side too
    let wb: Wall | null = null
    ok(await poll(async () => { await nudge(b); wb = await wallOn(b, true); return !!wb }, 10000, 150), '8. B: A\'s wall arrived')
    console.log(`   B wall ${JSON.stringify(wb)}`)
    const WB = wb as Wall | null
    ok(!!WB && !!wa && WB.from === ida && WB.solid === 2.5 && Math.hypot(WB.x - wa.x, WB.z - wa.z) < 0.5 && !!WB.line && Math.abs(WB.line.ang - wa.line!.ang) < 0.01 && WB.slabs === 1,
      `8. B: the same solid wall (from ${WB?.from}, h ${WB?.solid}, slabs ${WB?.slabs})`)
    if (WB) { const t = await cut(b, [WB.x, WB.y + 1.2, WB.z + 6], [WB.x, WB.y + 1.2, WB.z - 6]); ok(t !== null, `8. B: a shot line across it is cut on B too (t ${t})`) }
    // 9. gone after 8 s on both, and the cut clears
    ok(await poll(async () => { await nudge(a); await nudge(b); return !(await wallOn(a, false)) && !(await wallOn(b, true)) }, 300000, 300), '9. gone on both after its Duration')
    if (wa) { const eye = await F(a, 'eye') as { x: number; y: number; z: number }
      ok((await cut(a, [eye.x, wa.y + 1.2, eye.z], [wa.x, wa.y + 1.2, wa.z - 6])) === null && (await a.evaluate(() => ((window as any).__solidWalls?.() ?? []).length)) === 0, '9. and nothing blocks after') }
    ok(errs.length === 0, `10. page errors: ${errs.length} ${errs.join(' | ')}`)
  } finally { for (const br of brs) await br.close().catch(() => {}) }
}
if (GAME) await game(); else await bench()
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
