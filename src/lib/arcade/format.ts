// M495 s3: ONE number format for every player-facing arcade score / count (HUD, ready card, over card, canvas text,
// side panel, daily board). Thousands get a comma ('7,490'), whatever the browser locale, so the canvas, the cards
// and the side panel always print the same string for the same number. Scores are whole numbers: a fraction rounds.

/** 7490 -> '7,490', 999 -> '999', -12000 -> '-12,000', NaN / Infinity -> '0'. */
export function fmtScore(n: number): string {
  if (!Number.isFinite(n)) return '0'
  const r = Math.round(n)
  const neg = r < 0
  const s = String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return neg ? `-${s}` : s
}
