// ── THE EXCHANGE ATTENDANTS' WORDS (BETA M228 s1). ★ ALL PLACEHOLDERS for @lark: plain functional words, no lore. The attendants
// are Moglins (canon world/gates.md › LINGSTON IS THE GRAND EXCHANGE), nameless until named, so the plate says what they do.
import { BENJI, WEND } from './lingston'

export const HALL_TALK = {
  name: 'Exchange attendant',                    // plate + prompt (placeholder, @lark)
  hello: 'The book is open. Buy or sell?',       // greeting (placeholder, @lark)
  offers: 'Current offers',                      // answers (plain labels, @lark)
  search: 'Search for an item',
  mine: 'My orders',
  bye: 'Goodbye',
} as const
/** M383 s1: the plate + prompt name for a counter spot: Benji (canon, he keeps the ATC), Wend (canon, the Co.'s warm face) or a nameless attendant */
export const counterName = (i: number) => (i === BENJI ? 'Benji' : i === WEND ? 'Wend' : HALL_TALK.name)   // M385 s5: Wend (canon, LOCKED)
