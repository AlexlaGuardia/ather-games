'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useCloudSave } from '@/lib/use-cloud-save'
import { usePurse } from '@/lib/use-purse'
import { addMarks } from '@/lib/wallet'
import { STAKES, payout } from '@/lib/purse-rules'
import { useParty } from '@/lib/party'
import { useAccount } from '@/lib/accounts/use-account'
import { rememberSeed } from './lib/seed-history'
import { npcDelayMs, REVEAL_DELAY_MS, MAGI_PACE, parseCozy } from './lib/feel2'
import { useFeel2 } from './phone-table'
import {
  GameState, SeatSpec, initGame, startPlaying, applySeats, soloSeats, NPC_NAMES,
  drawFromDeck, drawFromDiscard, discardCard, callMagii,
} from './lib/engine'
import { useTable, reduceMove, tableSeats, type TableMove } from './lib/table'
import { TableChat } from './table-chat'
import { useQuickMatch } from './lib/quick-client'
import { QM_LINES } from './lib/quick-match'
import { TavernsPanel } from './taverns-panel'
import { useSleeve } from './lib/sleeve-client'
import { publishTableSleeve } from './lib/table3d-store'
import { Table3dGate } from './table-3d-gate'   // BETA M413 s1: ?table3d=1, desktop only
import { tavernSeat, tavernLabel, sharedTavernTableId, type Tavern } from '@/lib/magi-taverns'
import { chooseDrawAction, chooseDiscardAction, shouldCallMagii, getNPCDifficulty } from './lib/npc'
import { getMagiiAudio, type SoundName } from './lib/audio'
import { getHubAudio } from '@/lib/hub-audio'
import { GameBoard, GameOverOverlay, Card } from './game-board'
import { PacketsPanel } from './packets-panel'
import { StorePanel, StoreShelf } from './store-panel'   // M491 s3: the hub's Store = the Shelf
import { DeckBuilder, useTableDeck, deckName, markDeal, type ChosenDeck } from './deck-builder'
import {
  tutorialDeal, tutorialStep, currentTutorialStep, markTutorialDone, shouldOfferTutorial, TUTORIAL_START, TUTORIAL_NPC_MOVES,
  TUTORIAL_COPY, type TutorialProgress, type TutorialAction,
} from './lib/tutorial'
import { TutorialCoach, TutorialEndCard, TutorialOfferCard } from './tutorial-coach'
import { HomeDirection, type HomeVariant } from './home-directions'   // BETA M503 s1: ?home=a|b|c
import { DEFAULT_HOME, homeFromParam } from './lib/home'   // BETA M503 s6: hub b = default, ?home=0 = old lobby
import type { Card as CardType } from './lib/data'
import { COLLECTIONS, getCollectionEntry } from './lib/data'
import { saveOwnerResolved, SAVE_OWNER_EVENT } from '@/lib/save-slot'

// The card game pays from ONE purse (M368 s3): signed in, the server purse the keeper's ledger also mirrors (lib/use-purse,
// lib/accounts/purse.ts); the server checks the buy-in and pays each table once. The prize rule is lib/purse-rules.ts:
// every seat leaves with 10, the winner adds 30% of their score and the pot (4 × the buy-in). A free table (buy-in 0)
// is the old faucet. Signed out: local PLAY COINS, never called Marks.
const WELCOME_STAKE = 100     // one-time bankroll for brand-new players

export default function MagiiPage() {
  // Solo play keeps its own state; a networked table's state is DERIVED from the deal plus
  // the relayed move log and never set directly. Two sources on purpose — mixing them would
  // mean a local move could sneak onto a networked table without going through the relay,
  // which is the one thing that breaks convergence.
  const [soloState, setSoloState] = useState<GameState | null>(null)
  const [npcProcessing, setNpcProcessing] = useState(false)
  const [npcAction, setNpcAction] = useState('')
  const [turnFlashKey, setTurnFlashKey] = useState(0)
  // FEEL2 (default on; ?feel2=0 = off): quicker regulars, and on a phone the match end lands as a moment before the tally
  const feel2 = useFeel2()
  const [tallyReady, setTallyReady] = useState(true)
  const [marksDelta, setMarksDelta] = useState(0)

  const prevPhase = useRef<string | null>(null)
  const prevTurn = useRef<number | null>(null)
  const { load, save, submitScore, isSignedIn } = useCloudSave('magii')
  const statsRef = useRef({ wins: 0, losses: 0, highScore: 0, totalScore: 0, gamesPlayed: 0, seeded: false, ownedCollections: ['tavern'] as string[], tutorialDone: false })
  // Owned + selected collection drive the start-screen picker. Tavern is always owned.
  const [owned, setOwned] = useState<string[]>(['tavern'])
  const [selectedId, setSelectedId] = useState('tavern')
  // M390: the deck you bring (your built deck, or null = the picker's collection); the host's is what a table deals
  const [myDeck, setMyDeck] = useState<ChosenDeck | null>(null)
  const loadedRef = useRef(false)
  const seededRef = useRef(false)
  const [statsReady, setStatsReady] = useState(false)
  const statsReadyRef = useRef(false)
  useEffect(() => { statsReadyRef.current = statsReady }, [statsReady])
  // the purse boots once the card save has answered (its `seeded` flag decides the one-time welcome stake)
  const seededProbe = useCallback(() => (statsReadyRef.current ? !!statsRef.current.seeded : null), [])
  const wallet = usePurse(WELCOME_STAKE, seededProbe)
  const [stake, setStake] = useState(0)
  const [buyInNote, setBuyInNote] = useState(false)
  const tableIdRef = useRef<string | null>(null)
  const stakeRef = useRef(0)
  // M392: the tavern this table sits in (null = the main table). s2: a tavern table is SHARED: the quick-match line has
  // one room per tavern + buy-in, so players at the same tavern and tier sit together (regulars fill after the wait).
  const [tavernAt, setTavernAt] = useState<Tavern | null>(null)
  const tavernPaidRef = useRef<string | null>(null)
  const [tavernNote, setTavernNote] = useState<string | null>(null)
  const [tavernBusy, setTavernBusy] = useState(false)

  // ── M401 s3: the tutorial (phone). Free: no buy-in, no settle, no stats. Scripted regulars, the real engine. ──
  const [tut, setTut] = useState<TutorialProgress | null>(null)
  const [tutEnd, setTutEnd] = useState(false)
  const tutModeRef = useRef(false)
  const [tutOffer, setTutOffer] = useState(false)
  // BETA M503 s1/s6: the main screen. Hub b is the DEFAULT (s6, Alex 12-09); ?home=0 = the old lobby below, ?home=a|c = flags.
  // Starts on hub b so the first paint (SSR) is already the default screen; only ?home=0|a|c switches after mount.
  const [homeV, setHomeV] = useState<HomeVariant | null>(DEFAULT_HOME)
  useEffect(() => { setHomeV(homeFromParam(new URLSearchParams(window.location.search).get('home'))) }, [])
  // came in through the spatial Room hub → offer a walk-back affordance
  const [roomDest, setRoomDest] = useState<string | null>(null)

  // ── The party sits down together ────────────────────────────────────────────
  //
  // This is what the whole identity chain was built for. The party is site-level (lib/party):
  // the group you made in the world, or off an invite link, is already here — so sitting down
  // needs no lobby, no per-game invite UI, and no "waiting for players" wall. Sit Down reads
  // the party, and whichever chairs your friends have not taken are played by the regulars.
  //
  // The socket opens on SIT DOWN, not on page load. Occupying a chair while you are still
  // reading the rules would let a party of four fill the table with people who have not
  // actually sat, and the fourth would be told the table was full.
  const party = useParty()
  const { session } = useAccount()
  const myName = session?.username || 'Traveler'
  const [tableCode, setTableCode] = useState<string | null>(null)
  // BETA M490 FIX s2: the backs on the table are the HOST's sleeve (solo: yours; at a shared table: the first sitter's, lib/host-sleeve)
  const mySleeve = useSleeve()
  const table = useTable(tableCode, myName, session?.user_id ?? null, myDeck?.ref ?? selectedId, mySleeve)
  useEffect(() => { publishTableSleeve(tableCode !== null ? table.sleeve : mySleeve) }, [tableCode, table.sleeve, mySleeve])
  const tableDeck = useTableDeck(tableCode !== null ? table.collection : null)
  const netMode = tableCode !== null
  // M391 quick match: the line hands back a table code, and from there it is a party table (regulars fill)
  const quick = useQuickMatch(myName, code => {
    const audio = getMagiiAudio(); audio.init(); audio.play('game-start')
    setNpcProcessing(false); setMarksDelta(0); setTableFullNote(false)
    setTableCode(code)
  })
  // probe for the m391 check: which table, which chair, how many real players
  useEffect(() => {
    (window as unknown as { __magiTable?: unknown }).__magiTable = tableCode === null ? null
      : { code: tableCode, seat: table.seat, players: table.roster.filter(r => r.occupied).length, dealer: table.dealer,
          tavern: tavernAt?.id ?? null, stake: tavernAt ? stakeRef.current : null, room: quick.room ? `${quick.room.tavern}:${quick.room.stake}` : null }
  }, [tableCode, table.seat, table.roster, table.dealer, tavernAt, quick.room])
  const mySeat = netMode ? table.seat : 0

  // Who is in which chair. Rebuilt from the roster, so a friend arriving or dropping shows
  // up here and nowhere else.
  const seats: SeatSpec[] = useMemo(
    () => (netMode ? tableSeats(table.roster, table.seat) : soloSeats()),
    [netMode, table.roster, table.seat],
  )

  // ── The networked table's state ─────────────────────────────────────────────
  //
  // Held as {gen, applied, state} rather than a bare GameState because the reducers have to
  // be applied EXACTLY ONCE each, in order. Keeping the applied count next to the state it
  // produced makes this updater idempotent — running it twice on the same inputs is a no-op —
  // which matters because React re-invokes updaters in development and a double-applied
  // discard would silently deal a card out of the wrong hand.
  const [net, setNet] = useState<{ gen: number; applied: number; state: GameState } | null>(null)

  useEffect(() => {
    if (!netMode || table.seat === null || !table.seed || !tableDeck) return
    setNet(prev => {
      let base = prev
      if (!base || base.gen !== table.gen) {
        // A fresh deal, or the first sight of this table. Note the seats passed here are
        // only labels: the deal is a function of (collection, seed) alone, so everyone
        // builds the identical deck no matter what they call each other.
        base = { gen: table.gen, applied: 0, state: startPlaying(initGame(tableDeck, table.seed!, seats)) }
        markDeal(base.state, table.collection!)
      }
      if (base.applied >= table.moves.length) return base
      let s = base.state
      for (let i = base.applied; i < table.moves.length; i++) s = reduceMove(s, table.moves[i])
      return { gen: table.gen, applied: table.moves.length, state: s }
    })
  }, [netMode, table.seat, table.seed, tableDeck, table.gen, table.moves, seats])

  // Names are cosmetic and deliberately not part of the deal, so they are stamped on at
  // render time. That keeps the canonical replayed state above independent of who happened
  // to be connected — which is exactly what lets a latecomer replay the log and land on the
  // same table as everyone else.
  const gameState: GameState | null = useMemo(
    () => (netMode ? (net ? applySeats(net.state, seats) : null) : soloState),
    // keyed on the STATE, not the wrapper: a chat move (M543 s2) bumps `applied` and leaves the table as it was
    [netMode, net?.state, seats, soloState],
  )

  // The table remembers the deal it is playing, for a bug report or to sit down at it again.
  const seedNotedRef = useRef<string | null>(null)
  useEffect(() => {
    if (!netMode || !table.seed || !table.collection) return
    if (seedNotedRef.current === table.seed) return
    seedNotedRef.current = table.seed
    rememberSeed(table.seed, deckName(table.collection, myDeck?.ref))
  }, [netMode, table.seed, table.collection, myDeck?.ref])

  // Sitting down at a table that is already full is a real answer, not an error to retry:
  // four chairs is the design. Drop back to the start screen and say so.
  const [tableFullNote, setTableFullNote] = useState(false)
  useEffect(() => {
    if (table.full) { setTableCode(null); setNet(null); setTableFullNote(true); setTavernAt(null); if (quick.ticket !== null) quick.release() }
  }, [table.full])

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('from') === 'room') setRoomDest('/room')
    // if the muffled tavern bed carried through the door, open it to the in-game
    // level right away (no wait for the start-screen click). See lib/hub-audio.ts.
    const hub = getHubAudio()
    if (hub.isStarted) hub.open()
  }, [])

  // Load saved stats from cloud on mount.
  // Don't mark loaded until auth resolves — useSession is undefined on first
  // render, so claiming "loaded" here would permanently skip the fetch once
  // the session hydrates and isSignedIn flips true.
  // ★ AND NOT UNTIL WE KNOW WHOSE SAVE IT IS (2026-08-23). The card save is per-account now, and
  // `SaveOwnerBoot` answers that a few frames in — loading before it lands reads the ANONYMOUS
  // stats and then never re-reads, so a signed-in player would sit in somebody else's collection
  // for the whole session. `loadedRef` makes the fetch once; this decides WHEN once is.
  //
  // ⚠ HONESTLY LABELLED: THIS GUARD HAS NO DEMONSTRATED FAILING CASE. Removing it and re-running
  // `scripts/save-owner-probe.mts` stays green, because nothing on this page writes the stats back
  // on load — so the wrong read leaves no trace in storage for a probe to find, and what is wrong
  // is only what the player SEES. The reasoning stands (a slot read before the owner is known IS
  // the anonymous slot) and the case that bites is an account whose adoption LOCKED: it already
  // has a save, so nothing moves, and a different anonymous save sits beside it. Kept because it is
  // free and the premise protecting it today — that this page never re-saves on load — is a fact
  // about this page, not a guarantee. If you make it re-save, this becomes load-bearing.
  const [ownerKnown, setOwnerKnown] = useState(saveOwnerResolved())
  useEffect(() => {
    if (ownerKnown) return
    const on = () => setOwnerKnown(true)
    window.addEventListener(SAVE_OWNER_EVENT, on)
    if (saveOwnerResolved()) setOwnerKnown(true)      // it landed between render and this effect
    return () => window.removeEventListener(SAVE_OWNER_EVENT, on)
  }, [ownerKnown])

  useEffect(() => {
    if (loadedRef.current) return
    if (!ownerKnown) return
    if (!isSignedIn) { setStatsReady(true); return }  // wait for auth (or genuinely signed out)
    loadedRef.current = true
    load().then(data => {
      if (data) statsRef.current = { ...statsRef.current, ...data }
      const list = statsRef.current.ownedCollections ?? ['tavern']
      statsRef.current.ownedCollections = list.includes('tavern') ? list : ['tavern', ...list]
      setOwned(statsRef.current.ownedCollections)
      setStatsReady(true)
    })
  }, [isSignedIn, load, ownerKnown])

  // One-time welcome stake so a player has a bankroll to bet with.
  // Gated on a persisted `seeded` flag (loaded with stats) so it fires once per account.
  useEffect(() => {
    if (wallet.loading || !statsReady || seededRef.current) return
    seededRef.current = true
    if (wallet.real) {
      // the server purse took the stake (or the old local purse) through its once-only 'magi:local' door
      if (!statsRef.current.seeded) { statsRef.current.seeded = true; if (isSignedIn) save({ ...statsRef.current }) }
      return
    }
    if (wallet.marks === 0 && !statsRef.current.seeded) {
      statsRef.current.seeded = true
      addMarks(WELCOME_STAKE)
      if (isSignedIn) save({ ...statsRef.current })
    }
  }, [wallet.loading, wallet.real, statsReady, wallet.marks, isSignedIn, save])

  /** M392: sit at a tavern's table. The rule (found? that stake?) is lib/magi-taverns.ts; the server checks it again at the
   *  line (/api/magi/quick refuses a hidden tavern / a buy-in it does not take) and at the purse (buyIn, per deal).
   *  s2: the tavern is a SHARED room: this joins the quick-match line for that tavern + buy-in. */
  async function sitTavern(tavernId: string, st: number, games: number) {
    setTavernNote(null)
    const seat = tavernSeat(tavernId, games, st, 'room')
    if (!seat.ok) { setTavernNote(seat.error); getMagiiAudio().play('button-click'); return }
    if (st > wallet.marks) { setTavernNote('Not enough for that buy-in.'); getMagiiAudio().play('button-click'); return }
    stakeRef.current = st; tavernPaidRef.current = null
    setTavernAt(seat.tavern)
    quick.start({ tavern: seat.tavern.id, stake: st, games })
  }

  // M392 s2: at a shared tavern table each player pays the buy-in once per DEAL (the table id names the code and the deal),
  // and the game-over settle pays that row. Not enough for the next deal = stand up with the note.
  useEffect(() => {
    if (!netMode || !tavernAt || !tableCode || table.seat === null || !table.seed) return
    const id = sharedTavernTableId(tavernAt, tableCode, table.gen)
    if (tavernPaidRef.current === id) return
    tavernPaidRef.current = id
    const st = stakeRef.current
    void wallet.buyIn(id, st).then(ok => {
      if (ok) { tableIdRef.current = id; return }
      setTavernNote('Not enough for that buy-in.')
      if (quick.ticket !== null) quick.release()
      setTableCode(null); setNet(null); setTavernAt(null)
    })
  }, [netMode, tavernAt, tableCode, table.seat, table.seed, table.gen, wallet, quick])

  async function newGame() {
    setTavernAt(null)
    // the buy-in first (solo): the purse says yes or no before a card is dealt
    if (!party.party) {
      const entry0 = getCollectionEntry(owned.includes(selectedId) ? selectedId : 'tavern')
      const pre = startPlaying(initGame(myDeck?.list ?? entry0.collection))
      markDeal(pre, myDeck?.ref ?? entry0.id)
      const id = `solo-${String(pre.seed).replace(/[^A-Za-z0-9]/g, '').slice(0, 40)}-${Date.now().toString(36)}`
      if (!(await wallet.buyIn(id, stake))) { setBuyInNote(true); getMagiiAudio().play('button-click'); return }
      setBuyInNote(false)
      tableIdRef.current = id; stakeRef.current = stake
      dealSolo(entry0, pre)
      return
    }
    dealSolo(null, null)
  }

  function dealSolo(entryIn: ReturnType<typeof getCollectionEntry> | null, preState: GameState | null) {
    const audio = getMagiiAudio()
    audio.init()
    audio.play('game-start')
    setNpcProcessing(false)
    setMarksDelta(0)
    setTableFullNote(false)

    // In a party? Then Sit Down means sit down WITH THEM. The party code addresses the
    // table, so everyone who clicks this lands at the same one and the server hands out the
    // chairs. Nothing is dealt locally — the deal comes back from the table.
    if (party.party) {
      setTableCode(party.party)
      return
    }

    const entry = entryIn ?? getCollectionEntry(owned.includes(selectedId) ? selectedId : 'tavern')
    // the buy-in was taken in newGame; deal and play straight through
    const state = preState ?? startPlaying(initGame(entry.collection))
    // Remember the seed so this exact table can be dealt again from a bug report. Expires
    // after a week — see lib/seed-history.
    rememberSeed(state.seed, entry.collection.name)
    setSoloState(state)
  }

  /** Play Again. At a networked table the deal is the table's, so ask for it rather than
   *  minting one — simultaneous clicks collapse into a single new deck (see dealAgain). */
  function playAgain() {
    if (netMode) {
      getMagiiAudio().play('game-start')
      setMarksDelta(0)
      table.dealAgain()
      return
    }
    void newGame()
  }

  /** Leave the table. Networked: stand up so the chair goes back to a regular. */
  function leaveTable() {
    getMagiiAudio().destroy()
    if (quick.ticket !== null) quick.release()
    setTableCode(null)
    setNet(null)
    setSoloState(null)
    setTavernAt(null)
    tutModeRef.current = false
    setTut(null)
    setTutEnd(false)
  }

  // ── M401: the tutorial table ──
  function startTutorial() {
    if (party.party) return            // never at a party table (Alex 12-03)
    const audio = getMagiiAudio()
    audio.init()
    audio.play('game-start')
    setTutOffer(false)
    setNpcProcessing(false)
    setMarksDelta(0)
    tableIdRef.current = null; stakeRef.current = 0
    tutModeRef.current = true
    npcStepRef.current = ''
    setTut(TUTORIAL_START)
    setTutEnd(false)
    setSoloState(tutorialDeal())
  }
  /** finished or skipped: never offered again (signed out: the browser flag; signed in: the card save too) */
  function markTutDone() {
    try { markTutorialDone(window.localStorage) } catch { /* private mode */ }
    statsRef.current.tutorialDone = true
    if (isSignedIn) save({ ...statsRef.current })
  }
  function skipTutorial() {
    markTutDone()
    setTutOffer(false)
    if (tutModeRef.current) leaveTable()
  }
  /** the end card's button: back to the lobby with Free picked */
  function endTutorial() {
    leaveTable()
    setStake(0)
  }
  /** Feed a player action to the step machine. false = not this step's action (the move must not happen). */
  function tutAct(a: TutorialAction): boolean {
    if (!tutModeRef.current || !tut) return true
    const next = tutorialStep(tut, a)
    if (next === tut) return false
    setTut(next)
    if (next.done && !next.skipped) { markTutDone(); setTutEnd(true) }
    return true
  }

  // Spend Marks to unlock a collection, then select it. No-op if already owned or too poor.
  async function unlockCollection(id: string, cost: number) {
    if (owned.includes(id)) { setSelectedId(id); return }
    if (!(await wallet.spend(cost))) { getMagiiAudio().play('button-click'); return }
    getMagiiAudio().play('double-down')
    const next = [...owned, id]
    setOwned(next)
    setSelectedId(id)
    statsRef.current.ownedCollections = next
    if (isSignedIn) save({ ...statsRef.current })
  }

  /**
   * Every move goes through here, and the difference between solo and networked play is the
   * whole of it: solo applies the reducer now, networked SUBMITS and applies when the server
   * echoes it back. That echo round-trip is what keeps four clients in lockstep — applying
   * locally as well would run your own discard twice on your machine and once on everyone
   * else's, which is a divergence that only surfaces several turns later.
   */
  const submit = useCallback((move: TableMove, phase: 'draw' | 'discard', sound: SoundName) => {
    const seatNow = mySeat
    if (!gameState || seatNow === null) return
    if (npcProcessing || gameState.turnPhase !== phase || gameState.currentPlayer !== seatNow) return
    if (gameState.phase !== 'playing') return
    getMagiiAudio().play(sound)
    if (netMode) { table.send(move); return }
    setSoloState(reduceMove(gameState, { seq: 0, seat: seatNow, move }))
  }, [gameState, mySeat, npcProcessing, netMode, table])

  // M401: at the tutorial table a move happens only when it is the step's move (tutAct says no to anything else)
  const handleDrawDeck = () => { if (tutAct({ type: 'draw-deck' })) submit({ kind: 'draw-deck' }, 'draw', 'card-draw') }
  const handleDrawDiscard = (targetId: number) => { if (tutAct({ type: 'take', seat: targetId })) submit({ kind: 'draw-discard', targetId }, 'draw', 'card-draw') }
  const handleDiscard = (cardIdx: number) => {
    const id = gameState && mySeat !== null ? gameState.players[mySeat].hand[cardIdx]?.id : undefined
    if (tutAct({ type: 'discard', cardId: id ?? '' })) submit({ kind: 'discard', cardIdx }, 'discard', 'card-place')
  }
  // Call Magii. Valid hand → score it. Invalid → −50 penalty, decided by the engine on
  // every machine identically, so a bad call is not something the relay has to police.
  const handleCallMagii = () => { if (tutAct({ type: 'call' })) submit({ kind: 'call' }, 'discard', 'magii-call') }

  // Is the chair whose turn it is being played by a person?
  const seatIsHuman = useCallback(
    (i: number) => (netMode ? !!table.roster[i]?.occupied : i === 0),
    [netMode, table.roster],
  )

  // Exactly one client runs the regulars. Solo that is trivially you; at a networked table it
  // is the dealer (the lowest occupied seat), because the NPC brain reads Math.random — two
  // clients running it would choose two different discards for the same chair and the tables
  // would fork. Everyone else simply waits for the relay, same as for a human's turn.
  const iAmDealer = netMode ? table.dealer !== null && table.dealer === table.seat : true

  /**
   * ONE move per step, chosen from the state as it stands.
   *
   * Written as a reaction to (whose turn, which phase) rather than as a turn played straight
   * through, because networked moves land on the ECHO: a turn that sent its draw and its
   * discard back to back would decide the discard against a hand the table had not dealt yet,
   * and the state arriving between the two would re-trigger this and draw a tenth card. One
   * move, then wait to see it land, is both simpler and self-healing — if a move is ever
   * dropped, the next render simply decides again from wherever the table actually is.
   *
   * `npcStepRef` is what makes it safe to re-run: it fingerprints the state this step was
   * decided from, so the same step cannot be played twice while its move is in flight.
   */
  const npcStepRef = useRef('')
  // M543: the cozy pace (lib/feel2 MAGI_PACE) is on unless ?cozy=0
  const cozyRef = useRef(true)
  useEffect(() => { cozyRef.current = parseCozy(window.location.search) }, [])

  const processNPCTurn = useCallback(() => {
    if (!gameState || gameState.phase !== 'playing') return
    const pid = gameState.currentPlayer
    if (seatIsHuman(pid) || !iAmDealer) return

    const key = [
      netMode ? table.gen : 'solo', gameState.turn, pid, gameState.turnPhase,
      gameState.deck.length, gameState.players[pid].hand.length,
    ].join('|')
    if (npcStepRef.current === key) return
    npcStepRef.current = key

    const difficulty = getNPCDifficulty(pid)
    const drawing = gameState.turnPhase === 'draw'
    // M543 cozy pace: a regular thinks before drawing (its seat lit; this is also the hand-off beat after the last
    // discard), then its discard is a moment of its own a beat later. Timings: lib/feel2 MAGI_PACE.
    const delay = npcDelayMs(drawing, feel2, Math.random(), cozyRef.current)
    setNpcProcessing(true)

    // M401: the tutorial's regulars play their scripted lap (lib/tutorial TUTORIAL_NPC_MOVES): draw from the deck, throw
    // the named card. Same one-move-per-step shape as the AI below, so the table reads the same.
    const scripted = tutModeRef.current ? TUTORIAL_NPC_MOVES.find(m => m.seat === pid) : undefined
    setTimeout(() => {
      // The relay is the only path a move takes to a networked table — a regular's included.
      const play = (move: TableMove, applied: GameState) => {
        // M543: every regular's move, timestamped, so a check can read the table's pace (capped, never saved)
        const w = window as unknown as { __magiPace?: { t: number; seat: number; kind: string }[] }
        ;(w.__magiPace ??= []).push({ t: Math.round(performance.now()), seat: pid, kind: move.kind })
        if (w.__magiPace.length > 200) w.__magiPace.shift()
        if (netMode) table.sendFor(pid, move)
        else setSoloState(applied)
        setNpcProcessing(false)
      }

      if (drawing) {
        const action = scripted ? { type: 'draw-deck' as const, targetId: undefined } : chooseDrawAction(pid, gameState, difficulty)
        const move: TableMove = action.type === 'draw-deck'
          ? { kind: 'draw-deck' }
          : { kind: 'draw-discard', targetId: action.targetId! }
        getMagiiAudio().play('card-draw')
        setNpcAction(`${gameState.players[pid].name} ${action.type === 'draw-deck' ? 'drew from deck' : 'took a discard'}`)
        setTimeout(() => setNpcAction(''), MAGI_PACE.toastMs)
        play(move, reduceMove(gameState, { seq: 0, seat: pid, move }))
        return
      }

      // Discard phase — bank a complete hand, or throw the weakest card and keep going.
      if (scripted) {
        const idx = gameState.players[pid].hand.findIndex(c => c.id === scripted.discardId)
        if (idx >= 0) {
          getMagiiAudio().play('card-place')
          play({ kind: 'discard', cardIdx: idx }, discardCard(gameState, pid, idx))
          return
        }
      }
      if (!tutModeRef.current && shouldCallMagii(gameState.players[pid], difficulty, gameState)) {
        getMagiiAudio().play('magii-call')
        setNpcAction(`${gameState.players[pid].name} called Magi!`)
        setTimeout(() => setNpcAction(''), 2500)
        play({ kind: 'call' }, callMagii(gameState, pid))
        return
      }
      const { cardIdx } = chooseDiscardAction(pid, gameState, difficulty)
      getMagiiAudio().play('card-place')
      play({ kind: 'discard', cardIdx }, discardCard(gameState, pid, cardIdx))
    }, delay)
  }, [gameState, seatIsHuman, iAmDealer, netMode, table, feel2])

  useEffect(() => {
    if (gameState?.phase === 'playing' && !seatIsHuman(gameState.currentPlayer)) {
      processNPCTurn()
    }
  }, [gameState, processNPCTurn, seatIsHuman])

  // A friend's move should read on the table the same way a regular's does. Driven off the
  // relayed log rather than off whoever made the move, so it works for every seat but yours.
  // M543 s2: a chat line is not a play, so the toast reads the last PLAY, and a chat arriving mid-toast leaves it alone
  const lastPlay = useMemo(() => {
    for (let i = table.moves.length - 1; i >= 0; i--) if (table.moves[i].move.kind !== 'chat') return table.moves[i]
    return undefined
  }, [table.moves])
  useEffect(() => {
    if (!netMode || !gameState || mySeat === null) return
    const last = lastPlay
    if (!last || last.seat === mySeat || !seatIsHuman(last.seat)) return
    const who = gameState.players[last.seat]?.name ?? 'Someone'
    const said = last.move.kind === 'draw-deck' ? 'drew from deck'
      : last.move.kind === 'draw-discard' ? 'took a discard'
      : last.move.kind === 'call' ? 'called Magi!'
      : 'discarded'
    setNpcAction(`${who} ${said}`)
    const t = setTimeout(() => setNpcAction(''), 1800)
    return () => clearTimeout(t)
  }, [netMode, lastPlay, mySeat, seatIsHuman, gameState])

  const chatNet = useMemo(() => (netMode ? { moves: table.moves, historySeq: table.historySeq, gen: table.gen } : null),
    [netMode, table.moves, table.historySeq, table.gen])
  const tableSend = table.send
  const sendChat = useCallback((id: string) => tableSend({ kind: 'chat', say: id }), [tableSend])

  // feel2 on a phone: hold the tally while the Magi moment plays (desktop has no moment, so no wait)
  const overNow = gameState?.phase === 'game-over'
  useEffect(() => {
    if (!overNow || !feel2 || !window.matchMedia('(max-width: 767px)').matches) { setTallyReady(true); return }
    setTallyReady(false)
    const t = setTimeout(() => setTallyReady(true), REVEAL_DELAY_MS)
    return () => clearTimeout(t)
  }, [overNow, feel2])

  // Sound: chime when it becomes the player's turn
  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing' || mySeat === null) return
    if (gameState.currentPlayer === mySeat && prevTurn.current !== null && prevTurn.current !== mySeat) {
      getMagiiAudio().play('turn-start')
      setTurnFlashKey(k => k + 1)
    }
    prevTurn.current = gameState.currentPlayer
  }, [gameState?.currentPlayer, gameState?.phase, mySeat])

  // M401: the lap ends on you = the Watch step's event
  useEffect(() => {
    if (!tut || !gameState || gameState.phase !== 'playing' || gameState.currentPlayer !== 0) return
    if (currentTutorialStep(tut)?.id === 'watch') tutAct({ type: 'turn-back' })
  })

  // M401: first visit (phone or desktop since s5, not a party, never done) = the offer card; `?learn=1` starts the lesson straight away
  const offerCheckedRef = useRef(false)
  useEffect(() => {
    if (offerCheckedRef.current || !statsReady || gameState) return
    offerCheckedRef.current = true
    if (new URLSearchParams(window.location.search).get('learn') === '1' && !party.party) { startTutorial(); return }
    let store: Storage | null = null
    try { store = window.localStorage } catch { /* private mode */ }
    if (shouldOfferTutorial({ storage: store, savedDone: !!statsRef.current.tutorialDone, party: !!party.party })) setTutOffer(true)
  })

  // Sound + cloud save on game over.
  // Every seat scores itself: at a networked table all four are real players, so "did I win"
  // and "what did I score" are questions about MY chair, not about seat 0.
  useEffect(() => {
    if (!gameState || mySeat === null) return
    if (gameState.phase === 'game-over' && prevPhase.current !== 'game-over') {
      getMagiiAudio().play(gameState.winner === mySeat ? 'victory' : 'defeat')
      // M401: the tutorial hand is free: no stats, no purse, no leaderboard
      if (tutModeRef.current) { prevPhase.current = gameState.phase; return }

      const stats = statsRef.current
      const playerScore = gameState.scores[mySeat]
      const won = gameState.winner === mySeat
      stats.gamesPlayed++
      stats.totalScore += playerScore
      if (won) stats.wins++
      else stats.losses++
      if (playerScore > stats.highScore) stats.highScore = playerScore

      // The purse pays (lib/purse-rules.ts): the server once per table when signed in, play coins otherwise.
      // A party table is a free table (buy-in 0), seated here so it has a row to settle.
      void (async () => {
        let id = tableIdRef.current, st = stakeRef.current
        if (!id || (netMode && !tavernAt)) {
          id = `party-${String(tableCode ?? 'x').replace(/[^A-Za-z0-9]/g, '')}-${table.gen}-${Date.now().toString(36)}`; st = 0
          await wallet.buyIn(id, 0)
        }
        tableIdRef.current = null
        const paid = await wallet.settle(id, won, playerScore, payout(st, won, playerScore))
        setMarksDelta(paid)
      })()

      if (isSignedIn) {
        save({ ...stats })
        submitScore(stats.highScore)
      }
    }
    prevPhase.current = gameState.phase
  }, [gameState?.phase, gameState?.winner, mySeat, isSignedIn, save, submitScore, wallet, netMode, tableCode, table.gen, tavernAt])

  // Example card for the start screen guide
  const exampleCard: CardType = {
    id: 'storm-lightning-fox-0',
    element: 'Storm',
    rune: 'Lightning',
    spirit: 'fox',
    color: '#fbbf24',
  }

  // --- M391: in the quick-match line ---
  if (!netMode && (quick.ticket === 'joining' || quick.ticket?.state === 'waiting')) {
    const t = quick.ticket
    const left = t !== 'joining' && t.state === 'waiting' ? Math.max(0, Math.ceil((t.waitMs - t.waited) / 1000)) : null
    const inLine = t !== 'joining' && t.state === 'waiting' ? t.inLine : 1
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center px-6" data-magi-quick-wait>
        <div className="magii-table rounded-2xl p-10 max-w-sm w-full text-center relative overflow-hidden">
          <div className="magii-table-circuits" />
          <div className="magii-table-edge" />
          <div className="relative z-10">
            {tavernAt && (
              <p className="font-display text-[11px] tracking-widest uppercase mb-1" style={{ color: tavernAt.accent }} data-magi-wait-tavern={tavernAt.id}>
                {tavernLabel(tavernAt)} · {stakeRef.current === 0 ? 'Free' : `⬡ ${stakeRef.current}`}
              </p>
            )}
            <p className="font-display text-lg text-text mb-1">{QM_LINES['qm.finding']}</p>
            <p className="text-text-faint text-[11px] font-display tracking-widest uppercase mb-2" data-quick-inline={inLine}>
              {QM_LINES['qm.count'].replace('{n}', String(inLine))}
            </p>
            <p className="text-text-faint/60 text-[11px] font-display mb-5" data-quick-left={left ?? ''}>
              {left === null ? '…' : QM_LINES['qm.fill'].replace('{s}', String(left))}
            </p>
            <button onClick={() => { quick.cancel(); setTavernAt(null) }} data-magi-quick-cancel
              className="text-[11px] text-text-faint/50 hover:text-text-dim transition-colors font-display">
              {QM_LINES['qm.cancel']}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // --- Taking a seat (networked) ---
  // The gap between clicking Sit Down and the table answering with a seat. Brief, but it must
  // not look like the start screen ignored the click.
  if (netMode && !gameState) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center px-6">
        <div className="magii-table rounded-2xl p-10 max-w-sm w-full text-center relative overflow-hidden">
          <div className="magii-table-circuits" />
          <div className="magii-table-edge" />
          <div className="relative z-10">
            {tavernAt && <p className="font-display text-[11px] tracking-widest uppercase mb-1" style={{ color: tavernAt.accent }}>{tavernLabel(tavernAt)}</p>}
            <p className="font-display text-lg text-text mb-1">Pulling up a chair…</p>
            <p className="text-text-faint text-[11px] font-display tracking-widest uppercase mb-5">
              Table {tableCode}
            </p>
            <button onClick={leaveTable}
              className="text-[11px] text-text-faint/50 hover:text-text-dim transition-colors font-display">
              never mind
            </button>
          </div>
        </div>
      </div>
    )
  }

  // --- BETA M503 s1: a main-screen direction (flagged) ---
  if (!gameState && homeV) {
    const st = statsRef.current
    return (
      <>
        {tutOffer && !party.party && <TutorialOfferCard onLearn={startTutorial} onSkip={skipTutorial} />}
        <HomeDirection variant={homeV} name={session?.username || 'Player'} marks={wallet.marks} real={wallet.real}
          games={st.gamesPlayed} wins={st.wins} best={st.highScore} owned={owned} selectedId={selectedId}
          deckLabel={myDeck ? deckName(myDeck.ref, myDeck.ref) : getCollectionEntry(selectedId).collection.name}
          stake={stake} onStake={setStake} onSelect={setSelectedId} onUnlock={(id, cost) => { void unlockCollection(id, cost) }}
          onPlay={() => { void newGame() }} onQuick={() => { setTavernAt(null); quick.start() }} onLearn={startTutorial}
          onClassic={() => setHomeV(null)}
          shop={<StoreShelf marks={wallet.marks} real={wallet.real} onMarks={wallet.sync} />}
          deckPanel={<DeckBuilder real={wallet.real} onDeck={setMyDeck} />}
          onDeck={setMyDeck} onMarks={wallet.sync}
          taverns={<TavernsPanel look="hub" real={wallet.real} localGames={st.gamesPlayed} busy={tavernBusy} refusal={tavernNote ?? quick.refused}
            onSit={(id, s0, g) => { void sitTavern(id, s0, g) }} />}
          notes={<>
            {buyInNote && <p className="text-[11px] text-red-400/80 font-display mt-2" data-buyin-refused>Not enough for that buy-in.</p>}
            {tableFullNote && <p className="text-[11px] text-red-400/80 font-display mt-2">That table has all four chairs taken.</p>}
          </>} />
      </>
    )
  }

  // --- Start Screen (tavern entrance) ---
  if (!gameState) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center px-3 py-4 sm:px-6 sm:py-0">
        {tutOffer && !party.party && <TutorialOfferCard onLearn={startTutorial} onSkip={skipTutorial} />}
        <div className="magii-table rounded-2xl p-5 sm:p-12 max-w-xl w-full text-center relative overflow-hidden">
          {/* Table surface layers */}
          <div className="magii-table-circuits" />
          <div className="magii-table-nodes" />
          <div className="magii-table-rune" />
          <div className="magii-table-edge" />

          <div className="relative z-10">
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-text mb-2 tracking-wide">Magi</h1>
            <p className="text-text-dim text-sm mb-1">A tavern card game of sets and stakes.</p>
            <p className="text-text-faint text-xs mb-5 italic font-display">
              Four elements. Eight runes. Three spirits each. One winner.
            </p>

            <p className="text-[11px] text-[#d4a843]/60 font-display mb-3">
              {wallet.real ? <>⬡ {wallet.marks} Marks in your purse</> : <>⬡ {wallet.marks} play coins · sign in to play for Marks</>}
            </p>

            {/* Collection picker — choose your deck, unlock more with Marks */}
            {/* M368 s2: one tile per row on a phone (three columns squeezed the words one per line) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-6">
              {COLLECTIONS.map(entry => {
                const isOwned = owned.includes(entry.id)
                const isSelected = selectedId === entry.id
                const canAfford = wallet.marks >= entry.cost
                return (
                  <button
                    key={entry.id}
                    onClick={() => isOwned ? setSelectedId(entry.id) : unlockCollection(entry.id, entry.cost)}
                    disabled={!isOwned && !canAfford}
                    className={`relative text-left rounded-lg p-3 border transition-all ${
                      isSelected
                        ? 'border-gold bg-gold/10 shadow-md shadow-gold/20'
                        : 'border-white/8 bg-black/25 hover:border-gold/30'
                    } ${!isOwned && !canAfford ? 'opacity-40 cursor-not-allowed' : ''}`}
                    style={isSelected ? { borderColor: entry.accent } : undefined}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: entry.accent }} />
                      <span className="font-display text-[12px] font-semibold text-text leading-tight">{entry.collection.name}</span>
                    </div>
                    <p className="text-[10px] text-text-faint leading-snug mb-1.5">{entry.blurb}</p>
                    {isOwned
                      ? <span className="text-[10px] font-display text-text-dim">{isSelected ? 'Selected' : 'Owned'}</span>
                      : <span className={`text-[10px] font-display ${canAfford ? 'text-[#d4a843]' : 'text-red-400/70'}`}>⬡ {entry.cost} {canAfford ? 'Unlock' : 'Locked'}</span>}
                  </button>
                )
              })}
            </div>

            {/* M368 s3: the buy-in (solo). Winner takes the pot; every chair matches it. */}
            {!party.party && (
              <div className="flex items-center justify-center gap-1.5 mb-3" data-magi-stakes>
                <span className="text-[10px] font-display text-text-faint/60 mr-1">Buy-in</span>
                {STAKES.map(s0 => (
                  <button key={s0} onClick={() => setStake(s0)} data-stake={s0}
                    className={`px-2.5 py-1 rounded font-display text-[11px] border ${stake === s0 ? 'border-gold text-[#d4a843] bg-gold/10' : 'border-white/10 text-text-faint'}`}>
                    {s0 === 0 ? 'Free' : `⬡ ${s0}`}
                  </button>
                ))}
              </div>
            )}
            {buyInNote && (
              <p className="text-[11px] text-red-400/70 font-display mb-2" data-buyin-refused>Not enough for that buy-in.</p>
            )}

            <button onClick={() => { void newGame() }}
              className="w-full sm:w-auto px-6 sm:px-10 py-3.5 rounded-lg bg-gold text-black font-display font-semibold text-lg hover:brightness-110 transition-all shadow-lg shadow-gold/30 magii-glow mb-2">
              Sit Down &middot; {myDeck ? deckName(myDeck.ref, myDeck.ref) : getCollectionEntry(selectedId).collection.name}
            </button>

            {/* M391: quick match, one line for both sides of the game; the regulars fill after the wait */}
            {!party.party && (
              <div className="mb-2">
                <button onClick={() => { setTavernAt(null); quick.start() }} data-magi-quick
                  className="w-full sm:w-auto px-6 sm:px-10 py-2.5 rounded-lg border border-gold/60 text-[#d4a843] font-display font-semibold text-base hover:bg-gold/10 transition-all">
                  {QM_LINES['qm.title']}
                </button>
              </div>
            )}

            {/* The party is already here — it came from the world, or from an invite link.
                Say so plainly, because the button now means something different: your friends
                get the chairs they arrive to claim, and the regulars hold the rest. */}
            {party.party ? (
              <p className="text-[11px] text-emerald-400/70 font-display mb-8">
                Playing with your party <span className="tracking-widest">{party.party}</span>
                <span className="text-text-faint/50"> · the regulars fill the empty chairs</span>
              </p>
            ) : (
              <p className="text-[11px] text-text-faint/40 font-display mb-8">
                Three regulars at the table. Start a party in the room to bring friends.
              </p>
            )}

            {/* Four chairs is the design, not a queue to wait in. */}
            {tableFullNote && (
              <p className="text-[11px] text-red-400/70 font-display mb-6 -mt-4">
                That table has all four chairs taken.
              </p>
            )}

            {/* M392 s1: the taverns (found by playing; each its own table + buy-ins) */}
            {!party.party && (
              <TavernsPanel real={wallet.real} localGames={statsRef.current.gamesPlayed} busy={tavernBusy} refusal={tavernNote ?? quick.refused}
                onSit={(id, st, g) => { void sitTavern(id, st, g) }} />
            )}

            {/* M389 s1: packets (the server rolls) + the collection */}
            {/* M491 s1: the store (daily singles + sleeves, for Marks) */}
            <StorePanel marks={wallet.marks} real={wallet.real} onMarks={wallet.sync} />
            <PacketsPanel marks={wallet.marks} real={wallet.real} onMarks={wallet.sync} />
            {/* M390 s1: the deck builder (the server validates every save) */}
            <DeckBuilder real={wallet.real} onDeck={setMyDeck} />

            {/* Reading the Cards — example card with guide */}
            <div className="bg-black/20 rounded-xl p-4 sm:p-5 border border-white/5 mb-4">
              <p className="font-display font-semibold text-text text-sm mb-4">Reading the Cards</p>
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 justify-center">
                {/* Example card */}
                <div className="shrink-0">
                  <Card card={exampleCard} size="lg" />
                </div>

                {/* Callout labels */}
                <div className="text-left space-y-3 text-[12px]">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#fbbf24]/60 shrink-0" />
                    <p className="text-text-dim">
                      <strong className="text-text">Rune</strong> &mdash; top left &amp; bottom right
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#8b5cf6]/60 shrink-0" />
                    <p className="text-text-dim">
                      <strong className="text-text">Element</strong> &mdash; border color
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#3b82f6]/60 shrink-0" />
                    <p className="text-text-dim">
                      <strong className="text-text">Spirit</strong> &mdash; the creature
                    </p>
                  </div>
                  <div className="pt-2 border-t border-white/5 text-[11px] text-text-faint">
                    <p>Match 3 cards to form sets and call Magi.</p>
                    <p className="mt-1"><strong className="text-[#d4a843]">Triad</strong> (40 pts): 3 cards, same element, rune and spirit</p>
                  </div>
                </div>
              </div>
            </div>

            {/* How to Play */}
            <div className="text-left bg-black/20 rounded-xl p-4 sm:p-5 border border-white/5">
              <div className="flex items-center justify-between mb-3">
                <p className="font-display font-semibold text-text text-sm">How to Play</p>
                {/* M401: replay the lesson any time (phone table + desktop board since s5) */}
                {!party.party && (
                  <button data-testid="magi-tut-learn" onClick={startTutorial}
                    className="px-3 py-1 rounded-md border border-gold/40 text-[#d4a843] font-display text-[11px]">
                    {TUTORIAL_COPY['lobby.learn']}
                  </button>
                )}
              </div>
              <div className="space-y-1.5 text-[12px] text-text-dim leading-relaxed">
                <p>You&apos;re dealt 8 cards. Build <strong className="text-text">3 sets of 3</strong>, then <strong className="text-text">call Magi</strong> to end the round.</p>
                <p><strong className="text-text">Triad</strong> (40 pts) &mdash; 3 identical cards (same element, rune and spirit)</p>
                <p><strong className="text-text">Spectrum</strong> (25 pts) &mdash; same element and rune, 3 different spirits</p>
                <p className="pt-1 text-text-faint">Each turn: draw from the deck or an opponent&apos;s discard, then discard one &mdash; or <strong className="text-text">call</strong> when your hand is complete.</p>
                <p className="text-text-faint">A complete hand is yours to bank &mdash; or push for high-scoring Triads. But call on an <strong className="text-text">incomplete</strong> hand and it&apos;s &minus;50.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // --- Game View ---
  // M414: wide screens (>= 1536) get a wider table so the desktop hand can spread out (phone + up to 1535 unchanged)
  return (
    <div className="max-w-6xl 2xl:max-w-[1440px] mx-auto px-2 py-2 md:px-4 md:py-4">
      <Table3dGate />
      {roomDest && (
        <a
          href={roomDest}
          className="fixed top-4 left-4 z-50 hidden md:flex items-center gap-2 rounded-md border border-[#d4a843]/30 bg-[#12121e]/80 backdrop-blur px-3 py-2 text-[11px] uppercase tracking-[0.2em] text-[#d4a843]/80 transition hover:text-[#d4a843] hover:border-[#d4a843]/60"
        >
          ‹ back to the room
        </a>
      )}
      {/* Minimal header */}
      <div className="flex items-center justify-between mb-2 md:mb-3 px-1">
        {/* hidden on mobile when the fixed "back to the room" pill occupies this corner */}
        <span className={`font-display text-sm text-text-faint tracking-widest uppercase ${roomDest ? 'hidden sm:inline' : ''}`}>
          Magi <span className="text-text-faint/40 normal-case tracking-normal">
            {/* The deck is the TABLE's, so read it off the table and not off your own picker —
                a guest at someone else's table is playing their collection. */}
            · {(netMode ? deckName(table.collection, myDeck?.ref) : myDeck ? 'Your deck' : getCollectionEntry(selectedId).collection.name)}
          </span>
          {tavernAt && (
            <span className="normal-case tracking-normal text-[#d4a843]/70" data-magi-tavern-at={tavernAt.id}> · {tavernLabel(tavernAt)}</span>
          )}
        </span>
        <div className="flex items-center gap-4">
          {netMode && (
            <span className={`font-display text-[10px] tracking-widest uppercase ${table.connected ? 'text-emerald-400/70' : 'text-red-400/70'}`}
              title={table.connected ? `Table ${tableCode}` : 'reconnecting to the table'}>
              {table.connected ? `${table.roster.filter(r => r.occupied).length}/4 seated` : 'reconnecting…'}
            </span>
          )}
          <span className="font-display text-xs text-[#d4a843]/80" title={wallet.real ? 'Your Marks purse' : 'Play coins (sign in to play for Marks)'} data-magi-purse={wallet.real ? 'marks' : 'play'}>
            ⬡ {wallet.marks} <span className="text-[#d4a843]/40">{wallet.real ? 'Marks' : 'play coins'}</span>
          </span>
          <button onClick={leaveTable}
            className="text-[10px] text-text-faint/40 hover:text-text-dim transition-colors">
            Leave Table
          </button>
        </div>
      </div>

      {gameState.phase === 'game-over' && tallyReady && (
        <GameOverOverlay
          countUp={feel2}
          state={gameState}
          onPlayAgain={playAgain}
          marksDelta={tut ? undefined : marksDelta}
          walletBalance={wallet.marks}
          unit={wallet.real ? 'Marks' : 'play coins'}
          seat={mySeat ?? 0}
        />
      )}

      {/* M401: the coach over the tutorial table, then the end card */}
      {tut && !tut.done && (
        <TutorialCoach
          step={currentTutorialStep(tut)}
          onTargetTap={() => { if (currentTutorialStep(tut)?.id === 'cards') tutAct({ type: 'fan' }) }}
          onNext={() => tutAct({ type: 'next' })}
          onDone={() => tutAct({ type: 'finish' })}
          onSkip={skipTutorial}
        />
      )}
      {tutEnd && <TutorialEndCard onPlay={endTutorial} />}

      {/* M543 s2: set phrases + emoji as a bubble by your seat, with a per-device mute (not at the tutorial table) */}
      {!tut && mySeat !== null && <TableChat mySeat={mySeat} net={chatNet} sendChat={sendChat} />}

      {/* Networked, "waiting" means any chair but yours is acting — a friend deliberating looks
          the same from here as a regular thinking. */}
      <GameBoard
        state={gameState}
        onDrawDeck={handleDrawDeck}
        onDrawDiscard={handleDrawDiscard}
        onDiscard={handleDiscard}
        onCallMagii={handleCallMagii}
        npcProcessing={npcProcessing || (netMode && mySeat !== null && gameState.currentPlayer !== mySeat)}
        npcAction={npcAction}
        turnFlashKey={turnFlashKey}
        seat={mySeat ?? 0}
        playerName={myName}
        place={tavernAt ? { label: tavernLabel(tavernAt), accent: tavernAt.accent, id: tavernAt.id } : null}
        phoneMenu={(
          // M376: on a phone the header lives behind the table's menu button
          <>
            <span className="font-display text-text-dim">
              Magi <span className="text-text-faint/60">· {(netMode ? deckName(table.collection, myDeck?.ref) : myDeck ? 'Your deck' : getCollectionEntry(selectedId).collection.name)}</span>
            </span>
            <span className="font-display text-[#d4a843]/80">⬡ {wallet.marks} {wallet.real ? 'Marks' : 'play coins'}</span>
            {netMode && (
              <span className={`font-display text-[11px] ${table.connected ? 'text-emerald-400/70' : 'text-red-400/70'}`}>
                {table.connected ? `${table.roster.filter(r => r.occupied).length}/4 seated` : 'reconnecting…'}
              </span>
            )}
            {roomDest && <a href={roomDest} className="text-[#d4a843]/80">‹ back to the room</a>}
            <button data-closes onClick={leaveTable} className="text-left text-text-faint hover:text-text-dim">Leave Table</button>
          </>
        )}
      />
    </div>
  )
}
