'use client'

/**
 * GAME SOUNDS (BETA M36) — audition every game sound and vote. Phone-first. The game plays ONLY a `yay` sound; a vote is saved to
 * open/shared/sounds.json through /shimmer/save-sound-vote (owner-gated by the save-* prefix) and is LIVE AT THE NEXT DEPLOY.
 * BETA M92 (Alex 11-22, declutter): PENDING on top (the working list), NAY rows carry REMOVE (drops the row) / TRY AGAIN (back to
 * pending), APPROVED folds into a collapsed list at the bottom (still playable, can be un-approved). Sorting = ./sections.ts.
 * BETA M338 (Alex 11-30): every TAKE of a row is listed (source, licence, Play, Pick, Nay). Pick = the game plays THAT take for the
 * row (several picked = random among them, a variant set; 'synth' = the code voice). Rules + the resolver = open/shared/takes.ts.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { audition, auditionTake, hasVoice, resolveRow, SOUNDS, type SoundRow, type SoundStatus } from '../../open/shared/sfx'
import { takesOf, togglePick, toggleNay } from '../../open/shared/takes'
import { sections, areaCounts, filterRows, STATUS_ORDER, byArea } from './sections'

const ROUTE = '/shimmer/save-sound-vote'
const COLOR: Record<SoundStatus, string> = { needed: '#d9a441', proposed: '#8b8598', yay: '#5fbf7a', nay: '#d46a6a' }
const btn: CSSProperties = { minHeight: 44, padding: '0 14px', borderRadius: 8, border: '1px solid #3a3550', background: '#1b1826', color: '#e6e1f0', fontSize: 14, fontWeight: 700 }
const h2: CSSProperties = { fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', color: '#8b8598', margin: '18px 0 8px' }

export default function SoundsPage() {
  const [rows, setRows] = useState<SoundRow[]>(SOUNDS)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [said, setSaid] = useState('')
  const [fStatus, setFStatus] = useState('')   // M298: '' = all
  const [fArea, setFArea] = useState('')
  const rowsRef = useRef(rows); rowsRef.current = rows
  useEffect(() => {   // M338 read-only probe for checks: what the game would play for a row, from the page's (saved) rows
    (window as unknown as { __sounds?: object }).__sounds = { resolve: (id: string) => { const r = rowsRef.current.find(x => x.id === id); return r ? resolveRow(r) : null } }
  }, [])
  useEffect(() => {
    fetch(ROUTE).then(r => r.json()).then((d: { sounds?: SoundRow[] }) => {
      if (d.sounds) { setRows(d.sounds); setNotes(Object.fromEntries(d.sounds.map(s => [s.id, s.note ?? '']))) }
    }).catch(() => { /* the bundled copy stands */ })
  }, [])

  async function send(method: 'POST' | 'DELETE', body: object): Promise<{ ok?: boolean; error?: string; live?: string } | null> {
    try {
      const res = await fetch(ROUTE, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const d = await res.json() as { ok?: boolean; error?: string; live?: string }
      if (!res.ok || !d.ok) { setSaid(`Not saved: ${d.error ?? res.status}`); return null }
      return d
    } catch { setSaid('Not saved: the route did not answer'); return null }
  }
  async function vote(id: string, status: SoundStatus) {
    const d = await send('POST', { id, status, note: notes[id] ?? '' })
    if (!d) return
    setRows(rs => rs.map(r => (r.id === id ? { ...r, status, note: notes[id] ?? r.note } : r)))
    setSaid(`${id} = ${status}. Live ${d.live ?? 'at the next deploy'}.`)
  }
  async function setTake(r: SoundRow, key: string, act: 'pick' | 'nay') {
    const next = act === 'pick' ? togglePick(r, key) : toggleNay(r, key)
    const status: SoundStatus = act === 'pick' && next.picks.includes(key) ? 'yay' : r.status   // a pick is an approval: the game plays only yay rows
    const d = await send('POST', { id: r.id, status, ...next })
    if (!d) return
    setRows(rs => rs.map(x => (x.id === r.id ? { ...x, status, picks: next.picks.length ? next.picks : undefined, nays: next.nays.length ? next.nays : undefined } : x)))
    setSaid(`${r.id}: ${act === 'pick' ? (next.picks.includes(key) ? 'picked' : 'unpicked') : (next.nays.includes(key) ? 'nay on' : 'nay off')} ${key.split('/').pop()}. Live ${d.live ?? 'at the next deploy'}.`)
  }
  async function remove(id: string) {
    const d = await send('DELETE', { id })
    if (!d) return
    setRows(rs => rs.filter(r => r.id !== id))
    setSaid(`${id} removed: the game stays silent there. Live ${d.live ?? 'at the next deploy'}.`)
  }

  const counts = areaCounts(rows)
  const shown = filterRows(rows, fStatus, fArea)
  const { batch, fresh, needed, pending, nay, approved } = sections(shown)
  const NEEDED_CAP = 120   // the inventory is hundreds of rows: render a window, the filter narrows it
  const [more, setMore] = useState(false)
  const th: CSSProperties = { textAlign: 'right', padding: '3px 6px', fontWeight: 600 }
  const card = (r: SoundRow, actions: ReactNode, withNote = true) => (
    <div key={r.id} data-sound={r.id} style={{ border: '1px solid #3a3550', borderRadius: 10, padding: 10, marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <b>{r.id}</b><span style={{ fontSize: 11, color: '#8b8598', marginLeft: 'auto' }}>{r.area}</span><span data-status style={{ color: COLOR[r.status], fontWeight: 700 }}>{r.status}</span>
      </div>
      {r.desc && <div style={{ fontSize: 12, color: '#8b8598', margin: '2px 0 8px' }}>{r.desc}</div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button data-play style={btn} title="plays what the game plays: the takes marked 'plays' below" onClick={() => { void audition(r.id, r) }}>Play in game</button>
        {actions}
      </div>
      {takeList(r)}
      {withNote && <input data-note value={notes[r.id] ?? r.note ?? ''} onChange={e => setNotes(n => ({ ...n, [r.id]: e.target.value }))} placeholder="note (what to change)"
        style={{ width: '100%', boxSizing: 'border-box', marginTop: 8, minHeight: 40, background: '#1b1826', color: '#e6e1f0', border: '1px solid #3a3550', borderRadius: 8, padding: '0 10px', fontSize: 16 }} />}
    </div>
  )

  function takeList(r: SoundRow) {
    const takes = takesOf(r, hasVoice(r.id)); if (takes.length < 2 && !r.picks?.length) return null
    const plays = new Set(resolveRow(r))
    return (
      <div data-takes style={{ marginTop: 8, display: 'grid', gap: 4 }}>
        {takes.map((t, i) => {
          const picked = !!r.picks?.includes(t.key), nayed = !!r.nays?.includes(t.key)
          return (
            <div key={t.key} data-take={t.key} data-picked={picked ? '1' : '0'} data-plays={plays.has(t.key) ? '1' : '0'} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, padding: '2px 6px', borderRadius: 6, background: picked ? '#1f3326' : undefined, opacity: nayed ? 0.5 : 1 }}>
              <span style={{ width: 18, color: '#8b8598' }}>{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`${t.key} · ${t.licence}`}>
                <b>{t.source}</b> {t.key === 'synth' ? '' : t.key.split('/').pop()} <span style={{ color: '#8b8598' }}>· {t.licence}</span>{plays.has(t.key) && <span style={{ color: COLOR.yay }}> · plays</span>}
              </span>
              <button data-take-play style={{ ...btn, minHeight: 32, fontSize: 12 }} onClick={() => { void auditionTake(r.id, r, t.key) }}>Play</button>
              <button data-pick style={{ ...btn, minHeight: 32, fontSize: 12, borderColor: picked ? COLOR.yay : '#3a3550', color: picked ? COLOR.yay : undefined }} onClick={() => setTake(r, t.key, 'pick')}>{picked ? 'Picked' : 'Pick'}</button>
              <button data-take-nay style={{ ...btn, minHeight: 32, fontSize: 12, borderColor: nayed ? COLOR.nay : '#3a3550', color: nayed ? COLOR.nay : undefined }} onClick={() => setTake(r, t.key, 'nay')}>Nay</button>
            </div>)
        })}
      </div>)
  }

  return (
    <main style={{ background: '#13111c', color: '#e6e1f0', minHeight: '100vh', padding: '16px', font: '14px system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 18, margin: '0 0 4px' }}>Game sounds</h1>
      <p style={{ fontSize: 12, color: '#8b8598', margin: '0 0 12px' }}>Play to hear it. Only a YAY sound plays in the game; a vote is live at the next deploy. Several takes: Pick the one the game plays (pick several = random among them).</p>
      <div data-said style={{ position: 'sticky', top: 0, background: '#13111c', padding: '6px 0', fontSize: 12, minHeight: 18, zIndex: 1 }}>{said}</div>

      {fresh.length > 0 && <section data-section="new" data-batch={batch} style={{ border: `2px solid ${COLOR.needed}`, borderRadius: 12, padding: 10, marginBottom: 16 }}>
        <h2 style={{ ...h2, marginTop: 0 }}>NEW {batch} · <span data-count>{fresh.length}</span></h2>
        <div style={{ fontSize: 12, color: '#8b8598', marginBottom: 8 }}>Fresh takes to run through. A vote moves a row out of this group.</div>
        {byArea(fresh).map(g => <div key={g.area} data-group={g.area}>
          <h3 style={{ fontSize: 13, margin: '10px 0 6px', color: '#c9c2da' }}>{g.area} · <span data-count>{g.rows.length}</span></h3>
          {g.rows.map(r => card(r, <>
            <button data-yay style={{ ...btn, borderColor: COLOR.yay }} onClick={() => vote(r.id, 'yay')}>YAY</button>
            <button data-nay style={{ ...btn, borderColor: COLOR.nay }} onClick={() => vote(r.id, 'nay')}>NAY</button>
          </>))}
        </div>)}
      </section>}

      <section data-section="counts">
        <h2 style={h2}>Inventory by area</h2>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {['', ...STATUS_ORDER].map(s => <button key={s || 'all'} data-filter-status={s || 'all'} style={{ ...btn, minHeight: 36, padding: '0 10px', fontSize: 12, borderColor: fStatus === s ? '#e6e1f0' : '#3a3550' }} onClick={() => setFStatus(s)}>{s || 'all'}</button>)}
          <select data-filter-area value={fArea} onChange={e => setFArea(e.target.value)} style={{ ...btn, minHeight: 36, fontSize: 12 }}>
            <option value="">all areas</option>{counts.slice(0, -1).map(c => <option key={c.area} value={c.area}>{c.area}</option>)}
          </select>
        </div>
        <table data-counts style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead><tr style={{ color: '#8b8598' }}><th style={{ ...th, textAlign: 'left' }}>area</th>{STATUS_ORDER.map(s => <th key={s} style={{ ...th, color: COLOR[s] }}>{s}</th>)}<th style={th}>all</th></tr></thead>
          <tbody>{counts.map(c => <tr key={c.area} data-area-row={c.area} style={{ borderTop: '1px solid #2a2640', fontWeight: c.area === 'TOTAL' ? 700 : 400 }}>
            <td style={{ padding: '3px 6px' }}>{c.area}</td>{STATUS_ORDER.map(s => <td key={s} data-c={s} style={{ ...th, fontWeight: 400, color: c[s] === 0 && s === 'needed' ? '#5fbf7a' : undefined }}>{c[s]}</td>)}<td data-c="total" style={{ ...th, fontWeight: 400 }}>{c.total}</td></tr>)}</tbody>
        </table>
      </section>

      <details data-section="needed" open={fStatus === 'needed'} style={{ marginTop: 18 }}>
        <summary style={{ ...h2, cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>Needed · <span data-count style={{ marginLeft: 4 }}>{needed.length}</span></summary>
        {needed.slice(0, more ? needed.length : NEEDED_CAP).map(r => (
          <div key={r.id} data-sound={r.id} style={{ border: '1px solid #3a3550', borderRadius: 10, padding: 8, marginBottom: 6 }}>
            <div style={{ display: 'flex', gap: 8 }}><b>{r.id}</b><span style={{ fontSize: 11, color: '#8b8598', marginLeft: 'auto' }}>{r.area}{r.place ? ` · ${r.place}` : ''}</span></div>
            <div style={{ fontSize: 12, color: '#8b8598' }}>{r.desc}{r.mood ? ` (${r.mood})` : ''}</div>
          </div>))}
        {!more && needed.length > NEEDED_CAP && <button data-more style={btn} onClick={() => setMore(true)}>Show all {needed.length}</button>}
      </details>

      <section data-section="pending">
        <h2 style={h2}>Pending · <span data-count>{pending.length}</span></h2>
        {pending.length === 0 && <div style={{ fontSize: 12, color: '#8b8598' }}>Nothing waiting for a vote.</div>}
        {pending.map(r => card(r, <>
          <button data-yay style={{ ...btn, borderColor: COLOR.yay }} onClick={() => vote(r.id, 'yay')}>YAY</button>
          <button data-nay style={{ ...btn, borderColor: COLOR.nay }} onClick={() => vote(r.id, 'nay')}>NAY</button>
        </>))}
      </section>

      <section data-section="nay">
        <h2 style={h2}>Nay · <span data-count>{nay.length}</span></h2>
        {nay.length === 0 && <div style={{ fontSize: 12, color: '#8b8598' }}>No nays.</div>}
        {nay.map(r => card(r, <>
          <button data-retry style={btn} onClick={() => vote(r.id, 'proposed')}>Try again</button>
          <button data-remove style={{ ...btn, borderColor: COLOR.nay, color: COLOR.nay }} onClick={() => remove(r.id)}>Remove</button>
        </>))}
      </section>

      <details data-section="approved" style={{ marginTop: 18 }}>
        <summary style={{ ...h2, cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>Approved · <span data-count style={{ marginLeft: 4 }}>{approved.length}</span></summary>
        {approved.map(r => card(r, <button data-unapprove style={btn} onClick={() => vote(r.id, 'proposed')}>Un-approve</button>, false))}
      </details>
    </main>
  )
}
