'use client'

/**
 * LOOK REVIEW (BETA M340) — every board row waiting on Alex (status alex-look) as a card: the ask, the look image, a Try-it link.
 * Keep / Fix (+note) / Later / Kill saves at once to board/reviews.json through /shimmer/save-look-review (owner-gated by the
 * save-* prefix). The page NEVER edits a row: the hub reads reviews.json and applies it to the board.
 * Rows + images are read from the shared tree at request time (looks.ts), so a new alex-look row shows up without a deploy.
 */
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { Card, Review, Verdict } from './looks'

const ROUTE = '/shimmer/save-look-review'
const VERDICT_LABEL: Record<Verdict, string> = { keep: 'Keep', fix: 'Fix', later: 'Later', kill: 'Kill' }
const COLOR: Record<Verdict, string> = { keep: '#5fbf7a', fix: '#d9a441', later: '#8b8598', kill: '#d46a6a' }
const btn: CSSProperties = { minHeight: 36, padding: '0 14px', borderRadius: 8, border: '1px solid #3a3550', background: '#1b1826', color: '#e6e1f0', fontSize: 14, fontWeight: 700, cursor: 'pointer' }
const h2: CSSProperties = { fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', color: '#8b8598', margin: '22px 0 8px' }
type Filter = 'all' | 'unreviewed' | 'image'

/** The ask's bold lead-in (`**M100 map pan + zoom (11-23, LIVE):**`) is a title; render it bold, the rest plain. */
function Ask({ text }: { text: string }) {
  const parts = text.split(/\*\*/)
  return <div data-ask style={{ fontSize: 14, lineHeight: 1.45, margin: '6px 0 10px', whiteSpace: 'pre-wrap' }}>{parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <span key={i}>{p}</span>))}</div>
}

export default function LooksPage() {
  const [cards, setCards] = useState<Card[] | null>(null)
  const [reviews, setReviews] = useState<Record<string, Review>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [fixOpen, setFixOpen] = useState<Record<string, boolean>>({})
  const [filter, setFilter] = useState<Filter>('all')
  const [said, setSaid] = useState('')
  const [viewing, setViewing] = useState<{ src: string; alt: string } | null>(null)
  // M563 s2: Kill asks first; the last saved click can be undone (puts the card's previous verdict back)
  const [killAsk, setKillAsk] = useState<string | null>(null)
  const [last, setLast] = useState<{ id: string; prev: Review | null } | null>(null)

  // In-page image viewer (M340b): a new tab/raw image had no way back in the standalone window. Esc closes.
  useEffect(() => {
    if (!viewing) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setViewing(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewing])

  useEffect(() => {
    fetch(ROUTE, { cache: 'no-store' }).then(r => r.json()).then((d: { cards?: Card[]; reviews?: Record<string, Review>; error?: string }) => {
      if (!d.cards) { setSaid(`Could not load: ${d.error ?? 'no cards'}`); setCards([]); return }
      setCards(d.cards); setReviews(d.reviews ?? {})
      setNotes(Object.fromEntries(Object.entries(d.reviews ?? {}).map(([k, v]) => [k, v.note ?? ''])))
    }).catch(() => { setSaid('Could not load: the route did not answer'); setCards([]) })
  }, [])

  async function save(id: string, verdict: Verdict | 'clear', opts: { note?: string; undo?: boolean } = {}) {
    const prev = reviews[id] ?? null
    try {
      const note = verdict === 'fix' ? opts.note ?? notes[id] ?? '' : ''
      const res = await fetch(ROUTE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, verdict, note }) })
      const d = await res.json() as { ok?: boolean; error?: string; review?: Review | null }
      if (!res.ok || !d.ok) { setSaid(`Not saved: ${d.error ?? res.status}`); return }
      setReviews(r => { const n = { ...r }; if (d.review) n[id] = d.review; else delete n[id]; return n })
      if (verdict !== 'fix') setFixOpen(f => ({ ...f, [id]: false }))
      if (opts.undo) { setLast(null); setSaid(`${id}: undone.`); return }
      setLast({ id, prev })
      setSaid(verdict === 'clear' ? `${id}: verdict cleared.` : `${id} = ${verdict}. Saved for the hub.`)
    } catch { setSaid('Not saved: the route did not answer') }
  }

  const shown = useMemo(() => (cards ?? []).filter(c =>
    filter === 'all' ? true : filter === 'unreviewed' ? !reviews[c.id] : c.image && !c.flag), [cards, reviews, filter])
  const byArea = useMemo(() => {
    const m = new Map<string, Card[]>()
    for (const c of shown) m.set(c.area, [...(m.get(c.area) ?? []), c])
    return [...m.entries()]
  }, [shown])
  const undoLast = () => {
    if (!last) return
    if (last.prev) { setNotes(n => ({ ...n, [last.id]: last.prev?.note ?? '' })); void save(last.id, last.prev.verdict, { note: last.prev.note ?? '', undo: true }) }
    else void save(last.id, 'clear', { undo: true })
  }
  const total = cards?.length ?? 0, done = (cards ?? []).filter(c => reviews[c.id]).length

  return (
    <main style={{ minHeight: '100vh', background: '#100e17', color: '#e6e1f0', fontFamily: 'system-ui, sans-serif', padding: '16px 16px 80px' }}>
      <div style={{ maxWidth: 980, margin: '0 auto' }}>
        <h1 style={{ fontSize: 22, margin: '4px 0' }}>Look review</h1>
        <div style={{ fontSize: 13, color: '#8b8598' }}>Rows waiting on your look. Every click saves at once (Kill asks first; Undo takes back the last click). The hub applies your verdicts to the board.</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0 4px', alignItems: 'center' }}>
          {(['all', 'unreviewed', 'image'] as Filter[]).map(f => (
            <button key={f} data-filter={f} style={{ ...btn, background: filter === f ? '#3a3550' : '#1b1826' }} onClick={() => setFilter(f)}>
              {f === 'all' ? `All (${total})` : f === 'unreviewed' ? `Unreviewed (${total - done})` : 'Image only'}
            </button>
          ))}
          <span data-said style={{ fontSize: 13, color: '#b9b2c9', marginLeft: 8 }}>{said}</span>
          {last && <button data-undo style={{ ...btn, fontWeight: 400 }} onClick={undoLast}>Undo</button>}
        </div>
        {cards === null && <div style={{ marginTop: 20 }}>Loading…</div>}
        {byArea.map(([area, cs]) => (
          <section key={area}>
            <div style={h2}>{area} · {cs.length}</div>
            {cs.map(c => {
              const rv = reviews[c.id]
              return (
                <div key={c.id} data-card={c.id} style={{ border: `1px solid ${rv ? COLOR[rv.verdict] : '#3a3550'}`, borderRadius: 10, padding: 12, marginBottom: 10, background: '#16131f' }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                    <b style={{ fontSize: 15 }}>{c.id}</b>
                    <span style={{ fontSize: 14 }}>{c.title}</span>
                    <span style={{ fontSize: 11, color: '#8b8598', marginLeft: 'auto' }}>{c.touched}{c.sha ? ` · ${c.sha}` : ''}</span>
                    {rv && <span data-verdict={rv.verdict} style={{ color: COLOR[rv.verdict], fontWeight: 700 }}>{VERDICT_LABEL[rv.verdict]}</span>}
                  </div>
                  <Ask text={c.ask} />
                  {c.image && (
                    <button type="button" data-look-open aria-label={`Open the ${c.id} look full size`} onClick={() => setViewing({ src: `/shimmer/dev/looks/img?p=${encodeURIComponent(c.look)}`, alt: `${c.id} look` })}
                      style={{ display: 'block', padding: 0, border: 0, background: 'none', cursor: 'zoom-in', maxWidth: '100%', minWidth: 48, minHeight: 48 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img data-look src={`/shimmer/dev/looks/img?p=${encodeURIComponent(c.look)}`} alt={`${c.id} look`} loading="lazy"
                        style={{ display: 'block', maxWidth: '100%', maxHeight: 420, borderRadius: 6, border: '1px solid #3a3550', marginBottom: 10 }} />
                    </button>
                  )}
                  {!c.image && c.look && <div style={{ fontSize: 12, color: '#8b8598', marginBottom: 8 }}>look: {c.look}</div>}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    {c.flag && <a data-try href={`https://ather.games/shimmer${c.flag}`} target="_blank" rel="noreferrer" style={{ ...btn, display: 'inline-flex', alignItems: 'center', textDecoration: 'none', borderColor: '#6b5fa8' }}>Try it {c.flag}</a>}
                    {(['keep', 'fix', 'later', 'kill'] as Verdict[]).map(v => (
                      <button key={v} data-v={v} style={{ ...btn, ...(rv?.verdict === v ? { background: COLOR[v], color: '#100e17', borderColor: COLOR[v] } : {}) }}
                        onClick={() => { if (v === 'fix') setFixOpen(f => ({ ...f, [c.id]: !f[c.id] })); else if (v === 'kill') setKillAsk(c.id); else void save(c.id, v) }}>{VERDICT_LABEL[v]}</button>
                    ))}
                    {killAsk === c.id && <span data-kill-ask style={{ display: 'inline-flex', gap: 8, alignItems: 'center', padding: '4px 8px', border: `1px solid ${COLOR.kill}`, borderRadius: 8 }}>
                      <span style={{ fontSize: 13 }}>Kill {c.id}?</span>
                      <button data-kill-yes style={{ ...btn, background: COLOR.kill, color: '#100e17', borderColor: COLOR.kill }} onClick={() => { setKillAsk(null); void save(c.id, 'kill') }}>Yes, kill</button>
                      <button data-kill-no style={{ ...btn, fontWeight: 400 }} onClick={() => setKillAsk(null)}>Cancel</button>
                    </span>}
                    {rv && <button data-clear style={{ ...btn, fontWeight: 400, color: '#8b8598' }} onClick={() => void save(c.id, 'clear')}>Clear</button>}
                  </div>
                  {(fixOpen[c.id] || rv?.verdict === 'fix') && (
                    <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <textarea data-note value={notes[c.id] ?? ''} onChange={e => setNotes(n => ({ ...n, [c.id]: e.target.value }))} placeholder="What to fix"
                        rows={2} style={{ flex: 1, background: '#1b1826', color: '#e6e1f0', border: '1px solid #3a3550', borderRadius: 8, padding: 8, fontSize: 14 }} />
                      <button data-save-fix style={btn} onClick={() => void save(c.id, 'fix')}>Save fix</button>
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        ))}
      </div>
      {viewing && (
        <div data-look-viewer role="dialog" aria-modal="true" onClick={() => setViewing(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(8,7,12,.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'zoom-out' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img data-look-full src={viewing.src} alt={viewing.alt} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 6 }} />
          <button type="button" data-look-close aria-label="Close" onClick={e => { e.stopPropagation(); setViewing(null) }}
            style={{ ...btn, position: 'fixed', top: 14, right: 14, width: 44, minHeight: 44, padding: 0, fontSize: 22, lineHeight: 1 }}>✕</button>
        </div>
      )}
    </main>
  )
}
