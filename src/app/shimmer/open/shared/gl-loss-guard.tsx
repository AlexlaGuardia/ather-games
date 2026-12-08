'use client'
// BETA M492 (12-06): Alex's Chrome (Intel UHD 630, ANGLE D3D11) lost the WebGL context ~35 s into the Ather garden and the
// page sat on a WHITE canvas while the HUD, minimap and music ran on. Nothing on the page listened. This guard sits inside the
// <Canvas>: on `webglcontextlost` it preventDefaults (so the browser MAY restore; three's own listener does too, this one does
// not rely on it) and starts a grace timer; on `webglcontextrestored` three re-inits and re-uploads lazily, the timer is dropped
// and the scene comes back. If no restore arrives within the grace (Chrome refuses one when it blames the page for a GPU
// reset), a small card asks for a reload. Plain DOM, no React state in the page: one line in each host.
// ★ BETA M508 (12-08, Alex: 'Graphics reset' then STUCK on a white canvas with the UI live, refresh to get out): two holes.
//   1. a restore that does not draw: the card went away on `webglcontextrestored`, and nothing checked the scene came back.
//      Now a restore is only trusted once frames draw again within RESTORE_CHECK_MS (frame counter moves, calls > 0, context
//      not lost); else the card comes back ('dead').
//   2. the card could not be clicked: the game holds POINTER LOCK, so the cursor is hidden and a click goes to the game. A loss
//      now releases the pointer, and the card is a full-screen backdrop (a click anywhere reloads), so it reads over white.
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'

/** ms to wait for the browser's own restore before the card shows */
export const LOSS_GRACE_MS = 3000
/** the card's words: plain functional UI labels (@lark may retone) */
export const LOSS_CARD_TITLE = 'Graphics reset'
export const LOSS_CARD_BODY = 'Click to reload'
export const LOSS_CARD_ATTR = 'data-gl-loss-card'
/** BETA M508: ms after a restore for frames to draw again before the restore counts as dead */
export const RESTORE_CHECK_MS = 2500

/** the guard's state after an event: pure, so the test can walk it */
export type LossState = { lost: boolean; card: boolean; losses: number; verifying?: boolean }
/** 'drawn' / 'dead': the after-restore check found frames drawing / found none (M508) */
export type LossEvent = 'lost' | 'restored' | 'grace' | 'drawn' | 'dead'
export function lossStep(s: LossState, e: LossEvent): LossState {
  if (e === 'lost') return { lost: true, card: false, losses: s.losses + 1, verifying: false }
  if (e === 'restored') return { lost: false, card: false, losses: s.losses, verifying: true }
  if (e === 'drawn') return { ...s, verifying: false }
  if (e === 'dead') return s.verifying ? { ...s, verifying: false, card: true } : s   // a restore that never drew: the card
  return s.lost ? { ...s, card: true } : s   // grace ran out: card only if still lost
}
/** M508: did the renderer draw since the restore? (frame counter moved, something drawn, context alive) */
export function restoreDrew(frameAtRestore: number, frameNow: number, calls: number, contextLost: boolean): boolean {
  return !contextLost && frameNow > frameAtRestore && calls > 0
}

/** M508: the game holds pointer lock; a hidden cursor cannot click the card */
function freePointer() { try { if (document.pointerLockElement) document.exitPointerLock() } catch { /* not supported */ } }

function showCard(): HTMLElement {
  const old = document.querySelector(`[${LOSS_CARD_ATTR}]`) as HTMLElement | null
  if (old) return old
  // M508: a full-screen backdrop (over a white canvas AND over the live HUD), the card in its middle; a click anywhere reloads
  const el = document.createElement('div')
  el.setAttribute(LOSS_CARD_ATTR, '')
  el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;' +
    'background:rgba(10,7,4,.72);cursor:pointer;pointer-events:auto'
  const card = document.createElement('button')
  card.type = 'button'
  card.style.cssText = 'padding:18px 26px;border-radius:10px;border:1px solid rgba(243,227,195,.4);background:rgba(20,14,8,.95);' +
    'color:#f3e3c3;font:16px system-ui,sans-serif;cursor:pointer;text-align:center;line-height:1.4'
  const t = document.createElement('div'); t.style.fontWeight = '600'; t.textContent = LOSS_CARD_TITLE
  const b = document.createElement('div'); b.style.opacity = '.8'; b.textContent = LOSS_CARD_BODY
  card.append(t, b); el.append(card)
  el.addEventListener('click', () => location.reload())
  document.body.appendChild(el)
  freePointer()
  return el
}

export function GlLossGuard() {
  const gl = useThree(s => s.gl)
  useEffect(() => {
    const cv = gl.domElement
    let s: LossState = { lost: false, card: false, losses: 0 }
    let timer: ReturnType<typeof setTimeout> | null = null
    let check: ReturnType<typeof setTimeout> | null = null
    let card: HTMLElement | null = null
    const apply = (e: LossEvent) => {
      s = lossStep(s, e)
      if (s.card && !card) card = showCard()
      if (!s.card && card) { card.remove(); card = null }
      ;(window as unknown as { __glLoss?: LossState }).__glLoss = s   // read by scripts/m492-ctxlost-check.mts
    }
    const lost = (ev: Event) => {
      ev.preventDefault()
      console.warn('[M492] webgl context lost; waiting for a restore')
      if (check) { clearTimeout(check); check = null }
      freePointer()
      apply('lost')
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { timer = null; apply('grace') }, LOSS_GRACE_MS)
    }
    const restored = () => {
      if (timer) { clearTimeout(timer); timer = null }
      console.warn('[M492] webgl context restored')
      apply('restored')
      // M508: trust the restore only once frames draw again (a hidden tab draws nothing: look again when it shows)
      const f0 = gl.info.render.frame
      const look = () => {
        check = null
        if (!s.verifying) return
        if (document.visibilityState !== 'visible') { check = setTimeout(look, RESTORE_CHECK_MS); return }
        const drew = restoreDrew(f0, gl.info.render.frame, gl.info.render.calls, gl.getContext().isContextLost())
        if (!drew) console.warn('[M508] webgl context restored but nothing draws; reload card')
        apply(drew ? 'drawn' : 'dead')
      }
      if (check) clearTimeout(check)
      check = setTimeout(look, RESTORE_CHECK_MS)
    }
    cv.addEventListener('webglcontextlost', lost, false)
    cv.addEventListener('webglcontextrestored', restored, false)
    return () => {
      cv.removeEventListener('webglcontextlost', lost, false)
      cv.removeEventListener('webglcontextrestored', restored, false)
      if (timer) clearTimeout(timer)
      if (check) clearTimeout(check)
      if (card) card.remove()
    }
  }, [gl])
  return null
}
