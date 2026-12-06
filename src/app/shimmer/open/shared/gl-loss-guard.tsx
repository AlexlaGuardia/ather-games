'use client'
// BETA M492 (12-06): Alex's Chrome (Intel UHD 630, ANGLE D3D11) lost the WebGL context ~35 s into the Ather garden and the
// page sat on a WHITE canvas while the HUD, minimap and music ran on. Nothing on the page listened. This guard sits inside the
// <Canvas>: on `webglcontextlost` it preventDefaults (so the browser MAY restore; three's own listener does too, this one does
// not rely on it) and starts a grace timer; on `webglcontextrestored` three re-inits and re-uploads lazily, the timer is dropped
// and the scene comes back. If no restore arrives within the grace (Chrome refuses one when it blames the page for a GPU
// reset), a small card asks for a reload. Plain DOM, no React state in the page: one line in each host.
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'

/** ms to wait for the browser's own restore before the card shows */
export const LOSS_GRACE_MS = 3000
/** the card's words: plain functional UI labels (@lark may retone) */
export const LOSS_CARD_TITLE = 'Graphics reset'
export const LOSS_CARD_BODY = 'Click to reload'
export const LOSS_CARD_ATTR = 'data-gl-loss-card'

/** the guard's state after an event: pure, so the test can walk it */
export type LossState = { lost: boolean; card: boolean; losses: number }
export type LossEvent = 'lost' | 'restored' | 'grace'
export function lossStep(s: LossState, e: LossEvent): LossState {
  if (e === 'lost') return { lost: true, card: false, losses: s.losses + 1 }
  if (e === 'restored') return { lost: false, card: false, losses: s.losses }
  return s.lost ? { ...s, card: true } : s   // grace ran out: card only if still lost
}

function showCard(): HTMLElement {
  const old = document.querySelector(`[${LOSS_CARD_ATTR}]`) as HTMLElement | null
  if (old) return old
  const el = document.createElement('button')
  el.type = 'button'
  el.setAttribute(LOSS_CARD_ATTR, '')
  el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483000;padding:16px 22px;' +
    'border-radius:10px;border:1px solid rgba(243,227,195,.4);background:rgba(20,14,8,.9);color:#f3e3c3;font:15px system-ui,sans-serif;' +
    'cursor:pointer;text-align:center;line-height:1.4'
  const t = document.createElement('div'); t.style.fontWeight = '600'; t.textContent = LOSS_CARD_TITLE
  const b = document.createElement('div'); b.style.opacity = '.8'; b.textContent = LOSS_CARD_BODY
  el.append(t, b)
  el.addEventListener('click', () => location.reload())
  document.body.appendChild(el)
  return el
}

export function GlLossGuard() {
  const gl = useThree(s => s.gl)
  useEffect(() => {
    const cv = gl.domElement
    let s: LossState = { lost: false, card: false, losses: 0 }
    let timer: ReturnType<typeof setTimeout> | null = null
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
      apply('lost')
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { timer = null; apply('grace') }, LOSS_GRACE_MS)
    }
    const restored = () => {
      if (timer) { clearTimeout(timer); timer = null }
      console.warn('[M492] webgl context restored')
      apply('restored')
    }
    cv.addEventListener('webglcontextlost', lost, false)
    cv.addEventListener('webglcontextrestored', restored, false)
    return () => {
      cv.removeEventListener('webglcontextlost', lost, false)
      cv.removeEventListener('webglcontextrestored', restored, false)
      if (timer) clearTimeout(timer)
      if (card) card.remove()
    }
  }, [gl])
  return null
}
