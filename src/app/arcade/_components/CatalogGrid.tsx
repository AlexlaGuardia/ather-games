// The full games catalog — every public game as a card. Live cards are links and
// carry a pin/star to favorite them onto the hub; coming-soon are dimmed teasers.
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { publicGames, tierLabel, gameAccent, type GameEntry } from "@/lib/games";
import { getFavs, toggleFav } from "@/lib/favorites";
import { hallPlay } from "@/lib/arcade/hall-sfx";

// Games with generated card art (public/<id>/card.webp) — canon briefs in world/arcade.md.
const CARD_ART = new Set(["rekindle", "voranyx", "lucernyx", "manana", "ward", "seedfall", "updraft", "magii", "nolmir", "atherdash", "driftling", "squall", "dewdrop", "vault"]);

// M468: even out the card art. The generated card.webp files range from near-black (Updraft, Vault,
// Nolmir: mean luma ~6-9 of 255) to neon (Dewdrop ~62), so one shared opacity left some cards black and
// others glaring. Each id gets a brightness() so the lineup sits in one exposure family; ids not listed
// use 1. Measured by scripts/m468-catalog-check.mts (art mean luma band + brightest/darkest spread).
const ART_BRIGHTNESS: Record<string, number> = {
  rekindle: 0.85, ward: 0.85, magii: 0.8, manana: 1, driftling: 0.95,
  dewdrop: 0.6, squall: 1.9, seedfall: 2, atherdash: 2.5, voranyx: 2.8,
  updraft: 5, vault: 3.8, lucernyx: 3.5, nolmir: 3.5,
};

function PinButton({ id, favs, onToggle }: { id: string; favs: string[]; onToggle: (id: string) => void }) {
  const pinned = favs.includes(id);
  return (
    <button
      type="button"
      aria-label={pinned ? "Unpin from hub" : "Pin to hub"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle(id);
      }}
      className={`absolute top-3 right-3 z-20 text-base leading-none transition-colors ${
        pinned ? "text-[#d4a843]" : "text-[#e6bd5c] hover:text-[#f5d27a]"
      } rounded-[3px] bg-[#07070c]/85 px-1 py-0.5`}
    >
      {pinned ? "★" : "☆"}
    </button>
  );
}

function CatalogCard({ g, favs, onToggle }: { g: GameEntry; favs: string[]; onToggle: (id: string) => void }) {
  const soon = g.tier === "coming-soon";
  // gx-card + gx-scan = the game-UI plate (framed, scanline texture); see GAME_UI_LAYER.md
  const cls = "group gx-card gx-scan p-5 min-h-[140px]";
  // M462: the card wears its cabinet's accent (games.ts) as glyph colour + a 1px trim and soft glow, so
  // the catalog and the cabinet you land in read as the same machine.
  const acc = gameAccent(g.id);
  const trim = { boxShadow: `inset 0 0 0 1px ${acc}55, 0 0 18px -6px ${acc}66` } as React.CSSProperties;

  // Dimmed card-art backdrop (negative-z so text stays readable + the link stays clickable).
  const art = CARD_ART.has(g.id) ? (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/${g.id}/card.webp`}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 -z-10 h-full w-full object-cover opacity-90 transition-opacity duration-300 group-hover:opacity-100"
        style={{ filter: `brightness(${ART_BRIGHTNESS[g.id] ?? 1})` }}
      />
      {/* M468: a scrim under the text instead of a flat tint: the art shows up top, the title and tagline
          sit on a dark band at the bottom */}
      <div
        className="absolute inset-0 -z-10"
        style={{ background: "linear-gradient(to top, rgba(8,8,14,0.92) 0%, rgba(8,8,14,0.82) 45%, rgba(8,8,14,0.35) 78%, rgba(8,8,14,0.2) 100%)" }}
      />
    </>
  ) : null;

  const body = (
    <>
      <div className="flex items-start justify-between mb-3">
        <span data-card-glyph className="text-3xl group-hover:scale-110 transition-transform" style={{ color: acc, textShadow: `0 0 10px ${acc}88` }}>{g.glyph}</span>
        <span className="gx-label text-[8px] text-[#e6bd5c] group-hover:text-[#f5d27a] border border-[#d4a843]/35 bg-[#07070c]/85 rounded-[2px] px-1.5 py-0.5 transition-colors mr-7">
          {tierLabel(g)}
        </span>
      </div>
      <h2 className="gx-title text-text text-lg mb-1.5 group-hover:text-[#d4a843] transition-colors">
        {g.title}
      </h2>
      <p className="text-text/80 text-[11px] leading-relaxed">{g.tagline}</p>
    </>
  );

  if (soon) {
    return <div className={`${cls} opacity-50 cursor-default`} style={trim}>{art}{body}</div>;
  }
  return (
    // M494 s4: hover a live card / pick it (insert coin): the hall's takes, silent until their rows are yay
    <div className={`${cls} is-interactive`} style={trim} onMouseEnter={() => hallPlay("hover")}>
      {art}
      <PinButton id={g.id} favs={favs} onToggle={onToggle} />
      <Link href={g.href} className="absolute inset-0 z-10" aria-label={g.title} onClick={() => hallPlay("select")} />
      {body}
      <span className="absolute bottom-3 right-4 text-[#d4a843]/0 group-hover:text-[#d4a843]/70 text-sm transition-colors">
        &#8594;
      </span>
    </div>
  );
}

export default function CatalogGrid() {
  const games = publicGames();
  const [favs, setFavs] = useState<string[]>([]);
  useEffect(() => setFavs(getFavs()), []);
  const onToggle = (id: string) => setFavs(toggleFav(id));

  return (
    <div className="gx-chrome grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {games.map((g) => (
        <CatalogCard key={g.id} g={g} favs={favs} onToggle={onToggle} />
      ))}
      <div className="rounded-[3px] border border-dashed border-white/[0.07] bg-transparent p-5 flex flex-col items-center justify-center text-center min-h-[140px]">
        <span className="text-text-faint/25 text-2xl mb-2">+</span>
        <p className="gx-label text-text-faint/35 text-[10px]">the next game lands here</p>
      </div>
    </div>
  );
}
