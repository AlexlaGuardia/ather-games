// ── MOREL'S FOLK PINGS (BETA M33 slice 3) ─────────────────────────────────────────────────────────────────────────────────
// Someone calls the keeper through the gem: Morel reports it on the message line ('Morel: Fennel says come by…') and that
// journal entry's MARKER lights (beacon + compass mark), without stealing the active line. Call it on the CHANGE that makes
// the call true (the first Rinnshop standing), never on a timer. PURE of React; checks read window.__morelPing (ids + marker).
import { hudSay } from './hud-say'
import { setPrefs, getJournal, markerOn } from './journal'
import { hasMet } from './met'

/** `from` = the NPC calling (their bubble name). Only someone the keeper has MET can call (Alex 11-19), unless `intro`: a call
 *  that IS the introduction (Fennel's first, when the Rinnshop stands: she has come to meet you). Returns whether it went. */
export function morelPing(entryId: string, line: string, from: string, intro = false): boolean {
  if (!intro && !hasMet(from)) return false
  hudSay(line, 'morel')
  setPrefs(p => ({ ...p, marker: { ...p.marker, [entryId]: true } }))
  if (typeof window === 'undefined') return true
  const g = window as unknown as { __morelPing?: { ids: string[]; marker: (id: string) => boolean } }
  g.__morelPing ??= { ids: [], marker: id => markerOn(getJournal().prefs, id) }
  g.__morelPing.ids.push(entryId)
  return true
}

// ── A TEXT THROUGH MOREL (BETA M501 s6, Alex 12-08: "Just a ping through morel from Otto like a text msg") ──────────────────
// A folk member's OWN words, carried by the gem like a text message: Morel's line (chime + pulse) reads
// 'Morel: Message from Otto: <their line>', it stays up as long as a chat line, and it lands in the ping log
// (window.__morelPing.log, what checks read). No journal marker: a text is not an errand. `intro` = the sender may write
// before a talk bubble marked them met (Otto's teacher lines: he is the one who taught the trade). Returns whether it went.
export const MOREL_MESSAGE_TTL = 10
export const morelMessageText = (from: string, line: string) => `Message from ${from}: ${line}`
export interface MorelLogEntry { from: string; line: string }
export function morelMessage(from: string, line: string, intro = false): boolean {
  if (!line || (!intro && !hasMet(from))) return false
  hudSay(morelMessageText(from, line), 'morel', MOREL_MESSAGE_TTL)
  if (typeof window === 'undefined') return true
  const g = window as unknown as { __morelPing?: { ids: string[]; marker: (id: string) => boolean; log?: MorelLogEntry[] } }
  g.__morelPing ??= { ids: [], marker: id => markerOn(getJournal().prefs, id) }
  ;(g.__morelPing.log ??= []).push({ from, line })
  return true
}
