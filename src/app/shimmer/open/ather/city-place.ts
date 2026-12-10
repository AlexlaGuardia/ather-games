// ── THE CITY PLACE TOAST (BETA M527, Alex 12-10: "yes, give cities their own toast") ─────────────────────────────────────
// Walking into a city of the city system (districts.ts CITIES: Brightstead's ring) says the city's own name on the message
// line, the way a network settlement says its own; walking out says the zone again ('Spirit Meadows · infected ground').
// Name only (Magii #25062: city names are settled canon, CANON_GAPS "Zone city names", glossary.md > Brightstead).
// HYSTERESIS: in at the ring, out only CITY_PLACE_OUT metres past it, so a keeper standing on the edge is not told twice.
// ★ PURE. No three, no react.
import type { City } from './districts'

/** the city's settled name, by city id. A city the system knows but this table does not = no toast (and city-place.test fails). */
export const CITY_NAMES: Readonly<Record<string, string>> = { brightstead: 'Brightstead' }
/** m past the ring before the keeper has LEFT (in = inside the ring itself) */
export const CITY_PLACE_OUT = 30

export const cityName = (id: string): string | null => CITY_NAMES[id] ?? null

/** The city the keeper is in now, given the one they were in (`prev`, an id or null): keep `prev` until CITY_PLACE_OUT past its
 *  ring, else the first named city whose ring holds the point. */
export function cityPlaceAt(cities: readonly City[], x: number, z: number, prev: string | null): string | null {
  const was = prev ? cities.find(c => c.id === prev) : undefined
  if (was && cityName(was.id) && Math.hypot(x - was.ring.x, z - was.ring.z) <= was.ring.r + CITY_PLACE_OUT) return was.id
  const c = cities.find(q => cityName(q.id) && Math.hypot(x - q.ring.x, z - q.ring.z) <= q.ring.r)
  return c ? c.id : null
}

/** One step of the toast: the city now, and the line to say (null = say nothing). Entering a city says its name; leaving one
 *  says `zoneLine` (the zone + ground words the HUD already shows there); crossing straight from one city to another says the new name. */
export function cityPlaceStep(cities: readonly City[], x: number, z: number, prev: string | null, zoneLine: string): { city: string | null; say: string | null } {
  const city = cityPlaceAt(cities, x, z, prev)
  if (city === prev) return { city, say: null }
  return { city, say: city ? cityName(city) : zoneLine || null }
}
