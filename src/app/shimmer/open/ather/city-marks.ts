// ── BETA M360 s14 (Alex 12-10): HIS PAINTED CITY IS THE PLAN ───────────────────────────────────────────────────────────────────
// "The ROUND spots are normal buildings, the BIG SQUARE marks are TOWERS." Alex's Brightstead paint (World Builder Paths, ather2
// gpaint) is streets plus two kinds of filled MARK: ~90 m round spots and ~150-200 m rounded squares. s6-s13's ?tower=1 city put a
// generated maze + towers round Greg's arrival over that paint; s14 reads the marks instead:
//   · a MARK = what is left of the painted cells after an OPENING with a MARK_OPEN_R disk (a 2 m-wide stroke closed first, so the
//     spray's gaps never split a spot): every street (~20 m wide) vanishes, every filled spot stays, shape and all.
//   · SQUARE = a mark whose INSCRIBED radius (the deepest painted cell's distance to unpainted ground) is >= SQUARE_MIN_R. Measured
//     on the 12-10 paint: round spots 36-53 m (two spots touching read 43-48: still rounds), squares 71-84 m. A clean gap.
//   · ROUND = any other mark at least ROUND_MIN_D across (equal-area diameter): 80-133 m measured.
// What stands where (city-marks.test, on the real published paint): a tower centred on each square (its whole footprint on the
// mark); the graybox buildings (city.ts standCity, flush 8 m cells, 1-3 storeys) on the 8 m cells wholly inside a round spot;
// nothing else on a square (squareCells = 'tower' cells: never a lot), and the Brightstead gate moved off the squares
// (gateOffSquares). Behind ?tower=1 on the v2 map. PURE: no three, no React, no DOM.
import { GP_CELL, pathOf, type GroundPaint } from './ground-paint'
import { CITY_CELL, type CellKind, type LotGrid } from './city'

export const MARK_OPEN_R = 32        // m: the opening disk (a street is ~20 m wide, a round spot ~90 m)
export const SQUARE_MIN_R = 62       // m inscribed: rounds <= 53, squares >= 71 (12-10 paint)
export const ROUND_MIN_D = 60        // m equal-area diameter: smaller leftovers (a junction's fat corner) are no mark
export type MarkKind = 'square' | 'round'
export interface Mark { id: number; kind: MarkKind; x: number; z: number; /** inscribed radius, m */ r: number; /** equal-area diameter, m */ d: number; area: number }
export interface PaintMarks {
  /** the 2 m paint grid under the ring: corner (m), cells a side */
  x0: number; z0: number; nx: number; nz: number
  /** per 2 m cell: 0 = no mark, else the mark's id (marks[id - 1]) */
  label: Int32Array
  /** per 2 m cell: a painted path cell (after the closing) */
  painted: Uint8Array
  marks: Mark[]
}

/** squared Euclidean distance transform (Felzenszwalb-Huttenlocher), in place over rows then columns; f = 0 on the targets, INF elsewhere */
export function edt2(f: Float64Array, nx: number, nz: number) {   // M527 s2: city-place.ts's built bound reads it too
  const n = Math.max(nx, nz), g = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), zz = new Float64Array(n + 1)
  const pass = (len: number, get: (k: number) => number, set: (k: number, x: number) => void) => {
    for (let q = 0; q < len; q++) g[q] = get(q)
    let k = -1
    for (let q = 0; q < len; q++) {
      if (g[q] === Infinity) continue
      for (;;) {
        if (k < 0) { k = 0; v[0] = q; zz[0] = -Infinity; zz[1] = Infinity; break }
        const p = v[k], s = ((g[q] + q * q) - (g[p] + p * p)) / (2 * q - 2 * p)
        if (s <= zz[k]) { k--; continue }
        k++; v[k] = q; zz[k] = s; zz[k + 1] = Infinity; break
      }
    }
    if (k < 0) { for (let q = 0; q < len; q++) set(q, Infinity); return }
    k = 0
    for (let q = 0; q < len; q++) { while (zz[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + g[p] }
    for (let q = 0; q < len; q++) set(q, d[q])
  }
  for (let j = 0; j < nz; j++) pass(nx, i => f[i + j * nx], (i, x) => { f[i + j * nx] = x })
  for (let i = 0; i < nx; i++) pass(nz, j => f[i + j * nx], (j, x) => { f[i + j * nx] = x })
}

/** Alex's marks inside `ring` (the city's ring, e.g. districts BRIGHTSTEAD_CITY.ring): the opening, then each piece measured */
export function paintMarks(gp: GroundPaint, ring: { x: number; z: number; r: number }): PaintMarks {
  const C = GP_CELL
  const x0 = Math.floor((ring.x - ring.r) / C) * C, z0 = Math.floor((ring.z - ring.r) / C) * C
  const nx = Math.ceil((ring.x + ring.r - x0) / C), nz = Math.ceil((ring.z + ring.r - z0) / C), N = nx * nz
  const raw = new Uint8Array(N), pi0 = x0 / C, pj0 = z0 / C
  for (const k in gp) {
    if (!pathOf(gp[k])) continue
    const u = k.indexOf('_'), i = +k.slice(0, u) - pi0, j = +k.slice(u + 1) - pj0
    if (i >= 0 && j >= 0 && i < nx && j < nz) raw[i + j * nx] = 1
  }
  // closing with a 3 x 3 square (the spray brush leaves single-cell gaps inside a filled spot)
  const box = (src: Uint8Array, max: boolean) => {
    const a = new Uint8Array(N), b = new Uint8Array(N)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = i + j * nx, l = i > 0 ? src[k - 1] : src[k], r = i < nx - 1 ? src[k + 1] : src[k]
      a[k] = max ? (src[k] | l | r) : (src[k] & l & r)
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = i + j * nx, u = j > 0 ? a[k - nx] : a[k], dn = j < nz - 1 ? a[k + nx] : a[k]
      b[k] = max ? (a[k] | u | dn) : (a[k] & u & dn)
    }
    return b
  }
  const painted = box(box(raw, true), false)
  // distance of each painted cell to unpainted ground (cells)
  const din = new Float64Array(N)
  for (let k = 0; k < N; k++) din[k] = painted[k] ? Infinity : 0
  edt2(din, nx, nz)
  // the opening: cells within R of a cell deeper than R
  const R = MARK_OPEN_R / C, R2 = R * R, dop = new Float64Array(N)
  for (let k = 0; k < N; k++) dop[k] = din[k] > R2 ? 0 : Infinity
  edt2(dop, nx, nz)
  const label = new Int32Array(N), marks: Mark[] = []
  const comp: number[] = []
  for (let s = 0; s < N; s++) {
    if (label[s] || dop[s] > R2 || !painted[s]) continue
    comp.length = 0; comp.push(s); label[s] = -1
    for (let h = 0; h < comp.length; h++) {
      const k = comp[h], i = k % nx, j = (k - i) / nx
      for (const m of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, j > 0 ? k - nx : -1, j < nz - 1 ? k + nx : -1]) {
        if (m < 0 || label[m] || dop[m] > R2 || !painted[m]) continue
        label[m] = -1; comp.push(m)
      }
    }
    let sx = 0, sz = 0, deep = 0
    for (const k of comp) { const i = k % nx; sx += i; sz += (k - i) / nx; deep = Math.max(deep, din[k]) }
    const area = comp.length * C * C, d = Math.sqrt(area / Math.PI) * 2, r = Math.sqrt(deep) * C
    const kind: MarkKind | null = r >= SQUARE_MIN_R ? 'square' : d >= ROUND_MIN_D ? 'round' : null
    const id = kind ? marks.length + 1 : 0
    for (const k of comp) label[k] = id
    if (kind) marks.push({ id, kind, x: x0 + (sx / comp.length + 0.5) * C, z: z0 + (sz / comp.length + 0.5) * C, r, d, area })
  }
  return { x0, z0, nx, nz, label, painted, marks }
}

/** the mark under a point (null = none) */
export function markAt(pm: PaintMarks, x: number, z: number): Mark | null {
  const i = Math.floor((x - pm.x0) / GP_CELL), j = Math.floor((z - pm.z0) / GP_CELL)
  if (i < 0 || j < 0 || i >= pm.nx || j >= pm.nz) return null
  const id = pm.label[i + j * pm.nx]
  return id ? pm.marks[id - 1] : null
}
/** does a rect meet a SQUARE mark? (any 2 m cell of the rect's cover) */
export function rectOnSquare(pm: PaintMarks, x0: number, z0: number, x1: number, z1: number): boolean {
  const C = GP_CELL, i0 = Math.max(0, Math.floor((x0 - pm.x0) / C)), i1 = Math.min(pm.nx - 1, Math.ceil((x1 - pm.x0) / C) - 1)
  const j0 = Math.max(0, Math.floor((z0 - pm.z0) / C)), j1 = Math.min(pm.nz - 1, Math.ceil((z1 - pm.z0) / C) - 1)
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const id = pm.label[i + j * pm.nx]; if (id && pm.marks[id - 1].kind === 'square') return true }
  return false
}
/** is a rect wholly on ONE square mark? (every 2 m cell it covers) */
export function rectInSquare(pm: PaintMarks, m: Mark, x0: number, z0: number, x1: number, z1: number): boolean {
  const C = GP_CELL, i0 = Math.floor((x0 - pm.x0) / C), i1 = Math.ceil((x1 - pm.x0) / C) - 1
  const j0 = Math.floor((z0 - pm.z0) / C), j1 = Math.ceil((z1 - pm.z0) / C) - 1
  if (i0 < 0 || j0 < 0 || i1 >= pm.nx || j1 >= pm.nz) return false
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (pm.label[i + j * pm.nx] !== m.id) return false
  return true
}

/** The 8 m city grid over the marks (city.ts LotGrid, no paint fitting): a cell wholly inside one ROUND mark = 'lot' (a building);
 *  a cell meeting a SQUARE = 'tower' (never a lot: the square is the tower's); any other painted cell = 'street' (a door opens on
 *  it: a round spot's rim, the streets); else 'wild'. */
export function markGrid(pm: PaintMarks): LotGrid {
  const per = CITY_CELL / GP_CELL, nx = Math.floor(pm.nx / per), nz = Math.floor(pm.nz / per), N = nx * nz
  const cells: CellKind[] = new Array(N).fill('wild')
  let blocks = 0
  const seen = new Set<number>()
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let square = false, paint = false, round = -1, whole = true
    for (let b = 0; b < per; b++) for (let a = 0; a < per; a++) {
      const k = i * per + a + (j * per + b) * pm.nx, id = pm.label[k]
      if (pm.painted[k]) paint = true
      if (id && pm.marks[id - 1].kind === 'square') square = true
      if (!id || pm.marks[id - 1].kind !== 'round') whole = false
      else if (round < 0) round = id
      else if (round !== id) whole = false
    }
    const c = i + j * nx
    cells[c] = square ? 'tower' : whole && round > 0 ? 'lot' : paint ? 'street' : 'wild'
    if (cells[c] === 'lot' && !seen.has(round)) { seen.add(round); blocks++ }
  }
  return { x0: pm.x0, z0: pm.z0, nx, nz, cells, blocks }
}

/** a tower of size w x d centred on each square mark (corner x/z), nearest `from` first; seed(k) names the k-th */
export interface MarkTowerSite { seed: string; x: number; z: number; w: number; d: number; mark: number }
export function markTowerSites(pm: PaintMarks, from: { x: number; z: number }, seed: (k: number) => string, size: (seed: string) => { w: number; d: number }): MarkTowerSite[] {
  const sq = pm.marks.filter(m => m.kind === 'square').sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))
  return sq.map((m, k) => { const s = seed(k), { w, d } = size(s); return { seed: s, x: m.x - w / 2, z: m.z - d / 2, w, d, mark: m.id } })
}

// ── s15 (Alex 12-10: "FILL THE SQUARE") ─────────────────────────────────────────────────────────────────────────────────────
// s14 left each tower alone on its square: a 44-56 m tower on a ~150-170 m mark is a ~50 m bare ring, ~100 m to the nearest
// building. Keep the tower's size; fill the ring with the same graybox buildings (the lot-city builder), leaving:
//   · the TOWER cells (any 8 m cell over its footprint) = 'tower', as before;
//   · a PLAZA = every cell within SQUARE_PLAZA m of the footprint = 'street' (walkable, a door may open on it);
//   · STREETS = a cell grid locked to the tower's centre cell: every SQUARE_BLOCK-th row and column = 'street' (the four through
//     it = avenues from the plaza to the square's edge), so blocks of (SQUARE_BLOCK - 1)^2 lots;
//   · the square's RIM (an 8 m cell not wholly on the square) = 'street' (it meets the painted streets round the mark);
//   · every other cell wholly on that square = 'lot'. A square with no tower site keeps 'tower' (nothing stands on it).
export const SQUARE_PLAZA = 12     // m of open ground round the tower's footprint
export const SQUARE_BLOCK = 4      // cells: a street every 4th row / column (24 m blocks, 8 m streets)
/** the plaza rect of a site (its footprint + SQUARE_PLAZA each side) */
export const plazaRect = (s: { x: number; z: number; w: number; d: number }) => ({ x0: s.x - SQUARE_PLAZA, z0: s.z - SQUARE_PLAZA, x1: s.x + s.w + SQUARE_PLAZA, z1: s.z + s.d + SQUARE_PLAZA })
export function fillSquares(pm: PaintMarks, g: LotGrid, sites: readonly MarkTowerSite[]): LotGrid {
  const per = CITY_CELL / GP_CELL, C = CITY_CELL, cells = g.cells.slice(), bySq = new Map(sites.map(s => [s.mark, s]))
  const meets = (a: { x0: number; z0: number; x1: number; z1: number }, x0: number, z0: number) => a.x0 < x0 + C && a.x1 > x0 && a.z0 < z0 + C && a.z1 > z0
  for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) {
    const c = i + j * g.nx
    if (cells[c] !== 'tower') continue
    let sqId = 0, whole = true
    for (let b = 0; b < per; b++) for (let a = 0; a < per; a++) {
      const id = pm.label[i * per + a + (j * per + b) * pm.nx]
      if (id && pm.marks[id - 1].kind === 'square') { if (!sqId) sqId = id; else if (sqId !== id) whole = false } else whole = false
    }
    const s = bySq.get(sqId); if (!s) continue
    const x0 = g.x0 + i * C, z0 = g.z0 + j * C
    if (meets({ x0: s.x, z0: s.z, x1: s.x + s.w, z1: s.z + s.d }, x0, z0)) continue   // the tower's own cells
    if (!whole || meets(plazaRect(s), x0, z0)) { cells[c] = 'street'; continue }
    const ic = Math.floor((s.x + s.w / 2 - g.x0) / C), jc = Math.floor((s.z + s.d / 2 - g.z0) / C)
    const mod = (n: number) => ((n % SQUARE_BLOCK) + SQUARE_BLOCK) % SQUARE_BLOCK
    cells[c] = mod(i - ic) === 0 || mod(j - jc) === 0 ? 'street' : 'lot'
  }
  return { ...g, cells }
}

/** s15b: the lot city's clear circles that a filled square's PLAZA already does the job of. The act 5 tower's square IS one of the
 *  marks (sq5): its old clear circle (r = CHAMP_TOWER_SIZE round BRIGHTSTEAD_TOWER_AT) yarded every lot within 52 m of the centre,
 *  so that tower stood bare on its north face (prod 12-10: ring gaps '- - - - n - -'). A circle is dropped when its `keep` rect (the
 *  thing it reserves, + its margin) lies wholly inside some site's plaza: the plaza is street, so nothing is lost. Others stay. */
export function clearsOffPlazas<C extends { x: number; z: number; r: number }>(clear: readonly C[], sites: readonly { x: number; z: number; w: number; d: number }[], keep: (c: C) => { x0: number; z0: number; x1: number; z1: number } | null): C[] {
  const plazas = sites.map(plazaRect)
  return clear.filter(c => { const k = keep(c); return !k || !plazas.some(q => q.x0 <= k.x0 && q.z0 <= k.z0 && q.x1 >= k.x1 && q.z1 >= k.z1) })
}

/** A gate standing on a square moves off it (Alex: nothing but the tower on a square): the nearest painted street cell (in no
 *  mark) at least `margin` m clear of every square, searched outward from the gate; its way out points away from that square. */
export function gateOffSquares<G extends { x: number; z: number; ox: number; oz: number }>(pm: PaintMarks, g: G, margin = 8): G {
  const m0 = markAt(pm, g.x, g.z)
  if (!m0 || m0.kind !== 'square') return g
  const C = GP_CELL, clear = (i: number, j: number) => { const x = pm.x0 + (i + 0.5) * C, z = pm.z0 + (j + 0.5) * C; return !rectOnSquare(pm, x - margin, z - margin, x + margin, z + margin) }
  const gi = Math.floor((g.x - pm.x0) / C), gj = Math.floor((g.z - pm.z0) / C)
  for (let rr = 1; rr < 200; rr++) {
    let best: [number, number] | null = null, bd = Infinity
    for (let b = -rr; b <= rr; b++) for (let a = -rr; a <= rr; a++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== rr) continue
      const i = gi + a, j = gj + b
      if (i < 0 || j < 0 || i >= pm.nx || j >= pm.nz) continue
      const k = i + j * pm.nx
      if (!pm.painted[k] || pm.label[k] || !clear(i, j)) continue
      const dd = a * a + b * b; if (dd < bd) { bd = dd; best = [i, j] }
    }
    if (best) {
      const x = pm.x0 + (best[0] + 0.5) * C, z = pm.z0 + (best[1] + 0.5) * C, l = Math.hypot(x - m0.x, z - m0.z) || 1
      return { ...g, x, z, ox: (x - m0.x) / l, oz: (z - m0.z) / l }
    }
  }
  return g
}

/** ?tower=1 on the v2 map: the marks plan (s14). `&marks=0` = s13's maze round Greg's arrival instead */
export const marksFromUrl = (search: string) => new URLSearchParams(search).get('marks') !== '0'
/** s15: the squares filled round their towers; `&sqfill=0` = s14's bare squares */
export const sqFillFromUrl = (search: string) => new URLSearchParams(search).get('sqfill') !== '0'
