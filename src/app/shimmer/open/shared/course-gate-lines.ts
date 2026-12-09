// ── BETA M521 (M510 walk 2 N3): THE START GATE CARD ──────────────────────────────────────────────────────────────────────
// ★ SIGNED lark 12-09b (Alex 12-09 via the hub; athernyx 31accf2, CANON/game/shimmer-lines-batch-2026-12-09b.md § (a)), MAIN, WORD FOR WORD.
// A newborn at the armed gate (0:00.0, par, 0/3) waited for a buzzer that never came: nothing said walking in starts it.
/** station:course-gate-card — the course is armed and the keeper has not crossed the start gate */
export const COURSE_GATE_CARD = 'Walk into the start gate to begin'
/** the batch's note: held ~4 s (game) after arming, so a keeper already walking in never sees it */
export const GATE_CARD_DELAY_S = 4
/** the card shows: armed this long, no 3-2-1 counting, no run */
export const gateCardOn = (o: { armedS: number; counting: boolean; running: boolean }) => !o.running && !o.counting && o.armedS >= GATE_CARD_DELAY_S
