// THE COURSER'S CONTROLS (BETA M386, Alex 12-03: "today's driving isn't what I want on CONTROLLER"). ★ PURE (no DOM).
// One function builds the courser's { throttle, steer, handbrake } from every hand at once, for BOTH pages that drive
// (continent/page.tsx and drive/page.tsx), so the keyboard and the pad can never drift apart.
//
//   KEYBOARD (unchanged): W / Up gas · S / Down brake, then reverse once stopped · A D / Left Right steer · Space e-brake (drift)
//   CONTROLLER (Xbox names; a PlayStation pad's R2 / L2 / Cross are the same buttons on the standard mapping):
//     LEFT STICK steers (analog)          RIGHT TRIGGER gas, ANALOG: its travel goes straight into the throttle, so a half
//     pull is half the pull of the engine and a drift can be FEATHERED (courser.ts: "throttle holds it, lifting costs it")
//     LEFT TRIGGER brake, then reverse once stopped (analog; courser.ts brakes a negative throttle while rolling forward,
//     and reverses it from a stop)       A e-brake / drift (the jump button, which the pad layer already sends as Space:
//     the racing convention, Forza's handbrake is A). The stick's up / down is NOT gas in the car: the triggers are.
//   Nothing else on the pad moves: Y road / reset (R), X get out / in (E), L3 Rush (Shift), right stick look, B close.
//
// The pedals ride the touch store (shared/touch.ts › touch.pedal), written by shared/pad-bridge.tsx every sample.

import type { PadSample } from '@/lib/input/gamepad'

export interface Pedals {
  /** 0..1, the right trigger's travel */
  gas: number
  /** 0..1, the left trigger's travel */
  brake: number
  /** a pad is connected and speaking: its left stick steers only (its up / down is not gas) */
  on: boolean
}
export const NO_PEDALS: Pedals = { gas: 0, brake: 0, on: false }

/** Below this much travel a trigger is resting (a worn trigger never reads a clean 0). Above it the travel passes
 *  through AS IT IS: a 0.4 pull is a 0.4 throttle (never rounded to 0 / 1). */
export const PEDAL_DZ = 0.04

const pedal = (v: number) => v <= PEDAL_DZ ? 0 : Math.min(1, v)

/** A pad sample's pedals. `menuOpen` = a panel is up: no gas, no brake (the car must not creep under a menu). */
export function padPedals(pad: PadSample | null, menuOpen = false): Pedals {
  if (!pad) return NO_PEDALS
  if (menuOpen) return { gas: 0, brake: 0, on: true }
  const rt = pad.rt ?? (pad.down.has('RT') ? 1 : 0), lt = pad.lt ?? (pad.down.has('LT') ? 1 : 0)
  return { gas: pedal(rt), brake: pedal(lt), on: true }
}

export interface DriveHands {
  /** keys held now (KeyboardEvent.code) */
  keys: { has(code: string): boolean }
  /** the stick (touch.move: the pad's left stick, or a phone's) */
  move: { x: number; y: number }
  /** the touch store's held buttons (a phone's drift button is 'Space') */
  held: { has(code: string): boolean }
  pedals: Pedals
}

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v))

/** The courser's input from every hand. Keyboard + pad add (a key is a full press); clamped to -1..1, never rounded,
 *  so a partial trigger reaches tickCourser as it is. */
export function courserControls(h: DriveHands): { throttle: number; steer: number; handbrake: boolean } {
  const k = h.keys
  const keyT = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
  const keyS = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)
  const padT = h.pedals.on ? h.pedals.gas - h.pedals.brake : h.move.y
  return {
    throttle: clamp1(keyT + padT),
    steer: clamp1(keyS + h.move.x),
    handbrake: k.has('Space') || h.held.has('Space'),
  }
}

/** The pad's driving legend (pad-bridge shows it while a courser is driven). Placeholder words (for @lark). */
export const PAD_DRIVE_HINTS: { b: 'RT' | 'LT'; label: string }[] = [{ b: 'RT', label: 'gas' }, { b: 'LT', label: 'brake · reverse' }]
export const PAD_DRIVE_ACTION_HINTS: { id: 'move.jump' | 'item.draw' | 'world.interact'; label: string }[] = [
  { id: 'move.jump', label: 'drift' }, { id: 'item.draw', label: 'road' }, { id: 'world.interact', label: 'get out' },
]
