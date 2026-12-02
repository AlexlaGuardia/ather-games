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
  // M357 model s2 (sprites): the body is C, the mantle (champion-body.ts CHAMP2_MODEL): 3x = 5.25 m, deep stoop, the head sunk low and
  // FORWARD of its column (headZ / bodyZ: metres along its facing). Torn free (`loose`) it stoops lower and further out. Read off
  // championParts('C', ...) x 5.25 (champion-body.test.ts holds them to it)
  height: 5.25, headY: 3.85, headZ: 1.45, headR: 0.62, bodyY: 3.0, bodyZ: 0.75, bodyR: 1.25, radius: 1.35,
  loose: { headY: 3.3, headZ: 2.15, bodyY: 2.65, bodyZ: 1.25 },
  // VOLLEY (canon: grey FLUNG off the arms or the crown of drips, never spat: no mouth): where each of the 5 globs leaves, metres
  // (x right, y up, z its facing), = flingPoints('C', pose) x 5.25
  fling: {
    rooted: [[1.38, 3.78, 0.52], [-1.73, 2.57, 1.09], [-0.5, 3.64, -0.39], [1.73, 2.57, 1.09], [-0.08, 3.58, 0.54]] as [number, number, number][],
    loose: [[1.19, 3.47, 0.75], [-1.02, 3.8, 1.62], [-1.47, 3.23, 1.09], [1.83, 1.93, 4.32], [-0.55, 3.0, 1.12]] as [number, number, number][],
  },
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
  // ── M357 s2 ──
  // FAIRNESS (Alex: power = choice; a default-loadout newborn keeps pace): torn free, its 14 m lunge keeps the full 0.8 s tell on
  // every bar (the panic bar used to cut it to 0.55 s, and that is where a newborn died: s1 54%, s2 25%; sim, doc section 5)
  lungeWindup: 0.8, lungeMin: 0.8,
  // PARTY: each more keeper engaged (inside `party.r` m of it or its node) makes a bar `party.hp` bigger and lets `party.cap` more
  // crawlers up; counted up to `party.max` keepers. It keeps the most it has seen until it roots at home again.
  party: { r: 30, hp: 0.4, cap: 2, max: 4 },
}

/** one chunk knocked off: a crawler (true) or inert (false). `roll` 0..1 from the sim's seeded rnd; `live` = crawlers of this
 *  champion still up. Past the cap a chunk dies off whatever the roll. */
export const shedTakes = (roll: number, live: number, cap: number = CHAMP2.cap) => live < cap && roll < CHAMP2.crawlOdds

/** M357 s2: keepers counted for the party scaling (1..party.max; a bad number reads as 1) */
export const partyN = (n: number) => (Number.isFinite(n) ? Math.max(1, Math.min(CHAMP2.party.max, Math.floor(n))) : 1)
/** M357 s2: a bar's hp for `n` keepers engaged (1 = the solo bar) */
export const partyBar = (n: number) => Math.round(CHAMP2.barHp * (1 + CHAMP2.party.hp * (partyN(n) - 1)))
/** M357 s2: live crawlers allowed for `n` keepers engaged */
export const partyCap = (n: number) => CHAMP2.cap + CHAMP2.party.cap * (partyN(n) - 1)

/** how many chunks `dmg` more knocks off, given `acc` already banked toward the next; returns [chunks, new acc] */
export function chunksOff(acc: number, dmg: number): [number, number] {
  const t = acc + Math.max(0, dmg), n = Math.floor(t / CHAMP2.shedEvery)
  return [n, t - n * CHAMP2.shedEvery]
}

/** M357 s2: how near the rouse is, 0..1 (the drawn tremor: the column pulses faster and the body shakes as it nears 1); `dmg` = damage
 *  taken rooted, already put in solo-bar terms */
export const rouseFrac = (dmg: number, nearS: number) => Math.max(0, Math.min(1, Math.max(dmg / CHAMP2.rouseDmg, nearS / CHAMP2.rouseNearS)))
/** M357 s2: the drawn tells (existing primitives only): the body's shake in metres (a rouse nears; the tear's tell shakes hardest)
 *  and the lunge strip's flash in the last stretch of its tell (`p` = how far through), so the GO moment reads */
export const tremorM = (rouse: number, tearing: boolean) => (tearing ? 0.12 : rouse > 0.25 ? 0.05 * rouse : 0)
export const lungeFlash = (p: number) => p >= 0.7
/** the rouse rule: damage taken rooted, or a keeper close for long enough (a bar break rouses too: champion.ts) */
export const rouses = (dmgRooted: number, nearS: number) => dmgRooted >= CHAMP2.rouseDmg || nearS >= CHAMP2.rouseNearS

/** a keeper inside the reach strip (from (x,z) along unit (ax,az), len, width)? */
export function inStrip(x: number, z: number, ax: number, az: number, len: number, width: number, px: number, pz: number) {
  const rx = px - x, rz = pz - z, along = rx * ax + rz * az
  if (along < 0 || along > len) return false
  return Math.abs(rx * az - rz * ax) <= width / 2
}

/** ★ M357: THE ONE SWITCH. true = the reworked champion for every keeper (bare url); `?champ2=0` = the old champion for one page
 *  (m156-champ-check runs with it). FLIPPED ON 12-02 (Alex: on for every player). */
export const CHAMP2_DEFAULT = true
/** `?champ2=1` / `?champ2=0` force it either way; no param (or anything else) = CHAMP2_DEFAULT */
export const champ2On = (search: string, def: boolean = CHAMP2_DEFAULT): boolean => {
  const v = new URLSearchParams(search).get('champ2')
  return v === '1' ? true : v === '0' ? false : def
}
