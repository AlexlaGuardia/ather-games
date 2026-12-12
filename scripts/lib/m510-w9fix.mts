// M510 walk 9 (a)-list fixes, read off a newborn walk's beats (scripts/m510-newborn-walk.mts beats.json). PURE: the driver prints the
// verdict at the end of a run; scripts/m510-w9fix-check.mts reads any beats.json (walk 9's, before the fix = the FAIL leg).
//   N1: the dial is asked ONCE. M194's line ('Click the glowing dial to see what your tool is for.') never shows once W6 runs for the
//       keeper; W6's own card must show (premise: the walk got to the dial).
//   N6: no Bag text stub while the pack is open (the Courser keys drew 'Cou'). Needs the recorder's bagStub field (walk 9 had none).
//   N7: no door line ('· E to go in' / '· E to look' / '· E for the deed') on the message log while a talk is up. Premise: a door line
//       was seen, and a talk was.
import { TOOL_BEAT_LINES } from '../../src/app/shimmer/open/ather/tool-beat'
import { WALK_LINES } from '../../src/app/shimmer/open/ather/walkthrough'

export interface W9Beat { game: number | null; s: { prompt?: string; messages?: string; say?: string[]; talk?: unknown; panels?: string[]; walk?: string; bagStub?: string[] }; shot?: string }
export interface W9Verdict { id: 'N1' | 'N6' | 'N7'; pass: boolean | null; why: string }
const DOOR = /· E (to go in|to look|for the deed)/
const at = (b: W9Beat) => `g ${b.game?.toFixed(1) ?? '?'}${b.shot ? ` ${b.shot}` : ''}`

export function w9fixVerdict(beats: readonly W9Beat[]): W9Verdict[] {
  const bs = beats.filter(b => b.s && Object.keys(b.s).length)
  const out: W9Verdict[] = []
  // N1
  const old = TOOL_BEAT_LINES.mouse, w6 = WALK_LINES.W6
  const oldAt = bs.filter(b => [b.s.prompt, b.s.messages, b.s.walk, ...(b.s.say ?? [])].some(t => t?.includes(old)))
  const w6At = bs.filter(b => b.s.walk?.includes(w6))
  const w6Seen = w6At.length > 0 || bs.some(b => b.s.walk !== undefined) ? w6At.length > 0 : null
  out.push({ id: 'N1', pass: oldAt.length ? false : w6Seen === null ? null : w6Seen,
    why: oldAt.length ? `M194 line shown ${oldAt.length}x (first ${at(oldAt[0])}) beside W6 (${w6At.length ? at(w6At[0]) : 'W6 not read'})`
      : w6Seen === null ? 'no M194 line; W6 card not recorded (old recorder)' : w6Seen ? `dial asked once: W6 only (${at(w6At[0])}), M194 line never shown` : 'W6 never shown (walk did not reach the dial?)' })
  // N6
  const bag = bs.filter(b => b.s.panels?.some(p => /bag/.test(p)))
  const measured = bag.filter(b => Array.isArray(b.s.bagStub))
  const stubbed = measured.filter(b => b.s.bagStub!.length)
  out.push({ id: 'N6', pass: !measured.length ? null : !stubbed.length,
    why: !bag.length ? 'Bag never open' : !measured.length ? `Bag open ${bag.length} beats, stubs not recorded (old recorder)`
      : stubbed.length ? `text stub(s) ${JSON.stringify(stubbed[0].s.bagStub)} at ${at(stubbed[0])}` : `Bag open ${measured.length} beats, every slot drew an icon` })
  // N7
  const doorSeen = bs.filter(b => DOOR.test(b.s.messages ?? '')), talks = bs.filter(b => b.s.talk)
  const bad = talks.filter(b => DOOR.test(b.s.messages ?? ''))
  out.push({ id: 'N7', pass: bad.length ? false : doorSeen.length && talks.length ? true : null,
    why: bad.length ? `door line "${bad[0].s.messages}" during a talk ${bad.length} beats (first ${at(bad[0])})`
      : `door line seen ${doorSeen.length} beats, ${talks.length} talk beats, none together` })
  return out
}
