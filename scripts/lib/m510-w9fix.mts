// M510 walk 9 (a)-list fixes, read off a newborn walk's beats (scripts/m510-newborn-walk.mts beats.json). PURE: the driver prints the
// verdict at the end of a run; scripts/m510-w9fix-check.mts reads any beats.json (walk 9's, before the fix = the FAIL leg).
//   N1: the dial is asked ONCE. M194's line ('Click the glowing dial to see what your tool is for.') never shows once W6 runs for the
//       keeper; W6's own card must show (premise: the walk got to the dial).
//   N6: no Bag text stub while the pack is open (the Courser keys drew 'Cou'). Needs the recorder's bagStub field (walk 9 had none).
//   N7: no door line ('· E to go in' / '· E to look' / '· E for the deed') on the message log while a talk is up. Premise: a door line
//       was seen, and a talk was.
import { TOOL_BEAT_LINES } from '../../src/app/shimmer/open/ather/tool-beat'
import { WALK_LINES } from '../../src/app/shimmer/open/ather/walkthrough'
import { WALK_LINES as GREG_WALK, WALK_SPEAKER, WALK_SETOFF, WALK_FOLLOW_QUEST } from '../../src/app/shimmer/open/ather/greg-walk-lines'
import { doorPrompt } from '../../src/app/shimmer/open/business/door-prompt'

//   lark 12-12e (SIGNED ALL MAIN 12-12):
//   M568: the door pill is 'E · {NAME}' (doorPrompt), never '{name} · E to go in'. Premise: a door was in reach (recorder `door`) or
//         the old line was seen (walk 9 = FAIL).
//   N2f:  'Follow Greg.' on the tracker while Greg walks the keeper (recorder `gwalk`; old beats: a stop line of his on the log), and
//         not after his handoff (back to 'Talk to Bonn.'). Premise: the tracker was read during the walk.
//   N2s:  his set-off line 'Greg: Bonn's this way. Come along.' on the log, said once a walk (gwalk.said), before his first stop line.
export interface W9Beat { game: number | null; s: { prompt?: string; messages?: string; say?: string[]; talk?: unknown; panels?: string[]; walk?: string; bagStub?: string[]
  objective?: string; door?: string; gwalk?: { on: boolean; said: string[] } | null }; shot?: string }
export interface W9Verdict { id: 'N1' | 'N6' | 'N7' | 'M568' | 'N2f' | 'N2s'; pass: boolean | null; why: string }
const DOOR = /· E (to go in|to look|for the deed)/
const OLD_DOOR = /· E to go in/
const greg = (l: string) => `${WALK_SPEAKER}: ${l}`
const STOP_LINES = (['walk-1', 'walk-2', 'walk-3', 'walk-4'] as const).map(id => greg(GREG_WALK[id][0]))
const HANDOFF = greg(GREG_WALK['walk-handoff'][0]), SETOFF = greg(WALK_SETOFF)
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
  // N7 (12-12e: the door line is now 'E · {NAME}': a name seen at a door counts too)
  const names = [...new Set(bs.map(b => b.s.door).filter((x): x is string => !!x))]
  const isDoorLine = (m: string) => DOOR.test(m) || names.some(nm => m.includes(doorPrompt(nm)))
  const doorSeen = bs.filter(b => isDoorLine(b.s.messages ?? '')), talks = bs.filter(b => b.s.talk)
  const bad = talks.filter(b => isDoorLine(b.s.messages ?? ''))
  out.push({ id: 'N7', pass: bad.length ? false : doorSeen.length && talks.length ? true : null,
    why: bad.length ? `door line "${bad[0].s.messages}" during a talk ${bad.length} beats (first ${at(bad[0])})`
      : `door line seen ${doorSeen.length} beats, ${talks.length} talk beats, none together` })
  // M568: the door pill
  const oldDoor = bs.filter(b => OLD_DOOR.test(b.s.messages ?? ''))
  const atDoor = bs.filter(b => b.s.door), pill = atDoor.filter(b => (b.s.messages ?? '').includes(doorPrompt(b.s.door!)))
  out.push({ id: 'M568', pass: oldDoor.length ? false : atDoor.length ? pill.length > 0 : null,
    why: oldDoor.length ? `old door line on the log ${oldDoor.length} beats ("${oldDoor[0].s.messages!.match(/[^·]*· E to go in/)?.[0]?.trim()}", ${at(oldDoor[0])})`
      : atDoor.length ? `${pill.length}/${atDoor.length} beats at a door show "${pill.length ? doorPrompt(pill[0].s.door!) : doorPrompt(atDoor[0].s.door!)}"${pill.length ? ` (${at(pill[0])})` : ' never'}` : 'no door in reach recorded' })
  // N2f: the follow quest
  const recorded = bs.some(b => b.s.gwalk)
  const walking = (b: W9Beat) => recorded ? !!b.s.gwalk?.on && !b.s.gwalk.said.includes('walk-handoff') : STOP_LINES.some(l => (b.s.messages ?? '').includes(l))
  const after = (b: W9Beat) => recorded ? !!b.s.gwalk?.said.includes('walk-handoff') : (b.s.messages ?? '').includes(HANDOFF)
  const wq = bs.filter(b => walking(b) && b.s.objective), aq = bs.filter(b => after(b) && b.s.objective)
  const q = (b: W9Beat) => b.s.objective!.replace(/^▲\s*/, '')   // the pill's arrow glyph reads first
  // the tracker re-reads on its own 250 ms tick (quest-line.tsx SpineQuestLine): the FIRST beat the handoff line shows may still hold
  // the old step (prod 12-12 1412: g 249.6 line, g 249.7 'Talk to Bonn.'); every beat after it must not
  const a0 = bs.findIndex(after)
  const wBad = wq.filter(b => !q(b).startsWith(WALK_FOLLOW_QUEST)), aBad = aq.filter(b => bs.indexOf(b) !== a0 && q(b).startsWith(WALK_FOLLOW_QUEST))
  out.push({ id: 'N2f', pass: wBad.length || aBad.length ? false : wq.length ? true : null,
    why: wBad.length ? `tracker "${wBad[0].s.objective}" while Greg walks (${wBad.length}/${wq.length} beats, first ${at(wBad[0])})`
      : aBad.length ? `"${WALK_FOLLOW_QUEST}" still up after the handoff (${at(aBad[0])})`
      : wq.length ? `"${WALK_FOLLOW_QUEST}" ${wq.length} walk beats (first ${at(wq[0])}), back to "${aq.find(b => bs.indexOf(b) !== a0)?.s.objective ?? '(not read after)'}" after the handoff` : 'tracker not read during the walk' })
  // N2s: the set-off line
  const so = bs.filter(b => (b.s.messages ?? '').includes(SETOFF)), st1 = bs.findIndex(b => STOP_LINES.some(l => (b.s.messages ?? '').includes(l)))
  const saidN = Math.max(0, ...bs.map(b => b.s.gwalk?.said.filter(x => x === 'walk-setoff').length ?? 0))
  const walked = recorded ? bs.some(b => b.s.gwalk?.on) : st1 >= 0
  const first = so.length ? bs.indexOf(so[0]) : -1
  out.push({ id: 'N2s', pass: !walked ? null : so.length > 0 && (st1 < 0 || first <= st1) && (!recorded || saidN === 1),
    why: !walked ? 'Greg never walked' : !so.length ? `set-off line never on the log (first stop line ${st1 >= 0 ? at(bs[st1]) : 'none'})`
      : `set-off on the log ${at(so[0])}${st1 >= 0 ? `, first stop line ${at(bs[st1])}` : ''}${recorded ? `, said ${saidN}x` : ''}` })
  return out
}
