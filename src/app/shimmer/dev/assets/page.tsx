'use client'

/**
 * ASSET LEDGER (BETA M304 s1, Alex 11-29: "so many little things... hard to keep track of"). Phone-first, same look as /shimmer/dev/sounds.
 * Every asset from open/shared/assets-ledger.json, grouped by area, with per-area counts at the top. Audio is NOT duplicated here:
 * its counts come live from sounds.json (the sounds page's own route). Tap a status pill to flip an entry: saved through
 * /shimmer/save-asset-status (owner-gated by the save-* prefix); the page reads that route, so a flip survives a reload at once.
 */
import { useEffect, useState, type CSSProperties } from 'react'
import { ASSET_AREAS, ASSET_STATUSES, LEDGER, ledgerCounts, rowUrl, type AssetEntry, type AssetStatus } from '../../open/shared/assets-ledger'
import { SOUNDS, type SoundRow } from '../../open/shared/sfx'
import { areaCounts } from '../sounds/sections'

const ROUTE = '/shimmer/save-asset-status'
const SOUND_ROUTE = '/shimmer/save-sound-vote'
const AUDIO_COLS = ['needed', 'proposed', 'yay', 'nay'] as const   // M304 s2: + nay, so each audio row sums to its total (music = Suno takes, 'proposed')
const COLOR: Record<AssetStatus, string> = { needed: '#d46a6a', placeholder: '#d9a441', 'art-locked': '#7aa7e0', review: '#b58be0', done: '#5fbf7a' }
const AUDIO_COLOR: Record<(typeof AUDIO_COLS)[number], string> = { needed: '#d9a441', proposed: '#8b8598', yay: '#5fbf7a', nay: '#d46a6a' }
const btn: CSSProperties = { minHeight: 44, padding: '0 14px', borderRadius: 8, border: '1px solid #3a3550', background: '#1b1826', color: '#e6e1f0', fontSize: 14, fontWeight: 700 }
const h2: CSSProperties = { fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', color: '#8b8598', margin: '18px 0 8px' }
const th: CSSProperties = { textAlign: 'right', padding: '3px 5px', fontWeight: 600 }
/** column heads short enough for five statuses + all at 390 px */
const SHORT: Record<AssetStatus, string> = { needed: 'need', placeholder: 'temp', 'art-locked': 'lock', review: 'review', done: 'done' }

export default function AssetsPage() {
  const [rows, setRows] = useState<AssetEntry[]>(LEDGER)
  const [sounds, setSounds] = useState<SoundRow[]>(SOUNDS)
  const [live, setLive] = useState(false)
  const [said, setSaid] = useState('')
  const [first30, setFirst30] = useState(false)
  const [fStatus, setFStatus] = useState('')
  useEffect(() => {
    fetch(ROUTE).then(r => r.json()).then((d: { assets?: AssetEntry[] }) => { if (d.assets) { setRows(d.assets); setLive(true) } })
      .catch(() => { /* the bundled copy stands */ })
    fetch(SOUND_ROUTE).then(r => r.json()).then((d: { sounds?: SoundRow[] }) => { if (d.sounds) setSounds(d.sounds) })
      .catch(() => { /* the bundled sounds stand */ })
  }, [])

  async function flip(id: string, status: AssetStatus) {
    try {
      const res = await fetch(ROUTE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) })
      const d = await res.json() as { ok?: boolean; error?: string }
      if (!res.ok || !d.ok) { setSaid(`Not saved: ${d.error ?? res.status}`); return }
      setRows(rs => rs.map(r => (r.id === id ? { ...r, status } : r)))
      setSaid(`${id} = ${status}. Saved.`)
    } catch { setSaid('Not saved: the route did not answer') }
  }

  const scoped = first30 ? rows.filter(r => r.first30) : rows
  const counts = ledgerCounts(scoped)
  const audio = areaCounts(sounds)
  const shown = scoped.filter(r => !fStatus || r.status === fStatus)

  return (
    <main style={{ background: '#13111c', color: '#e6e1f0', minHeight: '100vh', padding: '16px', font: '14px system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 18, margin: '0 0 4px' }}>Asset ledger</h1>
      <p style={{ fontSize: 12, color: '#8b8598', margin: '0 0 12px' }}>Every asset by area and status. Tap a status to change it. {live ? 'Live file.' : 'Bundled copy.'}</p>
      <div data-said style={{ position: 'sticky', top: 0, background: '#13111c', padding: '6px 0', fontSize: 12, minHeight: 18, zIndex: 1 }}>{said}</div>

      <section data-section="counts">
        <h2 style={h2}>Counts by area</h2>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          <button data-first30 aria-pressed={first30} style={{ ...btn, minHeight: 36, padding: '0 10px', fontSize: 12, borderColor: first30 ? '#e6e1f0' : '#3a3550' }} onClick={() => setFirst30(v => !v)}>First 30 min</button>
          {['', ...ASSET_STATUSES].map(s => <button key={s || 'all'} data-filter-status={s || 'all'} style={{ ...btn, minHeight: 36, padding: '0 10px', fontSize: 12, borderColor: fStatus === s ? '#e6e1f0' : '#3a3550' }} onClick={() => setFStatus(s)}>{s || 'all'}</button>)}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table data-counts style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead><tr style={{ color: '#8b8598' }}><th style={{ ...th, textAlign: 'left' }}>area</th>{ASSET_STATUSES.map(s => <th key={s} style={{ ...th, color: COLOR[s] }}>{SHORT[s]}</th>)}<th style={th}>all</th></tr></thead>
            <tbody>{counts.map(c => <tr key={c.area} data-area-row={c.area} style={{ borderTop: '1px solid #2a2640', fontWeight: c.area === 'TOTAL' ? 700 : 400 }}>
              <td style={{ padding: '3px 6px' }}>{c.area}</td>{ASSET_STATUSES.map(s => <td key={s} data-c={s} style={{ ...th, fontWeight: 400 }}>{c[s]}</td>)}<td data-c="total" style={{ ...th, fontWeight: 400 }}>{c.total}</td></tr>)}</tbody>
          </table>
        </div>
        <h2 style={h2}>Audio (from game sounds)</h2>
        <table data-audio-counts style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead><tr style={{ color: '#8b8598' }}><th style={{ ...th, textAlign: 'left' }}>area</th>{AUDIO_COLS.map(s => <th key={s} style={{ ...th, color: AUDIO_COLOR[s] }}>{s}</th>)}<th style={th}>all</th></tr></thead>
          <tbody>{audio.map(c => <tr key={c.area} data-audio-row={c.area} style={{ borderTop: '1px solid #2a2640', fontWeight: c.area === 'TOTAL' ? 700 : 400 }}>
            <td style={{ padding: '3px 6px' }}>{c.area}</td>{AUDIO_COLS.map(s => <td key={s} data-c={s} style={{ ...th, fontWeight: 400 }}>{c[s]}</td>)}<td data-c="total" style={{ ...th, fontWeight: 400 }}>{c.total}</td></tr>)}</tbody>
        </table>
        <a href="/shimmer/dev/sounds" style={{ display: 'inline-block', marginTop: 6, fontSize: 12, color: '#b58be0' }}>Open game sounds</a>
      </section>

      {ASSET_AREAS.map(area => {
        const list = shown.filter(r => r.area === area)
        if (!list.length) return null
        return (
          <details key={area} data-area={area} open={list.length <= 12} style={{ marginTop: 18 }}>
            <summary style={{ ...h2, cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>{area} · <span data-count style={{ marginLeft: 4 }}>{list.length}</span></summary>
            {list.map(r => (
              <div key={r.id} data-asset={r.id} style={{ border: '1px solid #3a3550', borderRadius: 10, padding: 10, marginBottom: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                  <b>{r.name}</b>
                  {r.first30 && <span style={{ fontSize: 11, color: '#d9a441' }}>first 30 min</span>}
                  {r.row && <a data-row href={rowUrl(r.row)} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#b58be0', marginLeft: 'auto' }}>{r.row}</a>}
                  <span data-status style={{ color: COLOR[r.status], fontWeight: 700, marginLeft: r.row ? 0 : 'auto' }}>{r.status}</span>
                </div>
                {r.note && <div style={{ fontSize: 12, color: '#8b8598', margin: '2px 0 6px' }}>{r.note}</div>}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {ASSET_STATUSES.map(s => <button key={s} data-set={s} onClick={() => flip(r.id, s)} disabled={r.status === s}
                    style={{ ...btn, minHeight: 36, padding: '0 10px', fontSize: 12, borderColor: COLOR[s], color: r.status === s ? '#13111c' : COLOR[s], background: r.status === s ? COLOR[s] : '#1b1826' }}>{s}</button>)}
                </div>
              </div>))}
          </details>)
      })}
    </main>
  )
}
