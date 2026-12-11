'use client'
// M109 s3 (sprites, 2026-11-23, owner + ?spirits=3d only): THE GRIMOIRE'S ROSTER FACE. Sees every bloomed spirit (every
// bloomed planter in the book), and per spirit: ask along / let roam (the PARTY, up to 8, spirit-party.ts) and call (she
// comes to the keeper on her own legs). Manages, never stores (glossary > Grimoire; Magii RULED 9b4dfe8): no verb here holds
// a spirit anywhere. Words on this face are functional UI labels, SIGNED in lark batch 11-23b §A (athernyx 2ac7da7).
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { HearthButton, H } from '../../ui/hearth'
import { hudSay } from '../shared/hud-say'
import { speciesOf, homeOf, featuredAt } from './spirit-seeds'
import { potFormName } from './spirit-awaken'
import { useBook } from './spirit-panels'
import { useSpiritsDev } from './spirit-model'
import { PARTY_MAX, askAlong, letRoam, partyIds, spiritCall, callHome, subscribeParty } from './spirit-party'
import { followIds, liveSpirits, subscribeFollow } from './spirit-follow'
import { BED_UI } from './planter-lines'
import { PARTY_UI, PARTY_FULL_LINE, calledLine } from './party-spirit-lines'
import { useOwnerFlag } from './use-owner-flag'
import { keeperSpiritIcon } from './spirit-icons'   // M564 s2: her model icon on her row

/** the signed words (batch 11-23b §A) live in party-spirit-lines.ts; re-exported for spirit-talk's E-on-her ask */
export { PARTY_FULL_LINE }
const L = PARTY_UI

const EMPTY: readonly string[] = []
/** M542 s3: `rule` = the thin divider on top (the book face's roster sits under the pages; the grimoire's party view has none). M542 s1: `focus` = the spirit picked on the grimoire's bed grid: her row is lit and scrolled into view (the party panel opened on her). */
export function SpiritRoster({ onClose, focus, rule = true }: { onClose: () => void; focus?: string; rule?: boolean }) {
  const on = useSpiritsDev(), owner = useOwnerFlag()
  const focusRow = useRef<HTMLDivElement>(null)
  useEffect(() => { focusRow.current?.scrollIntoView({ block: 'nearest' }) }, [focus])
  const book = useBook()
  const party = useSyncExternalStore(subscribeParty, partyIds, () => EMPTY)
  const follow = useSyncExternalStore(subscribeFollow, followIds, () => EMPTY)
  if (!on) return null
  const all = Object.entries(book.pots).filter(([k, p]) => p.bloomed && !k.startsWith('carried:')).sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1))
  // M124 s1 (RULED ce34508): grouped by spirit bed (beds numbered by their first bloom; the 'Bed n' label is signed, batch 11-24c A)
  const beds: string[] = []
  for (const [k] of all) { const h = homeOf(k); if (!beds.includes(h)) beds.push(h) }
  const rows = beds.flatMap(bed => [bed, ...all.filter(([k]) => homeOf(k) === bed)] as const)
  const live = new Set(liveSpirits().map(s => s.id))
  return (
    <div data-roster data-roster-rule={rule ? '1' : '0'} style={{ display: 'grid', gap: 6, ...(rule ? { borderTop: `1px solid ${H.inkSoft}33`, paddingTop: 10 } : null) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontWeight: 700 }}>{L.party}</span>
        <span data-party-count={party.length} style={{ fontSize: 13, color: H.inkSoft, fontVariantNumeric: 'tabular-nums' }}>{party.length} / {PARTY_MAX}</span>
      </div>
      {!all.length && <div style={{ fontSize: 13, fontStyle: 'italic', color: H.inkFaint }}>{L.none}</div>}
      <div style={{ display: 'grid', gap: 4, maxHeight: 260, overflowY: 'auto' }}>
        {rows.map(r => {
          if (typeof r === 'string') { const n = beds.indexOf(r) + 1
            return <div key={`bed:${r}`} data-roster-bed={r} style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: H.inkSoft, marginTop: n > 1 ? 4 : 0 }}>{BED_UI.group(n)}</div> }
          const [id, pot] = r, featured = featuredAt(book.pots, book.featured, homeOf(id)) === id
          const sp = speciesOf(pot.seed), name = sp ? potFormName(sp, pot) : '?', inP = party.includes(id), withYou = follow.includes(id)
          return (
            <div key={id} ref={id === focus ? focusRow : undefined} data-roster-focus={id === focus ? '1' : undefined} data-roster-spirit={id} data-species={sp ?? ''} data-roster-name={name} data-in-party={inP ? '1' : '0'} data-bed={homeOf(id)} data-featured={featured ? '1' : '0'}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 8, background: id === focus ? 'rgba(255,226,150,.85)' : 'rgba(255,250,240,.6)', boxShadow: id === focus ? 'inset 0 0 0 2px #d9a441' : 'inset 0 0 0 1px rgba(58,39,22,.14)', fontSize: 13 }}>
              {(src => src ? <img data-roster-icon src={src} alt="" width={28} height={28} draggable={false} style={{ objectFit: 'contain', flexShrink: 0 }} /> : <span style={{ width: 28, flexShrink: 0 }} />)(keeperSpiritIcon(sp, pot, owner, 28))}
              <span style={{ fontWeight: 700, color: H.ink }}>{name}</span>
              <span style={{ fontSize: 11, color: H.inkFaint }}>{withYou ? L.withYou : inP ? L.inParty : L.roaming}</span>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                <span data-act={inP ? 'roam' : 'ask'}><HearthButton small onClick={() => { if (inP) letRoam(id); else if (!askAlong(id)) hudSay(PARTY_FULL_LINE, 'info', 4) }}>{inP ? L.roam : L.ask}</HearthButton></span>
                <span data-act="call"><HearthButton small onClick={() => { if (live.has(id)) spiritCall.add(id); else callHome(id); hudSay(calledLine(name), 'info', 3); onClose() }}>{L.call}</HearthButton></span>
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
