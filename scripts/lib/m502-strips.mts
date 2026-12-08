// BETA M502 s2: how a painted-lot city sits on its paint, measured from the outside (footprints + the published paint only).
// fp = [x0, z0, x1, z1, y, storeys, doorSide?, steps?, streetSides?, wings?] (the page's __city.footprints(); streetSides e.g. 'wn' =
// the sides whose 8 m neighbour cell is a street: only those faces are measured when given; wings = [x0, z0, x1, z1][], the
// building's solid wings beside its footprint: a row's scan starts at the building's outermost face on that row); paint = (i, j) => a painted PATH cell
// on the 2 m grid. Per footprint side: scan outward 2 m cell by cell (12 m at most) along every row/column the face spans; a row
// that meets paint first gives a gap (face -> the paint cell's near edge), a row that meets another footprint first gives none.
// The side's STRIP = its smallest gap (how far the face could still grow) less the door steps' run on the door side.
// Also: footprint cells on paint, door step cells on paint (the steps' 2.4 m x run strip outside the door).
export type Fp = (number | string | null)[]
export interface StripReport { faces: number; withPaint: number; max: number; p95: number; over2: number; fpOnPaint: number; stepsOnPaint: number; worst: string[] }
const G = 2, STEP_RUN = 0.6, DOOR_W = 2.4
export function measureStrips(fps: Fp[], paint: (i: number, j: number) => boolean): StripReport {
  const occ = new Map<string, number>()
  const rectsOf = (f: Fp) => [f.slice(0, 4) as number[], ...(((f[9] as unknown) as number[][] | undefined) ?? [])]
  for (const [b, f] of fps.entries()) for (const [x0, z0, x1, z1] of rectsOf(f)) for (let i = Math.floor((x0 + 1e-6) / G); i <= Math.floor((x1 - 1e-6) / G); i++) for (let j = Math.floor((z0 + 1e-6) / G); j <= Math.floor((z1 - 1e-6) / G); j++) occ.set(`${i}_${j}`, b)
  const gaps: number[] = []; let faces = 0, fpOnPaint = 0, stepsOnPaint = 0; const worst: [number, string][] = []
  fps.forEach((f, b) => {
    const [x0, z0, x1, z1] = f as number[], door = f[6] as string | null | undefined, steps = (f[7] as number | undefined) ?? 0
    let onP = false
    for (const [x0, z0, x1, z1] of rectsOf(f)) for (let i = Math.floor((x0 + 1e-6) / G); i <= Math.floor((x1 - 1e-6) / G) && !onP; i++) for (let j = Math.floor((z0 + 1e-6) / G); j <= Math.floor((z1 - 1e-6) / G); j++) if (paint(i, j)) { onP = true; break }
    if (onP) fpOnPaint++
    if (door && steps > 0) {
      const mx = door === 'w' ? x0 : door === 'e' ? x1 : (x0 + x1) / 2, mz = door === 'n' ? z0 : door === 's' ? z1 : (z0 + z1) / 2
      const run = steps * STEP_RUN, sx0 = door === 'w' ? mx - run : door === 'e' ? mx : mx - DOOR_W / 2, sx1 = door === 'w' ? mx : door === 'e' ? mx + run : mx + DOOR_W / 2
      const sz0 = door === 'n' ? mz - run : door === 's' ? mz : mz - DOOR_W / 2, sz1 = door === 'n' ? mz : door === 's' ? mz + run : mz + DOOR_W / 2
      let hit = false
      for (let i = Math.floor((sx0 + 1e-6) / G); i <= Math.floor((sx1 - 1e-6) / G) && !hit; i++) for (let j = Math.floor((sz0 + 1e-6) / G); j <= Math.floor((sz1 - 1e-6) / G); j++) if (paint(i, j)) { hit = true; break }
      if (hit) stepsOnPaint++
    }
    const streetSides = f[8] as string | undefined
    for (const s of ['w', 'e', 'n', 's']) {
      if (streetSides !== undefined && !streetSides.includes(s)) continue
      faces++
      const horiz = s === 'w' || s === 'e', face = s === 'w' ? x0 : s === 'e' ? x1 : s === 'n' ? z0 : z1, dir = s === 'w' || s === 'n' ? -1 : 1
      const a0 = horiz ? z0 : x0, a1 = horiz ? z1 : x1
      let best = Infinity
      for (let a = Math.floor((a0 + 1e-6) / G); a <= Math.floor((a1 - 1e-6) / G); a++) {
        // this row's outermost face of the building (its footprint or a wing on the row)
        let fr = face
        for (const q of rectsOf(f)) { const b0 = horiz ? q[1] : q[0], b1 = horiz ? q[3] : q[2]; if (b0 < (a + 1) * G - 1e-6 && b1 > a * G + 1e-6) fr = dir < 0 ? Math.min(fr, horiz ? q[0] : q[1]) : Math.max(fr, horiz ? q[2] : q[3]) }
        let c = dir > 0 ? Math.floor((fr + 1e-6) / G) : Math.floor((fr - 1e-6) / G)
        for (let n = 0; n < 7; n++, c += dir) {
          const near = dir > 0 ? c * G : (c + 1) * G, d = (near - fr) * dir
          if (d > 12) break
          const [i, j] = horiz ? [c, a] : [a, c]
          const o = occ.get(`${i}_${j}`); if (o !== undefined && o !== b) break
          if (paint(i, j)) { best = Math.min(best, Math.max(0, d)); break }
        }
      }
      if (best === Infinity) continue
      const g = s === door ? Math.max(0, best - steps * STEP_RUN) : best
      gaps.push(g); worst.push([g, `${s}@${x0.toFixed(1)},${z0.toFixed(1)},${x1.toFixed(1)},${z1.toFixed(1)}=${g.toFixed(2)}`])
    }
  })
  gaps.sort((p, q) => p - q); worst.sort((p, q) => q[0] - p[0])
  return { faces, withPaint: gaps.length, max: gaps.length ? gaps[gaps.length - 1] : 0, p95: gaps.length ? gaps[Math.floor(gaps.length * 0.95)] : 0, over2: gaps.filter(g => g > 2).length, fpOnPaint, stepsOnPaint, worst: worst.slice(0, 4).map(w => w[1]) }
}
