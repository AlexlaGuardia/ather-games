// npx tsx scripts/lib/hline-detect.test.mts  (M193 repro: the thin-horizontal-line detector)
import { scanLines, staticRows, transientRows } from './hline-detect.mts'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const W = 200, H = 60
// a noisy grass-like frame: per-pixel noise +-10 around 90, with a smooth vertical gradient (sky above y=20)
function frame(seed = 1) { const L = new Uint8Array(W * H); let s = seed
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { s = (s * 1103515245 + 12345) & 0x7fffffff; L[y * W + x] = (y < 20 ? 180 : 90 + y) + ((s >> 8) % 21) - 10 }
  return L }
// 1) clean frame: no line (the horizon step at y=20 is a step, not a line)
ok(scanLines(frame(), W, H).length === 0, 'clean frame has no line rows (a step is not a line)')
// 2) a dashed 1-px pale line at y=40 (12 on, 8 off = 60%)
{ const L = frame(2); for (let x = 0; x < W; x++) if (x % 20 < 12) L[40 * W + x] = 200
  const r = scanLines(L, W, H); ok(r.length === 1 && r[0].y === 40 && r[0].thick === 1 && r[0].sign === 1, `dashed 1-px line found at y=40: ${JSON.stringify(r)}`)
  ok(r[0] && r[0].cover >= 0.55 && r[0].cover <= 0.65, 'its cover is the dash share') }
// 3) a 2-px dark band at y=30..31 across 80%
{ const L = frame(3); for (let x = 0; x < W * 0.8; x++) { L[30 * W + x] = 20; L[31 * W + x] = 22 }
  const r = scanLines(L, W, H); ok(r.some(h => h.y === 30 && h.thick === 2 && h.sign === -1), `2-px dark band found: ${JSON.stringify(r)}`) }
// 4) a short line (20% of the width) stays under minCover
{ const L = frame(4); for (let x = 0; x < W * 0.2; x++) L[45 * W + x] = 220
  ok(scanLines(L, W, H).length === 0, 'a 20% stub is not a screen-wide line') }
// 5) a faint line (delta < T) is not flagged
{ const L = frame(5); for (let x = 0; x < W; x++) L[50 * W + x] = Math.min(255, L[50 * W + x] + 12)
  ok(scanLines(L, W, H).length === 0, 'a faint +12 row is under T') }
// 6) static vs transient: a line in every frame is static; a line in one frame is transient
{ const fr = Array.from({ length: 10 }, (_, i) => { const L = frame(10 + i); for (let x = 0; x < W; x++) L[10 * W + x] = 250; if (i === 5) for (let x = 0; x < W; x++) L[44 * W + x] = 250; return scanLines(L, W, H) })
  const st = staticRows(fr); ok(st.has(10) && !st.has(44), 'row 10 static, row 44 not')
  const t5 = transientRows(fr, 5, st); ok(t5.length === 1 && t5[0].y === 44, `frame 5 transient = row 44: ${JSON.stringify(t5)}`)
  ok(transientRows(fr, 4, st).length === 0, 'frame 4 has no transient row') }
// 7) a staircase (180 / 130 / 80 rows): differs from both sides by 50, but in OPPOSITE directions = not a line
{ const L = frame(7); for (let x = 0; x < W; x++) { for (let y = 25; y < 33; y++) L[y * W + x] = 180; L[33 * W + x] = 130; for (let y = 34; y < 40; y++) L[y * W + x] = 80 }
  ok(scanLines(L, W, H).length === 0, 'a staircase row is not a line') }
// 8) a line held over two frames (5, 6) is not transient in either
{ const fr = Array.from({ length: 20 }, (_, i) => { const L = frame(30 + i); if (i === 5 || i === 6) for (let x = 0; x < W; x++) L[44 * W + x] = 250; return scanLines(L, W, H) })
  const st = staticRows(fr); ok(transientRows(fr, 5, st).length === 0 && transientRows(fr, 6, st).length === 0, 'a 2-frame line is not transient') }
console.log(`hline-detect: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
