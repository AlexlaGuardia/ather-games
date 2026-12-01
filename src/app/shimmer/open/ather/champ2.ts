// BETA M357 s1 (world, 2026-12-01): THE CHAMPION REWORK behind ?champ2=1 (default OFF). Alex 12-01 after the Discord wave
// ("way too easy", "unimpressive"); RULED shape in athernyx CANON design-briefs/hollow-champion.md (Rulings 12-01):
//   · ROOTED in its leak column until ROUSED, then it TEARS FREE and comes (the column stays where it was).
//   · what is knocked off it can become a CRAWLER; about half never take and go inert (Alex: "50% chance to just die off").
//   · 2.5-3x keeper height; long reaching arms.
// The fight design (numbers, tells, rouse, re-gather) is Jin's, written up in docs/combat/m357-champion-rework.md.
//
// ★ PURE dials + rolls. champion.ts reads them only when `c.champ2` is set, so the flag-off fight is the old one exactly.
// Placeholders: the body is the old champion's primitives scaled up (the new model is the sprites lane's); a crawler is a
// small walker (shambler) marked `shed` (the crawler model is the assets lane's). "crawler" here is a build word.

export const CHAMP2 = {
  // 2.75x a 1.75 m keeper (Alex: 2.5-3x); the hit volumes follow the body
  height: 4.8, headY: 4.2, headR: 0.72, bodyY: 2.3, bodyR: 1.35, radius: 1.35,
  barHp: 2000,                       // a bar (flag off: CHAMP_BAR_HP 500); 3 bars
  // ROOTED: it stands in the column and reaches; the column feeds it
  feed: 14,                         // hp/s back while rooted and not just hurt
  reach: { windup: 0.85, len: 10.5, width: 2.2, damage: 22 },   // a long arm dragged along a line from the column (the lunge's tell strip)
  // ROUSE: any one of these tears it free
  rouseDmg: 1000,                    // damage taken while rooted
  rouseNear: 7, rouseNearS: 2.5,    // a keeper this close (m) for this long (s, summed)
  // TEAR: a slam's tell, bigger and slower; when it lands it is free and a burst of chunks comes off
  tear: { windup: 1.5, r: 6, damage: 18 },
  tearSheds: 3,
  // TORN FREE: mobile, re-gathers fast
  walk: 3.2,                        // m/s (keeper walks 4.2; flag off it was 1.35, so kiting it was free)
  lungeLen: 14,
  blow: 0.75,                       // x the old slam / lunge damage (24 / 20 -> 18 / 15): it lands more often now
  recover: [2.0, 1.6, 1.25] as const,
  regatherWait: 2.2, regather: 45,  // s without a hit, then hp/s back (within the bar it is on)
  absorbR: 1.4,                     // a crawler of its own this close (past its body) is pulled back in: hp back = the crawler's hp
  // SHEDS
  shedEvery: 150,                   // damage per chunk knocked off
  crawlOdds: 0.5,                   // Alex 12-01: half become crawlers, half die off
  cap: 5,                           // live crawlers per champion at most (a chunk past the cap dies off)
  breakSheds: 2, breakStagger: 1.1, // a bar breaks: chunks off, a stagger (no submerge, no wave: the crawlers are the adds)
  crawler: { hp: 60, scale: 0.7, damage: 0.5, speed: 1.15, out: 2.6 },   // hp; drawn scale of the walker placeholder; x shambler damage / chase speed; m from its body it lands
}

/** one chunk knocked off: a crawler (true) or inert (false). `roll` 0..1 from the sim's seeded rnd; `live` = crawlers of this
 *  champion still up. Past the cap a chunk dies off whatever the roll. */
export const shedTakes = (roll: number, live: number) => live < CHAMP2.cap && roll < CHAMP2.crawlOdds

/** how many chunks `dmg` more knocks off, given `acc` already banked toward the next; returns [chunks, new acc] */
export function chunksOff(acc: number, dmg: number): [number, number] {
  const t = acc + Math.max(0, dmg), n = Math.floor(t / CHAMP2.shedEvery)
  return [n, t - n * CHAMP2.shedEvery]
}

/** the rouse rule: damage taken rooted, or a keeper close for long enough (a bar break rouses too: champion.ts) */
export const rouses = (dmgRooted: number, nearS: number) => dmgRooted >= CHAMP2.rouseDmg || nearS >= CHAMP2.rouseNearS

/** a keeper inside the reach strip (from (x,z) along unit (ax,az), len, width)? */
export function inStrip(x: number, z: number, ax: number, az: number, len: number, width: number, px: number, pz: number) {
  const rx = px - x, rz = pz - z, along = rx * ax + rz * az
  if (along < 0 || along > len) return false
  return Math.abs(rx * az - rz * ax) <= width / 2
}

/** the flag: `?champ2=1` on the page (default OFF until Alex has felt it) */
export const champ2On = (search: string) => new URLSearchParams(search).get('champ2') === '1'
