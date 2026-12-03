// ── THE SETTLEMENT MOGLINS' REMEMBERED GREETINGS (BETA M158) ─────────────────────────────────────────────────────────────
// SIGNED by Alex 2026-12-03: lark batch 12-03c, athernyx CANON/game/shimmer-lines-batch-2026-12-03c.md (athernyx 2b41a89),
// word for word (signed-lines-m158.test.ts reads the canon file). `{KEEPER}` is the keeper's spoken name (folk-memory.ts ›
// spokenName: the player's own filtered keeper name, else 'Keeper'). Each slot is a POOL: a Moglin picks one by its id + the
// visit (folk-memory.ts › rememberLine), so the same Moglin does not repeat itself. Order = lark's ids (again.1 .. again.6).
export const SIGNED = true

export const REMEMBER = {
  /** the keeper's second to fourth visit to this settlement */
  again: [
    'Back again, {KEEPER}. I hoped you might be.',
    '{KEEPER}, there you are. Come and stand in the warm.',
    'Well now, {KEEPER}. You found your way back.',
    'Hello again, {KEEPER}. Good to see you.',
    '{KEEPER}, you came back. That makes my day a little brighter.',
    'Ah, {KEEPER}. A friendly face, and just in time.',
  ],
  /** a regular: OFTEN_VISITS visits or more */
  often: [
    '{KEEPER}! The place would feel odd without you now.',
    'There you are, {KEEPER}. We were just saying your name.',
    'Look who it is. {KEEPER} walks in like one of us.',
    '{KEEPER}, my friend. It is always a good day when you turn up.',
    'Here comes {KEEPER}, same as ever. Come in, come in.',
    '{KEEPER}! I had a feeling it was you.',
  ],
  /** a return after LONG_AWAY_MS or more away (wins over the two above) */
  longAway: [
    '{KEEPER}! We wondered where you had got to.',
    '{KEEPER}, you came back after all this time. I am so glad.',
    'It has been days and days, {KEEPER}. Welcome back.',
    '{KEEPER}, there you are at last. We kept your name warm.',
    'Oh, {KEEPER}! Away so long, and here you are.',
    '{KEEPER}, I thought I knew that walk. Welcome back.',
  ],
} as const
export type RememberSlot = keyof typeof REMEMBER
