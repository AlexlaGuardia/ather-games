// BETA M503 s1: the PURE half of the main-screen directions (app/magii/home-directions.tsx): the flag, the copy, the clocks.
import { dayKey } from './store'
import { tavernsFor, TAVERNS } from '@/lib/magi-taverns'

export type HomeVariant = 'a' | 'b' | 'c'
export const HOME_VARIANTS: readonly HomeVariant[] = ['a', 'b', 'c']
export const parseHomeVariant = (s: string | null | undefined): HomeVariant | null =>
  s === 'a' || s === 'b' || s === 'c' ? s : null
/** M503 s6 (Alex 12-09): hub b IS the main screen for everyone. The ?home= value -> what /magi shows:
 *  '0' = the old lobby (kept reachable), a|b|c = that direction, anything else (no param, junk) = hub b. */
export const DEFAULT_HOME: HomeVariant = 'b'
export const homeFromParam = (s: string | null | undefined): HomeVariant | null =>
  s === '0' ? null : parseHomeVariant(s) ?? DEFAULT_HOME

/** every player-read word these screens add: placeholders owed to @lark (the report lists them) */
export const HOME_COPY = {
  play: 'Play',
  quick: 'Quick match',
  learn: 'How to play',
  classic: 'Full lobby',
  store: 'Store',
  cards: 'Cards',
  deck: 'Deck',
  goals: 'Goals',
  taverns: 'Taverns',
  todayCards: "Today's cards",
  newIn: 'New in {t}',
  nextTavern: 'Next: {tavern}',
  allFound: 'Every tavern found',
  games: 'Games',
  wins: 'Wins',
  best: 'Best',
  record: '{w} wins · {g} games',
  collected: '{n} / {t} collected',
  signInCollect: 'Sign in to collect cards',
  packets: 'Packets',
  buyIn: 'Buy-in',
  free: 'Free',
  playWith: 'Play · {deck}',
  close: 'Close',
  owned: 'Owned',
  unlock: 'Unlock ⬡ {n}',
  coins: 'play coins',
  marks: 'Marks',
  tavernsFound: '{n} / {t} taverns',
  // M503 s3 (hub b): header + menu + the Social stub. 'Tokens' = the Mug token (RULED 12-06, CANON_GAPS M491: Magi's paid,
  // phone-only currency) but NO token code exists yet (balance, earning, purchase): the chip shows tokensTbd, wired to nothing.
  tokens: 'Tokens',
  tokensTbd: '?',
  menu: 'Menu',
  social: 'Social',
  socialSoon: 'Social is coming',
  socialStub: 'Nothing here yet.',
  // M511 s1 (hub b CARDS tab): placeholders for @lark. Signed words reused as-is elsewhere: Deck, Save deck, Starter deck,
  // GRID_LINES (the grid refusals); sleeve colour names are store.ts's.
  activeDeck: 'Active',
  setActive: 'Play this one',
  newDeck: 'New deck',
  rename: 'Rename',
  deckNamePh: 'Deck name',
  collection: 'Your cards',
  setOf: '{n} / 3',
  needSet: 'You need all three {rune} cards.',
  pickSlot: 'Pick a slot for it',
  rowSwap: 'Swaps the whole row',
  sleeve: 'Sleeve',
  saved: 'Saved',
  saveName: 'Save',
  unsaved: 'Not saved yet',
  signInDecks: 'Sign in to build decks.',
  // M511 s2: delete a deck (in-UI confirm). Placeholders for @lark.
  deleteDeck: 'Delete',
  deleteAsk: 'Delete {name}?',
  keepDeck: 'Keep',
  lastDeck: 'You need at least one deck.',
  // M571 (hub b Social tab): the friends list the account already has (/api/friends, shared with Ather). Placeholders for @lark.
  socialFriends: 'Friends',
  socialOnline: '{n} online',
  socialNoFriends: 'No friends yet.',
  socialSignIn: 'Sign in to see your friends.',
} as const
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

/** ms until the store's day key changes (midnight, New York), found by bisection on dayKey itself (one rule, no tz math) */
export function msToNextDay(now: number = Date.now()): number {
  const today = dayKey(now)
  let lo = 0, hi = 26 * 3600_000
  if (dayKey(now + hi) === today) return hi
  while (hi - lo > 1000) { const mid = Math.floor((lo + hi) / 2); if (dayKey(now + mid) === today) lo = mid; else hi = mid }
  return hi
}
export function hms(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(x).padStart(2, '0')}s`
}

/** where the player is on the tavern road: the last found tavern, the next hidden one, progress 0..1 between them */
export function tavernProgress(games: number) {
  const list = tavernsFor(games)
  const foundList = list.filter(t => t.open)
  const here = foundList[foundList.length - 1] ?? list[0]
  const next = list.find(t => !t.open) ?? null
  const from = here.unlockGames, to = next ? next.unlockGames : from
  const pct = next ? Math.min(1, Math.max(0, (games - from) / Math.max(1, to - from))) : 1
  return { list, here, next, pct, found: foundList.length, total: list.length }
}


// ── BETA M503 s2: the tavern HERO over Play (hub b). One rendered diorama per tavern (tools/art/magii/m503_tavern_heroes.py),
// served from public/magii/heroes/<id>.webp. `&tavern=<id>` previews another tavern's hero (a known id only; anything else
// = the tavern the player is in).
export const HERO_IDS = TAVERNS.map(t => t.id)
// s4: public/ media is served `immutable` for a year (next.config.ts), so a redrawn hero gets a NEW file name (<id>-<rev>.webp),
// never new bytes under the old name (the CDN + every phone would keep the old picture).
export const HERO_REV: Record<string, number> = { 'gale-haven': 2, michivile: 2 }
export const heroSrc = (id: string) => `/magii/heroes/${id}${HERO_REV[id] ? `-${HERO_REV[id]}` : ''}.webp`
export const parseTavernPreview = (s: string | null | undefined): string | null =>
  s && HERO_IDS.includes(s) ? s : null
/** the tavern the hero shows: the preview when it names a real tavern, else where the player is */
export function heroTavern(games: number, preview: string | null) {
  const here = tavernProgress(games).here
  return (preview && tavernsFor(games).find(t => t.id === preview)) || here
}
