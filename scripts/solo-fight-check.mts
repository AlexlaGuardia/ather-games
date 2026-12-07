// ── SOLO FIGHT, UNCHANGED BY SHARED FIGHTS (BETA M28 slice 2 proof, play / Jin 2 16e8df5e, 11-19) ──────────────────────
// A keeper ALONE in the Wilds (no party): the fight is local exactly as before M28.
//   1. not sharing, its own host (__fight)
//   2. Hollows spawn around it (the local populate still runs)
//   3. a real click on the drawn Repeater, aimed at the nearest Hollow's body, LOWERS that Hollow's hp (the local sim decides)
//   4. 0 page errors
// Hooks: __fight (read), __ather.tp / look (MOVEMENT + aim only, stated), real R + real clicks.
//   npx tsx scripts/solo-fight-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { kindOf } from '../src/app/shimmer/open/ather/districts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(300) } return false }
type H = { id: number; kind?: string; x: number; y?: number; z: number; hp: number }
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1100, height: 760 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('ather:mp:party')
    localStorage.setItem('open.loadout.v1', JSON.stringify({ v: 1, guns: ['repeater', 'charred-rifle'], primary: 'repeater', secondary: 'charred-rifle', kael: true,
      vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }))
  })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__fight), 240000), 'in the Wilds, fight hook up')
  await sleep(3000); await p.mouse.click(550, 380); await sleep(800)
  const F = (k: string) => p.evaluate((f: string) => (window as any).__fight[f](), k)
  ok((await F('sharing')) === false && (await F('host')) === true, '1. alone: not sharing, its own host')
  // M445 s2 (579a7882, 12-05): the Wilds start CLEAR and Greg's tile is all Brightstead ring / camp ground, so no stray wells up
  // where the keeper lands. Setup (CHECK hooks, as m156-host-wilds): grey the nearest wild the game lets grey (wmGrey = greyAt)
  // and set the keeper down on it (wmGoto + tp). The local populate is still what spawns the Hollows; assert 2 is unchanged.
  await poll(async () => !!(await p.evaluate(() => (window as any).__ather.wmNodes?.('*', 400)?.length)), 30000)
  const cands = ((await p.evaluate(() => (window as any).__ather.wmNodes('*', 400))) as { id: string; x: number; z: number }[]).filter(n => kindOf(n.id) === 'wilds')
  let grey: { id: string; x: number; z: number } | null = null
  for (const n of cands) if (await p.evaluate((i: string) => !!(window as any).__ather.wmGrey(i), n.id)) { grey = n; break }
  console.log(`   setup: greyed ${grey ? `${grey.id} at (${grey.x.toFixed(0)}, ${grey.z.toFixed(0)})` : 'NONE'} of ${cands.length} wilds`)
  if (grey) {
    const g = grey
    // M500 (12-07): stand OUTSIDE the node's champion wake ring (nodes.ts WAKE_R 26 m) but still in its own country (nearest node =
    // the greyed one). At 8.5 m the champion rose, and while a champion is up the strays' target is 0 (combat-layer populate
    // `C.champ ? 0`: "during a champion fight the waves are the only adds"), so the old 6,6 offset could never see a stray.
    const others = cands.filter(n => n.id !== g.id)
    let spot = { x: g.x + 6, z: g.z + 6 }
    for (const r of [40, 34, 46]) {
      const hit = Array.from({ length: 16 }, (_, k) => ({ x: g.x + Math.cos(k * Math.PI / 8) * r, z: g.z + Math.sin(k * Math.PI / 8) * r }))
        .find(q => others.every(n => Math.hypot(n.x - q.x, n.z - q.z) > Math.hypot(g.x - q.x, g.z - q.z) + 10))
      if (hit) { spot = hit; break }
    }
    await p.evaluate((x: number, z: number) => (window as any).__ather.wmGoto(x, z), spot.x, spot.z)
    await poll(() => p.evaluate((x: number, z: number) => { const s = (window as any).__ather.state?.(); return !!s && Math.hypot(s.px - x, s.pz - z) < 60 && !!(window as any).__fight }, spot.x, spot.z), 120000); await sleep(1500)
    await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), spot.x, spot.z); await sleep(1500)
    // diag only: where the keeper stands, whether the game counts the greyed node infected, and whether its champion is up
    const d = await p.evaluate((id: string) => { const w = window as any, st = w.__ather.state?.(), n = (w.__ather.wmNodes('*', 4000) ?? []).find((o: any) => o.id === id); return { px: st?.px, pz: st?.pz, zone: w.__ather.zone?.(), node: n, champ: w.__fight.champ?.() } }, g.id)
    console.log(`   diag: ${JSON.stringify(d)}`)
  }
  ok(await poll(async () => ((await F('ids')) as H[]).length > 0, 120000), `2. Hollows spawn round a lone keeper (${((await F('ids')) as H[]).length})`)
  console.log(`   diag: champ ${JSON.stringify(await F('champ'))}`)
  // R tap, polled: on a 1-2 fps box one 150 ms tap can fall between frames, so tap again until the stance says weapon
  let drawn = false
  for (let i = 0; i < 5 && !drawn; i++) {
    await p.keyboard.down('KeyR'); await sleep(150); await p.keyboard.up('KeyR')
    drawn = await poll(async () => (await p.evaluate(() => (window as any).__ather.stance()?.kind)) === 'weapon', 4000)
  }
  ok(drawn, '   R drew the Repeater')
  // 3 · stand ~7 m off the nearest Hollow, aim at its body, click until a Hollow's hp drops.
  // #1652: Hollows CHASE, so nothing here waits a fixed time. The tp is polled until the keeper is there; the aim is
  // computed from positions read in the SAME evaluate that turns the camera (no round trip for the Hollow to move in);
  // and a hit is ANY Hollow below the highest hp we have seen it at (Hollows never regen; solo, only our shots hurt),
  // so a shot that lands late, or lands on the Hollow that stepped in front, still counts instead of being lost.
  const maxSeen = new Map<number, number>()
  const read = async () => { const hs = (await F('ids')) as H[]; for (const h of hs) maxSeen.set(h.id, Math.max(maxSeen.get(h.id) ?? 0, h.hp)); return hs }
  const anyHit = async () => (await read()).find(h => h.hp < (maxSeen.get(h.id) ?? h.hp)) ?? null
  let hit: string | null = null
  for (let i = 0; i < 40 && !hit; i++) {
    const s = await p.evaluate(() => { const a = (window as any).__ather.state(); return { x: a.px, z: a.pz } })
    const hs = await read(); if (!hs.length) { await sleep(1000); continue }
    const t = [...hs].sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]
    const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz) || 1
    if (d > 9 || d < 4) {
      const gx = t.x - dx / d * 7, gz = t.z - dz / d * 7
      await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, y), gx, gz, Math.atan2(-dx, -dz))
      await poll(async () => { const a = await p.evaluate(() => (window as any).__ather.state()); return Math.hypot(a.px - gx, a.pz - gz) < 1.5 }, 10000)
    }
    // aim from where a round really starts (__fight.eye = the camera) at where it really hits: a shambler's body is BODY_Y
    // (0.85 m) over its feet, a floater is one 0.5 m ball at its hover height (h.y already includes the hover). The first
    // version aimed every Hollow at 0.85 m, so a floater as the nearest target was a guaranteed 40-shot miss (#1652).
    // A short burst: up to 3 shots, each re-aimed from the Hollow's LIVE spot, a hit polled after each.
    let shots = 0
    for (let b = 0; b < 3 && !hit; b++) {
      const aim = await p.evaluate((id: number) => {
        const w = window as any, e = w.__fight.eye(), h = w.__fight.ids().find((o: any) => o.id === id); if (!h) return null
        const ty = h.kind === 'floater' ? h.y : h.y + 0.85, ex = h.x - e.x, ez = h.z - e.z, dd = Math.hypot(ex, ez) || 1
        w.__ather.look(Math.atan2(-ex, -ez), Math.atan2(ty - e.y, dd)); return { dd, kind: h.kind as string }
      }, t.id)
      if (aim === null) break
      await p.mouse.down(); await sleep(200); await p.mouse.up(); shots++
      const h = await poll(async () => !!(await anyHit()), 2500) ? await anyHit() : null
      if (h) hit = `Hollow ${h.id}: ${maxSeen.get(h.id)} -> ${h.hp} (aimed ${t.id}, a ${aim.kind} at ${aim.dd.toFixed(1)} m; aim ${i + 1}, burst shot ${shots})`
    }
  }
  ok(!!hit, `3. a real shot lowers a Hollow's hp locally: ${hit ?? 'never hit in 40 aims (up to 3 shots each)'}`)
  ok(errs.length === 0, `4. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
