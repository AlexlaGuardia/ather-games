// M520 s1 (Alex 12-09): THE UNIVERSAL CHORD LOBBY. The M411 landing lobby (LandingLobby + LandingStage) is the ONE scaffold for every
// queued event; an event DRESSES it. A dressing is data only: the title band, the stage's look (floor, edge, light colours), what the
// go button says, and the rules (how many places, what an open place reads as, whether the places stand in tall seat frames).
//
// LANDING_DRESSING = the landing lobby exactly as it was before dressings (M411 s4): every value below is the literal that was
// hard-coded in LandingLobby.tsx / LandingStage.tsx at a6adead8c, so the landing lobby draws byte-identical (lobby-dressing.test.ts
// pins each one). CRUCIBLE_DRESSING = Franky's panel mock B (docs/looks/m493-franky-mocks-2026-12-09/b-*.png): the dark band, ember
// edge, four tall seats, an open seat = a bot.
// PURE (no React). Words here are placeholders for @lark (dotted in the UI), except the titles the game already shows.

export type DressingId = 'landing' | 'crucible'

export interface StageLook {
  /** the floor disc and its thin edge ring */
  floor: string; edge: string; edgeOpacity: number
  /** the spotlight (light colour, beam + floor pool colour) */
  spot: string; beam: string; pool: string
  /** the dim house light: hemisphere sky / ground / intensity, and the key light's intensity */
  sky: string; ground: string; house: number; key: number
  /** an open place's faint floor ring */
  openRing: string; openOpacity: number
}

export interface LobbyDressing {
  id: DressingId
  /** the title band (null = none: the landing lobby has no title yet) */
  title: string | null
  /** the overlay: its backdrop class (Tailwind) and the radial glow behind the stage */
  backdrop: string
  glow: string
  /** the accent (buttons, edges) */
  accent: string
  stage: StageLook
  /** the go button's label (the landing lobby's Ready; an event's Launch) */
  goLabel: string
  /** RULES: places on the stage (a chord holds four), what an open place reads as (null = nothing), tall seat frames */
  seats: number
  openLabel: string | null
  seatFrames: boolean
}

export const LANDING_DRESSING: LobbyDressing = Object.freeze({
  id: 'landing',
  title: null,
  backdrop: 'bg-[#05060e]/95',
  glow: 'bg-[radial-gradient(circle_at_50%_55%,rgba(212,168,67,0.12),transparent_60%)]',
  accent: '#d4a843',
  stage: Object.freeze({
    floor: '#14131a', edge: '#d4a843', edgeOpacity: 0.55,
    spot: '#ffe9b8', beam: '#ffe3a6', pool: '#ffe3a6',
    sky: '#c9d4ff', ground: '#2a2116', house: 0.55, key: 0.35,
    openRing: '#e8dcc0', openOpacity: 0.18,
  }),
  goLabel: 'Ready',
  seats: 4,
  openLabel: null,
  seatFrames: false,
}) as LobbyDressing

export const CRUCIBLE_DRESSING: LobbyDressing = Object.freeze({
  id: 'crucible',
  title: 'Season Crucible',
  backdrop: 'bg-[#0b0a0d]/97',
  glow: 'bg-[radial-gradient(circle_at_50%_60%,rgba(214,92,58,0.16),transparent_62%)]',
  accent: '#e0703f',
  stage: Object.freeze({
    floor: '#17100f', edge: '#d65c3a', edgeOpacity: 0.6,
    spot: '#ffd9bc', beam: '#ffb48a', pool: '#ffc09a',
    sky: '#d6cbe8', ground: '#2a1410', house: 0.5, key: 0.35,
    openRing: '#e0a080', openOpacity: 0.22,
  }),
  goLabel: 'Launch',
  seats: 4,
  openLabel: 'Bot',
  seatFrames: true,
}) as LobbyDressing

const DRESSINGS: Record<DressingId, LobbyDressing> = { landing: LANDING_DRESSING, crucible: CRUCIBLE_DRESSING }
/** a dressing by id; anything unknown is the landing lobby (the default look) */
export const dressingOf = (id: unknown): LobbyDressing => (typeof id === 'string' && id in DRESSINGS ? DRESSINGS[id as DressingId] : LANDING_DRESSING)
