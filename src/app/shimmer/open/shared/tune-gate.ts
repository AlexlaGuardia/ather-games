// The ?tune=1 dev surface (continent ] = +100,000 Marks; Ather ] / ⇧] skip game days, [ wipes the spread, V = test camera)
// is the OWNER's tool. Since M368 s3 the ledger's Marks are the account's real server purse, so a tune key a keeper could
// reach would print spendable Marks. Owner = /api/owner (useIsOwner, the ather_owner cookie); a local dev server
// (NODE_ENV !== 'production') stays open so lane previews can still tune. Non-owners on prod: ?tune=1 does nothing.

/** The URL asks for tune mode: `?tune` or `?tune=1` (anything but `0`). */
export function tuneAsked(search: string): boolean {
  const v = new URLSearchParams(search).get('tune')
  return v !== null && v !== '0'
}

/** Tune mode is ON: asked for in the URL AND (the owner, or a non-production build). */
export function tuneAllowed(search: string, isOwner: boolean, nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return tuneAsked(search) && (isOwner === true || nodeEnv !== 'production')
}
