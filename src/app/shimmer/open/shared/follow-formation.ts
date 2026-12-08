// BETA M126 s1 (play, 2026-11-24): FOLLOWER FORMATION. Alex 11-24: "specific positions around the player so they arent
// stacked". Before this every follower settled at one shared slot (spirit-trot FOLLOW.slot, 1.7 m on whatever side it
// already stood) and the Mana'mal kept its own 4.2 m trail, so three spirits and a Mana'mal piled up on one spot.
//
// ONE slot assigner for everyone who walks with the keeper (the Mana'mal: shared/companion-follower.tsx; following
// spirits: ather/spirit-model.tsx -> spirit-trot follow). Pure but for a tiny module-level store (the members and the
// formation's own state), no three, no React. M127 (spirits in fights, the 10 m tether) builds on `assignSlots` /
// `formationSlot`; nothing here knows about fights.
//
//  · The Mana'mal GIVES ROOM (s3, Alex 11-24 "about 3-4 m, behind and off to one side"; M91's 3-6 m gap): outside the arc,
//    behind and off to one side (right, or left while the right is refused), and it does not stir for a small step.
//  · Up to FOLLOW_MAX spirits form a loose ARC behind (left / back / right), spaced by their body radius (obstacles.ts
//    bodyRadius of the grown row, the same size the spirit models draw at) so no two bodies overlap.
//  · The arc turns with the keeper through a LAGGED facing (FORM.lagK), so it swings round like company, not a grid.
//  · It turns only while the keeper WALKS (s4): stood still (or a step under FORM.turnStep) they can turn round to look at
//    the company and press E on it; it catches up, through the same lag, once they walk on.
//  · Stopped (FORM.stopAfter s still): the arc fans out a touch (FORM.fan) and each faces outward.
//  · Tight space: any slot its member's `blocked` refuses, or a slot behind a wall from the keeper = SINGLE FILE along the
//    keeper's own trail (where the keeper walked is where they can walk), held FORM.fileHold s after the space opens.
//  · A file slot that is still blocked falls back to the nearest free point that a straight line reaches, never a point
//    on the far side of a wall.
//
// Headings use the trot's convention: atan2(dx, dz). The keeper's yaw is the camera's: forward = (-sin yaw, -cos yaw).

import { isIdle } from './idle-mode'
import { roamSlots, stepCrowded, keeperNeed, fileYield, ROAM, type RoamState } from './follow-roam'   // M259 s2/s3

export type Vec = { x: number; z: number }
export type Keeper = { x: number; z: number; yaw: number }
export type Blocked = (x: number, z: number) => boolean
export type MemberKind = 'manamal' | 'spirit'
/** `y` (M126) = the height of its ground there, when the member knows better than the page (a house floor, the stairs) */
export type Member = { id: string; kind: MemberKind; r: number; blocked?: Blocked; y?: (x: number, z: number, near?: number) => number | null
  /** M259 s2: her temperament 0 (stays close) .. 1 (roams far and often); none = 0.5 */ temper?: number }
/** `look` (M253) = the keeper faces her company: stood there she looks AT the keeper (face = toward them, from where she stands) */
export type Slot = { x: number; z: number; face: number; look?: true; /** M259 s2: her pace cap to it (a wander is a stroll) */ vMax?: number
  /** M271: she sits on it (the keeper faced her company and stood: they came up and sat in front of her) */ sit?: true }
export type Layout = 'arc' | 'file'
/** `side` = which side of the keeper the Mana'mal's arc slot is on (1 right, -1 left) */
export type Side = 1 | -1
export type Assigned = { layout: Layout; slots: Record<string, Slot>; side?: Side }

export const FORM = {
  keeperR: 0.35,    // m: the keeper's own body (nobody's slot comes nearer than this + their radius)
  heelBack: 2.1,    // m behind the keeper: the Mana'mal's slot (3.5 m out with heelSide; it does not fan)
  heelSide: 2.8,    // m to one side
  heelOff: 1.6,     // m its slot drifts before it sets off (a small step of the keeper leaves it where it is)
  heelSettle: 0.4,  // s on its slot, the keeper still, before it counts as arrived
  arcR: 2.3,        // m from the keeper: the spirits' arc
  gap: 0.3,         // m kept clear between two bodies on top of their radii
  arcMinStep: 0.7,  // rad between two arc neighbours at least (a loose arc, ~40 degrees)
  fan: 1.18,        // stopped: the arc's radius and spread x this
  lagK: 3,          // 1/s: how fast the formation's facing catches the keeper's (the lag that reads as walking)
  moveOn: 0.5,      // m/s: the keeper is walking past this
  turnStep: 0.8,    // m walked without a stand before the formation takes the keeper's facing (s4)
  turnStand: 0.25,  // s without a step that ends a walk for turnStep
  stopAfter: 0.5,   // s under moveOn before the stopped fan
  fileFirst: 0.9,   // m along the trail before the first in single file (plus their radius)
  fileHold: 1.0,    // s single file is kept after the space opens again
  crumb: 0.2,       // m between trail crumbs
  trailMax: 80,     // crumbs kept (16 m)
  sample: 0.2,      // m between samples on a line-of-reach test
  teleport: 8,      // m in one tick = a jump (travel / tp): the trail and facing restart
} as const

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const forwardOf = (yaw: number): Vec => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) })
export const rightOf = (yaw: number): Vec => { const f = forwardOf(yaw); return { x: -f.z, z: f.x } }
export const headingTo = (a: Vec, b: Vec) => Math.atan2(b.x - a.x, b.z - a.z)

/** true = a straight line a -> b crosses nothing `blocked` (samples every FORM.sample m, both ends included) */
export function lineClear(a: Vec, b: Vec, blocked: Blocked | undefined): boolean {
  if (!blocked) return true
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / FORM.sample))
  for (let i = 1; i <= n; i++) { const t = i / n; if (blocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false }
  return true
}

/** the nearest free point to `p` that a straight line from `from` reaches (rings out to 1.6 m), or null */
export function nearestFree(p: Vec, from: Vec, blocked: Blocked | undefined, taken?: Blocked): Vec | null {
  // M126 s5c: `taken` refuses a point only as where she stands (another body is there), never as a way through
  const no = (x: number, z: number) => (blocked?.(x, z) ?? false) || (taken?.(x, z) ?? false)
  if ((!blocked && !taken) || (!no(p.x, p.z) && lineClear(from, p, blocked))) return { x: p.x, z: p.z }
  for (let r = 0.2; r <= 1.6 + 1e-9; r += 0.2) {
    let best: Vec | null = null, bd = Infinity
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, c = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }
      if (no(c.x, c.z) || !lineClear(from, c, blocked)) continue
      const dd = Math.hypot(c.x - from.x, c.z - from.z); if (dd < bd) { bd = dd; best = c }   // of a ring: the one nearer the keeper's line
    }
    if (best) return best
  }
  return null
}

const order = (ms: readonly Member[]) => [...ms.filter(m => m.kind === 'manamal'), ...ms.filter(m => m.kind === 'spirit')]
/** M126 s5b: how far back along the keeper's trail (`pts`: the keeper first, then the crumbs) the trail point nearest `p` lies */
export function alongTrail(pts: readonly Vec[], p: Vec): number {
  let best = Infinity, at = 0, run = 0
  if (pts.length === 1) return 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz, L = Math.sqrt(L2)
    const t = L2 > 1e-12 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / L2)) : 0
    const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); if (d < best) { best = d; at = run + L * t }
    run += L
  }
  return at
}

/** single file's order: `lead` (ids, first = nearest the keeper when the file formed) so nobody overtakes in a doorway;
 *  members not in it follow in the usual order (Mana'mal first) */
const fileOrder = (ms: readonly Member[], lead?: readonly string[]) => {
  const o = order(ms); if (!lead?.length) return o
  const at = (m: Member) => { const i = lead.indexOf(m.id); return i < 0 ? lead.length + o.indexOf(m) : i }
  return [...o].sort((a, b) => at(a) - at(b))
}

/** The arc: spirits on an arc behind spaced by body size, the Mana'mal(s) outside it to one side. Pure geometry, no blocking. */
export function arcSlots(k: Keeper, yaw: number, members: readonly Member[], stopped: boolean, side: Side = 1): Record<string, Slot> {
  const f = forwardOf(yaw), rt = rightOf(yaw), fan = stopped ? FORM.fan : 1, out: Record<string, Slot> = {}
  const walkFace = Math.atan2(f.x, f.z)
  const at = (back: number, side: number) => ({ x: k.x - f.x * back + rt.x * side, z: k.z - f.z * back + rt.z * side })
  const face = (p: Vec) => (stopped ? headingTo(k, p) : walkFace)
  const sp = members.filter(m => m.kind === 'spirit'), spR = Math.max(0, ...sp.map(m => m.r)), arcR = Math.max(FORM.arcR, FORM.keeperR + spR + 1)
  let h = 0
  for (const m of members) if (m.kind === 'manamal') {
    // a second Mana'mal (none today: one walks at a time) takes the other side. It stays outside the FANNED arc whether or
    // not the keeper has stopped, so its slot does not shift on a stop
    const out0 = Math.hypot(FORM.heelBack, FORM.heelSide), d = sp.length ? Math.max(out0, arcR * FORM.fan + spR + m.r + FORM.gap) : out0, sc = d / out0
    const p = at(FORM.heelBack * sc, (h++ % 2 ? -side : side) * FORM.heelSide * sc); out[m.id] = { ...p, face: face(p) }
  }
  if (!sp.length) return out
  const R = arcR * fan
  const steps = sp.slice(1).map((m, i) => Math.max(FORM.arcMinStep, 2 * Math.asin(Math.min(1, (sp[i].r + m.r + FORM.gap) / (2 * R)))) * fan)
  let a = -steps.reduce((s, x) => s + x, 0) / 2   // negative = the keeper's left; one spirit sits straight behind
  sp.forEach((m, i) => { if (i) a += steps[i - 1]; const p = at(R * Math.cos(a), R * Math.sin(a)); out[m.id] = { ...p, face: face(p) } })
  return out
}

/** Single file along the trail (newest crumb first; the keeper's own spot leads), each a body plus a gap behind the last. */
export function fileSlots(k: Keeper, yaw: number, members: readonly Member[], trail: readonly Vec[], lead?: readonly string[], walked?: Set<string>): Record<string, Slot> {
  const pts: Vec[] = [{ x: k.x, z: k.z }, ...trail.filter((c, i) => i > 0 || Math.hypot(c.x - k.x, c.z - k.z) > 1e-6)]
  const b = forwardOf(yaw); let on = false   // the point asked for is ON the trail (not past its end)
  /** the point s metres back along the trail; past its end, straight on behind */
  const along = (s: number): { p: Vec; face: number } => {
    let left = s; on = false
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], c = pts[i], d = Math.hypot(c.x - a.x, c.z - a.z)
      if (d >= left && d > 1e-6) { const t = left / d; on = true; const p = { x: a.x + (c.x - a.x) * t, z: a.z + (c.z - a.z) * t }; return { p, face: headingTo(c, a) } }
      left -= d
    }
    const e = pts[pts.length - 1], pr = pts.length > 1 ? pts[pts.length - 2] : null
    const dir = pr ? (() => { const dx = e.x - pr.x, dz = e.z - pr.z, n = Math.hypot(dx, dz) || 1; return { x: dx / n, z: dz / n } })() : { x: -b.x, z: -b.z }
    const p = { x: e.x + dir.x * left, z: e.z + dir.z * left }
    return { p, face: Math.atan2(-dir.x, -dir.z) }
  }
  const out: Record<string, Slot> = {}
  let s = 0, prevR: number = FORM.keeperR
  fileOrder(members, lead).forEach((m, i) => {
    s += i === 0 ? Math.max(FORM.fileFirst + m.r, keeperNeed(m.r) + 0.3) : prevR + m.r + FORM.gap   // M259 s4: the first never inside her personal space
    prevR = m.r
    const { p, face } = along(s); out[m.id] = { ...p, face }; if (on) walked?.add(m.id)
  })
  return out
}

/** THE ASSIGNER (pure). The arc (the Mana'mal on `side`, or the other side if that one is refused), unless a member's blocked test refuses its slot or the slot is behind a wall from the
 *  keeper (or `forceFile`): then single file, each file slot moved to the nearest free point it can reach. */
export function assignSlots(k: Keeper, yaw: number, members: readonly Member[], o: { stopped?: boolean; trail?: readonly Vec[]; forceFile?: boolean; lead?: readonly string[]; side?: Side } = {}): Assigned {
  if (!members.length) return { layout: 'arc', slots: {} }
  const ms = order(members)
  if (!o.forceFile) {
    const side = o.side ?? 1
    for (const sd of (ms[0].kind === 'manamal' ? [side, -side as Side] : [side]) as Side[]) {
      const arc = arcSlots(k, yaw, ms, !!o.stopped, sd)
      const tight = ms.some(m => m.blocked && (m.blocked(arc[m.id].x, arc[m.id].z) || !lineClear(k, arc[m.id], m.blocked)))
      if (!tight) return { layout: 'arc', slots: arc, side: sd }
    }
  }
  const walked = new Set<string>(), file = fileSlots(k, yaw, ms, o.trail ?? [], o.lead, walked)
  let prev: Vec = { x: k.x, z: k.z }
  const placed: (Vec & { r: number })[] = []
  for (const m of fileOrder(ms, o.lead)) {
    // M126: a point the keeper walked, free for her, is reached along the trail itself: round a corner no straight line gets there.
    // M126 s5c: a moved slot keeps clear of the bodies already placed (each refused slot used to fall back onto the one ahead's
    // point, so all three stacked at the foot of the door steps and milled there); none free near her slot: one beside the one ahead
    const s = file[m.id], taken = (x: number, z: number) => placed.some(q => Math.hypot(q.x - x, q.z - z) < q.r + m.r)
    const p = walked.has(m.id) && m.blocked && !m.blocked(s.x, s.z) ? s : nearestFree(s, prev, m.blocked, taken) ?? nearestFree(prev, prev, m.blocked, taken) ?? nearestFree(s, prev, m.blocked) ?? prev
    file[m.id] = { x: p.x, z: p.z, face: s.face }; prev = p; placed.push({ x: p.x, z: p.z, r: m.r })
  }
  return { layout: 'file', slots: file }
}

// ── M253 (Alex 11-28): "when the player turns and faces the trio of spirits that follow lets make it so they are looking at the
// keeper since this mode is how the player checks em out and feeds them". The check-out mode is the s4 turn in place: stood
// still, the arc does not turn with her, so she can turn round to the company (and aim a dish at one). Faced = she is not
// walking and her forward is within FACE.enter of the spirits' middle (kept until FACE.leave: no flicker on the edge).
export const FACE = {
  enter: 50 * Math.PI / 180,   // rad: her forward this near the spirits' middle = she faces them
  leave: 70 * Math.PI / 180,   // rad: once faced, she has turned away past this
  near: 16,                    // m: spirits further off than this are not "her company" right now (a call home, a lost one); M259: past the roam's drift (12)
} as const
/** M253: does the keeper face her company? `at` = where the spirits stand, `was` = faced last frame (the hysteresis). */
export function facesCompany(k: Keeper, at: readonly Vec[], walking: boolean, was = false): boolean {
  if (walking) return false
  const near = at.filter(p => Math.hypot(p.x - k.x, p.z - k.z) <= FACE.near)
  if (!near.length) return false
  const c = { x: near.reduce((s, p) => s + p.x, 0) / near.length - k.x, z: near.reduce((s, p) => s + p.z, 0) / near.length - k.z }
  const d = Math.hypot(c.x, c.z); if (d < 1e-3) return was
  const f = forwardOf(k.yaw), cos = Math.max(-1, Math.min(1, (f.x * c.x + f.z * c.z) / d))
  return Math.acos(cos) <= (was ? FACE.leave : FACE.enter)
}
/** M253: the spirits' slots turned to look at the keeper (the Mana'mal keeps its own) */
export function lookAtKeeper(a: Assigned, k: Vec, members: readonly Member[]): Assigned {
  const slots = { ...a.slots }
  for (const m of members) { const s = slots[m.id]; if (m.kind === 'spirit' && s) slots[m.id] = { ...s, face: headingTo(s, k), look: true } }
  return { ...a, slots }
}

// ── M271 (Alex 11-29): "when the player turns around and faces the spirits 'if' they do this and stand there the spirits should
// walk up to and sit 2m in front of them". Faced (M253) and stood SIT.after s, each spirit walks up to a spot SIT.r in front of
// the keeper (her forward as it was when they set off, so a little look about with the camera does not shuffle them), spread on
// a small arc by body size so no two overlap, never inside her personal space (keeperNeed, M259), and sits there facing her
// (inside E reach, 4.2 m). Alex 11-29: once sat the camera does not matter: turning in place or looking about never moves or frees
// them; they get up only when she steps out of the SIT.moved circle (or walks into one of them), or she clicks / E's one (Stay /
// Open, the follower's own path), then the roam takes them back until the next time she faces them and stands.
export const SIT = {
  after: 1.2,    // s faced and stood before they come up
  r: 2.0,        // m from the keeper, centre to centre
  gap: 0.25,     // m between two sitting bodies on top of their radii
  pace: 3.5,     // m/s: the walk up (a trot: from the roam's 5-10 m out she is there in 2-3 s)
  moved: 2.0,    // m (Alex 11-29): she steps out of the 2 m circle round where she stood when they sat = they get up
  yield: 0.8,    // m: walking, she comes this near a sitter (on top of both bodies) = they get up and out of her way first (0.6 until M132 3b262332: a rigged spirit waits ~0.13 s to rise before it moves, ~0.5 m of a 4 m/s walk; M507: 0.9 slowed the roaming company to ~5.6 m/s behind a 6.5 m/s keeper (spirit-trot red), 0.8 holds both face-sit and the pace, 0.7 lets her inside a body)
  far: 2.4,      // m: the furthest a refused spot is moved out to
  spread: 65 * Math.PI / 180,   // rad: no spot further round from her forward than this
} as const
/** M271: the sit spots in front of anchor `k` for `spirits` (left to right as they stand now, so no two cross on the way up);
 *  a spot her `blocked` refuses, or one a straight line from the keeper does not reach, is left out (she stays where she is). */
export function sitSlots(k: Keeper, spirits: readonly Member[], where?: (id: string) => Vec | undefined): Record<string, Slot> {
  const out: Record<string, Slot> = {}
  if (!spirits.length) return out
  const f = forwardOf(k.yaw), rt = rightOf(k.yaw)
  const R = Math.max(SIT.r, ...spirits.map(m => keeperNeed(m.r) + 0.1))
  const lat = (m: Member) => { const p = where?.(m.id); return p ? (p.x - k.x) * rt.x + (p.z - k.z) * rt.z : 0 }
  const sp = [...spirits].sort((a, b) => lat(a) - lat(b))
  const steps = sp.slice(1).map((m, i) => 2 * Math.asin(Math.min(1, (sp[i].r + m.r + SIT.gap) / (2 * R))))
  let a = -steps.reduce((s, x) => s + x, 0) / 2   // negative = her left; one spirit sits straight ahead
  const at = (ang: number, rr: number): Vec => ({ x: k.x + (f.x * Math.cos(ang) + rt.x * Math.sin(ang)) * rr, z: k.z + (f.z * Math.cos(ang) + rt.z * Math.sin(ang)) * rr })
  const placed: { p: Vec; r: number }[] = []
  const fits = (m: Member, p: Vec) => !(m.blocked && (m.blocked(p.x, p.z) || !lineClear(k, p, m.blocked))) && placed.every(o => Math.hypot(p.x - o.p.x, p.z - o.p.z) >= o.r + m.r + SIT.gap - 1e-9)
  sp.forEach((m, i) => {
    if (i) a += steps[i - 1]
    // her arc spot; refused (a bed, a wall, another sitter), the nearest along the arc and a little further out that is free,
    // still in front of her (within SIT.spread of her forward) and inside SIT.far; none = she stays where she is
    let p: Vec | null = null
    for (let j = 0; j <= 12 && !p; j++) for (const rr of [R, R + 0.2, R + 0.4]) {
      if (rr > Math.max(R, SIT.far) + 1e-9) continue
      for (const sg of j ? [1, -1] : [1]) { const ang = a + sg * j * 0.12; if (Math.abs(ang) > SIT.spread) continue; const c = at(ang, rr); if (fits(m, c)) { p = c; break } }
      if (p) break
    }
    if (!p) return
    placed.push({ p, r: m.r })
    out[m.id] = { ...p, face: headingTo(p, k), look: true, sit: true, vMax: SIT.pace }
  })
  return out
}

// ── the live formation: the lagged facing, walking/stopped, the trail, single file's hold ────────────────────────────
export type Formation = {
  /** `hold` = the keeper idles: the yaw is the idle camera looking about, so the facing stays as they left it */
  tick: (k: Keeper, dt: number, hold?: boolean) => Assigned
  state: () => { layout: Layout; lagYaw: number; speed: number; stopped: boolean; trail: number; facing: boolean; /** M271 */ sitting: boolean }
  last: () => Assigned
}
/** `o.roam` (M259 s2) = spirits keep their own spots round the keeper (shared/follow-roam.ts) instead of the arc at her heel */
export function makeFormation(members: () => readonly Member[], where?: (id: string) => Vec | undefined, o: { roam?: boolean } = {}): Formation {
  const roam: RoamState = new Map(); let clock = 0, dir: Vec | null = null, heldAt = -Infinity
  let lead: string[] = [], side: Side = 1   // the side it last had is kept until that one is refused (no flicker between two)
  let wantYaw = NaN, gone = 0, stood = 0   // s4: the facing they last WALKED with, metres of this walk, s since their last step
  let facedFor = 0, sitAt: Keeper | null = null, sitting: Record<string, Slot> = {}   // M271: s faced and stood; where she stood when they came up
  let facing = false, lagYaw = NaN, prev: Vec | null = null, speed = 0, still = 0, trail: Vec[] = [], fileLeft = 0, last: Assigned = { layout: 'arc', slots: {} }
  return {
    tick(k, dt, hold = false) {
      const wall = Math.max(0, Math.min(0.5, dt))   // M271: her stand is timed in real seconds (a 3 fps phone still calls them in ~1.2 s)
      dt = Math.max(0, Math.min(0.1, dt))
      const jump = !prev || Math.hypot(k.x - prev.x, k.z - prev.z) > FORM.teleport
      clock += dt
      if (jump || !Number.isFinite(lagYaw)) { lagYaw = wantYaw = k.yaw; gone = 0; stood = 0; trail = []; speed = 0; still = 0; fileLeft = 0; roam.clear(); dir = null; sitAt = null; sitting = {}; facedFor = 0 }
      else {
        const v = dt > 1e-4 ? Math.hypot(k.x - prev!.x, k.z - prev!.z) / dt : speed
        speed += (v - speed) * (1 - Math.exp(-dt * 6))
        // s4: this frame's own step, not the smoothed speed, so a turn made right after the stop is already a turn in place
        if (v > FORM.moveOn) { stood = 0; gone += v * dt; if (gone >= FORM.turnStep) wantYaw = k.yaw; const n = Math.hypot(k.x - prev!.x, k.z - prev!.z) || 1; dir = { x: (k.x - prev!.x) / n, z: (k.z - prev!.z) / n } }
        else { stood += dt; if (stood > FORM.turnStand) gone = 0 }
        if (!hold) lagYaw = wrap(lagYaw + wrap(wantYaw - lagYaw) * (1 - Math.exp(-dt * FORM.lagK)))
      }
      prev = { x: k.x, z: k.z }
      still = speed < FORM.moveOn ? still + dt : 0
      if (!trail.length || Math.hypot(k.x - trail[0].x, k.z - trail[0].z) >= FORM.crumb) { trail.unshift({ x: k.x, z: k.z }); if (trail.length > FORM.trailMax) trail.length = FORM.trailMax }
      const ms = members(), stopped = still > FORM.stopAfter
      // entering single file: the order is who stands nearest the keeper NOW (kept until the arc is back), so no one overtakes
      const formLead = () => { if (fileLeft > 0 && lead.length) return; const d = (m: Member) => { const p = where?.(m.id); return p ? Math.hypot(p.x - k.x, p.z - k.z) : Infinity }
        lead = [...ms].sort((a, b) => d(a) - d(b)).filter(m => Number.isFinite(d(m))).map(m => m.id) }
      let a = assignSlots(k, lagYaw, ms, { stopped, trail, side })
      // M126 s5b: the order follows who is really AHEAD on the trail once two have passed each other (by more than their two bodies): else
      // the one behind holds a slot past the one in front, who parks in the doorway, and she can never step through her (prod: pb in the
      // door, pc stuck at the foot of the steps). A swap only follows a pass that already happened, so nobody is sent to overtake.
      const reLead = () => { if (!where || lead.length < 2) return; const pts = [{ x: k.x, z: k.z }, ...trail], r = (id: string) => ms.find(m => m.id === id)?.r ?? 0
        for (let i = 0; i + 1 < lead.length; i++) { const p = where(lead[i]), q = where(lead[i + 1])
          if (p && q && alongTrail(pts, p) > alongTrail(pts, q) + r(lead[i]) + r(lead[i + 1])) [lead[i], lead[i + 1]] = [lead[i + 1], lead[i]] } }
      if (a.layout === 'file') { formLead(); reLead(); a = assignSlots(k, lagYaw, ms, { stopped, trail, forceFile: true, lead }); fileLeft = FORM.fileHold }
      else if (fileLeft > 0) { fileLeft -= dt; reLead(); a = assignSlots(k, lagYaw, ms, { stopped, trail, forceFile: true, lead }) }
      else lead = []
      if (a.side) side = a.side
      // M259 s2: in open ground each spirit keeps her own spot round the keeper (no spot she may use = her arc slot)
      if (o.roam && a.layout === 'arc') {
        const walking = speed >= FORM.moveOn, others = ms.filter(m => m.kind !== 'spirit' && a.slots[m.id]).map(m => ({ x: a.slots[m.id].x, z: a.slots[m.id].z, r: m.r }))
        const rs = roamSlots(roam, ms, { k, clock, walking, speed, dir: walking ? dir : null, freeze: facing || hold, others, at: where }, m => m.temper ?? 0.5)
        if (hold) heldAt = clock
        if (clock - heldAt < 3) for (const id in rs) delete rs[id].vMax   // home off an idle skit: she hurries back (M126 s3b), no stroll cap
        a = { ...a, slots: { ...a.slots, ...rs } }
      } else if (o.roam) roam.clear()
      // M259 s4b: single file (and an arc slot with no roam spot: a turn's lagged arc) yields to a keeper who turns into it
      // (shared/follow-roam.ts fileYield); a roaming spirit's own yield is the roam's, unless her spot is still in the way or
      // behind the keeper (no spot out of it found in tight ground: the roam waits ROAM.retry, the keeper does not). Held
      // through the pause between two steps (until the stopped fan), so a step-by-step walk never drops it mid-way.
      if (o.roam && where && dir && !stopped) a = { ...a, slots: fileYield(a.slots, ms, k, { dir, len: Math.max(speed, ROAM.pace) * ROAM.ahead }, where) }
      // M253: she faces her company -> the spirits look at her (where each really stands, else her slot)
      const spirits = ms.filter(m => m.kind === 'spirit')
      facing = !hold && facesCompany(k, spirits.map(m => where?.(m.id) ?? a.slots[m.id]).filter((p): p is Vec => !!p), speed >= FORM.moveOn, facing)
      if (facing) a = lookAtKeeper(a, k, spirits)
      // M259 s2: faced, a roaming spirit stops where she stands (her spot moves under her feet) and turns to look, not finishing a wander first
      // (M259 s4: only out of the keeper's personal space; nearer, she goes on to her spot, so she is never parked in her first step)
      // M271: faced and stood SIT.after s (open ground, the roam's arc) = they come up and sit in front of her, until she steps out of SIT.moved
      // (turning in place never frees them, Alex 11-29) or walks into one of them
      // The idle camera looking about (hold) is not her turning away: they stay sat (an idle skit, M126 s2, still takes them first).
      // Up again, each one's roam spot is where she sat, so the roam's own yield steps her out of a walking keeper's way (M259).
      if (!hold) facedFor = facing && speed < FORM.moveOn && o.roam && a.layout === 'arc' ? facedFor + wall : 0
      const into = speed >= FORM.moveOn && Object.keys(sitting).some(id => { const p = where?.(id), m = spirits.find(o => o.id === id); return !!p && !!m && Math.hypot(p.x - k.x, p.z - k.z) < m.r + FORM.keeperR + SIT.yield })
      if (sitAt && !hold && (Math.hypot(k.x - sitAt.x, k.z - sitAt.z) > SIT.moved || into)) {
        for (const id in sitting) { const p = where?.(id), sp = roam.get(id), sl = a.slots[id]; if (p && sp) { sp.x = p.x; sp.z = p.z; if (sl) a.slots[id] = { ...sl, x: p.x, z: p.z } } }
        sitAt = null; sitting = {}
      }
      if (!sitAt && facedFor >= SIT.after) { sitAt = { x: k.x, z: k.z, yaw: k.yaw }; sitting = sitSlots(sitAt, spirits, where) }
      if (sitAt && o.roam && a.layout === 'arc') for (const id in sitting) if (a.slots[id]) a.slots[id] = sitting[id]
      if (facing && o.roam && a.layout === 'arc') for (const m of spirits) { const p = where?.(m.id), sp = roam.get(m.id), sl = a.slots[m.id]
        if (sitting[m.id]) continue   // M271: sat in front of her (her roam spot moves to where she sat when she gets up)
        if (p && sp && sl && Math.hypot(p.x - k.x, p.z - k.z) >= ROAM.inR + m.r && !m.blocked?.(p.x, p.z)) { sp.x = p.x; sp.z = p.z; a.slots[m.id] = { ...sl, x: p.x, z: p.z } } }
      last = a
      return a
    },
    state: () => ({ layout: last.layout, lagYaw, speed, stopped: still > FORM.stopAfter, trail: trail.length, facing, sitting: !!sitAt }),
    last: () => last,
  }
}

// ── the one live formation every follower reads ─────────────────────────────────────────────────────────────────────
const roster = new Map<string, Member>()
const pos = new Map<string, Vec>()
const yaws = new Map<string, number>()   // M253: which way each really faces (the probe; the trot's convention, +z at 0)
const live = makeFormation(() => [...roster.values()], id => pos.get(id), { roam: true })   // M259 s2: the company roams
let tickedAt = -1, keeperWas: Vec | null = null
export function joinFormation(m: Member) { roster.set(m.id, m) }
export function leaveFormation(id: string) { roster.delete(id); pos.delete(id); yaws.delete(id); delete live.last().slots[id] }
export const inFormation = (id: string) => roster.has(id)
/** M126 s2: who walks in it, and where each really stands (the idle skits read both) */
export const formationMembers = (): Member[] => [...roster.values()]
export const formationPos = (id: string): Vec | undefined => pos.get(id)
/** Step the formation from where the keeper stands. Every follower calls it each frame; the first call in a frame (4 ms)
 *  does the work, so whoever draws first (a spirit or the Mana'mal) drives it and no page needs wiring. */
export function tickFormation(k: Keeper, now = typeof performance !== 'undefined' ? performance.now() : Date.now()): Assigned {
  if (tickedAt >= 0 && now - tickedAt < 4) return live.last()
  const dt = tickedAt < 0 ? 0 : (now - tickedAt) / 1000
  tickedAt = now; keeperWas = { x: k.x, z: k.z }
  const a = live.tick(k, dt, isIdle())
  if (typeof window !== 'undefined') {   // read-only probe for scripts/m259-roam-check.mts (and the retired m126-formation-check)
    const st = live.state(); (window as unknown as { __formation?: unknown }).__formation = {
      ...st, keeper: { x: k.x, z: k.z, yaw: k.yaw }, slots: a.slots, members: [...roster.values()].map(m => ({ id: m.id, kind: m.kind, r: m.r })),
      pos: Object.fromEntries(pos), yaw: Object.fromEntries(yaws),
    }
  }
  return a
}
export const formationSlot = (id: string): Slot | null => live.last().slots[id] ?? null
/** where a member really stands this frame (the probe reads it; M127 can too) */
export function reportFormationPos(id: string, x: number, z: number, yaw?: number) { if (roster.has(id)) { pos.set(id, { x, z }); if (yaw !== undefined) yaws.set(id, yaw) } }
/** M259 s3: a step of member `id` from `from` to (x, z) that would end inside another member's body (and nearer it than
 *  before) is refused, so two big spirits never overlap. Reads where each really stands (reportFormationPos). */
/** M259 s4: `keeper` = she walks to her FORMATION slot (not a fetch / a fight / a skit): the keeper is a body too, kept
 *  keeperNeed(r) off centre to centre, so a catch-up never runs through her nor a trot steps into her personal space */
export function formationCrowded(id: string, from: Vec, x: number, z: number, keeper = false): boolean {
  const me = roster.get(id); if (!me) return false
  const bodies: { x: number; z: number; r: number }[] = []
  if (keeper && keeperWas) bodies.push({ x: keeperWas.x, z: keeperWas.z, r: keeperNeed(me.r) - me.r })
  for (const m of roster.values()) { if (m.id === id) continue; const p = pos.get(m.id); if (p) bodies.push({ x: p.x, z: p.z, r: m.r }) }
  return stepCrowded(from, x, z, me.r, bodies)
}
/** M126: the ground's height as the first spirit knows it (a house floor, the stairs), or null = the page's own */
export function sharedY(x: number, z: number, near?: number): number | null {
  for (const m of roster.values()) if (m.kind === 'spirit' && m.y) return m.y(x, z, near)
  return null
}
/** a blocked test any member can lean on: the first spirit's (the garden's), but only where the keeper stands on ground it
 *  allows (off the plot a spirit's nav refuses everything, and that must not freeze the Mana'mal) */
export function sharedBlocked(k: Vec): Blocked | undefined {
  for (const m of roster.values()) if (m.kind === 'spirit' && m.blocked && !m.blocked(k.x, k.z)) return m.blocked
  return undefined
}

/** The Mana'mal's walk to its slot: sets off past `off` m and then keeps pace as long as the keeper walks (no stop-start);
 *  it has arrived after FORM.heelSettle s within 0.12 m with the keeper still. A catch-up gait over the keeper's own pace;
 *  every step lands free (tries headings either side), so it never walks through a wall, and it goes round the keeper. */
export type SlotWalker = { x: number; z: number; speed: number; moving: boolean; at?: number }
export function slotStep(s: SlotWalker, slot: Vec, keeperSpeed: number, dt: number, blocked?: Blocked, off: number = FORM.heelOff, keeper?: Vec & { r: number }): SlotWalker {
  const dx = slot.x - s.x, dz = slot.z - s.z, d = Math.hypot(dx, dz)
  let moving = s.moving, at = moving && d < 0.12 && keeperSpeed < FORM.moveOn ? (s.at ?? 0) + dt : 0
  if (!moving && d > off) moving = true
  if (at > FORM.heelSettle) { moving = false; at = 0 }
  const want = !moving ? 0 : d < 0.12 ? Math.min(9, keeperSpeed) : Math.min(9, 1.2 + keeperSpeed + d * 2.4)
  const speed = s.speed + (want - s.speed) * Math.min(1, dt * 6)
  if (speed < 1e-3 || d < 1e-4) return { x: s.x, z: s.z, speed, moving, at }
  const stp = Math.min(d, speed * dt), h0 = Math.atan2(dx, dz)
  // into the keeper's body = refused (a step that only takes it further out of them is fine)
  const onKeeper = (x: number, z: number) => { if (!keeper) return false; const n = Math.hypot(x - keeper.x, z - keeper.z); return n < keeper.r && n < Math.hypot(s.x - keeper.x, s.z - keeper.z) }
  for (let i = 0; i < 9; i++) {
    const h = h0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4, nx = s.x + Math.sin(h) * stp, nz = s.z + Math.cos(h) * stp
    if (!onKeeper(nx, nz) && (!blocked || !blocked(nx, nz))) return { x: nx, z: nz, speed, moving, at }
  }
  return { x: s.x, z: s.z, speed: 0, moving, at }
}

/** M126 s3b: HOME OFF AN IDLE SKIT (up to 6 m out): it hurries until it has been BACK.hold s in its place (`back` counts that
 *  down), and in REAL time: a frame longer than BACK.step is walked in several steps (each held to free ground), so a slow
 *  phone's return takes the same seconds as a fast one's. Its usual gait (slotStep) is not touched. */
export const BACK = { hold: 1.5, hurry: 4, near: 0.6, off: 0.3, step: 0.05, max: 0.3 } as const
export function homeStep(w: SlotWalker & { back: number }, slot: Vec, keeperSpeed: number, dtReal: number, blocked?: Blocked, keeper?: Vec & { r: number }): SlotWalker & { back: number } {
  let s: SlotWalker = w, back = w.back, left = Math.min(BACK.max, dtReal)
  while (left > 1e-6) {
    const dt = Math.min(BACK.step, left); left -= dt
    const near = Math.hypot(slot.x - s.x, slot.z - s.z) < BACK.near
    if (near) back -= dt
    s = slotStep(s, slot, keeperSpeed + (near ? 0 : BACK.hurry), dt, blocked, BACK.off, keeper)
  }
  return { ...s, back }
}
