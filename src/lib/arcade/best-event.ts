// M495 s3: a run that ends saves its best through the game's own save function, which calls announceBest(); the
// desk side panel (ArcadePanelFill) listens and re-reads at once, so its best never trails the over card's
// '✦ new best' (it used to wait for the next 2 s poll). Same tab only; the poll stays as the fallback.

export const BEST_EVENT = 'arcade:best'

export function announceBest(gameId?: string): void {
  try { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(BEST_EVENT, { detail: { gameId } })) } catch { /* no window */ }
}

/** Subscribe; returns the unsubscribe. A no-op on the server. */
export function onBest(cb: (gameId?: string) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const h = (e: Event) => cb((e as CustomEvent<{ gameId?: string }>).detail?.gameId)
  window.addEventListener(BEST_EVENT, h)
  return () => window.removeEventListener(BEST_EVENT, h)
}
