'use client'
// ── BETA M381: THE STORE COUNTER (Alex 12-03: "a simple counter with arrows so the player can just choose, maybe a max option") ──
// ◀ n ▶ with hold-to-repeat, the number typed straight in, and an optional MAX. Clamps 1..max (shop-grid-model.ts clampQty).
// Used by every shop grid tile card (buy + sell) and by each cart line.
import { useEffect, useRef } from 'react'
import { H } from '../../ui/hearth'
import { clampQty, CART_LABEL } from './shop-grid-model'

const arrow: React.CSSProperties = { border: 0, borderRadius: 7, width: 26, height: 26, cursor: 'pointer', font: '700 12px system-ui', background: 'rgba(58,39,22,.12)', color: H.ink, display: 'grid', placeItems: 'center', userSelect: 'none', touchAction: 'none' }

export function QtyCounter({ n, max, onChange, withMax, data }: { n: number; max: number; onChange: (n: number) => void; withMax?: boolean; data?: string }) {
  const live = useRef({ n, max, onChange }); live.current = { n, max, onChange }
  const hold = useRef<{ t?: ReturnType<typeof setTimeout>; i?: ReturnType<typeof setInterval> }>({})
  const stop = () => { clearTimeout(hold.current.t); clearInterval(hold.current.i); hold.current = {} }
  useEffect(() => stop, [])
  const bump = (d: number) => { const c = live.current; c.onChange(clampQty(c.n + d, c.max)) }
  const press = (d: number) => { stop(); bump(d); hold.current.t = setTimeout(() => { hold.current.i = setInterval(() => bump(d), 70) }, 380) }
  const off = max < 1
  return (
    <div className="flex items-center gap-1" data-qty-counter={data ?? ''} data-qty={n} data-qty-max={max}>
      <button type="button" aria-label="less" data-qty-dec disabled={off || n <= 1} style={{ ...arrow, opacity: off || n <= 1 ? 0.4 : 1 }}
              onPointerDown={e => { e.preventDefault(); press(-1) }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') bump(-1) }}>◀</button>
      <input data-qty-input inputMode="numeric" aria-label="quantity" value={off ? 0 : n} disabled={off}
             onChange={e => { const v = parseInt(e.target.value.replace(/\D/g, ''), 10); onChange(clampQty(Number.isNaN(v) ? 1 : v, max)) }}
             onFocus={e => e.currentTarget.select()}
             style={{ width: 44, height: 26, textAlign: 'center', border: 0, borderRadius: 7, font: '700 13px system-ui', color: H.ink, background: H.paperLo, boxShadow: 'inset 0 1px 3px rgba(58,39,22,.3)' }} />
      <button type="button" aria-label="more" data-qty-inc disabled={off || n >= max} style={{ ...arrow, opacity: off || n >= max ? 0.4 : 1 }}
              onPointerDown={e => { e.preventDefault(); press(1) }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') bump(1) }}>▶</button>
      {withMax && <button type="button" data-qty-max-btn disabled={off} onClick={() => onChange(clampQty(max, max))}
              style={{ ...arrow, width: 'auto', padding: '0 8px', opacity: off ? 0.4 : 1 }}>{CART_LABEL.max}</button>}
    </div>
  )
}
