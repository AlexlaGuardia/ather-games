import SiteNav from './SiteNav'
import ArcadePanelFill from './ArcadePanelFill'
import { gameById } from '@/lib/games'
import {
  screenMaxW, parseFitDims, isSideCabinet,
  DESKTOP_RESERVE, DESKTOP_WSCALE, DESKTOP_VWCAP, SIDE_MIN_W, SIDE_PANEL_W, SIDE_GAP, SIDE_RESERVE,
} from '@/lib/arcade/fit'

// M473: the desktop media block, built from fit.ts's constants (one source). Exported for the unit test.
// M482 s2: the filled panel's rules live HERE, in the one cabinet block (they were the fill's own <style>, which sat
// before this one in the DOM, so every check that copies "the first @media (hover: hover) and (pointer: fine)" block
// copied the fill's instead and measured a column cabinet: m462 / canvas-dpr-truth read it as a shrunk screen).
export const DESKTOP_MEDIA_CSS = `
        [data-ac-fill] { display: none; }
        @media (hover: hover) and (pointer: fine) {
          :root {
            --ac-reserve: ${DESKTOP_RESERVE}px;
            --ac-wscale: ${DESKTOP_WSCALE};
            --ac-vwcap: ${DESKTOP_VWCAP};
          }
          .ac-deck.ac-has-keys { display: none; }
          .ac-keys { display: flex !important; }
          [data-dev=desk] { display: inline !important; }
          [data-dev=phone] { display: none !important; }
          @media (min-width: ${SIDE_MIN_W}px) {
            [data-ac-housing].ac-side:has(> .gx-chrome) {
              --ac-reserve: ${SIDE_RESERVE}px;
              display: grid;
              grid-template-columns: var(--ac-panel, ${SIDE_PANEL_W}px) var(--ac-scr);
              grid-template-rows: auto repeat(12, auto) 1fr;
              column-gap: ${SIDE_GAP}px;
              align-items: start;
              width: auto;
              max-width: none !important;
            }
            .ac-side:has(> .gx-chrome) > [data-ac-marquee] { grid-column: 1 / -1; grid-row: 1; }
            .ac-side:has(> .gx-chrome) > .gx-chrome { grid-column: 2; grid-row: 2 / -1; max-width: none !important; }
            .ac-side:has(> .gx-chrome) > :not([data-ac-marquee]):not(.gx-chrome):not(.absolute):not(.fixed) { grid-column: 1; min-width: 0; }
            [data-ac-housing].ac-side:has(> .gx-chrome):has(> [data-ac-fill]) { grid-template-rows: auto repeat(12, auto) minmax(0, 1fr); }
            .ac-side:has(> .gx-chrome) > [data-ac-fill] { display: flex; grid-column: 1; grid-row: -2 / -1; align-self: stretch; min-height: 0; overflow: hidden; contain: size; }
          }
        }
      `

// "#rrggbb" (or "#rgb") → "r, g, b" for use inside rgba() gradients.
function hexToRgb(hex: string): string {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

// The shared arcade-cabinet shell every game page sits in. Stepping under the room's
// Arcade arch lands you in ONE hall of cabinets (reused /arcade/cabinet-hall.webp,
// composed so glowing neighbours fill the margins). The housing is GOLD — the arcade
// "furniture", fixed across every game; only the game's own SCREEN glows its `accent`
// colour (the spill that ties the cabinet to its game). Identity = the cabinet skin,
// not a bespoke world per game. Policy: memory project_arcade_cabinet_not_world.
//
// Games keep their own header/HUD/footer INSIDE — this only provides the environment
// + the bordered housing, so it drops onto pages of any width.
//
// M462 (2026-12-06): each game's ACCENT lives in the registry (games.ts `accent`, taken from the game's
// own palette) and WINS over the `accent` prop whenever `gameId` names a registered game, so one value
// drives the screen-spill, the housing glow + accent hairline, the lit MARQUEE (the game's title on a
// backlit plate at the top of the housing) and <StartButton> (reads --ac-rgb). The prop stays as the
// fallback for unregistered callers. The hall behind sits brighter than before so the shared arcade
// reads around the cabinet (cabinet-hall.webp only; the catalog's hall-bg keeps its own dim).
export default function ArcadeCabinet({
  children,
  accent = '#37e6ff',
  wall = 1,
  maxWidth = 400,
  gameId,
  panelW,
}: {
  children: React.ReactNode
  accent?: string
  wall?: number
  maxWidth?: number | string
  /** registry id of the game housed here — feeds SiteNav recents + breadcrumb */
  gameId?: string
  /** desktop side panel width in px (default SIDE_PANEL_W); a cabinet whose panel rows wrap narrow passes less (Voranyx 12-07) */
  panelW?: number
}) {
  const game = gameId ? gameById(gameId) : undefined
  const acc = game?.accent ?? accent
  const rgb = hexToRgb(acc)
  // M473: portrait / square screens get the desktop side panel (CSS only, see DESKTOP_MEDIA_CSS); --ac-scr is the
  // screen column's width, the same expression the page's own screen uses (resolved on the housing, so it reads
  // the side-panel --ac-reserve). Inert everywhere the media block does not apply.
  const dims = parseFitDims(maxWidth)
  const side = isSideCabinet(dims)
  return (
    <div className="relative isolate min-h-dvh max-h-dvh overflow-hidden bg-[#050309] text-[#7fd8e6] flex flex-col items-center justify-center px-4 py-4 select-none">
      {/* M462: `isolate` on the root above makes it the stacking context, so these -z layers paint OVER
          its #050309 fill. Without it they sat under the fill and the hall never showed (flat black). */}
      {/* the hall the room's Arcade arch shows — pushed back + soft-blurred (depth of
          field behind the sharp cabinet; also mutes the gen's fake marquee text). */}
      <div
        aria-hidden
        className="fixed inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: 'url(/arcade/cabinet-hall.webp)', filter: 'brightness(0.5) saturate(0.6) blur(3px)' }}
      />
      {/* arcade light around the cabinet: warm marquee glow from the top, colourful
          floor-glow from the bottom, the game's screen-spill in the middle, gentle dim. */}
      <div
        aria-hidden
        className="fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(to bottom, rgba(212,168,67,0.10), transparent 20%),' +
            `linear-gradient(to top, rgba(${rgb},0.05), rgba(155,90,210,0.025) 6%, transparent 14%),` +
            `radial-gradient(ellipse 58% 40% at 50% 50%, rgba(${rgb},0.09), transparent 62%),` +
            'linear-gradient(rgba(5,3,9,0.45), rgba(5,3,9,0.7))',
        }}
      />
      <SiteNav gameId={gameId} wall={wall} />

      {/* the cabinet housing — dark panel, gold trim (shared arcade furniture), the game's accent as
          an inner hairline + outer glow. --ac-rgb feeds <StartButton> and anything else inside. */}
      <div
        data-ac-housing
        className={`${side ? 'ac-side ' : ''}relative w-full max-h-full flex flex-col items-center rounded-2xl border border-[#d4a843]/25 bg-[#08080f]/70 backdrop-blur-sm px-3.5 pt-0 pb-3`}
        style={{
          maxWidth,
          ...(side && dims ? { ['--ac-scr' as string]: screenMaxW(dims.vw, dims.vh, dims.reserve) } : {}),
          ...(side && panelW ? { ['--ac-panel' as string]: `${panelW}px` } : {}),
          ['--ac-rgb' as string]: rgb,
          boxShadow: `0 14px 70px rgba(0,0,0,0.7), 0 0 34px rgba(${rgb},0.16), inset 0 0 0 1px rgba(${rgb},0.16), inset 0 0 30px rgba(${rgb},0.06)`,
        } as React.CSSProperties}
      >
        {game && (
          // the MARQUEE — a backlit plate across the top of the housing: gold frame, accent glow, the
          // game's title lit in its accent. Code-built (CSS only). Static: nothing animates.
          <div
            data-ac-marquee
            aria-hidden
            className="w-[calc(100%+1.75rem)] -mx-3.5 mb-1 rounded-t-2xl border-b border-[#d4a843]/30 flex items-center justify-center py-[4px]"
            style={{
              background: `linear-gradient(to bottom, rgba(${rgb},0.26), rgba(${rgb},0.08) 70%, rgba(${rgb},0.02))`,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 14px -6px rgba(${rgb},0.55)`,
            }}
          >
            <span
              data-ac-marquee-title
              className="gx-title text-[13px] leading-[16px] tracking-[0.42em] uppercase pl-[0.42em]"
              style={{ color: acc, textShadow: `0 0 6px rgba(${rgb},0.9), 0 0 16px rgba(${rgb},0.55)` }}
            >
              {game.title}
            </span>
          </div>
        )}
        {!game && <div className="h-2.5 shrink-0" />}
        {children}
        {/* M482: the filled side panel (best / daily top 3 / tagline); shown only in the desktop side-panel media block */}
        {side && game && <ArcadePanelFill gameId={game.id} rgb={rgb} accent={acc} />}
      </div>

      {/* DESKTOP MODE — one global switch for every cabinet (2026-07-12). A pointer:fine +
          hover device (a real mouse, i.e. desktop) gets a bigger screen and a keybind
          plate instead of the thumb deck. Pure CSS media query so it resolves at paint —
          no hydration flash, and phones (no override) keep the exact mobile cabinet.
          fit.ts reads --ac-* for sizing; ArcadeControls toggles .ac-deck/.ac-keys. */}
      <style>{DESKTOP_MEDIA_CSS}</style>
    </div>
  )
}
