// ── P1 11-30 (Alex live: "it sends me back to the garden" mid-Wilds): the cluster poll's two pure rules ─────────────────────────
// useCluster (cluster-panel.tsx) polls /api/cluster every 30 s (5 s around a change). A FAILED read (a deploy restarting the
// server = a 502 for a few seconds, a dropped connection) came back as `view: null`, i.e. "no cluster", and the next good read
// put the members back: page.tsx's M262 merge effect saw my cluster GAIN keepers and walked me home through the veil, from
// wherever I was (the Wilds included). A failed read says nothing about the cluster, so the last view stands.

/** a poll is usable only if both the cluster record and the session answered (getJson returns null on any failure) */
export function pollUsable(cluster: unknown, session: unknown): boolean {
  return cluster !== null && session !== null
}

/** M262: did my cluster GAIN a keeper between two member keys ('a|b|c', '' = none)? prev null = the page's first read, never a merge */
export function clusterGained(prev: string | null, next: string): boolean {
  if (prev === null) return false
  const was = prev ? prev.split('|').length : 0, now = next ? next.split('|').length : 0
  return now >= 2 && now > was
}
