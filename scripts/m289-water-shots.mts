// ── BETA M289: STYLISED WATER on prod: a Glade pond, a Wilds pond and a Dash pool, at day / dusk / night, plus ?water=off (the old
// flat water) at day for the before. Owner, fresh keeper (birth gate -> born in the Glade). Glade pond = the biggest painted pond
// (glade-edits, gladePonds), Wilds pond = the water nearest w0_1 (-174,658), Dash = the builder's Play run at its swim section
// (scratch store, the real one untouched). FRAMING IS ASSERTED, not hoped for: three's devtools hook hands the page the live scene +
// the camera of the last render; every water mesh (material.userData.water, or the flat #7cc2d6 / #4aa0d0 under ?water=off) is
// projected and a 24x24 grid of screen points is tested against its triangles = the fraction of the view WATER covers (occlusion
// ignored). Each view tries standoffs / headings round the water until >= MIN_COVER of the screen is water, else the shot FAILS.
// 11-29 (world-wildspond-bug): cover() now counts a screen point only when the water there is SEEN: the segment camera -> water
// point must stay above __ather.ground (the walker's terrain) all the way, and in the Wilds the tile's SEA PLANE (a 4-vertex
// PlaneGeometry at waterY, mostly under the land) is left out, so the pond itself has to fill the view. Before this the sea plane
// under the meadow made every Wilds framing 'pass' at the first standoff (16%) while the picture was plain meadow.
//   OWNER_KEY=... npx tsx scripts/m289-water-shots.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--vw 390] [--out dir] [--hours 13,19,23] [--only glade,wilds,dash]
import puppeteer, { type Page, type HTTPRequest } from 'puppeteer-core'
import { mkdirSync, writeFileSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { parseGladeLayer, gladePonds } from '../src/app/shimmer/open/ather/glade-layer'
import { GLADE_CELL, GLADE_SIZE, GLADE_TILE_CENTER } from '../src/app/shimmer/world/glade-builder'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12')
const VW = Number(flag('--vw', '390')), out = flag('--out', '/tmp/m289-water'); mkdirSync(out, { recursive: true })
const ONLY = flag('--only', 'glade,wilds,dash').split(','), MIN_COVER = Number(flag('--min-cover', '0.12'))
const HOURS = flag('--hours', '13,19,23').split(',').map(Number)
const WILDS_PONDS: [string, number, number][] = [['w0_1', -174, 658], ['w1_-3', 1108, -3396]].filter(([n]) => flag('--ponds', 'w0_1,w1_-3').split(',').includes(n as string)) as [string, number, number][]
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const gauge = (p: Page) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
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
// the walker's forward is (-sin yaw, -cos yaw): to look from (fx, fz) at (tx, tz)
const face = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))
const rows: unknown[] = []

// the Glade pond: the biggest 4-connected group of painted cells, its middle cell
async function gladePond(): Promise<{ x: number; z: number; cells: number } | null> {
  const j = await (await fetch(`${url}/shimmer/open/glade-edits`)).json() as any
  const L = parseGladeLayer(j?.tiles ? j : j?.published ?? j?.draft ?? j)
  const cells = gladePonds(L); if (!cells.length) return null
  const key = (i: number, jj: number) => `${i},${jj}`, set = new Map(cells.map(c => [key(c.i, c.j), c])), seen = new Set<string>()
  let best: typeof cells = []
  for (const c of cells) {
    if (seen.has(key(c.i, c.j))) continue
    const grp: typeof cells = [], st = [c]; seen.add(key(c.i, c.j))
    while (st.length) { const q = st.pop()!; grp.push(q); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(q.i + di, q.j + dj), n = set.get(k); if (n && !seen.has(k)) { seen.add(k); st.push(n) } } }
    if (grp.length > best.length) best = grp
  }
  // a SHORE cell (wet, its +z neighbour dry and the next 3 dry too) of the biggest group, nearest the group's middle: stand on the
  // dry side 14 m out, facing -z across the water
  const mi = best.reduce((a, c) => a + c.i, 0) / best.length, mj = best.reduce((a, c) => a + c.j, 0) / best.length
  const shore = best.filter(c => [1, 2, 3, 4].every(d => !set.has(key(c.i, c.j + d))) && [1, 2, 3, 4, 5, 6].every(d => set.has(key(c.i, c.j - d))))
  const pick = (shore.length ? shore : best).reduce((a, c) => (Math.hypot(c.i - mi, c.j - mj) < Math.hypot(a.i - mi, a.j - mj) ? c : a))
  return { x: GLADE_TILE_CENTER.x - GLADE_SIZE / 2 + (pick.i + 0.5) * GLADE_CELL, z: GLADE_TILE_CENTER.z - GLADE_SIZE / 2 + (pick.j + 1) * GLADE_CELL, cells: best.length }
}
async function waterRows(p: Page) {
  const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(2)).catch(() => null) as any
  if (!b) return null
  const w = (b.byGeometry ?? []).filter((x: any) => /#7cc2d6|#4aa0d0/.test(x.key))
  return { calls: b.calls, tris: b.tris, water: w.map((x: any) => `${x.calls}c ${x.tris}t ${x.key}`) }
}
async function shot(p: Page, name: string, extra: Record<string, unknown>) {
  await sleep(2500)
  const g = await gauge(p), w = await waterRows(p)
  await p.screenshot({ path: `${out}/${name}.png` })
  const st = await p.evaluate(() => (window as any).__ather?.state?.()) as any
  rows.push({ name, ...extra, gauge: g, breakdown: w, at: st ? { x: +st.px.toFixed(1), z: +st.pz.toFixed(1) } : null })
  console.log(`  SHOT ${name}: at ${st?.px?.toFixed(0)},${st?.pz?.toFixed(0)} gauge ${g?.calls}c/${Math.round((g?.tris ?? 0) / 1000)}k fps ${g?.fps} | water ${w?.water?.join(' ; ') ?? '-'}`)
}

// ── the framing probe, injected before the page's own scripts (three calls __THREE_DEVTOOLS__ 'observe' for every renderer made) ──
const HOOK = `
window.__downs = 0;   // 11-29 world-pond-cull: count 'downed -> sent home' toasts (page.tsx 'down')
document.addEventListener('DOMContentLoaded', () => { let last = 0; new MutationObserver(() => { const t = Date.now(); if (t - last > 3000 && /dragged you under/i.test(document.body.innerText)) { last = t; window.__downs++; } }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
window.__name = (f) => f;
window.__THREE_DEVTOOLS__ = new EventTarget();
window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => {
  const o = e.detail;
  if (o && o.isWebGLRenderer && !o.__wp) { o.__wp = 1; const r = o.render.bind(o); o.render = (s, c) => { if (!o.getRenderTarget()) { window.__wsc = s; window.__wcam = c; } return r(s, c); }; }
});
(() => {
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let t = 0; for (let k = 0; k < 4; k++) t += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = t; } return o; };
  const isW = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m) return false; if (m.userData && m.userData.water !== undefined) return true; const h = m.color && m.color.getHexString && m.color.getHexString(); return h === '7cc2d6' || h === '4aa0d0'; };
  const isSea = (o) => window.__wNoSea && o.geometry.type === 'PlaneGeometry' && o.geometry.attributes.position.count === 4;
  const meshes = () => { const out = [], sc = window.__wsc; if (!sc) return out; sc.updateMatrixWorld(); sc.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !isW(o) || !o.geometry.attributes.position || isSea(o)) return; for (let q = o; q; q = q.parent) if (!q.visible) return; out.push(o); }); return out; };
  // the highest water surface over (x, z) (xz point-in-triangle over the water meshes), or null on dry land
  const under = (x, z) => { let top = null;
    for (const o of meshes()) { const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, e = o.matrixWorld.elements;
      const W = (i) => { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); return [e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]]; };
      for (let t = 0; t + 2 < n; t += 3) { const a = W(ix ? ix.getX(t) : t), b = W(ix ? ix.getX(t + 1) : t + 1), c = W(ix ? ix.getX(t + 2) : t + 2);
        const den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(den) < 1e-9) continue;
        const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / den, l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / den;
        if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) { const y = l1 * a[1] + l2 * b[1] + (1 - l1 - l2) * c[1]; if (top === null || y > top) top = y; } } }
    return top; };
  window.__water = {
    under,
    // the water vertex nearest (x, z) in xz, and the centroid of the water within 30 m of it
    near(x, z) {
      let best = null; const ms = meshes();
      for (const o of ms) { const p = o.geometry.attributes.position, e = o.matrixWorld.elements;
        for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), wx = e[0] * X + e[4] * Y + e[8] * Z + e[12], wy = e[1] * X + e[5] * Y + e[9] * Z + e[13], wz = e[2] * X + e[6] * Y + e[10] * Z + e[14], d = Math.hypot(wx - x, wz - z); if (!best || d < best.d) best = { d, x: wx, y: wy, z: wz, o }; } }
      if (!best) return { meshes: ms.length };
      // 11-29 (world-checks): the WHOLE mesh that holds the nearest vertex: its bbox centre + radius (a Wilds tile's pond sheet is one
      // disc; aiming at the 30 m cluster round the seed's nearest vertex aimed at its RIM)
      { const p = best.o.geometry.attributes.position, e = best.o.matrixWorld.elements; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), wx = e[0] * X + e[4] * Y + e[8] * Z + e[12], wz = e[2] * X + e[6] * Y + e[10] * Z + e[14]; x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz); }
        best.mx = (x0 + x1) / 2; best.mz = (z0 + z1) / 2; best.mr = Math.hypot(x1 - x0, z1 - z0) / 2; best.mw = Math.min(x1 - x0, z1 - z0) / 2; }
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const o of ms) { const p = o.geometry.attributes.position, e = o.matrixWorld.elements;
        for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), wx = e[0] * X + e[4] * Y + e[8] * Z + e[12], wy = e[1] * X + e[5] * Y + e[9] * Z + e[13], wz = e[2] * X + e[6] * Y + e[10] * Z + e[14]; if (Math.hypot(wx - best.x, wz - best.z) < 30) { sx += wx; sy += wy; sz += wz; n++; } } }
      const gr = window.__ather && window.__ather.ground, gc = gr ? gr(sx / n, sz / n) : NaN;
      const mg = gr ? gr(best.mx, best.mz) : NaN;
      return { meshes: ms.length, d: best.d, x: sx / n, y: sy / n, z: sz / n, n, ground: gc, mx: best.mx, mz: best.mz, mr: best.mr, mw: best.mw, mground: mg, mverts: best.o.geometry.attributes.position.count };
    },
    // fraction of a G x G screen grid that lies inside a projected water triangle (all three corners in front of the camera)
    cover(G = 24) {
      const cam = window.__wcam, ms = meshes(); if (!cam || !ms.length) return { cover: 0, meshes: ms.length };
      cam.updateMatrixWorld(); const VP = mul(cam.projectionMatrix.elements, cam.matrixWorldInverse.elements), hit = new Uint8Array(G * G);
      const ce = cam.matrixWorld.elements, cx = ce[12], cy = ce[13], cz = ce[14], gr = window.__ather && window.__ather.ground;
      let hidden = 0;
      // a camera UNDER the surface sees the sheet's back face, which is culled: nothing of the water shows (11-29: the w0_1 shots
      // stood the keeper inside the pond and the picture was the grassy bowl floor)
      const wt = under(cx, cz); if (wt !== null && cy < wt + 0.05) return { cover: 0, meshes: ms.length, hidden: 0, below: true };
      // the water point is SEEN when the segment from the camera to it never dips under the terrain (sampled every ~0.5 m)
      const seen = (x, y, z) => { if (!gr) return true; const L = Math.hypot(x - cx, y - cy, z - cz), N = Math.max(8, Math.min(200, Math.ceil(L / 0.5)));
        for (let s = 1; s < N; s++) { const t = s / N; if (t * L > L - 0.3) break; const g = gr(cx + (x - cx) * t, cz + (z - cz) * t); if (Number.isFinite(g) && g > cy + (y - cy) * t + 0.02) return false; } return true; };
      for (const o of ms) { const M = mul(VP, o.matrixWorld.elements), p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, pr = [];
        const E = o.matrixWorld.elements;
        const P = (i) => { if (pr[i] !== undefined) return pr[i]; const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), w = M[3] * X + M[7] * Y + M[11] * Z + M[15]; return (pr[i] = w <= 0.01 ? null : [(M[0] * X + M[4] * Y + M[8] * Z + M[12]) / w, (M[1] * X + M[5] * Y + M[9] * Z + M[13]) / w, E[0] * X + E[4] * Y + E[8] * Z + E[12], E[1] * X + E[5] * Y + E[9] * Z + E[13], E[2] * X + E[6] * Y + E[10] * Z + E[14]]); };
        for (let t = 0; t + 2 < n; t += 3) { const a = P(ix ? ix.getX(t) : t), b = P(ix ? ix.getX(t + 1) : t + 1), c = P(ix ? ix.getX(t + 2) : t + 2); if (!a || !b || !c) continue;
          const x0 = Math.min(a[0], b[0], c[0]), x1 = Math.max(a[0], b[0], c[0]), y0 = Math.min(a[1], b[1], c[1]), y1 = Math.max(a[1], b[1], c[1]); if (x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) continue;
          const gi0 = Math.max(0, Math.floor((x0 + 1) / 2 * G)), gi1 = Math.min(G - 1, Math.floor((x1 + 1) / 2 * G)), gj0 = Math.max(0, Math.floor((y0 + 1) / 2 * G)), gj1 = Math.min(G - 1, Math.floor((y1 + 1) / 2 * G));
          const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(den) < 1e-12) continue;
          for (let gj = gj0; gj <= gj1; gj++) for (let gi = gi0; gi <= gi1; gi++) { if (hit[gj * G + gi]) continue; const px = (gi + 0.5) / G * 2 - 1, py = (gj + 0.5) / G * 2 - 1,
            l1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / den, l2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / den; if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) { const l3 = 1 - l1 - l2;
            if (seen(l1 * a[2] + l2 * b[2] + l3 * c[2], l1 * a[3] + l2 * b[3] + l3 * c[3], l1 * a[4] + l2 * b[4] + l3 * c[4])) hit[gj * G + gi] = 1; else hidden++; } } } }
      let k = 0; for (let i = 0; i < hit.length; i++) k += hit[i]; return { cover: k / hit.length, meshes: ms.length, hidden };
    },
  };
})();`
// 11-29 (world-checks): the walker's IDLE CAM (shared/idle-mode.ts) starts drifting the view after IDLE_AFTER (25 s) with no input,
// and on the next input it hands back the view it STORED when idling began, so a look() set while idle is lost. A synthetic window
// 'touchmove' counts as input (installIdleInput) and nothing else in the game listens for it on window: nudge, let two frames run
// (the restore lands), and only THEN set the look; every placement is well under 25 s from its nudge.
const nudge = (p: Page) => p.evaluate(() => new Promise<void>(r => { window.dispatchEvent(new Event('touchmove')); requestAnimationFrame(() => requestAnimationFrame(() => r())) }))
const coverOf = (p: Page) => p.evaluate(() => (window as any).__water?.cover?.() ?? { cover: 0, meshes: 0 }) as Promise<{ cover: number; meshes: number }>

// try standoffs / headings round the water until it fills >= MIN_COVER of the screen; place(x, z, yaw, pitch) puts the keeper there
async function frame(p: Page, name: string, seed: { x: number; z: number }, place: (x: number, z: number, yaw: number, pitch: number, lift?: number) => Promise<void>, settle: number, lifts: number[] = [0], whole = false) {
  const t = await p.evaluate((x, z) => (window as any).__water?.near?.(x, z), seed.x, seed.z) as any
  // 11-29 (world-checks): whole = aim at the centre of the whole water mesh and stand just past its rim (the Wilds pond sheet)
  if (whole && t?.n && Number.isFinite(t.mx)) { console.log(`  ${name}: whole pond mesh ${t.mverts} verts, centre ${t.mx.toFixed(0)},${t.mz.toFixed(0)}, half-size ${t.mw.toFixed(0)}..${t.mr.toFixed(0)} m, ground at centre ${Number(t.mground).toFixed(2)}`); t.x = t.mx; t.z = t.mz; t.ground = t.mground }
  if (!t?.n || t.d > 150) { ok(false, `${name}: water found near ${seed.x.toFixed(0)},${seed.z.toFixed(0)} (${t?.meshes ?? 0} water meshes, nearest ${t?.d?.toFixed?.(0) ?? '-'} m; max 150)`); return null }   // 11-29: not some other zone's water km away
  console.log(`  ${name}: water centre ${t.x.toFixed(0)},${t.y.toFixed(1)},${t.z.toFixed(0)} (${t.n} verts, nearest ${t.d.toFixed(0)} m from the seed), ground there ${Number(t.ground).toFixed(2)}`)
  ok(!(t.ground > t.y), `${name}: the water at its centre stands above the ground (water ${t.y.toFixed(2)}, ground ${Number(t.ground).toFixed(2)})`)
  let best: { cover: number; vx: number; vz: number; yaw: number; pitch: number; lift: number } | null = null
  const dirs = [0, 1, 2, 3, 4, 5, 6, 7].map(i => i * Math.PI / 4)
  // lifts (Wilds only): 0 = the keeper's own eye; > 0 = the eye that many metres over the ground (pinned, a raised vantage). 11-29: the
  // w0_1 pond lies in a bowl at about the shore's eye height, so from a standing eye it is a sliver; the raised pass is tried after.
  for (const lift of lifts) for (const strict of lift ? [true] : [true, false]) for (const stand of whole ? (lift ? [6, 14].map(d => t.mw + d) : [4, 9, 16].map(d => t.mw + d)) : lift ? [24, 34] : [16, 26, 38]) for (const pitch of whole ? (lift ? [-0.45, -0.7] : [-0.15, -0.3]) : lift ? [-0.6] : [-0.35, -0.55]) for (const a of dirs) {
    const vx = t.x + Math.cos(a) * stand, vz = t.z + Math.sin(a) * stand
    const gy = await p.evaluate((x, z) => (window as any).__ather?.ground?.(x, z), vx, vz) as number
    if (strict && Number.isFinite(gy) && gy < t.y + 0.2) continue   // first pass: dry ground only; second: anywhere
    if (await p.evaluate((x, z) => (window as any).__water?.under?.(x, z) ?? null, vx, vz) !== null) continue   // never stand IN the water
    await place(vx, vz, face(vx, vz, t.x, t.z), pitch, lift); await sleep(settle)
    const c = await coverOf(p)
    const held = await p.evaluate(() => { const c = (window as any).__wcam; return c ? c.rotation.x : null }) as number | null
    if (held !== null && Math.abs(held - pitch) > 0.02) console.log(`  (look did not hold: pitch ${held.toFixed(2)} vs set ${pitch})`)
    if (!best || c.cover > best.cover) best = { cover: c.cover, vx, vz, yaw: face(vx, vz, t.x, t.z), pitch, lift }
    if (c.cover >= MIN_COVER) { const b = best; return { ...b, cover: c.cover, tgt: t, redo: () => place(b.vx, b.vz, b.yaw, b.pitch, b.lift) } }
  }
  if (best) { await place(best.vx, best.vz, best.yaw, best.pitch, best.lift); await sleep(settle) }   // 11-29: shoot from the BEST try, not the last
  return best ? { ...best, tgt: t, redo: () => place(best!.vx, best!.vz, best!.yaw, best!.pitch, best!.lift) } : null
}

try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const pond = ONLY.includes('glade') ? await gladePond() : null
  if (ONLY.includes('glade')) ok(!!pond, `the Glade has a painted pond (${pond?.cells} cells at ${pond?.x.toFixed(0)},${pond?.z.toFixed(0)})`)
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && /shader|WebGLProgram|GLSL|ERROR: 0:/i.test(t)) errs.push('SHADER ' + t.slice(0, 300)) })
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument(HOOK)
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 120000), 'fresh profile: the birth gate')
  await tapText(p, /^BE BORN/)
  ok(await until(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 60000), 'the creator')
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  await sleep(1500); await dismissStartCard(p, 30000).catch(() => false)
  ok(await until(async () => (await A('zone')) === 'glade', 90000), 'born in the Glade')
  const runs: [string, number][] = [['off', 13], ...HOURS.map(h => ['high', h] as [string, number])]
  const qsOf = (q: string, hour: number) => `hour=${hour}${q === 'off' ? '&water=off' : ''}`, tagOf = (q: string, hour: number) => (q === 'off' ? 'off' : 'h' + String(hour).padStart(2, '0'))
  const finish = async (name: string, f: Awaited<ReturnType<typeof frame>>, zone: string, hour: number, q: string) => {
    if (!f) { ok(false, `${name}: framed`); return }
    await sleep(1500)
    let cv = await coverOf(p), zNow = await A('zone')
    if (zNow !== zone) {   // 11-29 (world-checks): sent home between the framing and the shot: place() goes back, then the same view again
      console.log(`  (${name}: zone ${zNow} at the shot, re-placing once)`); await f.redo(); await sleep(1500); cv = await coverOf(p); zNow = await A('zone') }
    ok(zNow === zone, `${name}: still in the ${zone} at the shot (zone ${zNow})`)   // 11-29 world-pond-cull: a downed keeper is sent home (the Glade) and its pond sheet passed for the Wilds pond
    ok(cv.cover >= MIN_COVER, `${name}: water SEEN in frame (${(cv.cover * 100).toFixed(0)}% of the screen, ${cv.hidden ?? 0} samples behind terrain, ${cv.meshes} water meshes; min ${(MIN_COVER * 100).toFixed(0)}%)`)
    await shot(p, name, { zone, hour, q, cover: +cv.cover.toFixed(3), standoff: +Math.hypot(f.vx - f.tgt.x, f.vz - f.tgt.z).toFixed(0), pitch: f.pitch, lift: f.lift })
    console.log(`  (${name}: standoff ${Math.hypot(f.vx - f.tgt.x, f.vz - f.tgt.z).toFixed(0)} m, eye lift ${f.lift} m)`)
  }
  if (ONLY.includes('glade') && pond) for (const [q, hour] of runs) {
    const tag = tagOf(q, hour)
    // the Glade (all hours first: a reload keeps the keeper's zone, so the Wilds come after)
    await p.goto(`${url}/shimmer/open/ather?${qsOf(q, hour)}`, { waitUntil: 'load', timeout: 240000 })
    await sleep(3000); await dismissStartCard(p, 30000).catch(() => false)
    ok(await until(async () => (await A('zone')) === 'glade', 90000), `${tag}: in the Glade`)
    await p.keyboard.press('Backquote'); await sleep(30000)   // the Glade keeps loading after arrival
    // first stand by the pond so its chunk is built, then find its water
    await A('pin', false); await A('gladeAt', pond.x, pond.z + 14, face(pond.x, pond.z + 14, pond.x, pond.z)); await sleep(5000); await p.keyboard.press('Shift'); await sleep(400)
    const place = async (x: number, z: number, yaw: number, pitch: number) => { await A('pin', false); await A('gladeAt', x, z, yaw); await sleep(1500); await A('pin', true); await nudge(p); await A('look', yaw, pitch) }
    await finish(`glade-pond-${tag}-${VW}`, await frame(p, `glade ${tag}`, pond, place, 1800), 'glade', hour, q)
    await A('pin', false)
  }
  // 11-29 (world-pond-cull): the framing loop keeps a fresh keeper pinned in the Wilds for minutes; the Hollows down her and the
  // game sends her HOME (page.tsx 'down' -> goHome = the Glade). Every later 'Wilds' frame was then the Glade's pond sheet
  // (BufferGeometry/2242v = gladePonds' sheet, measured) and the w0_1 pond was 'absent'. So: back to the Wilds whenever she is not there.
  const toWilds = async (q: string, hour: number) => {
    await p.goto(`${url}/shimmer/open/ather?${qsOf(q, hour)}&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    const there = await until(async () => (await A('zone')) === 'wilds', 240000)
    await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
    await p.keyboard.press('Backquote'); await sleep(6000)
    return there
  }
  let homeTrips = 0
  if (ONLY.includes('wilds')) for (const [q, hour] of runs) {
    const tag = tagOf(q, hour)
    ok(await toWilds(q, hour), `${tag}: in the Wilds`)
    // each Wilds pond (w0_1 at -174,658; w1_-3 at 1108,-3396): go there, let its tile build, then aim at the water the scene holds
    for (const [pn, sx, sz] of WILDS_PONDS) {
      if ((await A('zone')) !== 'wilds') { homeTrips++; console.log(`  (keeper sent home before ${pn}: back to the Wilds, trip ${homeTrips})`); await toWilds(q, hour) }
      await wildsAt(p, sx, sz + 42, { yaw: 0, tol: 8 })   // the game's travel streams the pond's tile (a bare far tp fell home to the Glade)
      await p.evaluate((X, Z) => (window as any).__ather.tp(X, Z + 42, 0), sx, sz); await p.keyboard.press('ShiftLeft'); await sleep(300)
      await p.evaluate(() => { (window as any).__wNoSea = true })
      await until(async () => ((await p.evaluate((X, Z) => (window as any).__water?.near?.(X, Z), sx, sz) as any)?.d ?? 1e9) < 60, 90000)   // its tile streamed in
      const place = async (x: number, z: number, yaw: number, pitch: number, lift = 0) => {
        if ((await A('zone')) !== 'wilds') { homeTrips++; console.log(`  (keeper sent home, zone ${await A('zone')}, downed toasts so far ${await p.evaluate(() => (window as any).__downs)}: back to the Wilds, trip ${homeTrips})`); await toWilds(q, hour); await p.evaluate(() => { (window as any).__wNoSea = true }) }
        await p.evaluate((X, Z, Y) => { const g = (window as any).__ather; g.pin?.(false); g.tp(X, Z, Y) }, x, z, yaw); await sleep(7000); await p.evaluate((X, Z, Y, L) => { const g = (window as any).__ather; g.tp(X, Z, Y, L ? g.ground(X, Z) + L : undefined); g.pin?.(true) }, x, z, yaw, lift); await nudge(p); await A('look', yaw, pitch) }
      await p.evaluate(() => { (window as any).__wNoSea = true })   // the pond itself must fill the view, not the tile's sea plane
      await finish(`wilds-pond-${pn}-${tag}-${VW}`, await frame(p, `wilds ${pn} ${tag}`, { x: sx, z: sz }, place, 1500, [0, 8], true), 'wilds', hour, q)
    }
    await A('pin', false)
  }
  writeFileSync(`${out}/m289-water-${VW}.json`, JSON.stringify(rows, null, 1))
  await ctx.close()

  // ── the Dash pool: the builder's Play run on a SCRATCH copy of the Dash draft (the real store is only read), shot while she swims ──
  if (ONLY.includes('dash')) {
    // the real Dash draft, READ from the store (the page's own fetch; nothing is written back)
    const rp = await br.createBrowserContext(), rpg = await rp.newPage()
    await rpg.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    const seed = await rpg.evaluate(async () => { const r = await fetch('/shimmer/save-builder?map=dash', { cache: 'no-store', headers: { 'x-m247-real': '1' } }); const j = await r.json(); return j.draft ?? j.live }) as any
    await rp.close()
    ok(!!seed?.course, `read the Dash draft (${Object.keys(seed?.tiles ?? {}).length} tiles, ${seed?.course?.marks?.length ?? 0} marks)`)
    const layer = { v: 1, tiles: seed.tiles ?? {}, water: seed.water ?? {}, falls: seed.falls ?? {}, props: seed.props ?? [], course: seed.course }
    const S = { draft: layer, draftAt: Date.now(), live: layer, index: { map: 'dash', live: 1, versions: [{ v: 1, at: new Date().toISOString(), note: 'scratch', size: {} }] } }
    for (const [q, tag] of [['', 'h13'], ['&water=off', 'off']] as [string, string][]) {
      const dctx = await br.createBrowserContext(), o = await dctx.newPage()
      o.on('pageerror', e => errs.push(String(e).slice(0, 200)))
      o.on('console', m => { const t = m.text(); if (m.type() === 'error' && /shader|WebGLProgram|GLSL|ERROR: 0:/i.test(t)) errs.push('SHADER ' + t.slice(0, 300)) })
      await o.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
      await o.evaluateOnNewDocument(HOOK)
      await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
      await o.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
      await o.setRequestInterception(true)
      o.on('request', (r: HTTPRequest) => {
        if (r.url().includes('/shimmer/save-builder') && !r.headers()['x-m247-real']) { r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ map: 'dash', draft: S.draft, draftAt: S.draftAt, live: S.live, index: S.index, state: 'matches live', ok: true }) }); return }
        r.continue()
      })
      await o.goto(`${url}/shimmer/dev?mode=terrain&map=dash${q}`, { waitUntil: 'load', timeout: 240000 })
      await o.waitForFunction('window.__terrain?.ready === true && window.__terrain.map === "dash"', { timeout: 120000, polling: 300 })
      await sleep(1500)
      await o.click('[data-testid="dash-play"]'); await sleep(500)
      let best = 0, took = false
      for (let k = 0; k < 90 && !took; k++) {
        await sleep(700)
        const st = await o.evaluate(() => { const P = (window as any).__dashPlay; return { on: P?.playing?.(), kind: P?.pose?.()?.kind } }) as any
        if (!st.on && k > 3) break
        if (st.kind !== 'swim') continue
        const c = await coverOf(o); best = Math.max(best, c.cover)
        if (c.cover >= MIN_COVER) {
          await sleep(500); const c2 = await coverOf(o)
          await o.screenshot({ path: `${out}/dash-pool-${tag}-${VW}.png` }); took = true
          const g = await gauge(o); rows.push({ name: `dash-pool-${tag}-${VW}`, zone: 'dash', q: tag, cover: +c2.cover.toFixed(3), gauge: g })
          console.log(`  SHOT dash-pool-${tag}-${VW}: water ${(c2.cover * 100).toFixed(0)}% of the screen`)
        }
      }
      ok(took, `dash ${tag}: a swim moment with water >= ${(MIN_COVER * 100).toFixed(0)}% of the view (best seen ${(best * 100).toFixed(0)}%)`)
      await dctx.close()
    }
    writeFileSync(`${out}/m289-water-${VW}.json`, JSON.stringify(rows, null, 1))
  }
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m289-water-shots: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
