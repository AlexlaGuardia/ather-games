'use client'

// The trade v1 UI (ECONOMY.md): the Ather Trading Co.'s board at a town, the objective line, the purse.
// The ledger's Marks JOINED the account's one purse in M368 s3 (see useLedger): signed in, `marks` mirrors the server.
// Signed out it is still a trial ledger kept in this browser only.

import { useCallback, useEffect, useRef, useState } from 'react'
import { questDistLabel } from './shared/quest-distance'   // BETA M521
import { GOODS, NEW_LEDGER, migrateLedger, crates, type Contract, type Ledger } from './trade'

const KEY = 'ather:trade:trial-ledger'
import { HearthFrame, H } from '../ui/hearth'
import { OBJECTIVE_BOTTOM } from './shared/hud-prompt'   // BETA M402 s8d: the prompt stack lifts over this line
import { gardenKey } from '@/lib/keeper-local'
import { PurseMirror, PURSE_CREDITED_EVENT } from '@/lib/purse-mirror'
import { saveOwnerResolved, SAVE_OWNER_EVENT } from '@/lib/save-slot'
const GOLD = '#d4a843'

/** The ledger as saved right now (for a caller that runs before useLedger's load effect lands: the tycoon's catch-up). */
export function readSavedLedger(): Ledger {
  try { const raw = localStorage.getItem(gardenKey(KEY)); if (raw) return migrateLedger(JSON.parse(raw)) } catch { /* fresh */ }
  return NEW_LEDGER
}

// ── M368 s3: THE ONE PURSE. Signed in, the ledger's `marks` is a MIRROR of the account's server purse (/api/purse,
// lib/accounts/purse.ts), the same Marks the Magi table plays with. Boot: this ledger's Marks pour into the purse ONCE
// (source 'keeper:ledger', refused a second time by the server), then the mirror takes the server's number. Every change
// to `marks` is sent as a move (earn or spend) through lib/purse-mirror.ts (s3b: one move in flight, changes made before
// the purse answered are kept and sent, a lost move is retried, unsent Marks go out by beacon at page hide).
// Signed out (401) / offline: the ledger stays the browser's own trial ledger, as before.
async function pursePost(body: Record<string, unknown>): Promise<{ ok: boolean; marks: number | null; clamped?: boolean }> {
  try {
    const r = await fetch('/api/purse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const j = (await r.json().catch(() => ({}))) as { marks?: unknown; clamped?: unknown }
    return { ok: r.ok, marks: typeof j.marks === 'number' ? j.marks : null, clamped: j.clamped === true }
  } catch { return { ok: false, marks: null } }
}
async function purseGet(): Promise<{ marks: number; migrated: string[] } | null> {
  try { const r = await fetch('/api/purse', { cache: 'no-store' }); return r.ok ? ((await r.json()) as { marks: number; migrated: string[] }) : null } catch { return null }
}

// M375: the exchange refuses a Marks buy / Marks claim until this keeper's ledger has poured into the purse (else the pour that
// lands later would count those Marks again). The panel awaits the pour here first: the mounted useLedger links (pours) now and
// answers whether it is linked. false = signed out / offline / no ledger mounted (the server then answers for itself).
let linkNow: (() => Promise<boolean>) | null = null
export function awaitPursePour(): Promise<boolean> { return linkNow ? linkNow() : Promise.resolve(false) }

export function useLedger(): [Ledger, (l: Ledger) => void] {
  const [l, setL] = useState<Ledger>(NEW_LEDGER)
  const cur = useRef<Ledger>(NEW_LEDGER)
  const write = useCallback((n: Ledger) => { cur.current = n; setL(n); try { localStorage.setItem(gardenKey(KEY), JSON.stringify(n)) } catch { /* not remembered */ } }, [])
  const snap = useCallback((m: number) => { if (cur.current.marks !== m) write({ ...cur.current, marks: m }) }, [write])
  const mirror = useRef<PurseMirror | null>(null)
  if (!mirror.current) mirror.current = new PurseMirror(pursePost, m => snap(m))
  useEffect(() => {
    let alive = true
    const mi = mirror.current!
    // ★ s3b: WHOSE ledger waits for the save owner (lib/save-slot.ts). /ather mounts this before the owner is known, and
    // gardenKey() then names the ANONYMOUS ledger: s3 poured that one (the new-keeper 1500) as the keeper's, once and for
    // good, and the real ledger never reached the purse (m368-purse-check 7a caught it on prod with a test keeper).
    let started = false
    const start = () => {
      if (started || !alive || !saveOwnerResolved()) return
      started = true; clearInterval(wait)
      try { const raw = localStorage.getItem(gardenKey(KEY)); if (raw) { const v = migrateLedger(JSON.parse(raw)); cur.current = v; setL(v) } /* scales a pre-ladder purse up once (trade.ts) */ } catch { /* fresh */ }
      void boot()
    }
    const wait = setInterval(start, 250)
    let booting = false
    const boot = async () => {
      if (!started || mi.linked || booting) return
      booting = true
      const p = await purseGet()
      if (alive && p) await mi.link(p, () => cur.current.marks)   // signed out / offline: the trial ledger as before
      booting = false
    }
    const myLink = async () => {
      for (let i = 0; i < 12 && alive; i++) { if (mi.linked) return true; await boot(); if (mi.linked) return true; await new Promise(r => setTimeout(r, 250)) }
      return mi.linked
    }
    linkNow = myLink
    start()
    window.addEventListener(SAVE_OWNER_EVENT, start)
    const onFocus = () => { if (!mi.linked) { void boot(); return } void purseGet().then(p => { if (alive && p) mi.refresh(p.marks) }) }
    const onHide = () => {
      const d = mi.drain(); if (!d) return
      try { navigator.sendBeacon('/api/purse', new Blob([JSON.stringify({ op: 'move', delta: d })], { type: 'application/json' })) } catch { /* lost with the page */ }
    }
    // M373: the server credited the purse itself (an exchange Marks claim): take its number, never send it as a move. Busy (a move
    // of ours in flight / owed) = re-read the purse a little later, a few times, so the claim shows once ours has landed.
    const onCredited = (e: Event) => {
      const m = Number((e as CustomEvent<{ marks?: number }>).detail?.marks)
      if (!Number.isFinite(m) || !mi.linked) return
      if (mi.refresh(m)) return
      let tries = 0
      const again = () => { if (!alive || ++tries > 5) return; void purseGet().then(p => { if (alive && p && !mi.refresh(p.marks)) setTimeout(again, 1200) }) }
      setTimeout(again, 1200)
    }
    window.addEventListener('focus', onFocus); window.addEventListener('online', onFocus); window.addEventListener('pagehide', onHide); window.addEventListener(PURSE_CREDITED_EVENT, onCredited)
    return () => { alive = false; if (linkNow === myLink) linkNow = null; clearInterval(wait); window.removeEventListener(SAVE_OWNER_EVENT, start); window.removeEventListener('focus', onFocus); window.removeEventListener('online', onFocus); window.removeEventListener('pagehide', onHide); window.removeEventListener(PURSE_CREDITED_EVENT, onCredited) }
  }, [snap])
  const set = useCallback((n: Ledger) => {
    const delta = n.marks - cur.current.marks
    write(n)
    mirror.current!.change(delta)
  }, [write])
  return [l, set]
}

export function BoardPanel({ town, contracts, ledger, capacity, onAccept, onAbandon, onClose, msg, clerk }: {
  town: string; contracts: Contract[]; ledger: Ledger; capacity: number
  /** the Co. clerk's line over the board (business/co-lines.ts › boardLine; signed) */
  clerk?: string
  onAccept: (c: Contract) => void; onAbandon: () => void; onClose: () => void; msg: string | null
  }) {
  const name = (id: string) => id.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ')
  return (
    // ★ The Carved Hearth frame with the red close (Alex 11-15: every menu)
    <HearthFrame title="Contract board" maxWidth={420} onClose={onClose} fixed dataPanel="trade-board">
      <div style={{ padding: '26px 16px 14px', fontSize: 13 }}>
      <div style={{ font: '700 11px system-ui', letterSpacing: '0.24em', color: H.ember }}>ATHER TRADING CO.</div>
      {clerk && <div data-clerk-line style={{ marginTop: 6, fontSize: 13, color: H.ink, fontStyle: 'italic' }}>{clerk}</div>}
      {ledger.active && (
        <div style={{ margin: '10px 0', padding: '8px 10px', borderRadius: 8, background: 'rgba(58,39,22,0.07)', fontSize: 12 }}>
          Holding: {ledger.active.qty} {GOODS[ledger.active.good].name} → {name(ledger.active.to)} ({ledger.active.loaded ? 'loaded' : 'not loaded yet'})
          <button onClick={onAbandon} style={{ marginLeft: 8, background: 'none', border: 'none', color: '#c96b4f', cursor: 'pointer', fontSize: 11 }}>hand it back</button>
        </div>
      )}
      <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
        {contracts.length === 0 && !clerk && <div style={{ opacity: 0.6, fontSize: 12 }}>Nothing posted. Come back later.</div>}
        {contracts.map(c => {
          const g = GOODS[c.good], fits = crates(c) <= capacity
          return (
            <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'center', padding: '8px 10px', borderRadius: 8, border: `1px solid ${H.rule}`, background: 'rgba(255,250,235,0.5)' }}>
              <div>
                <div style={{ fontWeight: 600 }}>{c.qty} {g.name} <span style={{ opacity: 0.55, fontWeight: 400 }}>{name(c.from)} → {name(c.to)}</span></div>
                <div style={{ fontSize: 11, opacity: 0.65, marginTop: 2 }}>
                  {crates(c)}/{capacity} crates · {c.km.toFixed(1)} km{g.spoils ? ' · spoils, be quick' : ''}{g.side === 'ather' ? ' · from the Ather, through the landing' : ''}
                </div>
              </div>
              <button disabled={!!ledger.active || !fits} onClick={() => onAccept(c)}
                style={{ padding: '6px 10px', borderRadius: 6, cursor: ledger.active || !fits ? 'default' : 'pointer', font: '600 11px var(--font-game), system-ui', letterSpacing: '0.1em',
                  border: `1px solid ${H.ember}`, background: ledger.active || !fits ? 'transparent' : 'rgba(200,100,42,0.14)', color: H.emberLo, opacity: ledger.active || !fits ? 0.4 : 1 }}>
                {c.pay} M
              </button>
            </div>
          )
        })}
      </div>
      {msg && <div style={{ marginTop: 8, fontSize: 11, color: H.rust, fontWeight: 600 }}>{msg}</div>}
      <div style={{ marginTop: 10, fontSize: 11, opacity: 0.6 }}>Stop at the pickup to load, at the drop to deliver. One at a time.</div>
      </div>
    </HearthFrame>
  )
}

/** The purse (top right) + the objective line with an arrow that points the way, relative to the car. */
export function TradeHud({ ledger, objective, toast, purse = true }: { ledger: Ledger; objective: { text: string; km: number | null; turn: number } | null; toast: string | null
  /** false = the page's GameHud status chips carry Marks + deeds (game-hud.tsx) */
  purse?: boolean }) {
  return (
    <>
      {purse && <div style={{ position: 'absolute', right: 16, top: 206, /* under the minimap + the hearth clock pill that hangs from it (game-hud) */ textAlign: 'right', color: '#f4efe2', font: '600 12px var(--font-game), system-ui', letterSpacing: '0.12em', textShadow: '0 2px 8px rgba(0,0,0,0.6)', pointerEvents: 'none' }}>
        <span style={{ color: GOLD }}>{ledger.marks}</span> MARKS · {ledger.deeds} {ledger.deeds === 1 ? 'DEED' : 'DEEDS'}
        <div style={{ fontSize: 9, opacity: 0.5, letterSpacing: '0.2em', marginTop: 2 }}>TRIAL LEDGER</div>
      </div>}
      {objective && (
        <div data-hud="objective" style={{ position: 'absolute', left: '50%', bottom: OBJECTIVE_BOTTOM, /* over the speedometer; the bar is top-left in the template */ transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 10, padding: '7px 14px', borderRadius: 999,
          background: 'rgba(10,12,18,0.7)', color: '#f4efe2', font: '600 12px system-ui', pointerEvents: 'none' }}>
          {objective.km !== null && <span style={{ display: 'inline-block', transform: `rotate(${objective.turn}rad)`, color: GOLD, fontSize: 16, lineHeight: 1 }}>▲</span>}
          {/* M521: 'here' only within reach, metres under a km, nothing with no spot */}
          {objective.text}{questDistLabel(objective.km) !== null && ` · ${questDistLabel(objective.km)}`}
        </div>
      )}
      {toast && (
        <div style={{ position: 'absolute', left: '50%', top: '30%', transform: 'translateX(-50%)', padding: '10px 18px', borderRadius: 10, background: 'rgba(10,12,18,0.8)',
          color: GOLD, font: '600 15px var(--font-game), system-ui', letterSpacing: '0.12em', pointerEvents: 'none', textAlign: 'center' }}>{toast}</div>
      )}
    </>
  )
}
