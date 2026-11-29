// ── BETA M275 s1 (play, 2026-11-29): CHORD MATES SEE EACH OTHER IN THE GLADE ─────────────────────────────────────────────
// Alex 11-29: a veteran walks a newcomer (or a tester) through the tutorial. Canon (Magii #19770): the Glade is Greg's, one
// world place, not sealed; visibility is ours. So the Glade gets the Wilds' socket (open-mp.tsx, no new netcode), but ONLY in
// a chord: the zone is the party's private instance (shimmer-server party_instance_id), which strangers never match into, and
// a keeper with no chord opens no socket in the Glade at all (a stranger there is never shown, and never sees anyone).
// What is shared is presence only (body, nametag, the spirits who walk along: M259). Each keeper's tutorial (beats, grimoire,
// arch, Greg's talk) stays in their own save; nothing here reads or writes it.
import { GLADE_LOBBY } from './plot-visit'
import { OPEN_WILDS } from '../shared/open-mp'

export type ZoneKind = 'plot' | 'wilds' | 'glade'

/** Which socket zone the page joins: the Wilds = the public Wilds zone; the Glade = the chord's Glade room, or none without a
 *  chord; a plot = whatever the plot rules said (`plotMp`: a party plot / the cluster room, or none). */
export function openZoneFor(kind: ZoneKind, party: string | null | undefined, plotMp: string | null): string | null {
  if (kind === 'wilds') return OPEN_WILDS
  if (kind === 'glade') return party ? GLADE_LOBBY : null
  return plotMp
}
