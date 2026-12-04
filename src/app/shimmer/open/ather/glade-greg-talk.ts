// M68 s2: GREG'S TUTORIAL TALK (plan Beat 1). The signed lines (glade-tutorial-lines.ts, by id) walked one bubble at a time,
// in FRONT of his ordinary talk (greg-talk.ts): welcome -> "Moglins?" / "Spirits?" -> both heard -> "The Wilds?". Once the
// Wilds are heard he is back to his usual talk, with the pending bark as its hello until the tour is walked (M155; Beat 2 = s4).
//
// ★ PURE. Every commit happens in a PICK, never on render: reaching a branch's LAST line marks it heard (leave there and it
//   still counts). M282 s2: the grimoire is no longer Beat 1's: its beat (greg.grimoire.1-4) runs the moment Greg has folded the
//   keeper's garden, and hands the grimoire on reaching `.2` (the caller gives it once, glade-tutorial.ts › gift).
//   A keeper who leaves mid-branch replays it from the top next time; the gift guard means nothing is handed twice.
// The keeper's "And then?" / goodbye are greg-talk.ts's ANSWERS (lark placeholders, already awaiting sign-off): no new lines here.
import type { TalkNode } from '../shared/npc-talk'
import { ANSWERS } from './greg-talk'
import { FOLD_TEXT } from './garden-fold'   // M282 s2: "To my garden", the grimoire beat's last answer
import { line } from './glade-tutorial-lines'
import { stageOfLine, type GregMapStage } from './greg-map'   // M236
import { answerGate, firstStepsOn, gift, gregScreen, heardWelcome, heardMoglins, heardSpirits, heardWilds, type Tut } from './glade-tutorial'

/** M146: Beat 2 (greg.b2): the gate favour, its two answers */
export type TutBranch = 'welcome' | 'moglins' | 'spirits' | 'wilds' | 'hub' | 'ask' | 'go' | 'wait' | 'grimoire' | 'seeds' | 'bed'
type Beat1 = 'welcome' | 'moglins' | 'spirits' | 'wilds'
export const ASK_LINES = 6
export interface TutCursor { b: TutBranch; i: number }
/** The signed line NUMBERS each branch walks (greg.b1.<branch>.N). M282 s2 (script 'Retires / moves'): Spirits? retired .3-.5
 *  (the grimoire left Beat 1), .6 stays as its closer. */
export const BRANCH_IDS: Readonly<Record<Beat1, readonly number[]>> = { welcome: [1, 2, 3, 4], moglins: [1, 2, 3], spirits: [1, 2, 6], wilds: [1, 2, 3, 4] }
export const BRANCH_LINES: Readonly<Record<Beat1, number>> = { welcome: 4, moglins: 3, spirits: 3, wilds: 4 }
/** M282 s2: the grimoire beat (greg.grimoire.1-4), and the line that hands it over ("My grimoire ... right down here."), 0-based:
 *  the hotbar arrow points at its slot while that line is up. */
export const GRIMOIRE_LINES = 4
export const GRIMOIRE_AT = 1
/** M282 s2: the grimoire beat is owed: a live keeper whose garden Greg has folded and who has not been handed the grimoire. Fires
 *  once (the hand-over records the gift); a keeper handed it in the old Beat 1 (before M282) never hears it, a legacy keeper never. */
export const grimoireOwed = (t: Tut): boolean => t.live && t.folded && !t.gifts.includes('grimoire')
/** ★ THE HOOK AFTER greg.grimoire.4: where the talk goes once the grimoire's last line is read. M282 s3: Greg's seed bag
 *  (greg.seeds), once: a live keeper who has not picked a Mana Seed yet. null = nothing chained: his last answer is the way home. */
export const afterGrimoire = (t: Tut): TutCursor | null => (t.live && t.bag !== 'done' ? { b: 'seeds', i: 0 } : null)
/** M282 s3: greg.seeds, 0-based: .1, .2 (its "And then?" opens the pick panel), then the reaction once a seed is picked. */
export const SEEDS_PICK = 1, SEEDS_REACT = 2
/** M282 s3: the seed bag is owed: the grimoire was handed (bag 'owed') and no seed is picked yet. A keeper who left mid-way
 *  (after the hand-over, or closed the panel) hears it from greg.seeds.1 at his next E; once picked, never. */
export const seedsOwed = (t: Tut): boolean => t.live && t.bag === 'owed'   // set with the grimoire's hand-over (handGrimoire)
/** M282 s4: Greg's spirit bed is owed: a live keeper whose seed bag is done (picked) and who has not been handed the bed. A keeper
 *  who picked before s4 shipped hears it at his next E; a legacy keeper (no seed bag) never. Once handed (bed 'done'), never. */
export const bedOwed = (t: Tut): boolean => t.live && t.bag === 'done' && t.bed !== 'done'
/** ★ THE HOOK AFTER greg.seeds.react: M282 s4 greg.bed, the spirit bed gift (once). null = his last answer is the way home. */
export const afterSeeds = (t: Tut): TutCursor | null => (bedOwed(t) ? { b: 'bed', i: 0 } : null)
/** M282 s4: greg.bed, 0-based: .1 (with its [SCENE]), .2 (then the way home). */
export const BED_LINES = 2
/** M282 s4: the spirit bed handed (the caller has put it in the bag): never again. */
export const bedGiven = (t: Tut): Tut => ({ ...t, bed: 'done' })
/** M155: the Wilds? line whose scene lights Bonn's marker, 0-based: reaching it sends the keeper (Greg's bark covers the last line) */
export const SENT_AT = 2
const CHOICE: Readonly<Record<'a' | 'b' | 'c', 'moglins' | 'spirits' | 'wilds'>> = { a: 'moglins', b: 'spirits', c: 'wilds' }

/** Where E at Greg starts, or null = his tutorial is done (or a legacy keeper): use his ordinary talk. */
export function tutStart(t: Tut): TutCursor | null {
  if (!t.live) return null
  if (grimoireOwed(t)) return { b: 'grimoire', i: 0 }   // M282 s2: first in the chain once the garden is folded
  if (seedsOwed(t)) return { b: 'seeds', i: 0 }   // M282 s3: the seed bag, left half-way: from the top
  if (bedOwed(t)) return { b: 'bed', i: 0 }   // M282 s4: the spirit bed, not yet handed (walked off on the reaction, or picked before s4)
  const s = gregScreen(t)
  // M146: the gate favour, once the tour is walked (never to a keeper past First Steps, nor one already at the settlement's work)
  if (s.kind === 'ask') return firstStepsOn(t) && t.m70 === 'none' ? { b: 'ask', i: 0 } : null
  return s.kind === 'welcome' ? { b: 'welcome', i: 0 } : s.kind === 'hub' ? { b: 'hub', i: 0 } : null
}

/** M146: his hello while First Steps is on: the pending bark until the tour is walked, then the gate bark. undefined = his own. */
export function firstStepsHello(t: Tut): string | undefined {
  if (!t.live) return undefined
  if (t.greg.wilds && gregScreen(t).kind === 'pending') return line('greg.b1.bark.pending')
  return firstStepsOn(t) && (t.b2 === 'accepted' || t.m70 !== 'none') ? line('greg.b2.bark.open') : undefined
}

export interface TutActs {
  /** the new tutorial state (save it) */
  set: (t: Tut) => void
  /** move the talk to `c`; null = the tutorial talk is over this time (close it) */
  go: (c: TutCursor | null) => void
  /** the grimoire beat reached `.2`: hand the grimoire (once; the caller owns the guard). Returns false if it could not (bag full). */
  grimoire: () => boolean
  /** M282 s2: through the garden's gate (the fold just opened it): the grimoire beat's last answer when nothing is chained after */
  home?: () => void
  /** M282 s3: greg.seeds.2's "And then?": open the pick panel (greg.seeds.ui.*). The caller records the pick and moves the talk to
   *  { b: 'seeds', i: SEEDS_REACT } (seedPicked). Absent = no panel here (the line stays put). */
  pickSeed?: () => void
  /** M282 s4: hand Greg's spirit bed (a Spirit Bed into the bag, then record it: bedGiven). Returns false if it could not (bag
   *  full: the talk stays put, the caller says why). Absent = no bed here (the talk does not move on). */
  bed?: () => boolean
  /** BETA M402 s6 (the spine's act 6, ?spine=1): greg.bed.2's answer is "And then?" into the spine's close (greg.t6.bed.3 on,
   *  ather/spine-fold.ts) instead of the way home. Absent = today's chain, unchanged. */
  afterBed?: () => void
}

const id = (b: Beat1, i: number) => `greg.b1.${b}.${BRANCH_IDS[b][i]}`
/** The chain's last answer: through the garden's gate when the caller offers it (M282 s2), else goodbye. */
const endOpts = (act: TutActs) => act.home ? [{ label: FOLD_TEXT.go, pick: () => { act.go(null); act.home!() } }] : [{ label: ANSWERS.bye, pick: () => act.go(null) }]
/** M282 s2+s3: the grimoire handed (greg.grimoire.2): the gift recorded, and Greg's seed bag owed from here on (a live keeper who
 *  has not picked yet), so a keeper who walks off before .4 hears the bag next time, never the grimoire again. */
export const handGrimoire = (t: Tut): Tut => { const g = gift(t, 'grimoire').t; return g.live && g.bag !== 'done' ? { ...g, bag: 'owed' } : g }
/** M282 s3: a Mana Seed picked from Greg's bag (the caller has put it in the bag): the bag is done, never again. */
export const seedPicked = (t: Tut): Tut => ({ ...t, bag: 'done' })

/** M282 s4: the spirit bed, handed once: true = in the bag (now, or already). */
const handBed = (t: Tut, act: TutActs): boolean => t.bed === 'done' || (!!act.bed && act.bed())

/** The hub's choices as talk options (and goodbye, so a keeper is never trapped in it). */
function hubOptions(t: Tut, act: TutActs) {
  const s = gregScreen(t)
  const ch = s.kind === 'hub' ? s.choices : []
  return [
    ...ch.map(c => ({ label: line(`greg.b1.choice.${c}`), pick: () => act.go({ b: CHOICE[c], i: 0 }) })),
    { label: ANSWERS.bye, pick: () => act.go(null) },
  ]
}

/** The node at cursor `c`. M236: a Wilds line also names the map stage it shows (greg-map.ts; the page draws it). */
export function tutNode(t: Tut, c: TutCursor, act: TutActs): TalkNode & { mapStage?: GregMapStage } {
  const node = tutNode0(t, c, act), st = stageOfLine(c.b, c.i)
  return st ? { ...node, mapStage: st } : node
}
function tutNode0(t: Tut, c: TutCursor, act: TutActs): TalkNode {
  if (c.b === 'hub') return { line: line('greg.b1.hub.back'), options: hubOptions(t, act) }
  if (c.b === 'grimoire') {
    const k = Math.max(0, Math.min(c.i, GRIMOIRE_LINES - 1)), scene = k === 0 ? line('greg.grimoire.scene') : undefined
    if (k < GRIMOIRE_LINES - 1) return { line: line(`greg.grimoire.${k + 1}`), scene, options: [{ label: ANSWERS.more, pick: () => advance(t, { b: 'grimoire', i: k }, act) }] }
    const nx = afterGrimoire(t)
    const opts = nx ? [{ label: ANSWERS.more, pick: () => act.go(nx) }] : endOpts(act)
    return { line: line(`greg.grimoire.${k + 1}`), options: opts }
  }
  if (c.b === 'seeds') {   // M282 s3: greg.seeds.1-2, the pick panel, greg.seeds.react
    if (c.i >= SEEDS_REACT) { const nx = afterSeeds(t); return { line: line('greg.seeds.react'), options: nx ? [{ label: ANSWERS.more, pick: () => { if (handBed(t, act)) act.go(nx) } }] : endOpts(act) } }
    if (c.i < SEEDS_PICK) return { line: line('greg.seeds.1'), scene: line('greg.seeds.scene'), options: [{ label: ANSWERS.more, pick: () => act.go({ b: 'seeds', i: SEEDS_PICK }) }] }
    return { line: line('greg.seeds.2'), options: [{ label: ANSWERS.more, pick: () => act.pickSeed?.() }] }
  }
  if (c.b === 'bed') {   // M282 s4: greg.bed.1-2. The bed goes into the bag as the reaction is answered (the script's trigger); a
    // keeper who walked off before that starts here (tutStart) and gets it as .1 is answered instead. Handed once (bedGiven).
    if (c.i < BED_LINES - 1) return { line: line('greg.bed.1'), scene: line('greg.bed.scene'), options: [{ label: ANSWERS.more, pick: () => { if (handBed(t, act)) act.go({ b: 'bed', i: 1 }) } }] }
    return { line: line('greg.bed.2'), options: act.afterBed ? [{ label: ANSWERS.more, pick: act.afterBed }] : endOpts(act) }
  }
  if (c.b === 'go' || c.b === 'wait') return { line: line(`greg.b2.${c.b}`), options: [{ label: ANSWERS.bye, pick: () => act.go(null) }] }
  if (c.b === 'ask') {
    const k = Math.max(0, Math.min(c.i, ASK_LINES - 1))
    const answer = (go: boolean) => ({ label: line(go ? 'greg.b2.choice.go' : 'greg.b2.choice.wait'), pick: () => { act.set(answerGate(t, go)); act.go({ b: go ? 'go' : 'wait', i: 0 }) } })
    return { line: line(`greg.b2.ask.${k + 1}`), options: k === ASK_LINES - 1 ? [answer(true), answer(false)] : [{ label: ANSWERS.more, pick: () => act.go({ b: 'ask', i: k + 1 }) }] }
  }
  const n = BRANCH_LINES[c.b], i = Math.max(0, Math.min(c.i, n - 1)), last = i === n - 1
  if (c.b === 'welcome' && last) return { line: line(id('welcome', i)), options: hubOptions(t, act) }   // .4 offers Moglins? / Spirits?
  if (last) {
    // the branch is over: back to the hub, or (after the Wilds) goodbye: he has sent you to Bonn (M155)
    const opts = c.b === 'wilds'
      ? [{ label: ANSWERS.bye, pick: () => act.go(null) }]
      : [{ label: ANSWERS.more, pick: () => act.go({ b: 'hub', i: 0 }) }]
    return { line: line(id(c.b, i)), options: opts }
  }
  return { line: line(id(c.b, i)), scene: c.b === 'wilds' && i === SENT_AT ? line('greg.b1.wilds.scene') : undefined, options: [{ label: ANSWERS.more, pick: () => advance(t, { b: c.b, i }, act) }] }
}

/** "And then?" on line `c.i`: commit whatever the NEXT line means, then move to it. */
export function advance(t: Tut, c: TutCursor, act: TutActs): void {
  if (c.b === 'grimoire') {
    const next = c.i + 1
    if (next >= GRIMOIRE_LINES) return
    if (next === GRIMOIRE_AT && !act.grimoire()) return   // bag full: stay on the line before (the caller says why)
    act.go({ b: 'grimoire', i: next }); return
  }
  if (c.b === 'hub' || c.b === 'ask' || c.b === 'go' || c.b === 'wait' || c.b === 'seeds' || c.b === 'bed') return
  const n = BRANCH_LINES[c.b], next = c.i + 1
  if (next >= n) return
  if (next === (c.b === 'wilds' ? SENT_AT : n - 1)) {
    const done = c.b === 'welcome' ? heardWelcome(t) : c.b === 'moglins' ? heardMoglins(t) : c.b === 'spirits' ? heardSpirits(t) : heardWilds(t)
    if (done !== t) act.set(done)
  }
  act.go({ b: c.b, i: next })
}

/** The grimoire gift, decided: `give` = put a Grimoire Pedestal in the bag. A keeper who already owns one (crafted from the
 *  old carpentry recipe, live from 782f98a1 until M68 s2) keeps THAT one as the pedestal and gets no second. */
export function grimoireGift(alreadyGiven: boolean, ownsPedestal: boolean): { record: boolean; give: boolean } {
  if (alreadyGiven) return { record: false, give: false }
  return { record: true, give: !ownsPedestal }
}

/** M123 s1: Greg hands the grimoire (its pedestal) to a keeper who has none, outside its own beat. Canon (CANON_GAPS 2026-11-22 Q1,
 *  RULED): the TABLET is the grimoire, Greg hands it over; the PEDESTAL is where it rests in the garden. A legacy keeper (no
 *  live tutorial: every gift already marked given) never heard Beat 1, so never got one: his ordinary talk offers it until
 *  the keeper owns one (bag, placed, or banked). M282 s2: a live keeper not yet handed it gets it in the grimoire beat (after the
 *  fold) instead, so this never doubles it. */
export function pedestalOwed(t: Tut | null, owns: boolean): boolean {
  if (owns) return false
  return !(t && t.live && !t.gifts.includes('grimoire'))
}
