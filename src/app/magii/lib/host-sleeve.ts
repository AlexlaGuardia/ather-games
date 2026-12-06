// BETA M490 FIX s2 (Alex 12-06 eve): the card BACKS on the table are the HOST's sleeve; a player who joins sees the host's sleeves.
// The host is whoever sits first: the table server (shimmer-server main.py) keeps THAT sitter's `collection` param for the whole
// table and hands it to every joiner. So the host's sleeve rides on that same field, as a suffix: `<deck>__<sleeve>`. No server
// change: the server keeps [A-Za-z0-9_-] up to 32 chars, and a deck ref (17) + `__` + the longest sleeve id stays inside it.
// Classic sends the deck alone (byte for byte what it sent before). Pure, no React.
import { DEFAULT_SLEEVE, isSleeve } from './store'

export const SLEEVE_SEP = '__'
/** the table server's own cleaning of the param (main.py: alnum + '-_', 32 chars, 'tavern' when empty) */
export const SERVER_MAX = 32
export function serverClean(s: string | null | undefined): string {
  return Array.from(s || 'tavern').filter(c => /[A-Za-z0-9_-]/.test(c)).join('').slice(0, SERVER_MAX) || 'tavern'
}

/** what a sitter sends as `collection`: the deck it brings plus its sleeve (only if it fits whole; classic = the deck alone) */
export function bringDeck(collection: string, sleeve: string | null | undefined): string {
  if (!isSleeve(sleeve) || sleeve === DEFAULT_SLEEVE) return collection
  const field = `${collection}${SLEEVE_SEP}${sleeve}`
  return field.length <= SERVER_MAX ? field : collection
}

/** the table's field split back: the deck it deals (what the rest of the page reads) and the host's sleeve (classic when none) */
export function splitHostDeck(field: string | null | undefined): { collection: string | null; sleeve: string } {
  if (!field) return { collection: field ?? null, sleeve: DEFAULT_SLEEVE }
  const at = field.lastIndexOf(SLEEVE_SEP)
  if (at <= 0) return { collection: field, sleeve: DEFAULT_SLEEVE }
  const tail = field.slice(at + SLEEVE_SEP.length)
  return isSleeve(tail) ? { collection: field.slice(0, at), sleeve: tail } : { collection: field, sleeve: DEFAULT_SLEEVE }
}
