// M193 repro (12-10): find THIN HORIZONTAL LINES in a frame. Pure (the unit test drives it with synthetic frames).
// A line row = a row (1 px, or a 2 px band) whose luma differs from BOTH the row above and the row below IN THE SAME DIRECTION by
// at least T, across a large share of the width (dashed lines count: the share, not one run). A step (horizon, a panel edge)
// differs from one side only, so it is not a line. scanLines returns every row over minCover; the caller drops rows that are
// flagged in many frames (static HUD / scenery) and keeps the TRANSIENT ones (flagged here, not in the frames either side).
export interface RowHit { y: number; cover: number; run: number; thick: 1 | 2; sign: 1 | -1; meanD: number }

/** luma: w*h Uint8 (one byte per pixel). Rows 0..edge-1 and h-edge.. are skipped (window chrome / letterbox). */
export function scanLines(L: Uint8Array, w: number, h: number, o: { T?: number; minCover?: number; edge?: number } = {}): RowHit[] {
  const T = o.T ?? 24, minCover = o.minCover ?? 0.35, edge = Math.max(2, o.edge ?? 2), out: RowHit[] = []
  for (let y = edge; y < h - edge - 1; y++) {
    for (const thick of [1, 2] as const) {
      const up = (y - 1) * w, a = y * w, b = (y + thick - 1) * w, dn = (y + thick) * w
      let n = 0, run = 0, best = 0, pos = 0, sum = 0
      for (let x = 0; x < w; x++) {
        const v = thick === 1 ? L[a + x] : (L[a + x] + L[b + x]) / 2
        if (thick === 2 && Math.abs(L[a + x] - L[b + x]) > T) { run = 0; continue }   // a 2-band must be one tone
        const d1 = v - L[up + x], d2 = v - L[dn + x]
        if (d1 * d2 > 0 && Math.min(Math.abs(d1), Math.abs(d2)) >= T) { n++; run++; if (run > best) best = run; if (d1 > 0) pos++; sum += Math.min(Math.abs(d1), Math.abs(d2)) }
        else run = 0
      }
      const cover = n / w
      if (cover >= minCover) out.push({ y, cover: +cover.toFixed(3), run: best, thick, sign: pos * 2 >= n ? 1 : -1, meanD: +(sum / Math.max(1, n)).toFixed(1) })
    }
  }
  // a 2-band also reads as two 1-rows only when both rows pass alone; keep the stronger reading per y
  const byY = new Map<number, RowHit>()
  for (const r of out) { const k = byY.get(r.y); if (!k || r.cover > k.cover) byY.set(r.y, r) }
  return [...byY.values()].sort((p, q) => p.y - q.y)
}

/** rows flagged in at least `share` of the frames (±1 px): static lines (HUD rules, a fixed horizon band) */
export function staticRows(frames: RowHit[][], share = 0.2): Set<number> {
  const cnt = new Map<number, number>()
  for (const f of frames) { const ys = new Set<number>(); for (const r of f) for (const d of [-1, 0, 1]) ys.add(r.y + d); for (const y of ys) cnt.set(y, (cnt.get(y) ?? 0) + 1) }
  const s = new Set<number>(); for (const [y, n] of cnt) if (n >= Math.max(2, share * frames.length)) s.add(y)
  return s
}

/** a frame's TRANSIENT line rows: not static, and not flagged at that row (±1) in the frame before or after */
export function transientRows(frames: RowHit[][], i: number, stat: Set<number>): RowHit[] {
  const near = (f: RowHit[] | undefined, y: number) => !!f?.some(r => Math.abs(r.y - y) <= 1)
  return frames[i].filter(r => !stat.has(r.y) && !near(frames[i - 1], r.y) && !near(frames[i + 1], r.y))
}
