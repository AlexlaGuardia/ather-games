// BETA M434 MEND ORBS (Alex 12-05: "for Mend, can we make it so the motes are like health regen orbs that stay in place for
// like 5 sec or so, so players in a chord can all see and use the orbs to heal, but only if they need health, so the orbs
// ignore players with full health").
// The keeper's Mend (play3d/cast.ts 'mend', a restore cast) no longer heals the caster on the spot: its heal total drops as
// MEND_ORBS.count orbs in a ring around the caster's feet. Each orb carries its SHARE of that total (the shares sum to the
// cast's heal, so no new balance), stands MEND_ORBS.secs, then fades. A keeper below full health who touches one takes it and
// heals by its share; a keeper at full health passes through and the orb stays.
// CHORD: the orbs ride the open-world socket's relay (open-mp.tsx openNet(), the same channel as party pings and walls):
//   ORB_KIND  'mend.orb'  { i, x, y, z, a, s }  the caster tells the room an orb is down (s = seconds LEFT, never a clock time:
//                                              no two keepers share a clock; each lays its copy on its own clock)
//   TAKE_KIND 'mend.take' { i }                a mate who touched an orb asks its OWNER (the caster) for it
//   GONE_KIND 'mend.gone' { i, by }            the owner says it is taken (by whom) or spent: it goes for everyone
// AUTHORITY = the orb's owner (the caster), first ask wins. No shared-pickup authority existed to reuse (Hollow drops are each
// keeper's own; fight-share's host runs Hollows, not pickups), so this is the simplest one: whoever laid the orb resolves it.
// A mate's touched orb is hidden at once (pending) and heals only when the owner's 'gone' names them.
// Not here (scope): late joiners are not re-sent orbs (they live 5 s); the spirits' own 'mend' act (spirit-fight.ts) is untouched.
// PURE (no react, no three, no socket): mend-orbs.test.ts.

/** the tunables (one home). `secs` = how long an orb stands; `fade` = the last part of it spent fading. */
export const MEND_ORBS = { secs: 5, fade: 1, count: 3, ring: 1.4, touchR: 0.85 }
export const MEND_MOVE = 'mend'
export const ORB_KIND = 'mend.orb', TAKE_KIND = 'mend.take', GONE_KIND = 'mend.gone'

export interface Orb { key: string; owner: string; i: number; x: number; y: number; z: number; amount: number; expiresAt: number; pending?: boolean; laidAt?: number }
export interface OrbState { orbs: Map<string, Orb>; nextId: number }
export const freshOrbs = (): OrbState => ({ orbs: new Map(), nextId: 1 })
export const orbKey = (owner: string, i: number) => `${owner}:${i}`

/** split a heal total into `n` whole shares that sum to it exactly (the bigger shares first) */
export function shares(total: number, n: number): number[] {
  const t = Math.max(0, Math.round(total)), k = Math.max(1, Math.floor(n)), base = Math.floor(t / k), extra = t - base * k
  return Array.from({ length: k }, (_, j) => base + (j < extra ? 1 : 0)).filter(a => a > 0)
}

/** a cast drops its orbs: a ring around the caster's feet `at` (`yaw` turns the ring so the first orb sits ahead), each its share */
export function spawnOrbs(st: OrbState, owner: string, at: { x: number; y: number; z: number }, heal: number, now: number, yaw = 0): Orb[] {
  const parts = shares(heal, MEND_ORBS.count), out: Orb[] = []
  parts.forEach((amount, j) => {
    const ang = yaw + (j / parts.length) * Math.PI * 2, i = st.nextId++
    const o: Orb = { key: orbKey(owner, i), owner, i, x: at.x - Math.sin(ang) * MEND_ORBS.ring, y: at.y, z: at.z - Math.cos(ang) * MEND_ORBS.ring, amount, expiresAt: now + MEND_ORBS.secs, laidAt: now }
    st.orbs.set(o.key, o); out.push(o)
  })
  return out
}

/** the orbs still standing (expired ones are dropped from the state) */
export function liveOrbs(st: OrbState, now: number): Orb[] {
  for (const [k, o] of st.orbs) if (o.expiresAt <= now) st.orbs.delete(k)
  return [...st.orbs.values()]
}

/** how solid an orb is drawn: 1 while it stands, down to 0 across its last MEND_ORBS.fade s */
export const orbAlpha = (o: Orb, now: number) => Math.max(0, Math.min(1, (o.expiresAt - now) / MEND_ORBS.fade))

/** true when this keeper needs health: up (hp > 0) and below full */
export const needsHealth = (k: { hp: number; hpMax: number }) => k.hp > 0 && k.hp < k.hpMax

/** the orb this keeper touches and may take now, or null: a keeper at full health (or down) takes nothing and the orb stays */
export function touched(st: OrbState, me: { x: number; z: number; hp: number; hpMax: number }, now: number): Orb | null {
  if (!needsHealth(me)) return null
  let best: Orb | null = null, bd = MEND_ORBS.touchR
  for (const o of st.orbs.values()) {
    if (o.pending || o.expiresAt <= now) continue
    const d = Math.hypot(o.x - me.x, o.z - me.z)
    if (d <= bd) { bd = d; best = o }
  }
  return best
}

/** the OWNER resolves a take: the first ask for a live orb wins it (removed, returned); a gone or spent orb = null */
export function grant(st: OrbState, key: string, now: number): Orb | null {
  const o = st.orbs.get(key)
  if (!o || o.expiresAt <= now) { st.orbs.delete(key); return null }
  st.orbs.delete(key)
  return o
}

/** what a take heals: the orb's share, no more than the keeper is missing */
export const healOf = (o: Orb, k: { hp: number; hpMax: number }) => Math.max(0, Math.min(o.amount, k.hpMax - k.hp))

// ── the wire ──
const MAX_COORD = 5000, MAX_AMOUNT = 1000
const r2 = (v: number) => Math.round(v * 100) / 100
const num = (v: unknown, lo: number, hi: number): number | null => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null
export interface OrbMsg { i: number; x: number; y: number; z: number; a: number; s: number }
export const encodeOrb = (o: Orb, now: number): OrbMsg => ({ i: o.i, x: r2(o.x), y: r2(o.y), z: r2(o.z), a: o.amount, s: r2(Math.max(0, o.expiresAt - now)) })
/** a heard orb laid on THIS keeper's clock (`now` + its seconds left); null = a bad record (ignored) */
export function decodeOrb(data: unknown, from: string, now: number): Orb | null {
  const d = data as Partial<OrbMsg> | null
  if (!d || typeof d !== 'object' || typeof from !== 'string' || !from) return null
  const i = num(d.i, 0, Number.MAX_SAFE_INTEGER), x = num(d.x, -MAX_COORD, MAX_COORD), y = num(d.y, -MAX_COORD, MAX_COORD), z = num(d.z, -MAX_COORD, MAX_COORD)
  const a = num(d.a, 1, MAX_AMOUNT), s = num(d.s, 0, MEND_ORBS.secs)
  if (i === null || x === null || y === null || z === null || a === null || s === null || s <= 0) return null
  return { key: orbKey(from, i), owner: from, i, x, y, z, amount: Math.round(a), expiresAt: now + s, laidAt: now }
}
/** a heard orb joins the state once (heard twice = laid once) */
export function hearOrb(st: OrbState, o: Orb) { if (!st.orbs.has(o.key)) st.orbs.set(o.key, o) }
/** 'mend.take' / 'mend.gone' payload ids */
export const idOf = (data: unknown): number | null => num((data as { i?: unknown } | null)?.i, 0, Number.MAX_SAFE_INTEGER)
export const byOf = (data: unknown): string | null => { const b = (data as { by?: unknown } | null)?.by; return typeof b === 'string' && b.length <= 80 ? b : null }
