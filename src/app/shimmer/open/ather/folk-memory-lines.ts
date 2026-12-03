// ── THE SETTLEMENT MOGLINS' REMEMBERED GREETINGS (BETA M158) ─────────────────────────────────────────────────────────────
// ⚠ UNSIGNED PLACEHOLDERS: build text, NOT lark's. Every line here is owed to @lark (cozy register, no em dashes) and Alex's
// sign-off; `SIGNED` flips to true only when Alex signs the set. `{KEEPER}` is the keeper's spoken name (folk-memory.ts ›
// spokenName: the player's own filtered keeper name, else 'Keeper'). Each slot is a POOL: lark may write as many as wanted,
// a Moglin picks one by its id + the visit (folk-memory.ts › rememberLine), so the same Moglin does not repeat itself.
export const SIGNED = false

export const REMEMBER = {
  /** the keeper's second to fourth visit to this settlement */
  again: ['Back again, {KEEPER}.'],
  /** a regular: OFTEN_VISITS visits or more */
  often: ['{KEEPER}! You are here so often now.'],
  /** a return after LONG_AWAY_MS or more away (wins over the two above) */
  longAway: ['{KEEPER}, it has been a long while.'],
} as const
export type RememberSlot = keyof typeof REMEMBER
