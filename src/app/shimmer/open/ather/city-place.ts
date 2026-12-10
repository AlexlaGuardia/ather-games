// ── THE CITY PLACE TOAST (BETA M527, Alex 12-10: "yes, give cities their own toast") ─────────────────────────────────────
// Walking into a city of the city system (districts.ts CITIES: Brightstead) says the city's own name on the message line, the
// way a network settlement says its own; walking out says the zone again ('Spirit Meadows · infected ground').
// Name only (Magii #25062: city names are settled canon, CANON_GAPS "Zone city names", glossary.md > Brightstead).
// s2 (hub 12-10): the bound is the city's BUILT area, not its ring (the ring edge is ~800 m out from the plaza's streets on one
// side, so s1 said 'Brightstead' in an open field): Alex's published paint inside the ring (his streets, round spots and square
// marks, the same paint city-marks.ts reads) padded CITY_BUILT_PAD m. A city with no paint in its ring keeps the ring.
// HYSTERESIS: in at the bound, out only CITY_PLACE_OUT metres past it, so a keeper standing on the edge is not told twice.
// s2 also: the ground toast ('Cleared ground' / 'Infected ground') flip-flopped on every step along a district border:
// groundToastStep says a new ground only GROUND_TOAST_GAP m from where the last one was said.
// ★ PURE. No three, no react.
import type { City } from './districts'
import { GP_CELL, pathOf, type GroundPaint } from './ground-paint'
import { edt2 } from './city-marks'

/** the city's settled name, by city id. A city the system knows but this table does not = no toast (and city-place.test fails). */
export const CITY_NAMES: Readonly<Record<string, string>> = { brightstead: 'Brightstead' }
/** m past the bound before the keeper has LEFT (in = inside the bound itself) */
export const CITY_PLACE_OUT = 30
/** m: the built area = painted ground + this much round it (a street's verge, a building's yard) */
export const CITY_BUILT_PAD = 25
/** m: the built field's cell (paint is 2 m; 4 m is plenty for a 25 m pad and a quarter of the work) */
export const CITY_BUILT_CELL = 4

export const cityName = (id: string): string | null => CITY_NAMES[id] ?? null

/** distance (m, capped at 255) from each CITY_BUILT_CELL cell inside the ring to the nearest painted cell; 255 = far / outside */
export interface BuiltField { x0: number; z0: number; nx: number; nz: number; d: Uint8Array; painted: number }
export function cityBuiltField(gp: GroundPaint, ring: { x: number; z: number; r: number }): BuiltField {
  const C = CITY_BUILT_CELL, M = ring.r + CITY_BUILT_PAD + CITY_PLACE_OUT + C   // the field reaches past the ring by pad + margin
  const x0 = Math.floor((ring.x - M) / C) * C, z0 = Math.floor((ring.z - M) / C) * C
  const nx = Math.ceil((ring.x + M - x0) / C), nz = Math.ceil((ring.z + M - z0) / C), N = nx * nz
  const f = new Float64Array(N).fill(Infinity)
  let painted = 0
  for (const k in gp) {
    if (!pathOf(gp[k])) continue
    const u = k.indexOf('_'), x = (+k.slice(0, u) + 0.5) * GP_CELL, z = (+k.slice(u + 1) + 0.5) * GP_CELL
    if (Math.hypot(x - ring.x, z - ring.z) > ring.r) continue   // that city's paint only: a Wilds path past its ring is not the city
    const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C)
    if (i < 0 || j < 0 || i >= nx || j >= nz) continue
    if (f[i + j * nx] !== 0) { f[i + j * nx] = 0; painted++ }
  }
  const d = new Uint8Array(N).fill(255)
  if (painted) {
    edt2(f, nx, nz)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * C, z = z0 + (j + 0.5) * C
      if (Math.hypot(x - ring.x, z - ring.z) > ring.r + CITY_BUILT_PAD + CITY_PLACE_OUT) continue
      d[i + j * nx] = Math.min(255, Math.round(Math.sqrt(f[i + j * nx]) * C))
    }
  }
  return { x0, z0, nx, nz, d, painted }
}
/** every city's built field, by id (computed once per paint layer) */
export const cityBuiltFields = (cities: readonly City[], gp: GroundPaint): Record<string, BuiltField> =>
  Object.fromEntries(cities.map(c => [c.id, cityBuiltField(gp, c.ring)]))
/** m from (x, z) to the city's painted ground (255 = far or off the field) */
export function builtDist(f: BuiltField, x: number, z: number): number {
  const i = Math.floor((x - f.x0) / CITY_BUILT_CELL), j = Math.floor((z - f.z0) / CITY_BUILT_CELL)
  return i < 0 || j < 0 || i >= f.nx || j >= f.nz ? 255 : f.d[i + j * f.nx]
}

/** how far (m) the keeper is past a city's bound (<= 0 = inside it): its built area when it has paint, else its ring */
function pastBound(c: City, x: number, z: number, built?: Readonly<Record<string, BuiltField>>): number {
  const f = built?.[c.id]
  return f && f.painted ? builtDist(f, x, z) - CITY_BUILT_PAD : Math.hypot(x - c.ring.x, z - c.ring.z) - c.ring.r
}

/** The city the keeper is in now, given the one they were in (`prev`, an id or null): keep `prev` until CITY_PLACE_OUT past its
 *  bound, else the first named city whose bound holds the point. `built` = cityBuiltFields (absent = the rings). */
export function cityPlaceAt(cities: readonly City[], x: number, z: number, prev: string | null, built?: Readonly<Record<string, BuiltField>>): string | null {
  const was = prev ? cities.find(c => c.id === prev) : undefined
  if (was && cityName(was.id) && pastBound(was, x, z, built) <= CITY_PLACE_OUT) return was.id
  const c = cities.find(q => cityName(q.id) && pastBound(q, x, z, built) <= 0)
  return c ? c.id : null
}

/** One step of the toast: the city now, and the line to say (null = say nothing). Entering a city says its name; leaving one
 *  says `zoneLine` (the zone + ground words the HUD already shows there); crossing straight from one city to another says the new name. */
export function cityPlaceStep(cities: readonly City[], x: number, z: number, prev: string | null, zoneLine: string, built?: Readonly<Record<string, BuiltField>>): { city: string | null; say: string | null } {
  const city = cityPlaceAt(cities, x, z, prev, built)
  if (city === prev) return { city, say: null }
  return { city, say: city ? cityName(city) : zoneLine || null }
}

// ── the ground toast's hysteresis ──
/** m from where the last ground line was said before a different ground may be said */
export const GROUND_TOAST_GAP = 30
export interface GroundToast { said: string | null; x: number; z: number }
/** One step of the ground toast: `kind` = the ground the HUD reads now ('Cleared ground' / 'Infected ground', null = none shown:
 *  no change). The first ground is taken silently (the zone line already says it); a different ground is said once the keeper is
 *  GROUND_TOAST_GAP m from where the last one was said, so pacing a district border says it once, and a real crossing says it at once. */
export function groundToastStep(st: GroundToast, kind: string | null, x: number, z: number): { st: GroundToast; say: string | null } {
  if (!kind || kind === st.said) return { st, say: null }
  if (st.said === null) return { st: { said: kind, x, z }, say: null }
  if (Math.hypot(x - st.x, z - st.z) < GROUND_TOAST_GAP) return { st, say: null }
  return { st: { said: kind, x, z }, say: kind }
}
