// M414 (Alex 12-04): the desktop table's bottom-left log = a turn counter over the LAST 3 moves, newest brightest.

/** opacity of the newest, middle and oldest of the three lines */
export const LOG_OPACITY = [1, 0.6, 0.32] as const

/** the last 3 log lines, oldest first, each with its opacity (newest = LOG_OPACITY[0]) */
export function lastMoves(log: readonly string[], keep = 3): { msg: string; opacity: number }[] {
  const recent = log.slice(-keep)
  return recent.map((msg, k) => ({ msg, opacity: LOG_OPACITY[recent.length - 1 - k] ?? LOG_OPACITY[LOG_OPACITY.length - 1] }))
}
