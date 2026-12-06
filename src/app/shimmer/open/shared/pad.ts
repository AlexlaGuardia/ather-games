// THE CONTROLLER IN THE OPEN WORLD (BETA M186, Alex 11-26: a PS5 pad on the elitedesk "doesnt seem to be responding
// although its connected"). The open world read no gamepad at all; only voxel3d did. This is NOT a second input system:
// it samples the SAME module (src/lib/input/gamepad.ts) and resolves it through the SAME bindings (the 08-28 map in
// src/lib/input/actions.ts, resolve.ts › padPressed / chords), then speaks to the open world the way the phone already
// does: the sticks and the triggers go into the touch store (shared/touch.ts), and every button becomes the key code the
// pages already listen for. So the pad drives the very same walker, gun and menus as WASD + mouse, never a fork of them.
//
//   left stick → touch.move (analog)        right stick → touch.look (px-equivalent, consumed by walker / continent)
//   A jump (Space, held)   L3 slide (ShiftLeft, held)   X use / talk / reload / mine (KeyE)   Y draw · swap · hold stow (KeyR)
//   RT fire (touch.fire)   LT sights (touch.aim, held)   RB charge the mana skin (KeyF, held)   LB tactical (KeyQ)
//   RB + LB signature (KeyX)   SELECT map (KeyM)   D-up bag (KeyI)   START options (KeyO)   B close (Escape)
//   D-left / D-right: the hotbar, one slot each way (the wheel needs pointer lock, a pad never has it)
// In a MENU (a panel, Options, a talk): the d-pad sends arrows (talk choices, the birth gate) and, when nothing took the
// arrow, moves a focus ring over the buttons on screen; A is Enter, or a click on the ringed button; LB/RB are Tab.
//
// This file is pure (no DOM): `padStep` turns one sample into a list of effects so the rules have a test (pad.test.ts).
// shared/pad-bridge.tsx applies them every frame.

import type { ActionId, PadButton } from '@/lib/input/actions'
import type { BindingMap } from '@/lib/input/bindings'
import type { PadSample } from '@/lib/input/gamepad'
import { chordOf, padPressed, stickMove } from '@/lib/input/resolve'
import { DEFAULTS, ALL_ACTIONS } from '@/lib/input/actions'
import { padLook, type PadLookSettings, type RampState } from './pad-look'
import { getSettings } from './settings'

/** voxel3d action → the open-world key code it presses. Only actions the open world HAS are listed (no place, drop, craft, rotate). */
export const OPEN_CODE: Partial<Record<ActionId, string>> = {
  'move.jump': 'Space',
  'move.slide': 'ShiftLeft',
  'world.interact': 'KeyE',
  'item.draw': 'KeyR',
  'ui.map': 'KeyM',
  'ui.inventory': 'KeyI',
  'ui.close': 'Escape',
  'ui.settings': 'KeyO',
  'cast.tactical': 'KeyQ',
  'cast.signature': 'KeyX',
  'cast.focus': 'KeyF',
}
/** Actions whose pad button is read as the gun's trigger and sights, not as a key. */
export const FIRE_ACTION: ActionId = 'world.mine'
export const AIM_ACTION: ActionId = 'world.place'
/** In a menu these still mean what they mean outside it (close, options, map). Everything else is navigation. */
const MENU_PASS: readonly ActionId[] = ['ui.close', 'ui.settings', 'ui.map']
/** The buttons a menu reads for itself (pick, close, move, tabs), never rebound inside a panel. */
export const MENU_FIXED: readonly PadButton[] = ['A', 'B', 'LB', 'RB', 'DUP', 'DDOWN', 'DLEFT', 'DRIGHT']

/** Full stick = this many radians a second of turn. A squared curve keeps a small push fine for aiming. BETA M459 s2:
 *  the turn itself (deadzones, curve, sens, the ramp) lives in pad-look.ts, read from Options. */
export { PAD_LOOK_RAD_S } from './pad-look'

export interface PadState {
  /** action → the code we sent a keydown for and still owe a keyup */
  down: Map<ActionId, string>
  fire: boolean
  aim: boolean
  moving: boolean
  /** M459 s2: the turn ramp's clock (seconds at full deflection) */
  ramp: RampState
}
export const newPadState = (): PadState => ({ down: new Map(), fire: false, aim: false, moving: false, ramp: { t: 0 } })

export type PadEffect =
  | { t: 'keydown' | 'keyup'; code: string }
  | { t: 'tap'; code: string }                         // down + up at once (a chord, a menu key)
  | { t: 'move'; x: number; y: number }               // touch.move (x strafe right, y forward)
  | { t: 'look'; dx: number; dy: number }             // radians this frame (bridge converts to touch px)
  | { t: 'fire' | 'aim'; on: boolean }
  | { t: 'hotbar'; dir: 1 | -1 }
  | { t: 'nav'; dir: 'up' | 'down' | 'left' | 'right' }   // the menu's arrow: arrow key first, focus ring if unclaimed
  | { t: 'accept' }                                    // the menu's A: Enter first, click the ringed button if unclaimed
  | { t: 'cursor'; dx: number; dy: number }           // M232: the menu's pointer, px this frame (left stick)
  | { t: 'hold' }                                      // M232: put the browsed hotbar slot in hand (game-hud's wheel click)

/** M232: what the page says about the hands, read by padStep each frame (pad-bridge keeps it).
 *  handsOut = nothing drawn or held: the fire button PUNCHES (taps 'Melee'). holding = a non-gun item in hand: the sights
 *  button USES / PLACES it (taps E, the key that already does both). browsing = the d-pad lit a hotbar slot: the use
 *  button HOLDS that slot instead of using. All three ride on the buttons the player bound (fire, aim, use: M189's list). */
export interface PadCtx { handsOut: boolean; holding: boolean; browsing: boolean }
export const NO_CTX: PadCtx = { handsOut: false, holding: false, browsing: false }
/** M232: full stick moves the menu pointer this many px a second (squared curve, like the look). */
export const PAD_CURSOR_PX_S = 900
/** The interact action, whose button holds a browsed slot (M232). */
export const USE_ACTION: ActionId = 'world.interact'

const anyDown = (map: BindingMap, id: ActionId, pad: PadSample) =>
  map[id].pad.some(b => pad.down.has(b)) || (chordOf(map[id]).length > 0 && chordOf(map[id]).every(b => pad.down.has(b)))

/** Let go of everything we are holding for the page (a menu opened, the pad went quiet, the window blurred). */
export function releaseAll(s: PadState): PadEffect[] {
  const out: PadEffect[] = []
  for (const code of s.down.values()) out.push({ t: 'keyup', code })
  s.down.clear()
  if (s.fire) { out.push({ t: 'fire', on: false }); s.fire = false }
  if (s.aim) { out.push({ t: 'aim', on: false }); s.aim = false }
  if (s.moving) { out.push({ t: 'move', x: 0, y: 0 }); s.moving = false }
  return out
}

/** One frame of controller → open world. Mutates `s` (what is held), returns what to do. */
export function padStep(s: PadState, pad: PadSample | null, map: BindingMap, menuOpen: boolean, dt: number, ctx: PadCtx = NO_CTX, look: PadLookSettings = getSettings()): PadEffect[] {
  if (!pad) { s.ramp.t = 0; return releaseAll(s) }
  const out: PadEffect[] = []
  const pressed = padPressed(map, pad)
  const edge = (b: PadButton) => pad.pressed.has(b)

  if (menuOpen) {
    out.push(...releaseAll(s)); s.ramp.t = 0
    // M189: a menu's own buttons (A pick, B close, the d-pad, LB / RB tabs) stay put whatever the player rebound, so a
    // pad can always find its way out of a panel. An action moved ONTO one of them waits until the panel is shut.
    const taps = new Set<string>()
    for (const id of MENU_PASS) if (pressed.has(id) && map[id].pad.some(b => edge(b) && !MENU_FIXED.includes(b))) taps.add(OPEN_CODE[id]!)
    if (edge('B')) taps.add('Escape')
    for (const code of taps) out.push({ t: 'tap', code })
    if (edge('DUP')) out.push({ t: 'nav', dir: 'up' })
    if (edge('DDOWN')) out.push({ t: 'nav', dir: 'down' })
    if (edge('DLEFT')) out.push({ t: 'nav', dir: 'left' })
    if (edge('DRIGHT')) out.push({ t: 'nav', dir: 'right' })
    if (edge('A')) out.push({ t: 'accept' })
    if (edge('LB') || edge('RB')) out.push({ t: 'tap', code: 'Tab' })
    // M232: the left stick moves a pointer over the menu (A clicks what it is on: pad-bridge)
    if (pad.lx || pad.ly) { const k = PAD_CURSOR_PX_S * dt; out.push({ t: 'cursor', dx: pad.lx * Math.abs(pad.lx) * k, dy: pad.ly * Math.abs(pad.ly) * k }) }
    return out
  }

  // buttons → keys: down on the edge (a chord's trigger is eaten by padPressed), up when its buttons let go
  for (const id of pressed) {
    const code = OPEN_CODE[id]; if (!code) continue
    // M232: a lit hotbar slot + the use button = hold that slot (the wheel's click), not a use
    if (id === USE_ACTION && ctx.browsing && map[id].pad.some(edge)) { out.push({ t: 'hold' }); continue }
    if (chordOf(map[id]).length >= 2 && !map[id].pad.some(b => pad.pressed.has(b))) { out.push({ t: 'tap', code }); continue }
    if (s.down.has(id)) continue
    s.down.set(id, code); out.push({ t: 'keydown', code })
  }
  for (const [id, code] of [...s.down]) if (!anyDown(map, id, pad)) { s.down.delete(id); out.push({ t: 'keyup', code }) }

  // the gun: RT is the trigger (set on the press only, so a semi-auto the combat clears does not refire while held), LT the sights
  const fireNow = map[FIRE_ACTION].pad.some(b => pad.down.has(b))
  // M232: hands out (nothing drawn), the trigger is a PUNCH (the 'Melee' key the phone's hit button already sends)
  if (ctx.handsOut && fireNow && map[FIRE_ACTION].pad.some(edge)) out.push({ t: 'tap', code: 'Melee' })
  else if (ctx.handsOut) { if (s.fire) { s.fire = false; out.push({ t: 'fire', on: false }) } }
  else if (fireNow && map[FIRE_ACTION].pad.some(edge)) { s.fire = true; out.push({ t: 'fire', on: true }) }
  else if (!fireNow && s.fire) { s.fire = false; out.push({ t: 'fire', on: false }) }
  const aimNow = map[AIM_ACTION].pad.some(b => pad.down.has(b))
  // M232: an item in hand (no gun), the sights button uses / places it: E, the key that already does both
  if (ctx.holding) { if (aimNow && map[AIM_ACTION].pad.some(edge)) out.push({ t: 'tap', code: 'KeyE' }); if (s.aim) { s.aim = false; out.push({ t: 'aim', on: false }) } }
  else if (aimNow !== s.aim) { s.aim = aimNow; out.push({ t: 'aim', on: aimNow }) }

  if (edge('DLEFT')) out.push({ t: 'hotbar', dir: -1 })
  if (edge('DRIGHT')) out.push({ t: 'hotbar', dir: 1 })

  // sticks: written only while pushed (and once more to let go), so a resting pad never stomps the phone's own stick
  const m = stickMove(pad)
  if (m.forward || m.right) { s.moving = true; out.push({ t: 'move', x: m.right, y: m.forward }) }
  else if (s.moving) { s.moving = false; out.push({ t: 'move', x: 0, y: 0 }) }
  // M459 s2: the player's deadzones / curve / sens / ramp (pad-look.ts); the raw axes when the sample has them
  const raw = pad.rawRx !== undefined && pad.rawRy !== undefined
  const turn = padLook(raw ? pad.rawRx! : pad.rx, raw ? pad.rawRy! : pad.ry, raw, dt, s.aim, look, s.ramp)
  if (turn) out.push({ t: 'look', dx: turn[0], dy: turn[1] })
  return out
}

/** The small on-screen legend while a pad is in use, by ACTION (M189: it names whatever button the player bound). Placeholder words (for @lark). */
export const PAD_HINTS: { id: ActionId; label: string }[] = [
  { id: 'move.jump', label: 'jump' }, { id: 'world.interact', label: 'use' }, { id: 'item.draw', label: 'draw' }, { id: 'world.mine', label: 'fire · punch' },
  { id: 'world.place', label: 'aim · use' }, { id: 'ui.inventory', label: 'bag' }, { id: 'ui.map', label: 'map' }, { id: 'ui.settings', label: 'options' },
]
export const PAD_MENU_HINTS: { b: PadButton; label: string }[] = [{ b: 'A', label: 'pick' }, { b: 'B', label: 'close' }]

// ── M186 s2: who holds the game, the pad or the mouse / keys (Alex 11-26: 'when the mouse takes over i need a cursor') ──
/** The pad TAKES the game on a button press or a stick pushed past half (not a resting drift inside the deadzone's edge). */
export const PAD_TAKE_STICK = 0.5
export function padActed(p: PadSample | null): boolean {
  if (!p) return false
  return p.pressed.size > 0 || Math.max(Math.abs(p.lx), Math.abs(p.ly), Math.abs(p.rx), Math.abs(p.ry)) > PAD_TAKE_STICK
}
/** A world prompt says the key ('E · Gregory'). With a pad in hand it says the pad's button for the same action instead
 *  ('□ · Gregory'): the leading 'E · ' and any 'hold E'. `glyph` null = no pad: the text as it is. */
export function padPrompt(text: string, glyph: string | null): string {
  if (!glyph) return text
  return text.replace(/^E · /, `${glyph} · `).replace(/\bhold E\b/g, `hold ${glyph}`)
}
/** Chrome runs audio only after a real click / key / tap; a pad press is not one. Placeholder words (for @lark). */
export const SOUND_OFF_NOTE = { click: 'Sound is off · click or press a key once to turn it on', tap: 'Sound is off · tap the screen once to turn it on' }

// ── M189: rebinding the controller (Alex 11-26: 'i need to be able to customize each button for the controller') ──────
// The SAME 08-28 BindingMap voxel3d's BindingsPanel edits (shimmer.voxel.bindings.v1, a DEVICE key like the open world's
// keymap, open.keymap.v1: the hands, not the keeper). Only each action's `pad` / `padChord` change; `keys` never do.
/** The open-world actions a player can move to another button, in the order Options lists them. */
export const PAD_ROW_IDS: readonly ActionId[] = [
  'move.jump', 'move.slide', 'world.interact', 'item.draw', 'world.mine', 'world.place',
  'cast.focus', 'cast.tactical', 'cast.signature', 'ui.inventory', 'ui.map', 'ui.settings', 'ui.close',
]
/** Buttons no action can take: the d-pad's sides step the hotbar (padStep reads them directly). */
export const PAD_FIXED: readonly PadButton[] = ['DLEFT', 'DRIGHT']

/** Put `id` on button `b`. Another listed action already on `b` SWAPS onto `id`'s old button (nothing is left dead).
 *  null = refused (a fixed button, or an action not in the list). Pure: returns a new map. */
export function padBind(map: BindingMap, id: ActionId, b: PadButton): { map: BindingMap; swapped: ActionId | null } | null {
  if (PAD_FIXED.includes(b) || !PAD_ROW_IDS.includes(id)) return null
  const oldPad = map[id].pad, oldChord = chordOf(map[id])
  const next: BindingMap = { ...map, [id]: { ...map[id], pad: [b], padChord: [] } }
  let swapped: ActionId | null = null
  for (const o of PAD_ROW_IDS) {
    if (o === id || !map[o].pad.includes(b)) continue
    const pad = [...map[o].pad.filter(x => x !== b), ...oldPad.filter(x => x !== b && !map[o].pad.includes(x))]
    // an action that only had a chord (the signature, RB + LB) hands its chord over when the other has no button left
    const padChord = pad.length === 0 && chordOf(map[o]).length === 0 ? [...oldChord] : [...chordOf(map[o])]
    next[o] = { ...map[o], pad, padChord }
    swapped ??= o
  }
  return { map: next, swapped }
}

/** Every action's controller buttons back to the 08-28 defaults; keyboard keys untouched. */
export function padReset(map: BindingMap): BindingMap {
  const out = { ...map }
  for (const id of ALL_ACTIONS) out[id] = { ...map[id], pad: [...DEFAULTS[id].pad], padChord: [...(DEFAULTS[id].padChord ?? [])] }
  return out
}
