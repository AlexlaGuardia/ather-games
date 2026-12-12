// ── THE DOOR PILL (BETA M568; lark 12-12e `door.prompt`, SIGNED by Alex 12-12 ALL MAIN, athernyx 15493da) ─────────────────
// /root/athernyx/CANON/game/shimmer-lines-batch-2026-12-12e.md. The line when the keeper's crosshair is on an enterable door:
// 'E · {NAME}' (replaces '{name} · E to go in'; walk 7 w1-13). Same shape as every other world pill (`E · talk to {NAME}`).
// A pad in hand swaps the leading 'E · ' for its button (shared/pad.ts padPrompt). Word for word: lines-12-12e.test.ts reads canon.
import { padPrompt } from '../shared/pad'

/** the signed MAIN, `{NAME}` = the door's canon name */
export const DOOR_PROMPT = 'E · {NAME}'
export const doorPrompt = (name: string, glyph: string | null = null) => padPrompt(DOOR_PROMPT.replace('{NAME}', name), glyph)
