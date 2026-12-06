'use client'
// M470 s2: the title card's backdrop for its empty top band. The run's M480 distant layer (two ridges, gold rim on
// the crest, fill fading to nothing above the lip) lifted onto the card's horizon, a First Light dawn whisper and a
// few loose gold motes. One slow drift; under reduced motion it is drawn once and holds still (no rAF at all).
import { useEffect, useRef } from 'react'
import { VW, VH, AREAS } from './lib/vault'
import { mix, rgba } from './lib/colour'
import { canvasDpr } from '@/lib/arcade/fit'
import { drawRidge, TITLE_FAR, TITLE_NEAR, TITLE_FADE, TITLE_HORIZON, TITLE_DRIFT_FAR, TITLE_DRIFT_NEAR } from './lib/ridges'

const BG_TOP = '#070a12'
const BG_BOT = '#0c0f18'
const GOLD = '#ffd479'
const DAWN = AREAS[0].accent // First Light

// loose motes: fixed positions (no rng), drifting with the far layer
const MOTES = Array.from({ length: 14 }, (_, i) => ({ x: (i * 97 + 31) % VW, y: 14 + ((i * 41) % 84), r: 0.9 + (i % 3) * 0.45, a: 0.22 + (i % 4) * 0.08 }))

function paint(canvas: HTMLCanvasElement, sec: number) {
  const dpr = canvasDpr(canvas.clientWidth, VW, window.devicePixelRatio || 1)
  if (canvas.width !== VW * dpr || canvas.height !== VH * dpr) { canvas.width = VW * dpr; canvas.height = VH * dpr }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, VW, VH)
  // the dawn whisper: strongest at the top, gone by the card's horizon (the card's own art holds below)
  const sky = ctx.createLinearGradient(0, 0, 0, TITLE_HORIZON)
  sky.addColorStop(0, rgba(mix(BG_TOP, DAWN, 0.1), 0.7))
  sky.addColorStop(0.55, rgba(mix(BG_TOP, DAWN, 0.05), 0.3))
  sky.addColorStop(0.8, rgba(BG_TOP, 0))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, VW, TITLE_HORIZON)
  const farS = sec * TITLE_DRIFT_FAR, nearS = sec * TITLE_DRIFT_NEAR + 300
  const farCol = mix(BG_TOP, DAWN, 0.16), nearCol = mix(BG_BOT, DAWN, 0.22) // the run's First Light ridge colours
  const far = ctx.createLinearGradient(0, TITLE_FAR.base - TITLE_FAR.amp, 0, TITLE_FADE)
  far.addColorStop(0, rgba(farCol, 0.8)); far.addColorStop(0.45, rgba(farCol, 0.45)); far.addColorStop(1, rgba(farCol, 0))
  const near = ctx.createLinearGradient(0, TITLE_NEAR.base - TITLE_NEAR.amp, 0, TITLE_FADE)
  near.addColorStop(0, rgba(nearCol, 0.8)); near.addColorStop(0.5, rgba(nearCol, 0.35)); near.addColorStop(1, rgba(nearCol, 0))
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.fillStyle = far
  drawRidge(ctx, farS, TITLE_FAR.base, TITLE_FAR.amp, TITLE_FADE); ctx.fill()
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1
  ctx.globalAlpha = 0.3
  drawRidge(ctx, farS, TITLE_FAR.base, TITLE_FAR.amp, 0); ctx.stroke()
  ctx.globalAlpha = 1
  ctx.fillStyle = near
  drawRidge(ctx, nearS, TITLE_NEAR.base, TITLE_NEAR.amp, TITLE_FADE); ctx.fill()
  ctx.globalAlpha = 0.22
  drawRidge(ctx, nearS, TITLE_NEAR.base, TITLE_NEAR.amp, 0); ctx.stroke()
  ctx.fillStyle = GOLD
  for (const m of MOTES) {
    ctx.globalAlpha = m.a
    const x = ((m.x - farS * 2) % VW + VW) % VW
    ctx.beginPath(); ctx.arc(x, m.y, m.r, 0, Math.PI * 2); ctx.fill()
  }
  ctx.globalAlpha = 1
}

export default function TitleScene() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let raf = 0, t0 = 0
    const loop = (ts: number) => { if (!t0) t0 = ts; paint(c, (ts - t0) / 1000); raf = requestAnimationFrame(loop) }
    const run = () => {
      cancelAnimationFrame(raf)
      const rm = !!mq?.matches
      c.dataset.rm = rm ? '1' : '0' // the prod check reads it
      if (rm) paint(c, 0)
      else raf = requestAnimationFrame(loop)
    }
    run()
    mq?.addEventListener?.('change', run)
    const onResize = () => { if (mq?.matches) paint(c, 0) }
    window.addEventListener('resize', onResize)
    return () => { cancelAnimationFrame(raf); mq?.removeEventListener?.('change', run); window.removeEventListener('resize', onResize) }
  }, [])
  return <canvas ref={ref} data-title-scene aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full pointer-events-none" />
}
