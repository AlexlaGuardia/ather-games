// ── SETTLEMENT MOGLINS WHO SAY THE KEEPER'S NAME (BETA M436, Alex 12-05 via Magii 3a164bb: KEEP, Jin wires a trigger) ──────
// SIGNED by Alex 2026-12-04 (all MAIN): lark batch 12-04d › A5, athernyx CANON/game/shimmer-lines-batch-2026-12-04d.md, word
// for word (lines-m436.test.ts reads the canon file). `{KEEPER}` = the keeper's spoken name (folk-memory.ts › spokenName: the
// name the player CHOSE for this keeper, open.keeper.name.v1, filtered; never a login / account name; else the word 'Keeper').
//
// ★ TRIGGERS (moglinNameLine below; the hook use-folk-talk.tsx wires them):
//   - the FIRST hello of a talk with a settlement Moglin this page (helloFor rep 0):
//       a return visit to the settlement (M158's remembered greeting) -> M158's line, unchanged (one greeting, never two);
//       else a Moglin this keeper has MET (talked to before, folk-memory `m`) -> `return`;
//       else -> greet1 / greet2 / sit, picked by the Moglin's id (one Moglin keeps one greeting).
//   - a reopened talk on this page (rep >= 1) with a met Moglin -> `return`.
//   - after a trade (Digger barter) or a favour (bringing a Moglin what it needs) -> `thanks` (a HUD line, the Moglin speaking).
//   - the talk closes (Goodbye, Escape, walking off) -> `leave` (a HUD line).
//   Not the Glade's five (their own signed hello + repeat lines, as M158), not the Burrfolk (not a Moglin), not a refugee.
export const SIGNED = true

export const MOGLIN_NAME = {
  greet1: 'Hello, {KEEPER}. Mind the yard, I only just swept it.',
  greet2: '{KEEPER}! Come in, come in.',
  return: 'Back again, {KEEPER}. I thought that might be your step.',
  sit: 'Sit a moment, {KEEPER}, if you like.',
  thanks: 'Thank you, {KEEPER}. That was kind.',
  leave: 'Mind how you go, {KEEPER}.',
} as const
export type MoglinNameKey = keyof typeof MOGLIN_NAME
/** the three talk-open greetings, in pick order */
export const GREETS: readonly MoglinNameKey[] = ['greet1', 'greet2', 'sit']

/** Which named line opens this hello. `rep` = helloFor's count (undefined = a Back / card return: no greeting); `met` = this
 *  keeper has talked to this Moglin before; `remembered` = M158's return-visit greeting is due (it wins its slot). */
export function moglinNameKey(folkId: string, rep: number | undefined, met: boolean, remembered: boolean): MoglinNameKey | null {
  if (rep === undefined) return null
  if (rep === 0 && remembered) return null   // M158's line says hello; never two greetings
  if (met) return 'return'
  if (rep > 0) return null                   // a reopen with a Moglin never met (not reachable once rep 0 marks it met)
  let h = 0; for (let i = 0; i < folkId.length; i++) h = (h * 31 + folkId.charCodeAt(i)) >>> 0
  return GREETS[h % GREETS.length]
}

/** A named line, the name filled (split/join: a '$' in a name is never a replace pattern). */
export const moglinLine = (key: MoglinNameKey, name: string) => MOGLIN_NAME[key].split('{KEEPER}').join(name)
