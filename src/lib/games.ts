// ather.games — central games registry. One flag flips a game's public state.
//   live        → public, listed in the arcade, playable (localStorage saves).
//   coming-soon → public sees a dimmed teaser card; owner plays the real thing.
//   back-room   → owner-only, NOT listed publicly at all. Held for a different
//                 future (e.g. a mobile launch). The public never sees it.

export type GameTier = "live" | "coming-soon" | "back-room";

export interface GameEntry {
  id: string;
  title: string;
  href: string;
  glyph: string;
  tagline: string;
  tier: GameTier;
  kind: "play" | "world";
  /** M462: the game's cabinet accent, taken from its OWN in-game palette (the comment on each entry
   *  names the constant). Drives the shared cabinet glow/trim, the lit marquee, the START button and
   *  the catalog card trim. Room walls / non-cabinet entries may omit it (falls back to Ather cyan). */
  accent?: string;
}

export const GAMES: GameEntry[] = [
  {
    id: "manana",
    accent: "#f0a526", // the Storm piece / gold UI (manana/pieces.ts)
    title: "Mana'nana",
    href: "/manana",
    glyph: "✿",
    tier: "live",
    kind: "play",
    tagline: "match three mana · cascades pay more — a sweet little puzzle",
  },
  {
    id: "rekindle",
    accent: "#ffb24a", // HUE.amber, the Daily Machine + First Light glow
    title: "Rekindle",
    href: "/rekindle",
    glyph: "⎔",
    tier: "live",
    kind: "play",
    tagline: "route the Ather · relight the dark machines — a cozy conduit puzzle",
  },
  {
    id: "ward",
    accent: "#6cf0ff", // SPIRE, the spires' ice glow
    title: "Ward",
    href: "/ward",
    glyph: "△",
    tier: "live",
    kind: "play",
    tagline: "the void rains on the spires · bloom Ather to hold the line — a vector defense",
  },
  {
    id: "updraft",
    accent: "#ff5d9e", // the rose void-line (#ff5d9e in updraft/page.tsx)
    title: "Updraft",
    href: "/updraft",
    glyph: "➶",
    tier: "live",
    kind: "play",
    tagline: "a spark of Ather rides the rising light · one tap to climb, mind the void — endless flight",
  },
  {
    id: "seedfall",
    accent: "#54ffc8", // LEAF
    title: "Seedfall",
    href: "/seedfall",
    glyph: "❀",
    tier: "live",
    kind: "play",
    tagline: "guide a Mana Seed down the wind · land it soft to plant — a cozy descent",
  },
  {
    id: "voranyx",
    accent: "#ff6a2a", // the banded skin's ember (serpent.ts), the Silt sun
    title: "Voranyx",
    href: "/voranyx",
    glyph: "⌇",
    tier: "live",
    kind: "play",
    tagline: "a worm of Ather-light in the Silt · eat, grow, boost, don't crash — a glowing slither",
  },
  {
    id: "driftling",
    accent: "#37d4e6", // the unbranched spirit-fish accent
    title: "Driftling",
    href: "/driftling",
    glyph: "❍",
    tier: "live",
    kind: "play",
    tagline: "a newborn spirit-fish adrift · eat small, flee big, evolve up the food chain — the first bite forks your branch",
  },
  {
    id: "squall",
    accent: "#c86bff", // VOID, the storm tunnel violet
    title: "Squall",
    href: "/squall",
    glyph: "✶",
    tier: "live",
    kind: "play",
    tagline: "a mote of Ather in the void's storm · no shield, no shots — read the patterns, weave, just survive",
  },
  {
    id: "dewdrop",
    accent: "#5b6fd8", // FRIGHT, the burrow's blue
    title: "Dewdrop",
    href: "/dewdrop",
    glyph: "✾",
    tier: "live",
    kind: "play",
    tagline: "a wild Dewbear in the Moglins' burrow · gobble the dew, dodge the collar, snap it with a wildbloom — a maze chase",
  },
  {
    id: "vault",
    accent: "#ffd479", // GOLD
    title: "Vault",
    href: "/vault",
    glyph: "↟",
    tier: "live",
    kind: "play",
    tagline: "a mote of Ather-light runs the greying ground · vault the void's tears, unmake the grey — the crossing",
  },
  {
    id: "lucernyx",
    accent: "#ffb86b", // WARM, the torches
    title: "Lucernyx",
    href: "/lucernyx",
    glyph: "♦",
    tier: "back-room",
    kind: "play",
    tagline: "rekindle the grey, don't slay it · jump to convert, light 3 torches — a board of light",
  },
  {
    id: "gravitar",
    accent: "#ffd24a", // CORE_COL
    title: "Gravitar",
    href: "/gravitar",
    glyph: "⊙",
    tier: "live", // M465 s4: public 2026-12-06 (Alex), with a Daily mode
    kind: "play",
    tagline: "round the gravity wells, gather the cores · turn + thrust, mind the rocks — a physics-orbit run",
  },
  {
    id: "atherdash",
    accent: "#ff5d6c", // the gate-hit red (#ff5d6c in atherdash/page.tsx)
    title: "Atherdash",
    href: "/atherdash",
    glyph: "⫸",
    tier: "live",
    kind: "play",
    tagline: "dash the elemental lanes ahead of the Dying · read the gate, swap in time — a lane-runner",
  },
  {
    id: "shimmer",
    title: "Shimmer",
    href: "/shimmer",
    glyph: "❈",
    // LIVE 2026-08-06 (Alex): the only people who visit are testers he invited, so owner-gating
    // the game defeats the point. `coming-soon` made the arcade's Shimmer card a DEAD END —
    // the proxy bounced it to /room before `/shimmer`'s redirect to the walker could run, even
    // though /shimmer/play3d itself was public. Dev tooling stays gated (see proxy.ts).
    tier: "live",
    kind: "play",
    tagline: "a sandbox of discovery — wild spirits bond through trust, not capture",
  },
  {
    id: "magii",
    title: "Magi",
    href: "/magi",
    glyph: "❖",
    tier: "live",
    kind: "world",
    tagline: "the Athernyx franchise — the world, the lore, the spirit tales",
  },
  {
    id: "nolmir",
    title: "Nolmir",
    href: "/nolmir",
    glyph: "◈",
    // SHELVED 2026-08-06 (Alex). `back-room`, not `coming-soon`: it is not a teaser for
    // something arriving, it is a finished-enough game parked pending a proper home — which is
    // exactly what this tier is for, and what GBOARD has said since 2026-07-16. A dimmed SOON
    // card would advertise a release that is not coming.
    tier: "back-room",
    kind: "play",
    tagline: "hold the breach · forge the core — an idle Athernyx story",
  },
];

/** Games that are their OWN room wall / front door (Shimmer, Magii) — they live as
 *  thresholds in the Room hub, not as cabinets in the arcade, so the arcade lists skip
 *  them. Still real destinations + still gated by proxy (which reads GAMES directly). */
export const ROOM_WALL_IDS = new Set(["shimmer", "magii"]);

/** Games the public arcade lists — everything except back-room (owner-only, unlisted)
 *  and the room walls (they have their own front door). */
export const publicGames = (): GameEntry[] =>
  GAMES.filter((g) => g.tier !== "back-room" && !ROOM_WALL_IDS.has(g.id));
/** Live games only, in registry order — the playable/enterable set used for favorites +
 *  defaults; room walls excluded (they aren't arcade cabinets). */
export const liveGames = (): GameEntry[] =>
  GAMES.filter((g) => g.tier === "live" && !ROOM_WALL_IDS.has(g.id));
export const gameById = (id: string): GameEntry | undefined => GAMES.find((g) => g.id === id);
export const isBackRoom = (id: string): boolean => gameById(id)?.tier === "back-room";

/** Corner badge for a card: SOON for teasers, ENTER for lore/world surfaces, PLAY for games. */
export const tierLabel = (g: GameEntry): string =>
  g.tier === "coming-soon" ? "SOON" : g.kind === "world" ? "ENTER" : "PLAY";

/** The Ather cyan every cabinet glowed before M462 gave each game its own accent. */
export const ATHER_ACCENT = "#37e6ff";
/** A game's cabinet accent (games.ts `accent`), Ather cyan for unknown ids / entries without one. */
export const gameAccent = (id: string | undefined): string =>
  (id ? gameById(id)?.accent : undefined) ?? ATHER_ACCENT;
