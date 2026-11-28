// BETA M264 (play, 2026-11-28): AWAKENING IS A MOMENT, NOT A SILENT SWAP. When her save is about to flip to awakened (autoAwaken
// after a dish / as her panel opens, or the owner's Force), play the M254 evolution moment (evolve-moment.ts: shell, flash + swap
// at the peak, burst, settle) from her second form into her awakened model, then a caption naming her new form (AWAKEN_WORDS,
// a placeholder for @lark). Call BEFORE the save write, as beginEvolve asks. No replay on reload: it fires only on the write that
// awakens her (awakenedNow: next awakened, prev not), and a reload finds her already awakened.
import type { Species } from '../../spirits/spirit'
import { hudSay } from '../shared/hud-say'
import { beginEvolve, EVOLVE_TOTAL } from './evolve-moment'
import { awakenedNow, AWAKEN_WORDS } from './spirit-awaken'
import type { Pot } from './spirit-seeds'

/** her awakening moment, if `next` awakens her. True = it played (or its caption was said). */
export function playAwakening(id: string, sp: Species, prev: Pot | undefined, next: Pot | null | undefined): boolean {
  const a = awakenedNow(prev, next, sp)
  if (!a) return false
  const say = () => hudSay(AWAKEN_WORDS.awakened(a.name), 'caption')
  if (beginEvolve(id, a.el)) setTimeout(say, EVOLVE_TOTAL * 1000)   // the caption once she has settled into her new form
  else say()   // ?evofx=0, or a moment already playing: the line still comes
  return true
}
