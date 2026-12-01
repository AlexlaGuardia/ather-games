'use client'

// The GARAGE panel (press G while driving): the three slots, the balance dial, and stat bars that move as you
// change things, against the stock car. Everything is unlocked here for TESTING; how a player earns, buys or finds
// parts comes with the economy (Alex 11-13: "a mix"). The build is remembered per browser (a convenience; the
// real save joins the account save later), and the car re-tunes the instant you change it.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { DARTER_STOCK, tuneFromSpec, type CourserTune } from './courser'
import { buildSpec, statBars, PART_LABEL, tierLabel, DIAL, STOCK_BUILD, type CourserBuild, type Slot, type Tier } from './courser-build'
import { canBuy, TIER_PRICE, type Ledger } from './trade'
import { DARTER_MODEL, type CourserModel } from './business/courser-lot'
import { yardPartIcon } from './business/courser-yard'
import { HearthFrame, H } from '../ui/hearth'

// tier names + dial poles are canon (Magii 11-13); see courser-build.ts
const KEY = 'ather:courser:darter:build'
const GOLD = '#d4a843'

export function useCourserBuild(): { build: CourserBuild; setBuild: (b: CourserBuild) => void; tune: CourserTune } {
  const [build, setB] = useState<CourserBuild>(STOCK_BUILD)
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setB({ ...STOCK_BUILD, ...JSON.parse(raw) }) } catch { /* private mode etc: stock */ }
  }, [])
  const setBuild = useCallback((b: CourserBuild) => {
    setB(b)
    try { localStorage.setItem(KEY, JSON.stringify(b)) } catch { /* not remembered, still applied */ }
  }, [])
  const tune = useMemo(() => tuneFromSpec(buildSpec(DARTER_STOCK, build)), [build])
  return { build, setBuild, tune }
}

function Bar({ label, v, base }: { label: string; v: number; base: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '84px 1fr 30px', alignItems: 'center', gap: 8, fontSize: 11 }}>
      <span style={{ letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.7 }}>{label}</span>
      <div style={{ position: 'relative', height: 7, borderRadius: 4, background: 'rgba(58,39,22,0.12)' }}>
        <div style={{ position: 'absolute', inset: 0, width: `${base * 10}%`, borderRadius: 4, background: 'rgba(58,39,22,0.22)' }} />
        <div style={{ position: 'absolute', inset: 0, width: `${v * 10}%`, borderRadius: 4, background: v >= base ? H.moss : H.rust, opacity: 0.9, transition: 'width 0.2s' }} />
      </div>
      <span style={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{v.toFixed(1)}</span>
    </div>
  )
}

/** `shop` = the real garage (the continent): tiers are owned, bought with Marks, gated by deeds. Without it, a test
 *  garage with every part unlocked (the test track). */
export function GaragePanel({ open, onClose, build, setBuild, shop, fleet }: { open: boolean; onClose: () => void; build: CourserBuild; setBuild: (b: CourserBuild) => void
  shop?: { ledger: Ledger; buy: (slot: Slot, t: Tier) => void }
  /** the keeper's coursers (M14 lots): which one they drive; parts fit whichever it is. Absent: the Darter (test track). */
  fleet?: { owned: CourserModel[]; active: CourserModel; pick: (id: string) => void } }) {
  if (!open) return null
  const model = fleet?.active ?? DARTER_MODEL
  const spec = buildSpec(model.spec, build), stock = model.spec
  const bars = statBars(spec), base = statBars(stock)
  const slots: Slot[] = ['core', 'trim', 'rune']
  return (
    // ★ The Carved Hearth card with the red close (Alex 11-15: every menu). A side panel, not a modal: no backdrop,
    // pinned right, so the stats move while you tune.
    <div style={{ position: 'absolute', right: 16, top: 70, zIndex: 40 }}>
    <HearthFrame title={`Garage · ${model.id === DARTER_MODEL.id ? 'the Darter' : model.name}`} maxWidth={360} onClose={onClose} backdrop={false} dataPanel="garage">
    <div style={{ padding: '26px 16px 14px', fontSize: 13 }}>
      {fleet && fleet.owned.length > 1 && (
        <div style={{ marginBottom: 12 }} data-fleet>
          <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 4 }}>Courser</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {fleet.owned.map(m => (
              <button key={m.id} type="button" data-courser={m.id} data-active={m.id === model.id || undefined} onClick={() => fleet.pick(m.id)}
                style={{ padding: '4px 8px', borderRadius: 8, border: 0, cursor: 'pointer', font: '600 12px system-ui',
                  background: m.id === model.id ? H.ember : 'rgba(255,250,235,.55)', color: m.id === model.id ? '#fff' : H.ink, boxShadow: `inset 0 0 0 1px ${H.rule}` }}>
                {m.id === DARTER_MODEL.id ? 'Darter' : m.name.split(' ').slice(1).join(' ')} <span style={{ opacity: 0.7, fontWeight: 400 }}>· {m.crates}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {slots.map(slot => (
        <div key={slot} style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
            <span style={{ fontWeight: 600 }}>{PART_LABEL[slot].name}</span>
            <span style={{ opacity: 0.55 }}>{PART_LABEL[slot].does}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
            {([0, 1, 2, 3] as Tier[]).map(t => {
              const on = build[slot] === t
              const owned = !shop || shop.ledger.owned[slot] >= t
              const can = shop ? canBuy(shop.ledger, slot, t) : { ok: true }
              const locked = !owned && !can.ok
              return (
                <button key={t} data-part={`${slot}-${t}`} disabled={locked} title={locked ? can.why : undefined}
                  onClick={() => { if (!owned && shop) shop.buy(slot, t); setBuild({ ...build, [slot]: t }) }}
                  style={{ padding: '5px 0', borderRadius: 6, cursor: locked ? 'default' : 'pointer', font: '600 11px var(--font-game), system-ui', letterSpacing: '0.12em',
                    border: `1px solid ${on ? H.ember : H.rule}`, background: on ? 'rgba(200,100,42,0.14)' : 'rgba(255,250,235,0.5)', color: on ? H.emberLo : H.ink, opacity: locked ? 0.35 : 1 }}>
                  {/* M344 s2: the yard's own part icon (stock = no part, no icon) */}
                  {t > 0 && <img data-part-icon src={yardPartIcon(slot, t as 1 | 2 | 3)} alt="" width={22} height={22} style={{ display: 'block', margin: '0 auto 2px' }} />}
                  {t === 0 && <div style={{ height: 24 }} />}
                  {tierLabel(slot, t)}
                  {!owned && <div style={{ fontSize: 9, opacity: 0.75, marginTop: 1 }}>{locked ? '🔒' : `${TIER_PRICE[t as 1 | 2 | 3]} M`}</div>}
                </button>
              )
            })}
          </div>
        </div>
      ))}

      <div style={{ margin: '14px 0 12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: 4 }}>
          <span style={{ opacity: build.balance < -0.05 ? 1 : 0.5 }} title="handling">{DIAL.handling}</span>
          <span style={{ opacity: 0.5, letterSpacing: '0.1em' }}>handling · speed</span>
          <span style={{ opacity: build.balance > 0.05 ? 1 : 0.5 }} title="speed">{DIAL.speed}</span>
        </div>
        <input type="range" min={-1} max={1} step={0.05} value={build.balance} aria-label="Balance: Poise (handling) to Surge (speed)"
          onChange={e => setBuild({ ...build, balance: Number(e.target.value) })} style={{ width: '100%', accentColor: H.ember }} />
      </div>

      <div style={{ display: 'grid', gap: 6 }}>
        <Bar label="Speed" v={bars.speed} base={base.speed} />
        <Bar label="Accel" v={bars.accel} base={base.accel} />
        <Bar label="Handling" v={bars.handling} base={base.handling} />
        <Bar label="Braking" v={bars.braking} base={base.braking} />
      </div>
      <div style={{ marginTop: 10, fontSize: 11, opacity: 0.7, fontVariantNumeric: 'tabular-nums' }}>
        0-60 {spec.zeroTo60.toFixed(1)} s · top {Math.round(spec.topMph)} mph · 60-0 {Math.round(spec.brake60ft)} ft
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 11 }}>
        <span style={{ opacity: 0.45 }}>{shop ? `${shop.ledger.marks} Marks · ${shop.ledger.deeds} deeds · buy at a shop, earn deeds on the board` : 'Test garage: every part unlocked'}</span>
        <button onClick={() => setBuild(STOCK_BUILD)} style={{ background: 'none', border: 'none', color: H.ember, fontWeight: 700, cursor: 'pointer', fontSize: 11 }}>Reset to stock</button>
      </div>
    </div>
    </HearthFrame>
    </div>
  )
}
