import { NextResponse, type NextRequest } from "next/server";
import { GAMES } from "./lib/games";
import { BYPASS_COOKIE, BYPASS_PARAM, CARD_PATH, FINE_COOKIE, desktopOnlyGate } from "./lib/desktop-only";

// ather.games owner-token gate (v1; NextAuth-Google planned later).
//   - Source-mutating tooling (editors, save-*, doctor, deploy, game APIs) → hard 403 for the public.
//   - Non-`live` games (coming-soon + back-room) → redirected to /arcade for the public (they see the
//     teaser card there); the owner plays the real thing.
//   - `live` games + the arcade landing are fully public.
// The owner unlocks everything by visiting /owner?key=OWNER_KEY once (sets an httpOnly cookie).

const COOKIE = "ather_owner";

// href prefixes of games the public may NOT play directly (coming-soon + back-room).
const GATED_GAME_PREFIXES = GAMES.filter((g) => g.tier !== "live").map((g) => g.href);

function classify(path: string): "tool" | "gated-game" | null {
  // Source-mutating / dev tooling — never reachable without the owner cookie.
  if (
    path.startsWith("/shimmer/dev") ||
    path.startsWith("/shimmer/save-") ||
    path.startsWith("/shimmer/doctor") ||
    path.startsWith("/shimmer/deploy") ||
    path.startsWith("/nolmir/dev") ||
    path.startsWith("/nolmir/sfx-lab") ||
    // ★★ ADDED 2026-09-02 — IT WAS MISSING, AND A COMMENT ASSERTED OTHERWISE. `/vault` is tier
    // `live`, so it never entered GATED_GAME_PREFIXES and `classify` returned null for everything
    // beneath it: `/vault/dev` answered **200 to anybody**, and `/vault/dev/save` has no owner
    // check of its own — an unauthenticated POST with a valid slot key overwrites or DELETES an
    // authored Vault level in `public/vault/authored-levels.json` on prod.
    // ⚠ THE TELL WAS PROSE THAT WAS NEVER TRUE. `vault/dev/layout.tsx` says "Owner tool — keep it
    // out of the index (mirrors /shimmer/dev)". It did not mirror /shimmer/dev; it was simply
    // omitted from this list while its two siblings above were not. PATTERNS 09-01: a note does
    // not rot into nonsense, it rots into something plausible — and this one was plausible enough
    // that a reader checking "is the vault editor gated?" would have stopped at the comment.
    path.startsWith("/vault/dev") ||
    // NOTE the trailing slash: `/api/shimmer/*` is the source-mutating tooling (save-sprite).
    // A bare `/api/shimmer` prefix ALSO swallows `/api/shimmerfile`, which is the public
    // account/profile endpoint the username picker calls — that 403'd every non-owner player.
    path === "/api/shimmer" ||
    path.startsWith("/api/shimmer/") ||
    // M180: the owner's tools on accounts (reset a keeper's Wilds). Trailing slash: `/api/owner` itself is the PUBLIC
    // "am I the owner" probe and must keep answering { owner: false } to everyone else.
    path.startsWith("/api/owner/")
    // `/api/saves` used to sit here from the deferred owner-cloud-save plan. It is a PUBLIC
    // player endpoint now (per-account garden sync, session-authed in the route itself) —
    // gating it owner-only 403'd every player's cloud copy. Same lesson as /api/shimmerfile.
  ) {
    return "tool";
  }
  // The 3D walker is PUBLIC — anyone can play it. Its in-page terrain editor + the save-* endpoints
  // (tool-gated above) stay owner-only; the edit UI hides itself for non-owners.
  //
  // Shimmer went `live` 2026-08-06, so `/shimmer` is no longer a gated prefix and these carve-outs
  // are belt-and-braces rather than load-bearing. They stay deliberately: if Shimmer is ever put
  // back to `coming-soon` for a rework, the thing testers actually play should not silently go dark
  // with it. Everything that MUTATES SOURCE is caught by the tool check above, which runs first —
  // that is the gate that matters, and it is independent of any game's tier.
  //
  // ── ★ SETTLED 2026-09-15 (Alex): THE ENGINE IS THE DIMENSION ─────────────────────────────
  // play3d is the MORTAL SIDE — Rune Hold, the Crucible, the expeditions — and voxel3d is the
  // Ather. Neither is legacy. Beat 0 lives in Rune Hold, and `/shimmer` (the front door,
  // `engine/front-door.ts`) sends every unborn keeper there first. From 08-07 to today this branch
  // owner-gated play3d and 307'd everyone else to `/room`, whose Shimmer wall pointed at voxel3d —
  // so Alex's incognito walk on 09-15 went front door → Rune Hold → gate → room → the Ather, and
  // read as "the front door does nothing". A public dimension behind an owner gate is a locked
  // front door with the key inside. Both worlds are public; everything that MUTATES SOURCE is
  // still caught by the tool check above, which runs first.
  if (path === "/shimmer/play3d" || path.startsWith("/shimmer/play3d/")) {
    return null;
  }
  // The voxel world is PUBLIC — it is the game now. Its in-page editors and the save-* endpoints
  // stay owner-only via the tool check above, which runs first.
  if (path === "/shimmer/voxel3d" || path.startsWith("/shimmer/voxel3d/")) {
    return null;
  }
  // Live world data — read-only map payload (tile/height/node numbers) the public 3D walker
  // boots from; saves stay owner-gated above, this is just the reading side.
  if (path === "/shimmer/world-data" || path === "/shimmer/region-data" || path === "/shimmer/client-log") {
    return null;
  }
  // Keeper's Arena test harness — public so Alex can cold-play the new combat on his device.
  if (path === "/shimmer/arena" || path.startsWith("/shimmer/arena/")) {
    return null;
  }
  // Non-live game pages — hidden from the public, owner-only.
  if (GATED_GAME_PREFIXES.some((p) => path === p || path.startsWith(p + "/"))) {
    return "gated-game";
  }
  return null;
}

// M305 DESKTOP ONLY: a phone/tablet UA on a main-game page is rewritten to the card BEFORE any game
// bundle is sent (src/lib/desktop-only.ts). `?phone=1` bypasses and remembers it for the session.
function phoneGate(req: NextRequest): NextResponse | null {
  const d = desktopOnlyGate({
    path: req.nextUrl.pathname,
    ua: req.headers.get("user-agent"),
    bypassParam: req.nextUrl.searchParams.get(BYPASS_PARAM),
    bypassCookie: req.cookies.has(BYPASS_COOKIE),
    fineCookie: req.cookies.has(FINE_COOKIE),
  });
  if (d === "card") return NextResponse.rewrite(new URL(CARD_PATH, req.url));
  if (d === "bypass") {
    const res = NextResponse.next();
    res.cookies.set(BYPASS_COOKIE, "1", { path: "/", sameSite: "lax" }); // session cookie, readable by the client guard
    return res;
  }
  return null;
}

export function proxy(req: NextRequest) {
  // M368 s2 (Alex 12-02): the card game is Magi (one i) and lives at /magi. The old /magii page
  // URL answers a permanent redirect (same-origin, so Next writes a RELATIVE Location: proven on
  // prod by the /room redirect below; a hand-built relative Location 500s the proxy). Exact path
  // only: the /magii/*.webp art folder in public/ keeps its URLs.
  if (req.nextUrl.pathname === "/magii") {
    return NextResponse.redirect(new URL("/magi" + req.nextUrl.search, req.url), 308);
  }
  const kind = classify(req.nextUrl.pathname);
  if (!kind) return phoneGate(req) ?? NextResponse.next();

  const owner = req.cookies.get(COOKIE)?.value;
  const isOwner = !!owner && !!process.env.OWNER_KEY && owner === process.env.OWNER_KEY;
  if (isOwner) return phoneGate(req) ?? NextResponse.next();

  if (kind === "gated-game") {
    return NextResponse.redirect(new URL("/room", req.url));
  }
  return new NextResponse("Forbidden — owner only.", { status: 403 });
}

export const config = {
  // Run on every page request EXCEPT Next internals + static assets (anything with a dot, e.g.
  // .webp/.js/.ico). classify() then decides what's actually gated — so the gate auto-covers
  // EVERY game route from the GAMES registry (no more stale per-path matcher missing new games).
  matcher: ["/((?!_next/|favicon.ico|.*\\.).*)"],
};
