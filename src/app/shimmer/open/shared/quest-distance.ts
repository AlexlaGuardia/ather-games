// ── BETA M521 (M510 walk 2 N7): THE QUEST LINE'S DISTANCE ─────────────────────────────────────────────────────────────
// It said '· here' under 100 m (22 m from Veyra's counter read 'here'), and 'here' again when the target had no spot at all
// (km 0). Now: 'here' only within reach, metres under a kilometre, km past it, and nothing when the target has no spot.
/** within this many metres the line says 'here' (the counter's / a door's reach, a little over) */
export const HERE_M = 6
/** the label after the quest text; null = no spot to measure to (the line shows the text alone) */
export function questDistLabel(km: number | null): string | null {
  if (km === null || !Number.isFinite(km)) return null
  const m = km * 1000
  if (m < HERE_M) return 'here'
  if (m < 1000) return `${Math.round(m)} m`
  return `${km.toFixed(1)} km`
}
