// ── BETA M360 s14 LOOK (magi-M360look 12-10): the towers IN their city, on prod, ?tower=1 ───────────────────────────────────────────
// The s14 reviewer failed the look: b-street.jpg showed a lone tower on open ground (no street, no buildings) and the from-above
// shots fogged out. This is a LOOK script (no app code, no asserts beyond "the plan is there"): it reads window.__marks(), then
// frames each tower from where the city is:
//   a-*  street level (1.7 m) in the GAP between two built round-spot blocks (= a street), facing the plaza tower
//   b-*  the same for a second tower (the one nearest the (-203,-202) square)
//   c-*  close on the plaza tower's LEFT base as b-street saw it from the gate (the grey slab: clip or fin?)
//   d-*  raised oblique (~35 m up, pitched down, close enough to beat the fog) over a tower with its round blocks around it
// The test keeper is kept alive (strays) and the Health card is hidden in every shot. Candidates go to --out/cand/; pick by eye.
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m360-s14-tower-look.mts [--out docs/looks/m360-towers-s2-2026-12-10]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m360-towers-s2-2026-12-10'), cand = `${out}/cand`; mkdirSync(cand, { recursive: true })
const V2 = process.argv.includes('--v2')
const PLAZA = { x: -426, z: -7 }, GATE = { x: -481, z: -101 }, NORTH = { x: -203, z: -202 }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
type P2 = { x: number; z: number }
type Sq = { id: number; x: number; z: number; r: number }; type Rd = Sq & { buildings: number }; type Tw = { seed: string; x0: number; z0: number; w: number; d: number }
type Probe = { squares: Sq[]; rounds: Rd[]; towers: Tw[]; buildings: number; onSquare: string[] }
const errs: string[] = []

const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const yawTo = (c: P2, t: P2) => Math.atan2(c.x - t.x, c.z - t.z)
const unit = (a: P2, b: P2) => { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l } }
const centre = (t: Tw) => ({ x: t.x0 + t.w / 2, z: t.z0 + t.d / 2 })

try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1&tower=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  await wildsAt(p, GATE.x, GATE.z, { pin: true, yaw: yawTo(GATE, PLAZA), settle: 8000 })
  const tough = () => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
  await tough(); const toughT = setInterval(() => { void tough().catch(() => null) }, 2000)
  // hide the test keeper's god-mode Health card (and keep it hidden: React may re-render it)
  const hideHealth = () => p.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      if (el.children.length === 0 && el.textContent?.trim() === 'Health') {
        let a: HTMLElement | null = el
        while (a && a.parentElement && !/^Health\s*\d/.test((a.textContent ?? '').trim().replace(/\s+/g, ' '))) a = a.parentElement
        while (a && a.parentElement && /^Health\s*[\d,]+$/.test((a.parentElement.textContent ?? '').trim().replace(/\s+/g, ' '))) a = a.parentElement
        if (a) a.style.visibility = 'hidden'
      }
    }
  })
  const read = () => p.evaluate(() => (window as any).__marks?.() ?? null) as Promise<Probe | null>
  await waitFor(clk, async () => { const r = await read(); return !!r && r.towers.length >= 2 && r.buildings > 0 }, { gameS: 40, capRealS: 300 }).catch(() => null)
  await sleep(4000)
  let m = await read()
  if (!m) throw new Error('no __marks probe with ?tower=1 (the build is not live?)')
  console.log(`  READING squares: ${m.squares.map(s => `#${s.id}(${s.x.toFixed(0)},${s.z.toFixed(0)}) r${s.r.toFixed(0)}`).join(' ')}`)
  console.log(`  READING towers: ${m.towers.map(t => `${t.seed}@${centre(t).x.toFixed(0)},${centre(t).z.toFixed(0)} ${t.w.toFixed(0)}x${t.d.toFixed(0)}`).join(' ')}`)

  const groundAt = (x: number, z: number) => p.evaluate((x: number, z: number) => (window as any).__ather.ground?.(x, z) ?? NaN, x, z) as Promise<number>
  const shot = async (c: P2, t: P2, dy: number, pitch: number, name: string) => {
    let gy = await groundAt(c.x, c.z); if (!Number.isFinite(gy)) gy = await groundAt(t.x, t.z); if (!Number.isFinite(gy)) gy = 0
    const yaw = yawTo(c, t)
    await p.evaluate((x: number, z: number, yw: number, y: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(x, z, yw, y); g.pin?.(true) }, c.x, c.z, yaw, gy + dy)
    await p.evaluate((yw: number, pt: number) => (window as any).__ather.look?.(yw, pt), yaw, pitch); await sleep(7000)
    await hideHealth(); await sleep(400)
    await p.screenshot({ path: `${cand}/${name}`, type: 'jpeg', quality: 84 })
    console.log(`  LOOK ${cand}/${name} cam (${c.x.toFixed(0)},${gy.toFixed(1)}+${dy},${c.z.toFixed(0)}) -> (${t.x.toFixed(0)},${t.z.toFixed(0)}) pitch ${pitch.toFixed(2)}`)
  }
  // street spots: the gap between two built round blocks near the tower's square, the pair's line ~across the view to the tower
  const streets = (mm: Probe, tw: Tw, sq: Sq) => {
    const T = centre(tw)
    const near = mm.rounds.filter(r => r.buildings > 0 && Math.hypot(r.x - T.x, r.z - T.z) < sq.r + r.r + 260)
    const out: { c: P2; score: number; ids: string }[] = []
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
      const a = near[i], b = near[j], dd = Math.hypot(b.x - a.x, b.z - a.z), gap = dd - a.r - b.r
      if (gap < 3 || gap > 40) continue
      const u = unit(a, b), k = a.r + gap / 2, c = { x: a.x + u.x * k, z: a.z + u.z * k }
      const toT = unit(c, T), dT = Math.hypot(T.x - c.x, T.z - c.z)
      if (dT < sq.r + 5) continue
      const across = Math.abs(u.x * toT.x + u.z * toT.z)   // 0 = the two blocks flank the view
      out.push({ c, score: across * 2 + dT / 150 + gap / 60, ids: `${a.id}+${b.id} gap ${gap.toFixed(0)} dT ${dT.toFixed(0)}` })
    }
    return out.sort((x, y) => x.score - y.score)
  }
  const sqOf = (mm: Probe, tw: Tw) => mm.squares.reduce((b, s) => Math.hypot(s.x - centre(tw).x, s.z - centre(tw).z) < Math.hypot(b.x - centre(tw).x, b.z - centre(tw).z) ? s : b)
  const tStreet = async (mm: Probe, tw: Tw, tag: string) => {
    const sq = sqOf(mm, tw), T = centre(tw), list = streets(mm, tw, sq)
    const ring = mm.rounds.map(q => ({ q, edge: Math.hypot(q.x - T.x, q.z - T.z) - q.r - sq.r })).sort((a, b) => a.edge - b.edge).slice(0, 8)
    console.log(`  ROUNDS near ${tag} (square r${sq.r.toFixed(0)}; gap = square edge to round edge): ${ring.map(o => `#${o.q.id} gap ${o.edge.toFixed(0)}m b${o.q.buildings}`).join(' ')}`)
    console.log(`  STREETS ${tag}: ${list.slice(0, 4).map(s => s.ids).join(' | ') || 'none'}`)
    let n = 0
    for (const s of list.slice(0, 3)) {
      n++; await shot(s.c, T, 1.7, 0.12, `${tag}-street${n}.jpg`)
      const back = unit(T, s.c); await shot({ x: s.c.x + back.x * 14, z: s.c.z + back.z * 14 }, T, 3.5, 0.1, `${tag}-street${n}-back.jpg`)
    }
    // fallback / extra: just outside the nearest built round, its blocks in the foreground, the tower behind
    const r = mm.rounds.filter(q => q.buildings > 0).sort((a, b) => Math.hypot(a.x - T.x, a.z - T.z) - Math.hypot(b.x - T.x, b.z - T.z))[0]
    if (r) { const v = unit(T, r); await shot({ x: r.x + v.x * (r.r + 12), z: r.z + v.z * (r.r + 12) }, T, 1.7, 0.14, `${tag}-behind-round${r.id}.jpg`) }
    if (r) { const v = unit(T, r), dR = Math.hypot(r.x - T.x, r.z - T.z)
      for (const [k, up, nm] of [[r.r * 0.2, 35, 'over-round-a'], [r.r + 15, 40, 'over-round-b']] as [number, number, string][]) {
        const c = { x: r.x + v.x * k, z: r.z + v.z * k }, hd = dR + k
        await shot(c, T, up, -Math.atan2(up - 15, hd) , `${tag}-${nm}.jpg`) } }
    if (V2) return
    // raised oblique: beyond the built rounds' side of the square, 35-40 m up, pitched down at the tower's base
    const rs = mm.rounds.filter(q => q.buildings > 0 && Math.hypot(q.x - T.x, q.z - T.z) < sq.r + q.r + 110)
    const cen = rs.length ? { x: rs.reduce((a, q) => a + q.x, 0) / rs.length, z: rs.reduce((a, q) => a + q.z, 0) / rs.length } : { x: T.x + 1, z: T.z + 1 }
    const v = unit(T, cen)
    for (const [hd, up, nm] of [[sq.r + 45, 35, 'raised1'], [sq.r + 20, 40, 'raised2']] as [number, number, string][]) {
      await shot({ x: T.x + v.x * hd, z: T.z + v.z * hd }, T, up, -Math.atan2(up, hd) * 0.85, `${tag}-${nm}.jpg`)
    }
    // and one from a side (90 deg off the rounds' centroid) in case the centroid view is empty
    const sv = { x: -v.z, z: v.x }; await shot({ x: T.x + sv.x * (sq.r + 40), z: T.z + sv.z * (sq.r + 40) }, T, 35, -Math.atan2(35, sq.r + 40) * 0.85, `${tag}-raised-side.jpg`)
  }

  // ── the plaza tower
  const plazaT = m.towers.reduce((b, t) => Math.hypot(centre(t).x - PLAZA.x, centre(t).z - PLAZA.z) < Math.hypot(centre(b).x - PLAZA.x, centre(b).z - PLAZA.z) ? t : b)
  console.log(`  PLAZA tower ${plazaT.seed} box x ${plazaT.x0.toFixed(1)}..${(plazaT.x0 + plazaT.w).toFixed(1)} z ${plazaT.z0.toFixed(1)}..${(plazaT.z0 + plazaT.d).toFixed(1)}`)
  // (c) first, from where b-street stood: the gate, then close on the tower's left base corner
  if (V2) { await shot({ x: -372, z: -12 }, { x: -335, z: 21 }, 1.7, 0.08, 'c-5-slab-beyond.jpg'); await shot({ x: -420, z: -60 }, { x: -335, z: 21 }, 12, -0.08, 'c-6-slab-beyond-high.jpg') }
  if (!V2) await shot(GATE, centre(plazaT), 1.6, -0.05, 'c-0-gate-repeat.jpg')
  if (!V2) {
    const T = centre(plazaT), f = unit(GATE, T), left = { x: f.z, z: -f.x }
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => ({ x: plazaT.x0 + i * plazaT.w, z: plazaT.z0 + j * plazaT.d }))
    const P = corners.reduce((b, c) => ((c.x - T.x) * left.x + (c.z - T.z) * left.z) > ((b.x - T.x) * left.x + (b.z - T.z) * left.z) ? c : b)
    console.log(`  C left-base corner (${P.x.toFixed(1)},${P.z.toFixed(1)})`)
    await shot({ x: P.x - f.x * 22 + left.x * 3, z: P.z - f.z * 22 + left.z * 3 }, P, 1.7, 0.08, 'c-1-leftbase-front.jpg')
    await shot({ x: P.x - f.x * 10 + left.x * 2, z: P.z - f.z * 10 + left.z * 2 }, P, 1.7, 0.02, 'c-2-leftbase-close.jpg')
    await shot({ x: P.x + left.x * 18 - f.x * 4, z: P.z + left.z * 18 - f.z * 4 }, P, 1.7, 0.08, 'c-3-leftbase-side.jpg')
    await shot({ x: P.x - f.x * 14 + left.x * 10, z: P.z - f.z * 14 + left.z * 10 }, P, 9, -0.3, 'c-4-leftbase-above.jpg')
  }
  await tStreet(m, plazaT, 'a')
  // ── a second tower: the one nearest the (-203,-202) square; go there and let its rounds build
  const otherSq = m.squares.reduce((b, s) => Math.hypot(s.x - NORTH.x, s.z - NORTH.z) < Math.hypot(b.x - NORTH.x, b.z - NORTH.z) ? s : b)
  await wildsAt(p, otherSq.x + otherSq.r + 30, otherSq.z, { pin: true, settle: 8000 }).catch(e => console.log(`  (wildsAt north: ${String(e).slice(0, 160)})`))
  await tough()
  await waitFor(clk, async () => { const r = await read(); return !!r && r.towers.some(t => Math.hypot(centre(t).x - otherSq.x, centre(t).z - otherSq.z) < 3) && r.rounds.filter(q => q.buildings > 0 && Math.hypot(q.x - otherSq.x, q.z - otherSq.z) < otherSq.r + q.r + 110).length >= 3 }, { gameS: 40, capRealS: 300 }).catch(() => null)
  await sleep(4000)
  m = (await read())!
  const t2 = m.towers.find(t => Math.hypot(centre(t).x - otherSq.x, centre(t).z - otherSq.z) < 3) ?? m.towers.find(t => t !== plazaT && t.seed !== plazaT.seed)
  if (t2) { console.log(`  SECOND tower ${t2.seed}@${centre(t2).x.toFixed(0)},${centre(t2).z.toFixed(0)}`); await tStreet(m, t2, 'b') } else console.log('  no second tower standing')
  const zone = await p.evaluate(() => (window as any).__ather.zone())
  console.log(`  zone at the end: ${zone}; page errors ${errs.length}${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''}`)
  clearInterval(toughT); await ctx.close()
} finally { await br.close() }
console.log('DONE'); process.exit(0)
