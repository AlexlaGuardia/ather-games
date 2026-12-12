'use client'
// ══ THE GAME HUD — THE TEMPLATE ══════════════════════════════════════════════════════════════════════════════════
// Alex 11-15: "is there a way to establish a ui template so we dont have to keep redoing all of this everytime..? id
// like to try and keep it uniform throughout the game". This is it. Every open-world page mounts <GameHud> and hands
// it DATA. It never places a HUD piece itself: where things go, how they look, how the hotbar is driven and where
// messages appear are decided HERE, once. `game-hud-wiring.test.ts` fails if a page imports a HUD piece directly.
//
// ── THE LAYOUT (desktop) ───────────────────────────────────────────────────────────────────────────────────────
//   top-left      the hotbar (Alex 11-15: "move the hotbar to the topleft to clear up space")
//   under it      THE MESSAGE LINE: zone entered, the selected item's name, toasts, chat (`hudSay`, hud-say.ts)
//   top-centre    the compass, centred in the gap between the hotbar and the minimap
//   top-right     the page's minimap (sized to `openMapBox(size)`), the clock under it, then the page's STATUS chips
//   bottom-left   health (the hearth vitals plate)
//   bottom-right  the mana orb with the tool sockets fanned round it (Alex 11-15: "the tools how we had them fanning
//                 around the mana")
//   bottom-centre the page's world PROMPTS (`prompts`, BETA M218: off the centre box, shared/hud-prompt.ts); touch controls
// ── PHONE (any touch device, whatever its width) ───────────────────────────────────────────────────────────────
//   the hearth phone layout (09-23): the bar on the bottom edge for the thumbs, health + mana + tool pips on its lip;
//   the message line stands just above the bar. Compass, minimap, clock and status as on desktop.
//
// ── WHAT A PAGE GIVES ──────────────────────────────────────────────────────────────────────────────────────────
//   pose (where you stand + face) · marks (compass pips) · vitals · mana · tools/skills (omit = basic kit, lv 1)
//   entries + sel + onSelect (the bar; 1-8 and the mouse wheel are handled here while `input` is true)
//   minimap (a node; draw it in `openMapBox(size)`) · status (short chips under the clock) · prompts (E verbs, refusals)
//   …and calls `hudSay(text, kind)` for anything worth saying.
//
// ⚠ Built from the Carved Hearth kit (ui/hearth-hud*.tsx, Alex's Full-hearth pick 09-23). Change a LOOK there; change
// an ARRANGEMENT here. Never fork either into a page.

import { CutsceneOverlay, type CutsceneHudProps } from './cutscene-overlay'   // M251 s3a
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { HearthHudLayer, hudMapBox, Corner, toolReadout, type ToolFamily } from '../../ui/hearth-hud-layer'
import { HearthCompass, compassWidth, HearthHotbar, HearthVitals, HearthClock, HudPlate, WELL, useHudSize, type CompassMark, type CompassPose } from '../../ui/hearth-hud'
import { XpBar } from './xp-bar'
import { PHONE_ROW_TOP } from './touch-controls'
import { HUD_FACES } from '../../ui/hud-face'
import { HEARTH_FONT_VARS } from '../../ui/hearth-fonts'
import { hearthDisplay, hearthBody } from '../../ui/hearth'
import type { HudSize } from '../../ui/hud-flag'
import type { HotbarEntry } from '../../hud/hotbar'
import { HOTBAR_SLOTS } from '../../hud/hotbar'
import { promptPlace, PROMPT_HOLD_MS, PROMPT_DIM, type HudPromptLine } from './hud-prompt'
export type { HudPromptLine } from './hud-prompt'
import { ToolGlyph } from '../../hud/hud-corner'
import { type EquippedTools } from '../../engine/tools'
import { OPEN_TOOL_FAMILIES } from '../../ui/tool-stage'
import { loadTools, TOOLS_EVENT } from '../ather/rinsticks'
import { toolPanel } from '../ather/tool-panel'
import { ToolPanelView } from './tool-panel-view'
import { useToolBeat } from '../ather/use-tool-beat'   // BETA M194: the tutorial points at the dial
import { toolBeatLine } from '../ather/tool-beat'
import { useWalkStep } from '../ather/walk-layer'   // M351 s2: W6 (Bonn's line) takes M194's prompt line while it is up
import { usePadKind, usePadGlyph, setPadBrowsing } from './pad-bridge'
import { ChordBars } from './chord-bars'   // BETA M188 s1: chordmates' health over your own
import { createSkillSet, type SkillSet } from '../../engine/skills'
import type { Vitals } from '../../engine/vitals'
import { hudSay, linesAt, sayLines, subscribe, saySound, sayPlace, fadeDelay, SAY_FADE, type Line } from './hud-say'
import { CapText } from './key-caps'   // M523 F6: a key hint's quoted control ("E") as a key cap
import { onQuestDone } from './journal'   // M339: quest-done
import { play as sfx } from './sfx'   // M36 batch 2: Morel's chime (proposed = silent until Alex's yay)
import { markDrawn, useTutGuide } from './tut-guide'   // BETA M251 s2: the tutorial director
import { ARROWS, arrowShows, current, retireArrow, slotOf, useArrows, usePinnedArrow } from './first-arrow'   // BETA M145: first-time arrows
import { HUD_TIPS, START_RUN, step, tipVisible, guideHoldsTips, retireTip, getTips, isMomentTip, type HudTipId, type TipRun } from './hud-tips'   // BETA M517: HUD first-view tips
/** how long the wheel's cursor stays lit without a roll */
const BROWSE_MS = 2500

export type { CompassMark, CompassPose }
export { hudSay }
export type Mana = { cur: number; max: number; regen: number; seen?: number; spentAt?: number }   // seen/spentAt = the refill clock (shared/vitals-economy.ts › manaTick)
export type Status = { label: string; value?: string | number; accent?: boolean; /** BETA M517: this chip's one-time first-view tip (shared/hud-tips.ts) */ tip?: HudTipId }

export function useGameHudSize(touch: boolean): HudSize {
  const live = useHudSize()
  return touch ? 'phone' : live
}
/** The minimap's box for a size: draw the page's minimap canvas exactly here. */
export const openMapBox = hudMapBox

const FACE = 'full' as const
/** The XP bar (M21) hangs this far below the compass's top: its plate + the bearing readout under it. */
const XP_BELOW_COMPASS = 62   // measured 11-18: the compass (plate + readout) is 57 px tall at every size
const glyph = (f: ToolFamily) => <ToolGlyph family={f} />

/** The hotbar tray's outer size at a size (top-left anchor), from the same tokens the tray draws with. */
export function trayBox(size: HudSize) {
  const w = WELL[size], pad = HUD_FACES[FACE].trayPad, inner = size === 'phone' ? 3 : 6
  return { w: HOTBAR_SLOTS * w.px + (HOTBAR_SLOTS - 1) * w.gap + inner * 2 + pad * 2, h: w.px + inner * 2 + pad * 2 + 3 }
}

/** M532 s2: the store owns the snapshot AND the expiry timer (hud-say.ts sayLines). The hook used to keep both itself, inside a
 *  subscribe closure made fresh every render: React re-subscribed on every HUD redraw and the expiry timers never got to fire. */
const NO_LINES: Line[] = []
function useLines(): Line[] {
  return useSyncExternalStore(subscribe, sayLines, () => NO_LINES)
}

/** The message line: on the world, never on a plate (the held-label rule), newest at the bottom. */
/** the glove's seat colour (open-hands C.seat): Morel's lines wear it (BETA M33) */
const MOREL_GEM = '#7fb6d9'
/** Alex 11-22 playtest: Morel's lines were too easy to miss. A NEW one beats 3 soft glow + scale pulses, then settles and the
 *  class comes off (a line mounts once per id, so only new lines pulse). Reduced motion: no pulse at all. No sound here. */
const MOREL_PULSE_MS = 1650
const MOREL_PULSE_CSS = '@keyframes morel-pulse{0%,34%,67%,100%{transform:scale(1);text-shadow:0 1px 3px rgba(0,0,0,.95)}'
  + '17%,50%,83%{transform:scale(1.07);text-shadow:0 1px 3px rgba(0,0,0,.95),0 0 12px rgba(127,182,217,.95),0 0 22px rgba(127,182,217,.55)}}'
  + `.morel-pulse{display:inline-block;animation:morel-pulse ${MOREL_PULSE_MS}ms ease-in-out 1}`
  + '@media (prefers-reduced-motion: reduce){.morel-pulse{animation:none}}'
function MorelText({ text, align }: { text: string; align: 'left' | 'center' }) {
  const [pulse, setPulse] = React.useState(true)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setPulse(false); return }
    const t = setTimeout(() => setPulse(false), MOREL_PULSE_MS + 100); return () => clearTimeout(t)
  }, [])
  return (
    <span className={pulse ? 'morel-pulse' : undefined} data-morel-pulse={pulse ? '1' : '0'} style={{ transformOrigin: align === 'left' ? 'left center' : 'center' }}>
      <span style={{ color: MOREL_GEM, fontWeight: 800 }}>Morel:</span> {text}
    </span>
  )
}
/** M532: in, then out at the end of the line's life (hud-say.ts fadeDelay). Since s2 the store drops the line from the DOM at
 *  that end (its own expiry timer); the fade stays as the exit, SAY_FADE s before, so a line eases out instead of popping. */
// ONCE per line: a CSS animation keeps its start time when its delay changes, so a delay recomputed on every redraw (shorter each
// time) faded the line early. A held line gets its fade the first draw after the page is interactive.
const sayAnimOf = new Map<number, string>()
const sayAnim = (l: Line) => {
  const got = sayAnimOf.get(l.id); if (got) return got
  const d = fadeDelay(l); if (d === null) return 'gamehud-in .18s ease-out'
  const a = `gamehud-in .18s ease-out, gamehud-out ${SAY_FADE}s ease-in ${d.toFixed(2)}s forwards`
  if (sayAnimOf.size > 200) sayAnimOf.clear()
  sayAnimOf.set(l.id, a); return a
}
function Messages({ style: own, align: ownAlign }: { style: React.CSSProperties; align: 'left' | 'center' }) {
  const lines = useLines()
  // M532: a page may move the line clear of its own bar (planning: under the plan bar, centred)
  const at = useSyncExternalStore(subscribe, sayPlace, () => null)
  const style: React.CSSProperties = at ? { left: '50%', transform: 'translateX(-50%)', top: at.top } : own, align = at ? 'center' : ownAlign
  // probe (phone-message-check): say a line from a check, the way the page would; it only ever writes this screen's own HUD
  useEffect(() => { (window as unknown as { __hudSay?: typeof hudSay }).__hudSay = hudSay }, [])
  return (
    <div className={`pointer-events-none flex flex-col ${align === 'left' ? 'items-start' : 'items-center'} gap-0.5`} style={{ position: 'fixed', zIndex: 33, maxWidth: 'min(520px, 80vw)', ...style }} data-hud="messages">
      {lines.map(l => (
        <div key={l.id} style={{
          ...(l.kind === 'zone' ? { ...hearthDisplay, fontSize: 20, fontWeight: 700, letterSpacing: '0.04em' } : { ...hearthBody, fontSize: l.kind === 'item' ? 14 : 13, fontWeight: l.kind === 'item' ? 800 : 600 }),
          color: l.kind === 'chat' ? '#cfe8ff' : '#fff6e4', textShadow: '0 1px 3px rgba(0,0,0,.95), 0 0 10px rgba(0,0,0,.45)',
          textAlign: align, lineHeight: 1.3, animation: sayAnim(l),
          ...(l.kind === 'caption' ? { color: '#3a2716', textShadow: 'none', background: 'linear-gradient(#f3e6c8, #e6d3ab)', border: '2px solid #6b4a2e', borderRadius: 8, padding: '4px 10px', marginBottom: 2, boxShadow: '0 1px 4px rgba(0,0,0,.45)' } : {}),   // M155: a word to the player, on a plate
        }} data-say={l.kind}>{l.kind === 'morel' ? <MorelText text={l.text} align={align} /> : l.kind === 'item' ? <CapText text={l.text} /> : l.text}</div>
      ))}
      <style>{'@keyframes gamehud-in{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}@keyframes gamehud-out{to{opacity:0}}' + MOREL_PULSE_CSS}</style>
    </div>
  )
}

/** BETA M218: the page's world prompts (E verbs, the waymark refusal), out of the centre box (shared/hud-prompt.ts says
 *  where and why). A plate, never raw text on the scene; dims after a moment of the same text, full again when it changes. */
function HudPrompts({ lines, size, vw, vh, lift = 0 }: { lines: readonly HudPromptLine[]; size: HudSize; vw: number; vh: number; lift?: number }) {
  const sig = lines.map(l => l.text).join('\n')
  const [dim, setDim] = React.useState(false)
  useEffect(() => { setDim(false); if (!sig) return; const t = setTimeout(() => setDim(true), PROMPT_HOLD_MS); return () => clearTimeout(t) }, [sig])
  if (!lines.length) return null
  const p = promptPlace(size, vw, vh, lift)
  return (
    <div data-hud="prompt" data-dim={dim ? '1' : '0'} className={`pointer-events-none flex ${p.anchor === 'bottom' ? 'flex-col-reverse' : 'flex-col'} ${p.align === 'left' ? 'items-start' : 'items-center'}`}
      style={{ position: 'fixed', zIndex: 34, gap: 6, left: p.left, top: p.top, bottom: p.bottom, transform: p.transform, maxWidth: p.maxWidth, opacity: dim ? PROMPT_DIM : 1, transition: 'opacity .6s' }}>
      {lines.map((l, i) => (
        <div key={i} {...Object.fromEntries(Object.entries(l.data ?? {}).map(([k, v]) => [`data-${k}`, v]))} data-prompt-line style={{
          padding: '6px 12px', borderRadius: 6, background: 'rgba(12,16,20,0.68)', boxShadow: '0 1px 4px rgba(0,0,0,.35)', lineHeight: 1.35, textAlign: p.align,
          color: l.color ?? (l.tone === 'warn' ? '#ffb4a8' : '#f4efe2'),
          // 'verb': the continent's game-font caps plate (its yard / world verbs read that way before M218)
          ...(l.tone === 'verb' ? { font: '600 12px var(--font-game), system-ui', letterSpacing: '0.18em', textTransform: 'uppercase' as const } : { font: '13px system-ui' }) }}>{l.text}</div>
      ))}
    </div>
  )
}

export interface CastPlate { key: string; name: string | null; cool: number; tooDear: boolean }
/** The two cast keys, left of the mana orb: the key, the word, a cooldown that drains left to right. Dim when it
 *  cannot go (cooling, short of mana, or no word on the vessel). */
function CastPlates({ casts }: { casts: React.RefObject<CastPlate[]> }) {
  const [, tick] = React.useState(0)
  useEffect(() => { const id = setInterval(() => tick(t => t + 1), 100); return () => clearInterval(id) }, [])
  const list = casts.current ?? []
  if (!list.length) return null
  const t = HUD_FACES[FACE]
  return (
    <div className="pointer-events-none flex gap-2" style={{ position: 'fixed', right: 262, bottom: 22, zIndex: 33 }} data-hud="casts">
      {list.map(c => {
        const ready = !!c.name && c.cool <= 0 && !c.tooDear
        return (
          <HudPlate key={c.key} face={FACE} r={10} style={{ padding: 3, opacity: c.name ? 1 : 0.55 }}>
            <div className="relative overflow-hidden flex items-center gap-2 px-2 py-1" style={{ minWidth: 112, ...hearthBody }}>
              {c.cool > 0 && <div className="absolute inset-y-0 left-0" style={{ width: `${c.cool * 100}%`, background: 'rgba(40,26,14,.35)' }} />}
              <b className="relative text-[13px] grid place-items-center" style={{ ...hearthDisplay, width: 20, height: 20, borderRadius: 5, background: ready ? t.accent : 'rgba(58,39,22,.25)', color: ready ? '#fff8e6' : t.text }}>{c.key}</b>
              <span className="relative text-[12px] whitespace-nowrap" style={{ opacity: ready ? 1 : 0.6, color: c.tooDear ? '#8a3b2a' : undefined }}>{c.name ?? 'no word'}</span>
            </div>
          </HudPlate>
        )
      })}
    </div>
  )
}

function StatusChips({ items, top, right, maxW }: { items: readonly Status[]; top: number; right: number; maxW?: number }) {
  if (!items.length) return null
  return (
    <div className="pointer-events-none flex flex-col items-end gap-1.5" style={{ position: 'fixed', top, right, zIndex: 33 }} data-hud="status">
      {items.map((s, i) => (
        <HudPlate key={i} face={FACE} r={999} style={{ padding: 3 }}>
          {/* phone: ONE line, cut with an ellipsis (a wrap grew down into the MENU chip, play's phone-aim-check 11-18) */}
          <div data-tip={s.tip} className="px-2.5 py-0.5 text-[12px] whitespace-nowrap tabular-nums" style={{ ...hearthBody, ...(maxW ? { maxWidth: maxW, overflow: 'hidden', textOverflow: 'ellipsis' } : {}) }}>
            <span style={{ opacity: 0.75 }}>{s.label}</span>
            {s.value !== undefined && <b className="ml-1.5" style={{ color: s.accent ? HUD_FACES[FACE].accent : undefined }}>{s.value}</b>}
          </div>
        </HudPlate>
      ))}
    </div>
  )
}

/** ★ BETA M145 THE FIRST-TIME ARROW: one big arrow at the hotbar slot the game just put something new into (shared/first-arrow.ts
 *  arms it; pages never draw it). Measured off the live slot (both layouts), it points DOWN at a bar on the bottom edge (phone)
 *  and UP at the top-left bar (desktop). Gone for good when the slot is picked (used) or the arrow is clicked (dismissed);
 *  hidden while a talk box / panel / fight has the screen. No words. Reduced motion: no bob. Look = Jin's guess (Alex's call). */
const ARROW_CSS = '@keyframes first-arrow-up{0%,100%{transform:translateY(0)}50%{transform:translateY(10px)}}'
  + '@keyframes first-arrow-down{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}'
  + '.first-arrow-up{animation:first-arrow-up .9s ease-in-out infinite}.first-arrow-down{animation:first-arrow-down .9s ease-in-out infinite}'
  + '@media (prefers-reduced-motion: reduce){.first-arrow-up,.first-arrow-down{animation:none}}'
function FirstArrow({ entries, sel, show, phone }: { entries: readonly (HotbarEntry | null)[]; sel: number; show: boolean; phone: boolean }) {
  const pin = usePinnedArrow()   // M282 s2: a talk line naming the slot shows it over the talk box
  const arrows = useArrows()   // ★ called every render: `pin ?? current(useArrows())` skipped the hook when pinned (hook order crash)
  const id = pin ?? current(arrows)
  const slot = id ? slotOf(ARROWS[id], entries) : null
  const [rect, setRect] = useState<{ x: number; top: number; bottom: number; vh: number } | null>(null)
  useEffect(() => {
    if (slot === null) { setRect(null); return }
    const read = () => {
      const el = document.querySelector(`[data-hud="hotbar"] [aria-label="slot ${slot + 1}"]`)
      const r = el?.getBoundingClientRect()
      setRect(r && r.width > 0 ? { x: r.left + r.width / 2, top: r.top, bottom: r.bottom, vh: window.innerHeight } : null)
    }
    read(); const t = setInterval(read, 300); return () => clearInterval(t)
  }, [slot])
  // USED = the player picks that slot (a CHANGE of selection onto it: a slot already lit when the thing landed does not count)
  const prevSel = useRef(sel)
  useEffect(() => { if (id && slot !== null && sel === slot && prevSel.current !== slot) retireArrow(id); prevSel.current = sel }, [sel, slot, id])
  const tg = useTutGuide()   // M251 s2: while the tutorial's script runs, the arrow shows on its own beat only
  const on = !!id && slot !== null && !!rect && (pin === id || (show && (!tg.on || tg.kind === 'arrow')))
  // probe (scripts/m145-m212-check.mts) reads this; it never writes
  useEffect(() => { (window as unknown as { __arrow?: unknown }).__arrow = { id, slot, shown: on, rect, pinned: pin === id }; markDrawn('arrow', on) }, [id, slot, on, rect, pin])
  useEffect(() => () => markDrawn('arrow', false), [])
  if (!on || !rect) return null
  const sz = phone ? 54 : 72, down = rect.top > rect.vh / 2
  const style: React.CSSProperties = { position: 'fixed', zIndex: 36, left: rect.x - sz / 2, width: sz, height: sz * 1.25, cursor: 'pointer', pointerEvents: 'auto',
    ...(down ? { top: rect.top - sz * 1.25 - 10 } : { top: rect.bottom + 8 }) }
  return (
    <button type="button" data-hud="first-arrow" data-arrow={id} aria-label="dismiss" onClick={() => retireArrow(id!)} style={{ ...style, background: 'none', border: 0, padding: 0 }}>
      <svg viewBox="0 0 40 50" width={sz} height={sz * 1.25} className={down ? 'first-arrow-down' : 'first-arrow-up'} style={{ overflow: 'visible', filter: 'drop-shadow(0 0 8px rgba(255,170,90,.85)) drop-shadow(0 2px 3px rgba(0,0,0,.7))' }}>
        <g transform={down ? 'rotate(180 20 25)' : undefined}>
          <path d="M20 2 L38 24 L27 24 L27 48 L13 48 L13 24 L2 24 Z" fill="#ff9a4a" stroke="#3a2214" strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M20 8 L31 21 L23.5 21 L23.5 44 L20 44 Z" fill="#ffd9a8" opacity={0.55} />
        </g>
      </svg>
      <style>{ARROW_CSS}</style>
    </button>
  )
}

/** ★ BETA M517 THE HUD FIRST-VIEW TIP: one small callout beside a right-side chip (the clock's pill: data-hud="clock"; a status
 *  chip: data-tip), the first time that chip shows. One at a time in queue order (shared/hud-tips.ts › step); hidden, its clock
 *  frozen, while `hold` (the page's opening / creator / talk, a panel, a fight, a narrator box, the tutorial's own beat). Gone for
 *  good on a click or after TIP_MS seen. Words = placeholders (@lark). Look = Jin's guess (Alex's call). DESKTOP only. */
const TIP_TICK_MS = 200
const MOMENT_TOP = 150   // M540: below the compass + XP bar and the resume pill (top 112, h 28, M537)
const NARRATOR_KINDS = new Set<Line['kind']>(['chat', 'caption', 'morel'])
function HudTip({ present, hold }: { present: readonly HudTipId[]; hold: boolean }) {
  const tg = useTutGuide()
  const [run, setRun] = useState<TipRun>(START_RUN)
  const [rect, setRect] = useState<{ left: number; top: number; h: number } | null>(null)
  const [held, setHeld] = useState(true)
  const live = useRef({ present, hold }); live.current = { present, hold }
  const tgOn = useRef(false); tgOn.current = guideHoldsTips(tg)   // M517 s4: only the course-start / run guide holds (not the spine's whole-quest trail)
  useEffect(() => {
    let last = performance.now()
    const t = setInterval(() => {
      const nowMs = performance.now(), dtMs = Math.min(1000, nowMs - last); last = nowMs
      const hold = live.current.hold || tgOn.current || linesAt().some(l => NARRATOR_KINDS.has(l.kind))
      setRun(r => { const o = step(r, { present: live.current.present, tips: getTips(), hold, dtMs }); if (o.retire) retireTip(o.retire); return o.run })
      setHeld(hold)
    }, TIP_TICK_MS)
    return () => clearInterval(t)
  }, [])
  const id = tipVisible(run, held)
  useEffect(() => {
    if (!id) { setRect(null); return }
    if (isMomentTip(id)) { setRect({ left: -1, top: MOMENT_TOP, h: 0 }); return }   // M540: a moment tip has no chip: it sits at the top centre
    const read = () => {
      const el = document.querySelector(id === 'clock' ? '[data-hud="clock"]' : `[data-hud="status"] [data-tip="${id}"]`)
      const r = el?.getBoundingClientRect()
      setRect(r && r.width > 0 ? { left: r.left, top: r.top, h: r.height } : null)
    }
    read(); const t = setInterval(read, 300); return () => clearInterval(t)
  }, [id])
  // probe (scripts/m517-hud-tips-check.mts) reads this; it never writes
  useEffect(() => { (window as unknown as { __hudTip?: unknown }).__hudTip = { id: run.id, shown: !!id && !!rect, held, shownMs: Math.round(run.shownMs) } }, [run, id, rect, held])
  if (!id || !rect) return null
  if (rect.left < 0) return (   // M540: a MOMENT tip (the plot page: the gate, Gregory, the Wilds, a tree, the bag): top centre, under the resume pill's band
    <button type="button" data-hud="tip" data-tip-for={id} data-tip-moment aria-label="dismiss tip" onClick={() => retireTip(id)}
      style={{ position: 'fixed', zIndex: 36, left: '50%', top: rect.top, transform: 'translateX(-50%)', pointerEvents: 'auto', cursor: 'pointer', background: 'none', border: 0, padding: 0, textAlign: 'center' }}>
      <HudPlate face={FACE} r={10} style={{ padding: 3 }}>
        <div className="px-3 py-1.5 text-[13px]" style={{ ...hearthBody, maxWidth: 440 }}>{HUD_TIPS[id]}</div>
      </HudPlate>
    </button>
  )
  return (
    <button type="button" data-hud="tip" data-tip-for={id} aria-label="dismiss tip" onClick={() => retireTip(id)}
      style={{ position: 'fixed', zIndex: 36, right: window.innerWidth - rect.left + 12, top: rect.top + rect.h / 2, transform: 'translateY(-50%)', pointerEvents: 'auto', cursor: 'pointer', background: 'none', border: 0, padding: 0, textAlign: 'left' }}>
      <HudPlate face={FACE} r={10} style={{ padding: 3 }}>
        <div className="flex items-center gap-2 px-3 py-1.5 text-[13px]" style={{ ...hearthBody, maxWidth: 260 }}>
          <span>{HUD_TIPS[id]}</span>
        </div>
      </HudPlate>
      {/* the pointer: a small wedge at the plate's right edge, at the chip */}
      <svg width={10} height={14} viewBox="0 0 10 14" style={{ position: 'absolute', right: -9, top: '50%', transform: 'translateY(-50%)' }}>
        <path d="M0 0 L10 7 L0 14 Z" fill={HUD_FACES[FACE].accent} />
      </svg>
    </button>
  )
}

export function GameHud({ size, pose, marks, vitals, mana, tools, skills, entries, sel, onSelect, onEquip, casts, dimmed, input: inputIn, fight, minimap, status = [], prompts = [], promptLift = 0, cutscene, tipsHold, moments = [], arena = false }: {
  size: HudSize
  pose: React.RefObject<CompassPose | null>
  marks?: React.RefObject<readonly CompassMark[]>
  vitals: React.RefObject<Vitals>
  mana: React.RefObject<Mana | null>
  tools?: React.RefObject<EquippedTools>
  skills?: React.RefObject<SkillSet>
  entries: readonly (HotbarEntry | null)[]
  sel: number
  onSelect: (i: number) => void
  /** the wheel CLICK: equip the lit slot. Given, the wheel's roll only lights a cursor (Alex 11-16); without it the
   *  roll selects at once, as before */
  onEquip?: (i: number) => void
  /** the two cast keys (shared/casting.ts): key, the word's name (null = nothing on that vessel), 0..1 cooldown left,
   *  and whether the mana is short. Read every few frames; the page writes it */
  casts?: React.RefObject<CastPlate[]>
  /** fades the bar (hands busy: at the wheel, at home with nothing to fight) */
  dimmed: boolean
  /** keys 1-8 and the wheel drive the bar only while true (not in a menu, not at the wheel) */
  input: boolean
  /** a fight is on (the first-time arrow keeps out of it, M145) */
  fight?: boolean
  minimap?: React.ReactNode
  status?: readonly Status[]
  /** BETA M218: the world prompts for right now (E verbs, refusals); the template places them off the centre. [] = none */
  prompts?: readonly HudPromptLine[]
  /** BETA M402 s8d: desktop px the prompt stack starts higher, over a page's own bottom-centre line (hud-prompt.ts objectiveLift) */
  promptLift?: number
  /** BETA M251 s3a: the running cutscene (cutscene-overlay.tsx useCutscene + the page's panels and words); it covers the HUD */
  cutscene?: CutsceneHudProps
  /** BETA M517: the HUD first-view tips. Absent = this page shows none (opt-in: the continent, where a newborn first stands);
   *  true = hold them now (the page's opening, creator, talk box, Click-to-play card). input/fight/cutscene/a tool panel hold too. */
  tipsHold?: boolean
  /** BETA M540: the MOMENT tips the page is at now (shared/hud-tips.ts › momentsOf): the plot page's gate / Gregory / Wilds / tree / bag */
  moments?: readonly HudTipId[]
  /** BETA M493 s13c: an ARENA page (the Crucible): its own HUD only. Kept: compass, its minimap, status, health, chord bars, the
   *  message line, prompts. Dropped: the Ather hotbar (and its 1-8 / wheel keys), the day clock, the XP bar, the tool + mana corner,
   *  the cast plates, the first-time arrow, the first-view tips */
  arena?: boolean
}) {
  const input = inputIn && !arena
  // M184: the server (no save) draws the three dials EMPTY, and so does the first client render; a page that does not hold
  // the tools itself (the continent) gets the keeper's own after mount, so a newborn sees the same empty dials there
  const noTools = useRef<EquippedTools>({}), ownTools = useRef<EquippedTools>({})
  useEffect(() => {
    if (tools) return
    const on = () => { ownTools.current = loadTools() }; on()
    addEventListener(TOOLS_EVENT, on); return () => removeEventListener(TOOLS_EVENT, on)
  }, [tools])
  const basicSkills = useRef<SkillSet>(createSkillSet())
  // M184 s2: a dial clicked / tapped opens its TOOL PANEL (same dial again closes it)
  const [picked, setPicked] = useState<ToolFamily | null>(null)
  const pick = React.useCallback((f: ToolFamily) => setPicked(p => (p === f ? null : f)), [])
  const closePanel = React.useCallback(() => setPicked(null), [])
  // ★ the server has no save, so it draws the orb with a fresh keeper's tools + skills; the first client render must match it
  // (a leveled keeper's real levels on that render were a hydration mismatch, React #418, 11-18). Real ones after mount.
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])
  // M36: the gem chimes when Morel speaks: once per NEW morel line (ids only grow; lines already up at mount stay quiet)
  // M339: the same for a toast (an info line) and 'Your bag is full' (hud-say.ts saySound); one of each per batch
  useEffect(() => {
    let seen = Math.max(0, ...linesAt().map(l => l.id))
    return subscribe(() => {
      const n = linesAt().filter(l => l.id > seen); for (const l of linesAt()) seen = Math.max(seen, l.id)
      for (const id of new Set(n.map(saySound))) if (id) sfx(id)
    })
  }, [])
  useEffect(() => onQuestDone(() => sfx('quest-done')), [])   // M339: a journal line struck
  const T = mounted ? (tools ?? ownTools) : noTools, S = (mounted && skills) || basicSkills
  // M194: a newborn's first tool in hand = its dial glows + one line in the prompt slot, until a tool panel opens
  const { hint, say: hintSay } = useToolBeat(T, OPEN_TOOL_FAMILIES, picked, mounted), padKind = usePadKind()   // M510 w9 N1: say = false while W6 will ask
  // M233 s3b: the line keeps out while a menu/panel holds the input (at 390 it sat over the Clash result); the dial still glows
  const walkStep = useWalkStep()
  const allPrompts: readonly HudPromptLine[] = hint && hintSay && !picked && input && walkStep !== 'W6'
    ? [...prompts, { text: toolBeatLine(size === 'phone' ? 'touch' : padKind ? 'pad' : 'mouse'), data: { 'tool-beat': hint } }] : prompts
  const readouts = T.current && S.current ? OPEN_TOOL_FAMILIES.map(f => toolReadout(T.current!, S.current!, f, null)) : []
  const box = hudMapBox(size)
  const tray = trayBox(size)
  const [vw, setVw] = React.useState(1280), [vh, setVh] = React.useState(800)
  useEffect(() => { const f = () => { setVw(window.innerWidth); setVh(window.innerHeight) }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])

  // the bar's keys and wheel, once, for every page
  const selRef = useRef(sel); selRef.current = sel
  const inputRef = useRef(input); inputRef.current = input
  const equipRef = useRef(onEquip); equipRef.current = onEquip
  const n = Math.max(1, Math.min(HOTBAR_SLOTS, HOTBAR_SLOTS))
  // ★ THE BROWSE CURSOR (Alex 11-16): rolling the wheel lights a slot and says its name; nothing is in hand until the
  // wheel is CLICKED. It lets go after BROWSE_MS without a roll, and the bar shows what is held again.
  const [cursor, setCursor] = React.useState<number | null>(null)
  const cursorRef = useRef(cursor); cursorRef.current = cursor
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!inputRef.current) return
      const m = /^Digit([1-8])$/.exec(e.code); if (m) { setCursor(null); onSelect(Number(m[1]) - 1) }
    }
    const wheel = (e: WheelEvent) => {
      if (!inputRef.current || !document.pointerLockElement) return
      if (!equipRef.current) { onSelect((selRef.current + (e.deltaY > 0 ? 1 : -1) + n) % n); return }
      const from = cursorRef.current ?? Math.max(0, selRef.current)
      const next = (from + (e.deltaY > 0 ? 1 : -1) + n) % n
      setCursor(next)
      if (idle.current) clearTimeout(idle.current)
      idle.current = setTimeout(() => setCursor(null), BROWSE_MS)
    }
    const click = (e: MouseEvent) => {
      if (e.button !== 1 || !inputRef.current || !equipRef.current) return
      e.preventDefault()   // no autoscroll
      const c = cursorRef.current; if (c === null) return
      if (idle.current) clearTimeout(idle.current)
      setCursor(null); equipRef.current(c)
    }
    // M186: the controller's d-pad left / right steps the hotbar one slot (shared/pad-bridge.tsx; the wheel needs pointer lock)
    // M232 (Alex 11-27: 'the right and left dpad should move the hotbar highlighting the item press square to hold the
    // highlighted item'): with a hand to fill (onEquip) the d-pad BROWSES like the wheel (lights a slot, nothing in hand),
    // and the use button (□ by default) holds the lit slot: pad-bridge turns that press into 'pad:hold' while one is lit.
    const padStep = (e: Event) => {
      if (!inputRef.current) return
      const d = (e as CustomEvent<number>).detail
      if (!equipRef.current) { setCursor(null); onSelect((Math.max(0, selRef.current) + d + n) % n); return }
      const next = ((cursorRef.current ?? Math.max(0, selRef.current)) + d + n) % n
      setCursor(next)
      if (idle.current) clearTimeout(idle.current)
      idle.current = setTimeout(() => setCursor(null), BROWSE_MS)
    }
    const padHold = () => {
      const c = cursorRef.current; if (c === null || !inputRef.current || !equipRef.current) return
      if (idle.current) clearTimeout(idle.current)
      setCursor(null); equipRef.current(c)
    }
    addEventListener('keydown', key); addEventListener('wheel', wheel, { passive: true }); addEventListener('mousedown', click); addEventListener('pad:hotbar', padStep); addEventListener('pad:hold', padHold)
    return () => { removeEventListener('keydown', key); removeEventListener('wheel', wheel); removeEventListener('mousedown', click); removeEventListener('pad:hotbar', padStep); removeEventListener('pad:hold', padHold); if (idle.current) clearTimeout(idle.current) }
  }, [onSelect, n])
  const shown = cursor ?? sel
  useEffect(() => { setPadBrowsing(cursor !== null); return () => setPadBrowsing(false) }, [cursor])   // M232: the use button holds a lit slot
  const padGlyph = usePadGlyph()
  // say the lit slot's name (an empty slot says nothing), never on mount
  const first = useRef(true)
  const selName = useMemo(() => { const e = entries[shown]; return e ? e.name ?? e.itemId : null }, [entries, shown])
  useEffect(() => { if (first.current) { first.current = false; return } sfx('hotbar-select'); if (selName) hudSay(cursor !== null ? (padGlyph ? `${selName} · ${padGlyph} to hold` : `${selName} · click the wheel to hold`) : selName, 'item') }, [shown]) // eslint-disable-line react-hooks/exhaustive-deps

  const statusTop = box.top + box.size + 40
  const phoneCompassX = Math.min(vw / 2, vw - box.right - box.size - 8 - compassWidth('phone') / 2 - 6)
  if (size === 'phone') {
    return (
      <div className={`contents ${HEARTH_FONT_VARS}`}>
        <HearthHudLayer face={FACE} size="phone" entries={entries} sel={shown} held={null} dimmed={dimmed} onSelect={onSelect}
          objective={null} vitals={vitals} mana={mana} tools={T} skills={S} activeTool={null} glyph={glyph} mapFrame={false} families={OPEN_TOOL_FAMILIES} onTool={pick} toolPicked={picked} toolHint={hint} />
        {picked && T.current && <ToolPanelView panel={toolPanel(T.current, picked)} phone onClose={closePanel} />}
        {/* 11-18 (play's 390x844 shot): the screen-centred compass ran under the minimap; slide it left just enough */}
        <HearthCompass face={FACE} pose={pose} marks={marks} size="phone" centerX={phoneCompassX} />
        <XpBar face={FACE} size="phone" centerX={phoneCompassX} top={8 + XP_BELOW_COMPASS} />
        {minimap}
        <ChordBars vitals={vitals} phone />
        <FirstArrow entries={entries} sel={sel} show={arrowShows({ input, fight })} phone />
        {/* a phone's right edge belongs to the thumbs below the map: the chips join into one line */}
        <StatusChips items={status.length ? [{ label: status.map(x => x.value !== undefined ? `${x.label} ${x.value}` : x.label).join(' · ') }] : []} top={statusTop} right={box.right} maxW={vw - box.right - 16 - 12} />
        {/* ★ THE LINE CLEARS THE THUMBS (Alex 11-22 playtest): at bottom:118 it grew UP into SLIDE / JUMP / FIRE / the DRAW pill
            and the hotbar (phone-message-check, red at 390x844, 360x780, 844x390). The bottom of a phone is the thumbs'; the line
            hangs from the TOP instead, newest at the bottom, growing down into open sky. Portrait: centred under the MENU row
            (PHONE_ROW_TOP + one chip + air), well above the cluster. Landscape (the touch row's own `short` test): there is no
            centre band (status chip above, hotbar below), so it takes the top-left beside the compass, desktop's corner. */}
        {vh < 520 && vw > vh
          ? <Messages align="left" style={{ left: 'max(16px, env(safe-area-inset-left))', top: 12, maxWidth: phoneCompassX - compassWidth('phone') / 2 - 16 - 12 }} />
          : <Messages align="center" style={{ left: '50%', transform: 'translateX(-50%)', top: PHONE_ROW_TOP + 48 }} />}
        <HudPrompts lines={allPrompts} size={size} vw={vw} vh={vh} lift={promptLift} />
        {cutscene && <CutsceneOverlay {...cutscene} />}
      </div>
    )
  }
  // the compass: on the SCREEN's centre (Alex 11-15: gap-centred read "a little off center" — 166 px at 1920), nudged
  // sideways only as far as it must to clear the bar or the minimap on a narrow window
  const gapL = 12 + tray.w, gapR = vw - box.right - box.size - 6, half = compassWidth(size) / 2 + 6 + 10
  const compassX = Math.min(Math.max(vw / 2, gapL + half), gapR - half)
  return (
    <div className={`contents ${HEARTH_FONT_VARS}`}>
      {!arena && <HearthHotbar face={FACE} size={size} entries={entries} sel={shown} held={null} dimmed={dimmed} onSelect={onSelect} anchor="top-left" />}
      <Messages align="left" style={{ left: 16, top: arena ? 12 : 12 + tray.h + 10 }} />
      <HearthCompass face={FACE} pose={pose} marks={marks} size={size} centerX={compassX} />
      {!arena && <XpBar face={FACE} size={size} centerX={compassX} top={12 + XP_BELOW_COMPASS} />}
      {minimap}
      {!arena && <HearthClock face={FACE} box={box} />}
      <StatusChips items={status} top={statusTop} right={box.right} />
      <div className="fixed bottom-4 left-4 pointer-events-none" style={{ zIndex: 32 }} data-hud="vitals"><HearthVitals face={FACE} vitals={vitals} /></div>
      <ChordBars vitals={vitals} phone={false} />
      {!arena && <FirstArrow entries={entries} sel={sel} show={arrowShows({ input, fight })} phone={false} />}
      {tipsHold !== undefined && <HudTip present={arena ? [] : ['clock', ...status.flatMap(s => (s.tip ? [s.tip] : [])), ...moments]} hold={tipsHold || !input || !!fight || !!cutscene || !!picked} />}
      {!arena && <div className="contents" style={{ zIndex: 32 }}><CornerFixed size={size} mana={mana} readouts={readouts} onPick={pick} picked={picked} hint={hint} /></div>}
      {picked && T.current && !arena && <ToolPanelView panel={toolPanel(T.current, picked)} phone={false} onClose={closePanel} />}
      {casts && !arena && <CastPlates casts={casts} />}
      <HudPrompts lines={allPrompts} size={size} vw={vw} vh={vh} lift={promptLift} />
      {cutscene && <CutsceneOverlay {...cutscene} />}
    </div>
  )
}

function CornerFixed({ size, mana, readouts, onPick, picked, hint }: { size: HudSize; mana: React.RefObject<Mana | null>; readouts: ReturnType<typeof toolReadout>[]; onPick: (f: ToolFamily) => void; picked: ToolFamily | null; hint: ToolFamily | null }) {
  // the layer's Corner is `absolute bottom-4 right-4`; a fixed wrapper makes it screen-anchored on any page
  return <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 32 }}><Corner face={FACE} size={size} mana={mana} readouts={readouts} glyph={glyph} onPick={onPick} picked={picked} hint={hint} /></div>
}
