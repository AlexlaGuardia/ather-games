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
import { useEffect, useState } from 'react'
import { saveOwner, saveOwnerResolved, SAVE_OWNER_EVENT } from '@/lib/save-slot'
import { ensureRoster, readRoster, addKeeper, swapKeeper, keeperBirthRune, keeperName, ROSTER_CAP, type Roster } from '@/lib/keeper-roster'
import { RUNES } from '@/app/shimmer/play3d/birth/runes.data'
import { carrySpine } from './spine-carry'
import { CHORD_SLOTS_PER_SIDE, lobbyKeepers, showLobby, type LobbyKeeper } from './landing-lobby-model'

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

  useEffect(() => { setRoster(owner ? ensureRoster(owner) : null) }, [owner])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (picking) setPicking(false); else setOpen(false) } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, picking])

  if (!showLobby(owner, isOwner) || !owner || !roster) return null
  const cards = lobbyKeepers(roster, id => keeperName(id, owner), runeOf(owner))
  const active = cards[0]
  const enter = () => { window.location.href = carrySpine(playHref, window.location.search) }   // BETA M402: ?spine rides in
  const pick = (id: string) => {
    if (id !== roster.active && swapKeeper(id, owner)) setRoster(readRoster(owner))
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
            className="absolute top-5 right-6 text-3xl leading-none text-text/50 transition hover:text-text">×</button>

          <div className="relative flex items-end justify-center gap-6">
            {Array.from({ length: CHORD_SLOTS_PER_SIDE }, (_, i) => <ChordSlot key={`l${i}`} />)}
            <KeeperCard k={active} big onClick={() => setPicking(p => !p)} testid="lobby-keeper" />
            {Array.from({ length: CHORD_SLOTS_PER_SIDE }, (_, i) => <ChordSlot key={`r${i}`} />)}
          </div>

          {picking && (
            <div data-testid="lobby-picker" className="relative mt-8 flex max-w-4xl flex-wrap items-center justify-center gap-3">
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
            className="font-[family-name:var(--font-game)] relative mt-10 rounded-md px-14 py-4 text-lg font-bold tracking-[0.3em] text-[#05060e] uppercase shadow-[0_0_40px_rgba(212,168,67,0.4)] transition hover:brightness-110"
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

function ChordSlot() {
  return <div data-testid="lobby-slot" aria-hidden className="h-[220px] w-[150px] rounded-xl border border-dashed border-white/15 bg-white/[0.02]" />
}
