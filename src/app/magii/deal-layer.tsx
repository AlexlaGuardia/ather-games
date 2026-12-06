'use client'
// BETA M490 (Alex 12-06): THE DEAL. At match start the cards fly one at a time from the draw pile to each player's hand, round the
// table from your left (lib/deal.ts). Behind the 3D table flag for now (?table3d=1, desktop): it waits for the 3D table to pin the
// pile, then deals. Pure DOM: card backs in a fixed, pointer-events:none layer, the real hand cards fade in as each lands (Web
// Animations, so React never sees a style change). It never blocks input: a click or a key anywhere ends it at once (and still does
// what it was for), and a hard timer ends it whatever happens. No words.
import { useEffect, useRef } from 'react'
import type { GameState } from './lib/engine'
import { TUTORIAL_SEED } from './lib/tutorial'
import { table3dMounts } from './lib/table3d'
import { DEAL, dealPlan, dealMs, isMatchStart } from './lib/deal'

type DealHook = { runs: number; skips: number; active: boolean; seed: string | null; ms: number; cards: number }

/** the hand cards of relative seat k (0 = you, 1-3 = the opponent panels in seating order), in DOM order */
function handCards(k: number): HTMLElement[] {
  if (k === 0) return Array.from(document.querySelectorAll<HTMLElement>('[data-testid="magii-hand-card"]'))
  const panel = document.querySelector('[data-magi-opps]')?.children[k - 1] as HTMLElement | undefined
  const hand = panel?.children[1] as HTMLElement | undefined
  return hand ? Array.from(hand.children) as HTMLElement[] : []
}

export function DealLayer({ state, seat }: { state: GameState; seat: number }) {
  const dealt = useRef<string | null>(null)
  const start = isMatchStart(state) && state.seed !== TUTORIAL_SEED
  const seed = state.seed
  useEffect(() => {
    if (!start || dealt.current === seed) return
    if (!table3dMounts(window.location.search, window.innerWidth)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const w = window as unknown as { __magiDealAnim?: DealHook }
    const hook: DealHook = w.__magiDealAnim ?? (w.__magiDealAnim = { runs: 0, skips: 0, active: false, seed: null, ms: 0, cards: 0 })
    hook.active = true; hook.seed = seed
    const anims: Animation[] = [], flyers: HTMLElement[] = []
    // until the deal starts the hands stay hidden (the 3D table is still pinning the pile): a style tag, removed in the same frame the
    // per-card fades take over, or at the wait cap
    const hide = document.createElement('style')
    hide.textContent = '[data-testid="magii-hand-card"],[data-magi-opps]>*>:nth-child(2)>*{opacity:0!important}'
    document.head.appendChild(hide)
    let ended = false, poll = 0, hard = 0
    const end = (skipped: boolean) => {
      if (ended) return; ended = true
      clearInterval(poll); clearTimeout(hard)
      for (const a of anims) { try { a.finish() } catch { a.cancel() } }
      for (const f of flyers) f.remove()
      hide.remove()
      window.removeEventListener('pointerdown', onSkip, true); window.removeEventListener('keydown', onSkip, true)
      hook.active = false; if (skipped) hook.skips++
    }
    const onSkip = () => end(true)
    window.addEventListener('pointerdown', onSkip, true); window.addEventListener('keydown', onSkip, true)
    const run = () => {
      const pileEl = document.querySelector('[data-testid="magii-draw"]') as HTMLElement | null
      const hands = [0, 1, 2, 3].map(handCards)
      if (!pileEl || hands.some(h => h.length === 0)) { end(false); return }
      dealt.current = seed   // set here, not at effect start: a dev double-mount must still deal once
      const plan = dealPlan(hands.map(h => h.length)), total = dealMs(plan)
      const pr = pileEl.getBoundingClientRect()
      // M490 FIX s2: the backs in flight are the host's sleeve (the 3D table's back image), classic if it has none yet
      const backUrl = (window as unknown as { __magiTable3d?: { backUrl?(): string } }).__magiTable3d?.backUrl?.() ?? ''
      const backBg = backUrl ? `url(${backUrl}) center/100% 100%` : 'radial-gradient(ellipse at center,#1a1628,#0e0c18)'
      const layer = document.createElement('div')
      layer.dataset.magiDeal = ''
      layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;overflow:hidden'
      document.body.appendChild(layer); flyers.push(layer)
      for (const f of plan) {
        const el = hands[f.seat][f.idx]; if (!el) continue
        const tr = el.getBoundingClientRect()
        const fly = document.createElement('div')
        fly.dataset.magiDealFlyer = ''; fly.dataset.seat = String(f.seat); fly.dataset.idx = String(f.idx)
        fly.style.cssText = `position:absolute;left:${tr.left}px;top:${tr.top}px;width:${tr.width}px;height:${tr.height}px;transform-origin:0 0;`
          + `border:1px solid #2a2540;border-radius:4px;background:${backBg};box-shadow:0 2px 6px rgba(0,0,0,.5);opacity:0`
        layer.appendChild(fly)
        const sx = pr.width / Math.max(1, tr.width), sy = pr.height / Math.max(1, tr.height)
        const from = `translate(${pr.left - tr.left}px,${pr.top - tr.top}px) scale(${sx},${sy})`
        const spin = f.seat === 0 ? 0 : f.seat === 1 ? -90 : f.seat === 3 ? 90 : 180
        const mid = `translate(${(pr.left - tr.left) / 2}px,${(pr.top - tr.top) / 2 - 30}px) scale(${(sx + 1) / 2},${(sy + 1) / 2}) rotate(${spin / 2}deg)`
        anims.push(fly.animate([
          { transform: from, opacity: 1 }, { transform: mid, opacity: 1, offset: 0.5 }, { transform: 'none', opacity: 1 },
        ], { delay: f.startMs, duration: DEAL.flightMs, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' }))
        // the real card: hidden until its back lands, then shown (the flyer goes at the same instant)
        anims.push(el.animate([{ opacity: 0 }, { opacity: 0, offset: f.landMs / (total + 60) }, { opacity: 1, offset: Math.min(1, (f.landMs + 60) / (total + 60)) }, { opacity: 1 }],
          { duration: total + 60, fill: 'none' }))
        anims.push(fly.animate([{ opacity: 1 }, { opacity: 0 }], { delay: f.landMs, duration: 60, fill: 'forwards' }))
      }
      hide.remove()
      hook.runs++; hook.ms = total; hook.cards = plan.length
      // ends when the last card lands; the wall-clock backstop ends it anyway (a stalled timeline never leaves a hand hidden; roomy, so a slowed check timeline still plays out)
      Promise.all(anims.map(a => a.finished)).then(() => end(false), () => {})
      hard = window.setTimeout(() => end(false), total + 12000)
    }
    // wait for the 3D table to pin the pile (its vars on the board), capped
    const t0 = performance.now()
    poll = window.setInterval(() => {
      const t3 = (window as unknown as { __magiTable3d?: { view?(): { ov: number; want: number } } }).__magiTable3d
      const pinned = !!document.querySelector('[data-magi-pile]')?.parentElement?.style.getPropertyValue('--t3-py')
      const v = t3?.view?.(), settled = !v || v.ov === v.want   // M490 FIX: the match starts on your turn = overhead: deal once the camera is there
      if (t3 && pinned && settled) { clearInterval(poll); requestAnimationFrame(() => { if (!ended) run() }) }
      else if (performance.now() - t0 > DEAL.waitMs) end(false)
    }, 50)
    return () => end(false)
  }, [start, seed, seat])
  return null
}
