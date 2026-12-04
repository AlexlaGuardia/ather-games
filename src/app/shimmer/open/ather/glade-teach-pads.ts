// ── BETA M404 s1: THE GLADE PADS, one station per Moglin, at a pad beside them (behind ?spine=1) ──────────────────────
// Alex 12-03 (docs/plans/tutorial-spine-2026-12-03.md act 4): each Moglin teaches the keeper ONE station, at a pad beside
// them, so the keeper stands close and uses it there. Teachers RULED (athernyx fc3d9c3): Hazel = Woodwork, Sax = Stone,
// Yarrow = Rinn (hands over her WORN rinstick), Fennel = Hearth, Tess + Mallow = Herb, Otto = Smith. Pad names = rooms.ts
// ROOMS (M378, 12-03a); the pad's station = that room kind. The Smith pad is PLACED only: the metal-binding system (upkeep,
// mana efficiency OR sharpness, fc3d9c3) is a later row, nothing new is gated on it here.
// The old Glade rooms (builder `room:` pieces in glade-edits.json) stand far from their teachers and open nothing: with the
// flag on they are HIDDEN (filtered at draw, never deleted from the layer); without it the live Glade is untouched.
// Lines: lark 12-03k (teach / done per pad) + 12-03l (the first rinstick redone, 'Your First Catch'), SIGNED by Alex
// 12-03 eve, VERBATIM; glade-teach-pads.test.ts reads both canon files. PURE (no React, no three, no DOM but the guarded save).
import type { RoomKind } from './rooms'
import { RINQUEST_STEPS, hasStick, type RinQuest } from './rinquest'
import type { Station } from './station-queue'
import { parsePadFarm, type PadFarm } from './visit-farm'

export type PadId = 'woodwork' | 'stone' | 'rinn' | 'hearth' | 'herb' | 'smith'
export type Teacher = 'hazel' | 'sax' | 'yarrow' | 'fennel' | 'tess' | 'mallow' | 'otto'
export interface TeachPad { pad: PadId; room: RoomKind; teachers: readonly Teacher[]; /** whose side the pad stands at */ at: Teacher; teach: string; done: string }

/** pad <-> teacher (fc3d9c3) and the 12-03k line ids each pad fires (`pad:teach:<pad>` / `pad:done:<pad>`) */
export const TEACH_PADS: readonly TeachPad[] = [
  { pad: 'woodwork', room: 'carpentry', teachers: ['hazel'], at: 'hazel', teach: 'hazel.b1.teach', done: 'hazel.b1.done' },
  { pad: 'stone', room: 'stonemason', teachers: ['sax'], at: 'sax', teach: 'sax.b1.teach', done: 'sax.b1.done' },
  { pad: 'rinn', room: 'rinnshop', teachers: ['yarrow'], at: 'yarrow', teach: 'yarrow.b1.teach', done: 'yarrow.b1.done' },
  { pad: 'hearth', room: 'cooking', teachers: ['fennel'], at: 'fennel', teach: 'fennel.b1.teach', done: 'fennel.b1.done' },
  { pad: 'herb', room: 'farm', teachers: ['tess', 'mallow'], at: 'mallow', teach: 'tess.b1.teach', done: 'mallow.b1.done' },
  { pad: 'smith', room: 'smith', teachers: ['otto'], at: 'otto', teach: 'otto.b1.teach', done: 'otto.b1.done' },
]
export const padOf = (id: PadId) => TEACH_PADS.find(p => p.pad === id)!
export const padOfTeacher = (t: Teacher) => TEACH_PADS.find(p => p.teachers.includes(t)) ?? null

/** lark 12-03k + 12-03l, SIGNED by Alex 2026-12-03 eve (athernyx 8a39829), verbatim. Speaker in `who`. */
export const PAD_LINES: Readonly<Record<string, { who: string | null; text: string }>> = {
  'hazel.b1.teach': { who: 'Hazel', text: 'Planks and cord, set on the pad. See what you can make.' },
  'hazel.b1.done': { who: 'Hazel', text: 'That joint will hold. Somebody measured twice.' },
  'sax.b1.teach': { who: 'Sax', text: 'Stone on the pad. Cut it slow.' },
  'sax.b1.done': { who: 'Sax', text: 'Hm. It sits where you put it.' },
  'yarrow.b1.teach': { who: 'Yarrow', text: 'Scraps on the pad, and a little patience. Out comes bait.' },
  'yarrow.b1.done': { who: 'Yarrow', text: 'That will bring a rinn. The casting is yours.' },
  'yarrow.t4.stick.scene': { who: null, text: 'Yarrow takes her own rinstick from the rack, its grip worn dark, and holds it out.' },
  'yarrow.t4.stick.1': { who: 'Yarrow', text: 'My old one. It is worn, but it will do the work.' },
  'yarrow.t4.stick.2': { who: 'Yarrow', text: 'A rinn is not a pet, Keeper. That stick is for the filleting, and the filleting is yours.' },
  'yarrow.t4.stick.bark': { who: 'Yarrow', text: 'It is worn, not weak. Go and cast it.' },
  'fennel.b1.teach': { who: 'Fennel', text: 'A catch on the pad, and let the hearth do the rest.' },
  'fennel.b1.done': { who: 'Fennel', text: 'There. The spirits will be asking for more.' },
  'tess.b1.teach': { who: 'Tess', text: 'A seed in the pad, and look in on it. Beds like being noticed.' },
  'mallow.b1.done': { who: 'Mallow', text: 'Something grew. Bring it to my counter and I will take a look.' },
  'otto.b1.teach': { who: 'Otto', text: 'Your tools are Ather wood. Here on the pad, we bind metal to them.' },
  'otto.b1.done': { who: 'Otto', text: 'Sharper, or kinder on your mana. Either way, the fitting wants its upkeep.' },
  // 12-03l: Your First Catch
  'rinstick.t1.toast': { who: null, text: 'Yarrow\'s worn rinstick. It is yours now.' },
  'rinstick.log.title': { who: null, text: 'Your First Catch' },
  'rinstick.log.step1': { who: null, text: 'Yarrow gave you her worn rinstick. Cast it at the water and bring Fennel your first catch.' },
  'rinstick.log.done': { who: null, text: 'Quest done: Your First Catch. You have your first rinstick.' },
  'fennel.rinstick.close.scene': { who: null, text: 'Fennel takes it in both hands and holds it up to the light like it might be rare.' },
  'fennel.rinstick.close.1': { who: 'Fennel', text: 'Oh, look at you. First catch, and it\'s a good one.' },
  'fennel.rinstick.close.2': { who: 'Fennel', text: 'Yarrow\'s old stick has done you proud. Come back hungry.' },
  'fennel.rinstick.close.thanks': { who: 'Fennel', text: 'Don\'t thank me. Thank Yarrow for the stick. Then eat.' },
  'fennel.rinstick.close.leave': { who: 'Fennel', text: 'Pot\'s on. It\'s always on.' },
  'fennel.rinstick.b3': { who: 'Fennel', text: 'A stick\'s only half. Go and ask the water for the rest.' },
}
export const padLine = (id: string) => PAD_LINES[id]?.text ?? ''

// ── where a pad stands: beside its teacher, on the side AWAY from the nearest other Glade person ─────────────────────
export const PAD_W = 2.2, PAD_D = 1.6
/** sideways from the teacher's feet to the pad's centre (m), and how far toward where they face */
export const PAD_SIDE = 2.6, PAD_AHEAD = 0.6
/** E reaches a pad from this far (its centre) */
export const PAD_REACH = 2.2
export interface Spot { x: number; z: number; yaw: number }
export interface PadSpot extends Spot { pad: PadId }
/** `yaw` = three's rotation-y of the Moglin (facing +z turned by yaw): forward (sin yaw, cos yaw), right (cos yaw, -sin yaw). */
export function padBeside(teacher: Spot, others: readonly { x: number; z: number }[]): Spot {
  const fx = Math.sin(teacher.yaw), fz = Math.cos(teacher.yaw), rx = Math.cos(teacher.yaw), rz = -Math.sin(teacher.yaw)
  const at = (s: number) => ({ x: teacher.x + rx * PAD_SIDE * s + fx * PAD_AHEAD, z: teacher.z + rz * PAD_SIDE * s + fz * PAD_AHEAD })
  const clear = (p: { x: number; z: number }) => Math.min(Infinity, ...others.map(o => Math.hypot(o.x - p.x, o.z - p.z)))
  const L = at(-1), R = at(1)
  return { ...(clear(L) > clear(R) ? L : R), yaw: teacher.yaw }
}
/** every pad's spot, from where the Glade's people stand (glade-cluster gladePeople). A missing teacher = no pad. */
export function teachPadSpots(people: readonly ({ who: string } & Spot)[]): PadSpot[] {
  const out: PadSpot[] = []
  for (const p of TEACH_PADS) {
    const t = people.find(q => q.who === p.at); if (!t) continue
    out.push({ pad: p.pad, ...padBeside(t, [...people.filter(q => q !== t), ...out]) })
  }
  return out
}
export function nearestPad(pads: readonly PadSpot[], x: number, z: number, reach = PAD_REACH): PadSpot | null {
  let best: PadSpot | null = null, d = reach
  for (const p of pads) { const e = Math.hypot(p.x - x, p.z - z); if (e <= d) { d = e; best = p } }
  return best
}

// ── the pad's lesson: teach line on the first visit, done line on the first use ─────────────────────────────────────
/** `used` = pads whose FIRST REAL CRAFT is done (s2: the done line fires on it, not on a bare Use); `handed` = pads whose teacher
 *  has handed the starter inputs (visit-station.ts handStarter, once); `st` = each visiting bench's station state (M404 s2) */
export interface PadsSave { v: 1; used: PadId[]; /** M404 s5: pads whose teach line the keeper has HEARD (the pad's panel opened) */ heard?: PadId[]; handed?: PadId[]; st?: Partial<Record<PadId, Station>>; /** M404 s3: the Herb pad's own bed (visit-farm.ts), keyed to the PAD */ fm?: { herb?: PadFarm } }
export const PADS_KEY = 'open.gladepads.v1'
export const freshPads = (): PadsSave => ({ v: 1, used: [] })
export function parsePads(raw: unknown): PadsSave {
  const o = raw as PadsSave | null
  const ids = new Set(TEACH_PADS.map(p => p.pad))
  if (!(o && o.v === 1 && Array.isArray(o.used))) return freshPads()
  const heard = Array.isArray(o.heard) ? [...new Set(o.heard.filter(u => ids.has(u)))] : []
  const handed = Array.isArray(o.handed) ? [...new Set(o.handed.filter(u => ids.has(u)))] : []
  const st = o.st && typeof o.st === 'object' ? Object.fromEntries(Object.entries(o.st).filter(([k, v]) => ids.has(k as PadId) && v && typeof v === 'object')) as PadsSave['st'] : undefined
  const herb = o.fm && typeof o.fm === 'object' ? parsePadFarm(o.fm.herb) : null
  return { v: 1, used: [...new Set(o.used.filter(u => ids.has(u)))], ...(heard.length ? { heard } : {}), ...(handed.length ? { handed } : {}), ...(st && Object.keys(st).length ? { st } : {}), ...(herb ? { fm: { herb } } : {}) }
}
export const padUsed = (s: PadsSave, id: PadId) => s.used.includes(id)
/** the keeper uses the pad: the first use fires its done line (`fresh`), a repeat changes nothing */
export function usePad(s: PadsSave, id: PadId): { s: PadsSave; fresh: boolean } {
  return padUsed(s, id) ? { s, fresh: false } : { s: { ...s, used: [...s.used, id] }, fresh: true }
}
/** M404 s5 (Alex 12-04, ruling A): the keeper HEARD the pad's teach line (its panel opened). Idempotent. */
export function hearPad(s: PadsSave, id: PadId): PadsSave {
  return (s.heard ?? []).includes(id) ? s : { ...s, heard: [...(s.heard ?? []), id] }
}
/** the pad counts as VISITED: its teach line heard, or its first real craft done (a pre-s5 save that used it) */
export const padVisited = (s: PadsSave, id: PadId) => padUsed(s, id) || (s.heard ?? []).includes(id)
/** the lines the pad's panel shows: the teach line until used, then the done line */
export const padSays = (s: PadsSave, id: PadId) => { const p = padOf(id); return PAD_LINES[padUsed(s, id) ? p.done : p.teach] }

// ── YOUR FIRST CATCH (12-03l): Yarrow's worn rinstick -> a catch -> Fennel. Rides the first-rinstick save (rinquest.ts) so
// the tool load (rinsticks.ts hasStick) and Fennel's catch step stay the one path; the shed-scale steps are RETIRED. ─────
/** the retired shed-scale quest (rinquest steps meet / dusk / scale / bind, Fennel's gift .1-.3, B1/B2) runs only off the flag */
export const shedScaleQuestOn = (spine: boolean) => !spine
export const CATCH_STEP = RINQUEST_STEPS.findIndex(s => s.id === 'catch')
/** the Rinn pad's first use: Yarrow hands over her worn rinstick (12-03k yarrow.t4.stick.*). Already holding a stick (a
 *  pre-M22 keeper, or the old quest done) = nothing changes. Else the quest stands at its CATCH step with the stick in hand. */
export function yarrowHandsStick(q: RinQuest): { q: RinQuest; handed: boolean } {
  if (hasStick(q)) return { q, handed: false }
  return { q: { v: 1, state: 'active', step: CATCH_STEP, stick: true }, handed: true }
}
/** the hand-over's lines, in order (the toast last) */
export const STICK_SCRIPT = ['yarrow.b1.done', 'yarrow.t4.stick.scene', 'yarrow.t4.stick.1', 'yarrow.t4.stick.2', 'rinstick.t1.toast'] as const
/** Fennel takes the first catch (12-03l Step C), or (no catch yet) the B3 bark */
export const CATCH_CLOSE = { scene: 'fennel.rinstick.close.scene', lines: ['fennel.rinstick.close.1', 'fennel.rinstick.close.2'], thanks: 'fennel.rinstick.close.thanks', leave: 'fennel.rinstick.close.leave', none: 'fennel.rinstick.b3' } as const
/** The journal under the flag: the 12-03l log lines. */
export function firstCatchEntry(q: RinQuest): { title: string; note: string; struck: boolean } | null {
  if (q.state === 'done') return { title: padLine('rinstick.log.title'), note: padLine('rinstick.log.done'), struck: true }
  if (q.state === 'active' && q.step === CATCH_STEP && q.stick) return { title: padLine('rinstick.log.title'), note: padLine('rinstick.log.step1'), struck: false }
  return null
}

/** 12-03l Step C as a talk (shared/npc-talk TalkNode shape). `page`: 0 she takes it (scene + .1), 1 .2, 2 the thanks, 3 Pot's on.
 *  `take` commits the quest (Fennel has the catch) on the last goodbye, never mid-talk (the old fennelTalk's shape); no catch = the B3 bark. Answer labels: 'Thank
 *  you.' and '(leave)' are the signed choices; `more` / `bye` = the shipped ANSWERS.more / fennelBye. */
export function catchTalk(page: number, hasCatch: boolean, acts: { goto: (p: number) => void; close: () => void; take: () => void }, labels: { more: string; bye: string }) {
  const bye = { label: labels.bye, pick: acts.close }
  if (!hasCatch) return { line: padLine(CATCH_CLOSE.none), options: [bye] }
  if (page <= 0) return { scene: padLine(CATCH_CLOSE.scene), line: padLine(CATCH_CLOSE.lines[0]), options: [{ label: labels.more, pick: () => acts.goto(1) }] }
  if (page === 1) return { line: padLine(CATCH_CLOSE.lines[1]), options: [{ label: 'Thank you.', pick: () => acts.goto(2) }, { label: '(leave)', pick: () => acts.goto(3) }] }
  if (page === 2) return { line: padLine(CATCH_CLOSE.thanks), options: [{ label: '(leave)', pick: () => acts.goto(3) }] }
  return { line: padLine(CATCH_CLOSE.leave), options: [{ label: labels.bye, pick: () => { acts.take(); acts.close() } }] }
}
