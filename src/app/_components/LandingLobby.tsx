'use client'
// M411 s1 (Alex 12-04): THE LANDING LOBBY. A tab on the right edge of the Ather hero; clicking it opens a full-screen
// lobby: your keeper in the middle (click it to pick another of your keepers, or Create new -> the birth ritual), empty
// chord slots left and right (placeholders: s2 wires invites + green lights, s3 the spirit trio behind each keeper), and
// READY, which goes in by the same door the hero's Play uses.
//
// GATE: a signed-in save owner AND the site owner (useIsOwner) until Alex looks. Everyone else renders null and fetches
// nothing extra: /api/owner is only asked once a save owner has resolved, so a signed-out visitor's page is unchanged.
//
// No new systems: the keeper list, swap and New keeper are lib/keeper-roster (the Keepers section's calls); a swap here
// happens BEFORE the game page boots, so there is no live page to reload, and Ready / Create new are full navigations
// (the game's readers load from storage at boot).
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { saveOwner, saveOwnerResolved, SAVE_OWNER_EVENT } from '@/lib/save-slot'
import { ensureRoster, readRoster, addKeeper, swapKeeper, keeperBirthRune, keeperName, ROSTER_CAP, type Roster } from '@/lib/keeper-roster'
import { RUNES } from '@/app/shimmer/play3d/birth/runes.data'
import { carrySpine } from './spine-carry'
import { chordMates, lobbyKeepers, showLobby, stageSeats, type LobbyKeeper, type StageMember } from './landing-lobby-model'
import { getLook, refreshLook } from '@/app/shimmer/open/shared/look-store'
import { unpackLook, type Look } from '@/app/shimmer/open/shared/keeper-look'
import { ownDress } from '@/app/shimmer/open/shared/own-dress'
import { storedParty, PARTY_EVENT } from '@/lib/party'
import { usePartyLobby, type LobbyDress } from '@/lib/party-lobby'
import { useAccount } from '@/lib/accounts/use-account'
import { selfPlayerId } from '@/app/shimmer/play3d/multiplayer'
import { followIds } from '@/app/shimmer/open/ather/spirit-follow'
import { getBook } from '@/app/shimmer/open/ather/spirit-panels'
import { speciesOf } from '@/app/shimmer/open/ather/spirit-seeds'
import { decodeTrio, trioEntry, TRIO_MAX, type TrioEntry } from '@/app/shimmer/open/ather/spirit-share'
import type { Seat } from './LandingStage'

// M411 fix: the stage (three.js) loads only when the lobby opens, so the landing page's bundle stays as it was
const LandingStage = dynamic(() => import('./LandingStage'), { ssr: false })
type Member = StageMember<Look, TrioEntry>

/** Your following spirits (the grimoire's Follow, the same three the Ather draws round you), owner-tier looks (this lobby is owner-only). */
function myTrio(): TrioEntry[] {
  try {
    const pots = getBook().pots
    return followIds().map(id => { const p = pots[id]; return p?.bloomed ? trioEntry(speciesOf(p.seed), p, true) : null })
      .filter((e): e is TrioEntry => !!e).slice(0, TRIO_MAX)
  } catch { return [] }
}
/** THE HARNESS (checks + Alex's look shots only): window.__landingLobby.chord([{ id, name, look: packed look, trio: [{ sp, el?, aw? }] }])
 *  stands stand-in mates on the stage. M411 s4: the stage's mates are the REAL chord (ChordLink); the harness exists only in an
 *  automated browser (navigator.webdriver: the checks' puppeteer), so a player's stage never holds a stand-in. */
const harnessOn = () => typeof navigator !== 'undefined' && navigator.webdriver === true
const LOOKS = new Map<string, Look | null>()   // one Look per pack, so re-staging the same mate never rebuilds their body
const lookOf = (pack: unknown): Look | null => {
  if (typeof pack !== 'string') return null
  if (!LOOKS.has(pack)) LOOKS.set(pack, unpackLook(pack))
  return LOOKS.get(pack) ?? null
}
function parseMates(raw: unknown): Member[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((m): Member[] => {
    const o = (m ?? {}) as { id?: unknown; name?: unknown; look?: unknown; trio?: unknown }
    if (typeof o.id !== 'string' || typeof o.name !== 'string') return []
    return [{ id: o.id, name: o.name, look: lookOf(o.look), trio: decodeTrio({ t: o.trio ?? [] }) ?? [], you: false }]
  })
}

/** M411 s2: THE REAL CHORD. Mounted only while the lobby is open AND this browser is in a chord (lib/party's code), so the
 *  landing page opens no socket otherwise. It joins the party lobby (the same roster the game's chord tab reads; `look` stays
 *  the browser id the server matches a guest's seat by) and sends this keeper's DRESS (packed look + trio) as its own message,
 *  which the server cleans and caps (shimmer-server lobby.clean_dress). Mates' dresses come back on every roster change, so a
 *  mate joining, re-dressing or leaving moves the stage live; this side decodes them again (unpackLook / decodeTrio). */
function ChordLink({ code, dress, onMates }: { code: string; dress: LobbyDress; onMates: (m: Member[]) => void }) {
  const account = useAccount()
  const [me, setMe] = useState<string | null>(null)
  useEffect(() => { setMe(selfPlayerId()) }, [])
  const userId = account.session?.user_id ?? null
  const lobby = usePartyLobby({ code: me && userId ? code : null, userId, name: account.session?.username ?? '', zone: 'landing', look: me ?? '', dress })
  const members = lobby.state?.members
  useEffect(() => {
    onMates(members ? chordMates(members, { id: lobby.you ?? userId, browser: me }, lookOf, t => decodeTrio({ t })) : [])
  }, [members, lobby.you, userId, me])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onMates([]), [])   // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

const GOLD = '#d4a843'
const TOUCH_ONLY_HIDDEN = '[@media(pointer:coarse)_and_(not_(any-pointer:fine))]:hidden'

function useSaveOwner(): string | null {
  const [owner, setOwner] = useState<string | null>(null)
  useEffect(() => {
    const on = () => setOwner(saveOwnerResolved() ? saveOwner() : null)
    on()
    window.addEventListener(SAVE_OWNER_EVENT, on)
    return () => window.removeEventListener(SAVE_OWNER_EVENT, on)
  }, [])
  return owner
}

/** useIsOwner, but only asked once someone is signed in (a signed-out visitor makes no extra request). */
function useOwnerFlag(signedIn: boolean): boolean {
  const [isOwner, setIsOwner] = useState(false)
  useEffect(() => {
    if (!signedIn) return
    let alive = true
    fetch('/api/owner', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : { owner: false }))
      .then((d: { owner?: boolean }) => { if (alive && d.owner) setIsOwner(true) })
      .catch(() => {})
    return () => { alive = false }
  }, [signedIn])
  return isOwner
}

const runeOf = (owner: string) => (id: string) => {
  const rid = keeperBirthRune(id, owner)
  return rid ? RUNES.find(x => x.id === rid)?.name ?? rid : null
}
const glowOf = (rune: string | null) => RUNES.find(x => x.name === rune)?.glow ?? GOLD

export default function LandingLobby({ playHref }: { playHref: string }) {
  const owner = useSaveOwner()
  const isOwner = useOwnerFlag(!!owner)
  const [open, setOpen] = useState(false)
  const [picking, setPicking] = useState(false)
  const [roster, setRoster] = useState<Roster | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [mates, setMates] = useState<Member[]>([])   // harness-staged stand-ins (automated checks + look shots only)
  const [chord, setChord] = useState<Member[]>([])   // M411 s2: the real chord's mates (ChordLink)
  const [party, setParty] = useState<string | null>(null)
  const [youTrio, setYouTrio] = useState<TrioEntry[] | null>(null)   // harness override of your trio (a test account has none)
  const [lookRev, setLookRev] = useState(0)
  useEffect(() => {
    if (!open || !harnessOn()) return
    const w = window as unknown as { __landingLobby?: unknown }
    w.__landingLobby = {
      chord: (list: unknown) => setMates(parseMates(list)),
      trio: (t: unknown) => setYouTrio(decodeTrio({ t }) ?? null),
    }
    return () => { delete w.__landingLobby }
  }, [open])

  useEffect(() => { setRoster(owner ? ensureRoster(owner) : null) }, [owner])
  useEffect(() => {   // the chord code, read only while open (no ?party side effects on the landing page)
    if (!open) return
    const sync = () => setParty(storedParty())
    sync()
    window.addEventListener(PARTY_EVENT, sync); window.addEventListener('storage', sync)
    return () => { window.removeEventListener(PARTY_EVENT, sync); window.removeEventListener('storage', sync) }
  }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (picking) setPicking(false); else setOpen(false) } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, picking])

  const seats = useMemo((): Seat[] => {
    if (!open || !owner || !roster) return []
    const me = lobbyKeepers(roster, id => keeperName(id, owner), runeOf(owner))[0]
    return stageSeats<Look, TrioEntry>({ id: me.id, name: me.label, look: getLook(), trio: youTrio ?? myTrio(), you: true }, [...chord, ...mates])
  }, [open, owner, roster, chord, mates, youTrio, lookRev])   // eslint-disable-line react-hooks/exhaustive-deps
  const dress = useMemo((): LobbyDress | null => {
    const you = seats.find(s => s.member?.you)?.member
    return you ? ownDress(you.look, you.trio) : null   // the same dress the game sends (shared/own-dress)
  }, [seats])

  if (!showLobby(owner, isOwner) || !owner || !roster) return null
  const cards = lobbyKeepers(roster, id => keeperName(id, owner), runeOf(owner))
  const onStagePick = (id: string) => {
    // picking the keeper already in the light: yours opens your other keepers (swap / Create new), as the card did
    if (id === roster.active && (selected === null || selected === id)) setPicking(p => !p)
    setSelected(id)
  }
  const enter = () => { window.location.href = carrySpine(playHref, window.location.search) }   // BETA M402: ?spine rides in
  const pick = (id: string) => {
    if (id !== roster.active && swapKeeper(id, owner)) { refreshLook(); setLookRev(r => r + 1); setRoster(readRoster(owner)); setSelected(id) }
    setPicking(false)
  }
  const createNew = () => {
    const id = addKeeper(owner)
    if (id && swapKeeper(id, owner)) enter()   // an empty keeper has no birth rune, so the game's birth gate runs the ritual
  }

  return (
    <>
      <button
        type="button"
        data-testid="lobby-handle"
        aria-label="Open lobby"
        onClick={() => setOpen(true)}
        className={`${TOUCH_ONLY_HIDDEN} absolute top-1/2 right-0 z-30 flex h-28 w-7 -translate-y-1/2 items-center justify-center rounded-l-lg border border-r-0 opacity-60 backdrop-blur-md transition hover:w-9 hover:opacity-100`}
        style={{ borderColor: `${GOLD}66`, background: 'rgba(5,6,14,0.6)', color: GOLD }}
      >
        <svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M9 2 2 10l7 8" /></svg>
      </button>

      {open && (
        <div data-testid="lobby" role="dialog" aria-modal="true" aria-label="Lobby"
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden bg-[#05060e]/95 backdrop-blur-md">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_55%,rgba(212,168,67,0.12),transparent_60%)]" />
          <button type="button" data-testid="lobby-close" aria-label="Close lobby" onClick={() => { setPicking(false); setOpen(false) }}
            className="absolute top-5 right-6 z-10 text-3xl leading-none text-text/50 transition hover:text-text">×</button>

          {party && dress && <ChordLink code={party} dress={dress} onMates={setChord} />}
          {/* M411 s2: × sits ABOVE the stage (z-10): the stage's box is later in the DOM and covered it, so the × never took a click */}
          {/* M411 fix: the chord on one stage (four places, the picked keeper in the spotlight), no cards */}
          <div className="absolute inset-x-0 top-0 bottom-[140px] [mask-image:linear-gradient(to_bottom,black_78%,transparent)]">
            <LandingStage seats={seats} selected={selected} onPick={onStagePick} />
          </div>
          <div className="flex-1" />

          {picking && (
            <div data-testid="lobby-picker" className="relative mb-2 flex max-w-4xl flex-wrap items-center justify-center gap-3">
              {cards.slice(1).map(k => <KeeperCard key={k.id} k={k} onClick={() => pick(k.id)} testid="lobby-pick" />)}
              {roster.keepers.length < ROSTER_CAP && (
                <button type="button" data-testid="lobby-create" onClick={createNew}
                  className="font-[family-name:var(--font-game)] flex h-[132px] w-[104px] items-center justify-center rounded-xl border border-dashed px-2 text-xs font-semibold tracking-[0.18em] uppercase transition hover:brightness-125"
                  style={{ borderColor: `${GOLD}77`, color: GOLD }}>
                  Create new
                </button>
              )}
            </div>
          )}

          <button type="button" data-testid="lobby-ready" onClick={enter}
            className="font-[family-name:var(--font-game)] relative mt-4 mb-12 rounded-md px-14 py-4 text-lg font-bold tracking-[0.3em] text-[#05060e] uppercase shadow-[0_0_40px_rgba(212,168,67,0.4)] transition hover:brightness-110"
            style={{ background: GOLD }}>
            Ready
          </button>
        </div>
      )}
    </>
  )
}

function KeeperCard({ k, big, onClick, testid }: { k: LobbyKeeper; big?: boolean; onClick: () => void; testid: string }) {
  const glow = glowOf(k.rune)
  return (
    <button type="button" data-testid={testid} data-keeper={k.id} data-active={k.active ? '1' : '0'} onClick={onClick}
      className={`flex flex-col items-center justify-end rounded-xl border p-3 text-center transition hover:brightness-125 ${big ? 'h-[300px] w-[220px]' : 'h-[132px] w-[104px]'}`}
      style={{ borderColor: `${glow}aa`, background: `radial-gradient(circle at 50% 38%, ${glow}55, rgba(5,6,14,0.9) 70%)`, boxShadow: big ? `0 0 50px ${glow}44` : undefined }}>
      <span data-testid="lobby-keeper-label" className={`font-display truncate ${big ? 'text-3xl' : 'text-base'} max-w-full`}>{k.label}</span>
      {k.rune && k.rune !== k.label && <span className="mt-1 text-xs text-text/60">{k.rune}</span>}
    </button>
  )
}

