import Link from "next/link";
import Image from "next/image";
import OnlineCount from "./_components/OnlineCount";
import AccountWidget from "./_components/AccountWidget";
import LandingLobby from "./_components/LandingLobby";
import SpineCarry from "./_components/SpineCarry";

// The front door of ather.games (2026-11-13). The open-world game is the hero; the Arcade and
// the Kindled Mug are places INSIDE it (their cards link to where they live today until they move
// in); Eyuun's Bookstore keeps a fixed icon so readers are one tap away from any scroll position.
// The Room (/room) is retired from the front door (Alex 2026-11-14): no nav or footer link.
// Sign-in (Google, one door: first time through creates the account) lives in the top bar.
//
// GAME_TITLE: "Ather", Alex 2026-11-13 (the name and the domain are the same word on purpose).
const GAME_TITLE = "Ather";
// Play lands at HOME: the Ather plot, whose one gate (the Hallway) opens the Wilds and the city doors on the
// continent (2026-11-14). /shimmer/open redirects there too; the old P0 hillside lives at /shimmer/open/hillside.
const PLAY_HREF = "/shimmer/open/ather";
const GOLD = "#d4a843";

const NAV = [
  { label: "Play", href: PLAY_HREF },
  { label: "Devlog", href: "#devlog" },
  { label: "Places", href: "#places" },
];

// M370 (Alex 12-02): the Kindled Mug card (href /magi) came off: the MAGI section right under the hero is the way in now.
const PLACES = [
  {
    name: "The Arcade",
    kind: "Cabinets",
    blurb: "A hall of small games. Play them on the cabinets, chase the daily board.",
    img: "/room/arcade-beyond.webp",
    href: "/arcade/all",
  },
  {
    name: "Your Plot",
    kind: "Home",
    blurb: "A floating garden in the Ather that is yours. Grow it square by square.",
    img: "/open/landing-plot.webp",
    href: PLAY_HREF,
  },
];

// Newest first. Plain data on purpose: add a line, ship. Only what Play reaches: the voxel-era lines (the Slack,
// co-op raids, Expeditions) came off 2026-11-14 because the open world is the game now and none of it is in there yet.
const DEVLOG = [
  { date: "2026-11-14", tag: "World", title: "Your plot in the Ather, and one gate to everywhere you have been" },
  { date: "2026-11-14", tag: "World", title: "Drive the whole continent: roads, bridges, ferries, and a tunnel through the spine" },
  { date: "2026-11-13", tag: "World", title: "The open world begins: a first hillside to walk" },
];

// M370 (Alex 12-02): scroll past the Ather hero and MAGI (the card game, public work in progress, plays on phones) takes
// the lead. Real card art only (public/magii/c, the M359 Living Light faces). Ather itself is desktop only (M305), so on a
// touch-only device the hero swaps Play for a desktop note and points at Magi; same signal as the M305 card
// (a coarse primary pointer and NO fine pointer anywhere = touch-only), as a CSS media query so there is no flash and no
// client JS. A browser that reports no pointer at all (headless, some remote desktops) keeps Play.
// SIGNED by Alex 2026-12-02 (athernyx CANON/game/shimmer-lines-batch-2026-12-02f.md, MAIN column): MAGI_COPY + the two hero labels.
const MAGI_HREF = "/magi";
const MAGI_COPY = {
  kicker: "The card game",
  line: "A tavern game of spirit cards. Plays right on your phone.",
  wip: "Work in progress",
  cta: "Try now",
};
const PHONE_PLAY_NOTE = "The world needs a desktop";
const PHONE_TRY_MAGI = "Try Magi";
// A fanned hand, centre card last so it sits on top. [art, rotation deg, x offset as a fraction of a card width]
const MAGI_HAND: [string, number, number][] = [
  ["/magii/c/owl_storm.webp", -18, -1.15],
  ["/magii/c/axolotl_water.webp", 18, 1.15],
  ["/magii/c/hummingbird_mana.webp", -9, -0.58],
  ["/magii/c/turtle_earth.webp", 9, 0.58],
  ["/magii/c/fox_mana.webp", 0, 0],
];

function MagiHand() {
  return (
    <div className="relative mx-auto h-[140px] w-full max-w-[340px] sm:h-[280px] sm:max-w-[520px]" aria-hidden>
      {MAGI_HAND.map(([src, rot, x], i) => (
        <div
          key={src}
          className="absolute top-2 left-1/2 aspect-[3/4] w-[84px] overflow-hidden rounded-lg border shadow-[0_10px_30px_rgba(0,0,0,0.6)] sm:top-4 sm:w-[180px] sm:rounded-xl"
          style={{
            borderColor: `${GOLD}88`,
            transform: `translateX(calc(-50% + ${x * 100}%)) rotate(${rot}deg)`,
            transformOrigin: "50% 120%",
            zIndex: i,
          }}
        >
          <Image src={src} alt="" fill sizes="(min-width:640px) 180px, 84px" className="object-cover" />
        </div>
      ))}
    </div>
  );
}

function MagiSection() {
  return (
    <section data-testid="magi-section" id="magi" className="relative scroll-mt-8 overflow-hidden border-y" style={{ borderColor: `${GOLD}33` }}>
      <Image src="/magii/tavern-bg.webp" alt="" fill sizes="100vw" className="object-cover opacity-30" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#05060e] via-[#05060e]/60 to-[#05060e]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-4 py-12 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-8 sm:py-20">
        <div className="text-center sm:text-left">
          <div className="flex items-center justify-center gap-3 sm:justify-start">
            <p className="font-[family-name:var(--font-game)] text-xs font-semibold tracking-[0.3em] uppercase" style={{ color: GOLD }}>
              {MAGI_COPY.kicker}
            </p>
            <span
              data-testid="magi-wip"
              className="font-[family-name:var(--font-game)] rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.18em] text-text/70 uppercase"
              style={{ borderColor: `${GOLD}55` }}
            >
              {MAGI_COPY.wip}
            </span>
          </div>
          <h2 className="font-display mt-3 text-6xl leading-none font-semibold sm:text-8xl" style={{ color: GOLD }}>Magi</h2>
          <p className="mx-auto mt-4 max-w-md text-lg text-text/80 sm:mx-0 sm:text-xl">{MAGI_COPY.line}</p>
        </div>
        <div className="sm:col-start-2 sm:row-span-2 sm:row-start-1">
          <MagiHand />
        </div>
        <div className="text-center sm:col-start-1 sm:row-start-2 sm:self-start sm:text-left">
          <MagiTry />
        </div>
      </div>
    </section>
  );
}

function MagiTry() {
  return (
    <Link
      href={MAGI_HREF}
      data-testid="magi-try"
      className="font-[family-name:var(--font-game)] inline-block rounded-md px-10 py-4 text-lg font-bold tracking-[0.25em] text-[#05060e] uppercase shadow-[0_0_40px_rgba(212,168,67,0.4)] transition hover:brightness-110"
      style={{ background: GOLD }}
    >
      {MAGI_COPY.cta}
    </Link>
  );
}

function BookstoreIcon() {
  return (
    <Link
      href="/bookstore?from=home"
      aria-label="Eyuun's Bookstore: listen to the Athernyx books"
      className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border px-3 py-2 backdrop-blur-md transition hover:scale-105 sm:top-3 sm:bottom-auto"
      style={{ borderColor: `${GOLD}66`, background: "rgba(5,6,14,0.72)", color: GOLD }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z" />
        <path d="M12 6v13.5" />
      </svg>
      <span className="font-[family-name:var(--font-game)] text-[11px] font-semibold tracking-[0.18em] uppercase">Bookstore</span>
    </Link>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-void text-text">
      <BookstoreIcon />

      {/* ── top bar ── */}
      <header className="absolute inset-x-0 top-0 z-40 bg-gradient-to-b from-[#05060e]/70 to-transparent">
        <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-4 sm:pr-40">
          <Link href="/" className="font-display text-2xl font-semibold tracking-wide" style={{ color: GOLD }}>
            {GAME_TITLE}
          </Link>
          <div className="hidden gap-5 sm:flex">
            {NAV.map((n) => (
              <Link
                key={n.label}
                href={n.href}
                className="font-[family-name:var(--font-game)] text-xs font-semibold tracking-[0.2em] text-text/80 uppercase transition hover:text-text"
              >
                {n.label}
              </Link>
            ))}
          </div>
          <AccountWidget className="ml-auto" tone="gold" />
        </nav>
      </header>

      {/* ── hero ── */}
      <section data-testid="hero" className="relative flex min-h-[88svh] items-end overflow-hidden">
        {/* Key art: the home plot, a cloud-walled floating island under the Core (out of frame above; it pours down, it
            is never a disc in the sky). tools/art/gen_landing.py, flux-1.1-pro-ultra (commercial), built to canon. */}
        <Image src="/open/landing-hero.webp" alt="" fill priority sizes="100vw" className="object-cover object-[78%_40%] sm:object-[60%_40%]" />
        {/* Keep the sky a DAY sky: darkening it whole turned the blue to navy and the motes into stars, which canon's
            Ather day never shows. Fade only the bottom into the page; the text carries its own shadow. */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#05060e] from-0% via-[#05060e]/45 via-25% to-transparent to-55%" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#05060e]/55 via-[#05060e]/20 via-30% to-transparent to-55%" />
        <div className="relative mx-auto w-full max-w-6xl px-4 pb-16 [text-shadow:0_2px_14px_rgba(5,6,14,0.55)] sm:pb-24">
          <p className="font-[family-name:var(--font-game)] text-xs font-semibold tracking-[0.3em] uppercase" style={{ color: GOLD }}>
            An open-world sandbox
          </p>
          <h1 className="font-display mt-3 text-6xl leading-none font-semibold sm:text-8xl">{GAME_TITLE}</h1>
          <p className="mt-5 max-w-xl text-lg text-text/80 sm:text-xl">
            The world is just beginning. Come see it first.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {/* desktop (any fine pointer): Play into the world. Touch-only: a desktop note + the phone path, Magi. */}
            <span data-testid="play-desktop-note" className="hidden flex-wrap items-center gap-3 [@media(pointer:coarse)_and_(not_(any-pointer:fine))]:flex">
              <a
                href="#magi"
                className="font-[family-name:var(--font-game)] rounded-md px-8 py-4 text-base font-bold tracking-[0.2em] text-[#05060e] uppercase shadow-[0_0_40px_rgba(212,168,67,0.35)]"
                style={{ background: GOLD }}
              >
                {PHONE_TRY_MAGI}
              </a>
              <span
                className="font-[family-name:var(--font-game)] rounded-md border px-5 py-4 text-sm font-semibold tracking-[0.2em] text-text/60 uppercase"
                style={{ borderColor: `${GOLD}33` }}
              >
                {PHONE_PLAY_NOTE}
              </span>
            </span>
            <Link
              href={PLAY_HREF}
              data-testid="hero-play"
              className="[@media(pointer:coarse)_and_(not_(any-pointer:fine))]:hidden font-[family-name:var(--font-game)] rounded-md px-8 py-4 text-base font-bold tracking-[0.2em] text-[#05060e] uppercase shadow-[0_0_40px_rgba(212,168,67,0.35)] transition hover:brightness-110"
              style={{ background: GOLD }}
            >
              Play free
            </Link>
            <Link
              href="#devlog"
              className="[@media(pointer:coarse)_and_(not_(any-pointer:fine))]:hidden font-[family-name:var(--font-game)] rounded-md border px-6 py-4 text-sm font-semibold tracking-[0.2em] text-text/80 uppercase transition hover:text-text"
              style={{ borderColor: `${GOLD}55` }}
            >
              What&apos;s new
            </Link>
            <OnlineCount color={GOLD} />
          </div>
          <p className="mt-6 text-sm text-text/50">
            Latest: <span style={{ color: GOLD }}>{DEVLOG[0].title}.</span>
          </p>
        </div>
        {/* M411 s1: the lobby tab on the hero's right edge (signed-in owner only; renders nothing for anyone else) */}
        <LandingLobby playHref={PLAY_HREF} />
        <SpineCarry />{/* BETA M402: ?spine / ?spinejump ride from the root into the game */}
      </section>

      {/* ── Magi: leads the scroll (M370) ── */}
      <MagiSection />

      {/* ── places inside the world ── */}
      <section id="places" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-16">
        <h2 className="font-[family-name:var(--font-game)] text-xs font-semibold tracking-[0.3em] text-text/50 uppercase">Inside the world</h2>
        <p className="font-display mt-2 text-3xl sm:text-4xl">Places you&apos;ll find</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {PLACES.map((p) => {
            const body = (
              <>
                <div className="relative aspect-[4/3] overflow-hidden">
                  {p.img ? (
                    <Image src={p.img} alt="" fill sizes="(min-width:640px) 33vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_50%_60%,#1b2140,#05060e)]">
                      <span className="font-[family-name:var(--font-game)] text-xs tracking-[0.3em] text-text/40 uppercase">{p.href ? "Open now" : "Coming to the world"}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#05060e] via-transparent" />
                </div>
                <div className="p-5">
                  <p className="font-[family-name:var(--font-game)] text-[11px] font-semibold tracking-[0.25em] uppercase" style={{ color: GOLD }}>{p.kind}</p>
                  <p className="font-display mt-1 text-2xl">{p.name}</p>
                  <p className="mt-2 text-sm text-text/60">{p.blurb}</p>
                </div>
              </>
            );
            const cls = "group block overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]";
            return p.href ? (
              <Link key={p.name} href={p.href} className={`${cls} transition hover:border-white/25`}>{body}</Link>
            ) : (
              <div key={p.name} className={`${cls} opacity-70`}>{body}</div>
            );
          })}
        </div>
      </section>

      {/* ── devlog ── */}
      <section id="devlog" className="mx-auto max-w-6xl scroll-mt-8 px-4 pb-20">
        <h2 className="font-[family-name:var(--font-game)] text-xs font-semibold tracking-[0.3em] text-text/50 uppercase">Devlog</h2>
        <p className="font-display mt-2 text-3xl sm:text-4xl">What&apos;s new</p>
        <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">
          {DEVLOG.map((d) => (
            <li key={d.title} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6">
              <span className="font-mono text-xs text-text/40 tabular-nums">{d.date}</span>
              <span className="font-[family-name:var(--font-game)] w-20 text-[11px] font-semibold tracking-[0.2em] uppercase" style={{ color: GOLD }}>{d.tag}</span>
              <span className="text-text/85">{d.title}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── footer ── */}
      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-8 pb-20 text-sm text-text/40 sm:pb-8">
          <span className="font-display" style={{ color: GOLD }}>{GAME_TITLE}</span>
          <Link href="/bookstore?from=home" className="hover:text-text/70">Eyuun&apos;s Bookstore</Link>
          <Link href="/arcade" className="hover:text-text/70">All games</Link>
          <Link href="/privacy" className="hover:text-text/70">Privacy</Link>
        </div>
      </footer>
    </div>
  );
}
