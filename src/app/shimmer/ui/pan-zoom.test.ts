// BETA M100: the map's pan + zoom view math. Run: npx tsx src/app/shimmer/ui/pan-zoom.test.ts
import { HOME, MAX_K, clampView, zoomAt, panBy, wheelFactor, toView, fromView, isHome, glideZoom, glideTo, centreOn, flingVelocity, coastStep, DBL_MIN_K, COAST_MIN_FLING, type View } from './pan-zoom'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e
const W = 400, H = 300

// zoom keeps the content under the pointer under the pointer
{
  const p: [number, number] = [120, 80], before = fromView(HOME, ...p)
  const v = zoomAt(HOME, 2, ...p, W, H), after = fromView(v, ...p)
  ok(near(v.k, 2), 'zoom: x2 did not double the scale')
  ok(near(before[0], after[0]) && near(before[1], after[1]), `zoom: the point under the cursor moved (${before} -> ${after})`)
  // and a second zoom elsewhere, inside the clamp, keeps that point too
  const q: [number, number] = [300, 200], b2 = fromView(v, ...q), v2 = zoomAt(v, 1.5, ...q, W, H), a2 = fromView(v2, ...q)
  ok(near(b2[0], a2[0]) && near(b2[1], a2[1]), 'zoom: a second zoom about another point drifted')
  ok(near(toView(v2, ...a2)[0], q[0]), 'toView / fromView are not inverses')
}
// clamps: never below the whole map, never past MAX_K, never a gap at an edge
ok(isHome(zoomAt(HOME, 0.5, 200, 150, W, H)), 'clamp: zooming out of the whole map moved it')
ok(zoomAt({ k: 5, x: -100, y: -100 }, 10, 0, 0, W, H).k === MAX_K, 'clamp: zoom passed MAX_K')
{
  const v = { k: 2, x: 0, y: 0 }
  const l = panBy(v, 500, 500, W, H)
  ok(l.x === 0 && l.y === 0, 'clamp: dragged past the top-left edge')
  const r = panBy(v, -5000, -5000, W, H)
  ok(r.x === W - W * 2 && r.y === H - H * 2, `clamp: dragged past the bottom-right edge (${r.x},${r.y})`)
  ok(panBy(HOME, 50, -50, W, H).x === 0, 'clamp: at k=1 a drag moved the map')
  const m = panBy(v, -30, -20, W, H)
  ok(m.x === -30 && m.y === -20, 'pan: an in-bounds drag did not move by the drag')
}
// zooming back out to k=1 from a corner lands exactly home (the clamp pulls the translate in)
{
  let v = zoomAt(HOME, 4, 390, 290, W, H)
  v = zoomAt(v, 0.1, 10, 10, W, H)
  ok(isHome(v), `clamp: zoomed fully out off-centre and the map did not come home (${JSON.stringify(v)})`)
}
// the wheel: down zooms out, up zooms in, line mode is scaled to px
ok(wheelFactor(100) < 1 && wheelFactor(-100) > 1, 'wheel: direction is backwards')
ok(near(wheelFactor(3, 1), wheelFactor(99)), 'wheel: line-mode deltas not scaled')

// ── M397: the glide ────────────────────────────────────────────────────────────────────────────────────────
{
  // an eased zoom holds the content point under the cursor EVERY frame, and lands exactly on the target
  let v: View = HOME; const px = 300, py = 200, [cx, cy] = fromView(v, px, py), tk = 2.4
  let held = true
  for (let i = 0; i < 60; i++) { v = glideZoom(v.k, tk, 1 / 60, px, py, cx, cy, W, H); const [ax, ay] = fromView(v, px, py); if (!near(ax, cx, 1e-6) || !near(ay, cy, 1e-6)) held = false }
  ok(held, 'glide: the point under the cursor drifted mid-glide')
  ok(v.k === tk, `glide: did not land on the target zoom in 1 s (${v.k})`)
  const one = glideZoom(1, tk, 1 / 60, px, py, cx, cy, W, H)
  ok(one.k > 1 && one.k < tk, `glide: the first frame jumped instead of easing (${one.k})`)
}
{
  // centreOn: the content point ends at the box centre, zoomed in to DBL_MIN_K from a whole map
  const c = centreOn(HOME, 260, 180, W, H), [ax, ay] = fromView(c, W / 2, H / 2)
  ok(c.k === DBL_MIN_K && near(ax, 260) && near(ay, 180), `centre: (260,180) not at the centre (${ax},${ay} k=${c.k})`)
  ok(centreOn({ k: 4, x: -900, y: -600 }, 400, 300, W, H).k === 4, 'centre: a deeper zoom was pulled back to DBL_MIN_K')
  let v: View = HOME; for (let i = 0; i < 60; i++) v = glideTo(v, c, 1 / 60)
  ok(JSON.stringify(v) === JSON.stringify(c), 'centre: glideTo did not land exactly')
}
{
  // fling: a slow careful drag throws nothing, a fast one coasts, a rest before release throws nothing
  const slow: [number, number, number][] = [[0, 0, 0], [16, 4, 0], [32, 8, 0], [48, 12, 0]]
  ok(flingVelocity(slow, 50)[0] === 0, 'fling: a 250 px/s drag coasted')
  const fast: [number, number, number][] = [[0, 0, 0], [16, 20, 0], [32, 40, 0], [48, 60, 0]]
  ok(flingVelocity(fast, 50)[0] > COAST_MIN_FLING, 'fling: a 1250 px/s drag did not coast')
  ok(flingVelocity(fast, 200)[0] === 0, 'fling: a pointer that rested 150 ms still threw')
  let v: View = { k: 3, x: -800, y: -600 }, vx = 1200, vy = 0, n = 0
  for (; n < 200 && (vx || vy); n++) [v, vx, vy] = coastStep(v, vx, vy, 1 / 60, W, H)
  ok(n < 60 && v.x > -800 && v.x < -800 + 400, `coast: light inertia should stop within a second and drift under 400 px (${n} frames, x ${v.x})`)
  const [e, ex] = coastStep({ k: 2, x: 0, y: -10 }, 900, 0, 1 / 60, W, H)
  ok(e.x === 0 && ex === 0, 'coast: kept pushing into the edge')
}
console.log(`pan-zoom: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  ✗ ' + f)
if (fails.length) process.exit(1)
