// ── THE SPINE'S ACT 4 AT GREG: surprised, Gale Haven, THE SPLIT (BETA M402 s4; behind ?spine=1) ─────────────────────────
// Under the spine (shared/spine.ts act 4, the keeper came through the Rune Hold gate), E at Greg walks lark 12-03i T11-T14 in
// FRONT of all his other talk (lines: shared/spine-gate-lines.ts, signed):
//   intro  T11 (scene + 2 lines) -> "Where were you bound?" > Gale Haven. -> T12 (2 lines, the arch's scene) -> THE SPLIT
//   main   > Take care.          -> T13 (2 lines + scene). BETA M549: a goodbye before the tour = Greg NOT done: Spine.parted, the
//          split stays open, the marker + 'Talk to Greg.' on Greg; a re-talk = seg 'again': lark 12-11c's opener + THE SPLIT re-offered.
//   ask    > What is this place? -> T14 (3 lines + scene) -> glade:stay > Lead on. / > Another time.
//          Another time. = glade:stay-no -> parted too (M549: never stranded; a re-talk re-offers the split). Lead on. = split 'tour': 12-03k greg.t4.hub.open, then the live
//          Beat 1 hub (Moglins? / Spirits?, then The Wilds? and Greg sends the keeper to Bonn: glade-greg-talk.ts, unchanged).
// ★ PURE. Commits happen in a PICK. Without the flag (or off act 4) spineGregStart is null: Greg's live talk is untouched.
import type { TalkNode } from '../shared/npc-talk'
import { ANSWERS } from './greg-talk'
import type { Spine, Split } from '../shared/spine'
import { AGAIN_OPENER, HUB_OPEN, SPLIT_ASK, SPLIT_MAIN, STAY, STAY_NO, STAY_NO_PARTED, STAY_YES, T11, T11_SCENE, T12, T12_SCENE, T13, T13_SCENE_PARTED, T14, T14_SCENE,
  TAKECARE_BARK, WHERE_ANSWER, WHERE_BOUND } from '../shared/spine-gate-lines'

export type SGregSeg = 'scene' | 'intro' | 'again' | 'main' | 'ask' | 'stay-no' | 'bark' | 'hub'
export interface SGregCursor { seg: SGregSeg; i: number }

/** the intro's lines in order: T11 .1-.2, where-bound, T12 .1-.2 (the split is offered on the last) */
const INTRO = [T11[0], T11[1], WHERE_BOUND, T12[0], T12[1]] as const
export const WHERE_AT = 2
const ASK = [T14[0], T14[1], T14[2], STAY] as const

/** where E at Greg starts under the spine's act 4; null = not act 4's (his usual talk, incl. the live Beat 1 once on the tour) */
export function spineGregStart(s: Spine | null): SGregCursor | null {
  if (!s || s.done || s.act !== 4 || !s.glade) return null
  if (!s.split) return s.parted ? { seg: 'again', i: 0 } : { seg: 'scene', i: 0 }   // lark 12-10d D3: T11's scene first, as its own narrator box; M549: parted = THE SPLIT again
  return s.split === 'main' ? { seg: 'bark', i: 0 } : null
}

export interface SGregActs {
  go: (c: SGregCursor | null) => void
  /** THE SPLIT answered: record it (spine.ts chooseSplit) */
  split: (which: Split) => void
  /** "Lead on." after greg.t4.hub.open: into the live Beat 1 hub's branch `b` (the caller marks the welcome heard first) */
  hub: (b: 'moglins' | 'spirits') => void
  /** the hub's choice labels (the live Beat 1's signed greg.b1.choice.a / .b) */
  hubLabels: { a: string; b: string }
}

const bye = (act: SGregActs) => ({ label: ANSWERS.bye, pick: () => act.go(null) })
const more = (act: SGregActs, c: SGregCursor) => ({ label: ANSWERS.more, pick: () => act.go({ seg: c.seg, i: c.i + 1 }) })

/** lark 12-10d D3 (SIGNED MAIN): T11_SCENE prints as its own narrator box (no nameplate), a tap goes on; Greg's first bubble
 *  then holds only his line. The go-on label is the one the door talk already uses. */
export const GO_ON = '…'
export function spineGregNode(c: SGregCursor, act: SGregActs): TalkNode {
  if (c.seg === 'scene') return { line: '', scene: T11_SCENE, narrator: true, options: [{ label: GO_ON, pick: () => act.go({ seg: 'intro', i: 0 }) }] }
  const splitOpts = [
    { label: SPLIT_MAIN, pick: () => { act.split('main'); act.go({ seg: 'main', i: 0 }) } },
    { label: SPLIT_ASK, pick: () => act.go({ seg: 'ask', i: 0 }) },
  ]
  // BETA M549: re-talk after a goodbye before the tour: lark 12-11c (c) the re-talk opener (signed) with THE SPLIT again, no scene
  if (c.seg === 'again') return { line: AGAIN_OPENER, options: splitOpts }
  if (c.seg === 'intro') {
    const k = Math.max(0, Math.min(c.i, INTRO.length - 1)), line = INTRO[k]
    const scene = k === INTRO.length - 1 ? T12_SCENE : undefined   // lark 12-10d D3: T11's scene is its own box (seg 'scene')
    if (k === WHERE_AT) return { line, options: [{ label: WHERE_ANSWER, pick: () => act.go({ seg: 'intro', i: k + 1 }) }] }
    if (k === INTRO.length - 1) return { line, scene, options: splitOpts }
    return { line, scene, options: [more(act, { seg: 'intro', i: k })] }
  }
  if (c.seg === 'main') {
    const k = Math.max(0, Math.min(c.i, T13.length - 1))
    // lark 12-11c (a): 'Take care.' here always leaves Greg NOT done (M549 parted: the split only closes on the tour), so T13 plays
    // with no scene (the done-path T13_SCENE 'The arch brightens.' sent the eye to the gate)
    return k < T13.length - 1 ? { line: T13[k], options: [more(act, { seg: 'main', i: k })] } : { line: T13[k], scene: T13_SCENE_PARTED ?? undefined, options: [bye(act)] }
  }
  if (c.seg === 'ask') {
    const k = Math.max(0, Math.min(c.i, ASK.length - 1))
    if (k === ASK.length - 1) return { line: ASK[k], options: [
      { label: STAY_YES, pick: () => { act.split('tour'); act.go({ seg: 'hub', i: 0 }) } },
      { label: STAY_NO, pick: () => { act.split('main'); act.go({ seg: 'stay-no', i: 0 }) } },
    ] }
    return { line: ASK[k], scene: k === 2 ? T14_SCENE : undefined, options: [more(act, { seg: 'ask', i: k })] }
  }
  // lark 12-11c (b): 'Another time.' is before the tour too = the not-done branch's stay-no (the done-path STAY_NO_LINE points at the gate)
  if (c.seg === 'stay-no') return { line: STAY_NO_PARTED, options: [bye(act)] }
  if (c.seg === 'bark') return { line: TAKECARE_BARK, options: [bye(act)] }
  // 'hub': 12-03k 4b.1, once; then the live Beat 1 carries the hub (its re-talk opens on greg.b1.hub.back)
  return { line: HUB_OPEN, options: [
    { label: act.hubLabels.a, pick: () => act.hub('moglins') },
    { label: act.hubLabels.b, pick: () => act.hub('spirits') },
    bye(act),
  ] }
}
