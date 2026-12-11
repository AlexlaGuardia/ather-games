// ── THE TEACHING X CAST'S LINE (lark 12-10a F5 `teach:cast-fire`, SIGNED; wired by lark 12-10d D6) ───────────────────
// The Station opening's glove card ("Press X to cast", continent/station-open-view.tsx) arms ONE line for the cast it teaches;
// shared/use-casts.ts takes it at the miss point instead of the generic line. Teaching cast only: taken once, then the system
// line again. The signed line names Firestorm (the Star glove's cast), so another signature keeps the generic line.
// Test: shared/lines-12-10d.test.ts reads the canon file.
export const TEACH_CAST_FIRE = 'Firestorm · a line of fire, lit'

let armed = false, taken = false
/** the opening, every frame: true from the glove card until a little past it (the cast lands after the card moves on), false
 *  once the opening moves on. Once the line was taken it is never armed again on this page. */
export const armTeachCast = (on: boolean) => { armed = on && !taken }
/** use-casts at a cast that hit nothing: the teaching line for this cast, once, or null (the generic line) */
export function takeTeachCast(label: string): string | null {
  if (!armed || label !== 'Firestorm') return null
  armed = false; taken = true
  return TEACH_CAST_FIRE
}
