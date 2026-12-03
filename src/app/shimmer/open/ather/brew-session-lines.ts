// ── THE PARTY BREWING SESSION LABELS (BETA M188 s5) ──────────────────────────────────────────────────────────────────────
// SIGNED by Alex 2026-12-03: lark batch 12-03d, athernyx CANON/game/shimmer-lines-batch-2026-12-03d.md (athernyx b17f223),
// MAIN column word for word, with 'saved' everywhere (signed-lines-m188.test.ts reads the canon file). Templates carry
// {potion} (the potion's name), {when} (lib/accounts/brewing-rules.ts › whenLabel: "in 12 min", "Tue 18:30"), {seats} (the
// taken seats, "Pally (Desk), Wren (Still)") and {name} (a keeper's account name). Fill them with brewLine().
export const SIGNED = true

export const BREW_SESSION_LINES = {
  /** the host's Alchemy Desk card, top line */
  'card.title': 'Your brewing of {potion}',
  /** same line, before the start time */
  'card.when': 'starts {when}',
  /** same line, at or past the start time */
  'card.due': 'due now',
  /** second line, when someone has a seat */
  'card.seats': 'Saved for: {seats}.',
  /** second line, no seat taken */
  'card.empty': 'Nobody has taken a seat yet.',
  /** the Desk button */
  'card.start': 'Start the brewing',
  /** Chordstone step row: a step kept for another keeper */
  'seat.kept': 'saved for {name}',
  /** step row: your own seat */
  'seat.mine': 'your seat',
  /** step row: the host's own step, the host viewing */
  'seat.hostMine': 'your step',
  /** step row: the host's step, a guest viewing */
  'seat.hostGuest': "the host's step",
  /** step row: anyone may take it (the batch's "plain, keep") */
  'seat.open': 'open',
  /** refusal: a guest asks for a step the host kept */
  'refuse.host': 'The host keeps that step for now.',
  /** refusal: a step kept for another keeper */
  'refuse.kept': 'That step is saved for {name} a little longer.',
} as const

export type BrewLineId = keyof typeof BREW_SESSION_LINES
export function brewLine(id: BrewLineId, vars: Partial<Record<'potion' | 'when' | 'seats' | 'name', string>> = {}): string {
  return BREW_SESSION_LINES[id].replace(/\{(potion|when|seats|name)\}/g, (m, k: 'potion' | 'when' | 'seats' | 'name') => vars[k] ?? m)
}
