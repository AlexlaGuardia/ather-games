'use client'

/**
 * BETA M302 (Alex 11-29: "start the BAKE-DOWN"): the sculpt bench's BAKE panel. Bakes the SAVED dense pieces (torso / scarf / belt,
 * open/shared/sculpts.json, read only) into a light game version (open/shared/sculpt-bake.ts): a QUALITY slider (near ~600-2400 tris,
 * far ~250-550; the default 0.5 = 1500 / 400), a live side-by-side PREVIEW (dense | baked | far, flat shaded, tri counts under each),
 * Save bake (owner route /shimmer/save-sculpt-baked -> open/shared/sculpts-baked.json) and "Use baked in game" (his keeper wears the
 * baked pieces near, the far ones beyond sculpt-bake.ts FAR_M; off = the dense pieces again). A bake remembers the dense save it came
 * from (src): a re-sculpt marks it stale and the game wears the dense piece until he bakes again.
 * ?sculptcheck=1 = the checks' zz-check-<piece> keys, never his.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { CHECK_PREFIX, applyOffsets, applyXf, buildPiece, parseSculpts, xfOf, type SavedPiece, type SculptKey, type SculptPiece } from '../../open/shared/sculpt'
import { BAKE_Q, bakePiece, farTarget, fromStored, nearTarget, parseBaked, silhouetteDiff, srcOf, toStored, type BakeMesh, type BakedFile } from '../../open/shared/sculpt-bake'

const PIECES = ['torso', 'scarf', 'belt'] as const
type BP = typeof PIECES[number]
const LABEL: Record<BP, string> = { torso: 'Torso', scarf: 'Scarf', belt: 'Belt' }
const TINT: Record<BP, string> = { torso: '#c9a283', scarf: '#b4574c', belt: '#6e5a3c' }
const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '5px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
const label: React.CSSProperties = { fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#9a94a8' }
type Bake = { near: BakeMesh; far: BakeMesh; sym: boolean; sil: number; farSil: number; q: number; src: string; ms: number }
const tris = (m: { index: ArrayLike<number> }) => m.index.length / 3
const checkMode = () => { try { return new URLSearchParams(window.location.search).get('sculptcheck') === '1' } catch { return false } }

function Shape({ m, x, tint, xf }: { m: BakeMesh; x: number; tint: string; xf: Parameters<typeof applyXf>[1] | null }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(xf ? applyXf(m.pos, xf) : m.pos, 3))
    g.setIndex(new THREE.BufferAttribute(m.index, 1))
    g.computeVertexNormals(); g.computeBoundingSphere()
    return g
  }, [m, xf])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} position={[x, 0, 0]}><meshStandardMaterial color={tint} flatShading roughness={0.85} /></mesh>
}

export function SculptBakePanel() {
  const pre = useMemo(() => (checkMode() ? CHECK_PREFIX : ''), [])
  const [saved, setSaved] = useState<Partial<Record<BP, SavedPiece>>>({})
  const [stored, setStored] = useState<BakedFile>({ use: false, pieces: {} })
  const [q, setQ] = useState<number>(BAKE_Q.def)
  const [piece, setPiece] = useState<BP>('torso')
  const [bakes, setBakes] = useState<Partial<Record<BP, Bake>>>({})
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    const [s, b] = await Promise.all([
      fetch('/shimmer/save-sculpt', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)),
      fetch('/shimmer/save-sculpt-baked', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)),
    ])
    const parsed = parseSculpts(s?.sculpts), out: Partial<Record<BP, SavedPiece>> = {}
    for (const pc of PIECES) { const v = parsed[`${pre}${pc}` as SculptKey]; if (v) out[pc] = v }
    setSaved(out)
    const bk = parseBaked(b?.baked); setStored(bk)
    // the saved bakes show in the preview until he bakes again (a stale one is marked)
    const fromFile: Partial<Record<BP, Bake>> = {}
    for (const pc of PIECES) {
      const sb = bk.pieces[`${pre}${pc}`], sp = out[pc]; if (!sb || !sp) continue
      const b0 = buildPiece(pc), dense = { pos: applyOffsets(b0.pos, sp.offsets), index: b0.index }, near = fromStored(sb.near), far = fromStored(sb.far)
      fromFile[pc] = { near, far, sym: sb.sym, sil: sb.sil, farSil: silhouetteDiff(dense, far).max, q: sb.q, src: sb.src, ms: 0 }
    }
    setBakes(fromFile)
    const first = PIECES.find(pc => out[pc]); if (first) setPiece(p => (out[p] ? p : first))
  }, [pre])
  useEffect(() => { void load().catch(e => setStatus(`load failed: ${e}`)) }, [load])

  const dense = useMemo(() => {
    const out: Partial<Record<BP, BakeMesh & { mirror: Int32Array; base: Float32Array }>> = {}
    for (const pc of PIECES) { const s = saved[pc]; if (!s) continue; const b = buildPiece(pc); out[pc] = { pos: applyOffsets(b.pos, s.offsets), index: b.index, mirror: b.mirror, base: b.pos } }
    return out
  }, [saved])

  const bakeAll = useCallback(() => {
    setBusy(true); setStatus('baking...')
    setTimeout(() => {
      const next: Partial<Record<BP, Bake>> = {}
      for (const pc of PIECES) {
        const d = dense[pc], s = saved[pc]; if (!d || !s) continue
        const t0 = performance.now(), r = bakePiece(d.pos as Float32Array, d.base, d.index as Uint32Array, d.mirror, q)
        next[pc] = { near: r.near, far: r.far, sym: r.sym, sil: r.sil, farSil: silhouetteDiff(d, r.far).max, q, src: srcOf(s), ms: Math.round(performance.now() - t0) }
      }
      setBakes(next); setBusy(false)
      setStatus(`baked at quality ${q.toFixed(2)}: ${Object.entries(next).map(([k, b]) => `${k} ${tris(b!.near)}/${tris(b!.far)} sil ${(b!.sil * 100).toFixed(2)}%`).join(' · ')} (not saved yet)`)
    }, 20)
  }, [dense, saved, q])

  const save = useCallback(async () => {
    setBusy(true)
    try {
      for (const pc of PIECES) {
        const b = bakes[pc]; if (!b) continue
        const r = await fetch('/shimmer/save-sculpt-baked', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ piece: `${pre}${pc}`, src: b.src, q: b.q, sym: b.sym, sil: b.sil, near: toStored(b.near), far: toStored(b.far) }) })
        if (!r.ok) throw new Error(`${pc}: ${(await r.json().catch(() => ({}))).error ?? r.status}`)
      }
      await load(); setStatus('bake saved: his keeper wears it on the next game load (when "Use baked in game" is on)')
    } catch (e) { setStatus(`save failed: ${e instanceof Error ? e.message : e}`) }
    setBusy(false)
  }, [bakes, pre, load])

  const setUse = useCallback(async (on: boolean) => {
    const r = await fetch('/shimmer/save-sculpt-baked', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ use: on }) })
    if (r.ok) { setStored(s => ({ ...s, use: on })); setStatus(on ? 'his keeper wears the baked pieces (next game load)' : 'his keeper wears the dense pieces (next game load)') }
    else setStatus(`toggle failed: ${r.status}`)
  }, [])

  // the checks read the panel's state (tri counts, silhouette, stale)
  useEffect(() => {
    const w = window as unknown as { __sculptBake?: unknown }
    w.__sculptBake = () => ({
      q, use: stored.use, busy,
      pieces: Object.fromEntries(PIECES.map(pc => {
        const d = dense[pc], b = bakes[pc], sb = stored.pieces[`${pre}${pc}`], s = saved[pc]
        return [pc, { dense: d ? tris(d) : 0, near: b ? tris(b.near) : 0, far: b ? tris(b.far) : 0, sil: b?.sil ?? null, farSil: b?.farSil ?? null, sym: b?.sym ?? null, ms: b?.ms ?? null,
          saved: sb ? { near: sb.near.index.length / 3, far: sb.far.index.length / 3, fresh: !!s && sb.src === srcOf(s) } : null }]
      })),
    })
  }, [q, stored, busy, dense, bakes, saved, pre])

  const d = dense[piece], b = bakes[piece], sb = stored.pieces[`${pre}${piece}`], s = saved[piece]
  const xf = piece === 'torso' || !s ? null : xfOf(piece as SculptPiece, s)
  const stale = !!sb && !!s && sb.src !== srcOf(s)
  return (
    <div data-sculpt-bake style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid #2c2838', paddingTop: 8 }}>
      <div style={label}>Bake</div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {PIECES.map(pc => <button key={pc} data-bake-piece={pc} data-on={piece === pc ? '1' : '0'} disabled={!saved[pc]} onClick={() => setPiece(pc)} style={{ ...chip, opacity: !saved[pc] ? 0.25 : piece === pc ? 1 : 0.5 }}>{LABEL[pc]}</button>)}
      </div>
      <label style={{ fontSize: 11, color: '#ddd6ea' }}>Quality {q.toFixed(2)} <span style={{ opacity: 0.6 }}>(near {nearTarget(q)} / far {farTarget(q)} tris)</span>
        <input data-bake-q type="range" min={0} max={1} step={0.05} value={q} onChange={e => setQ(Number(e.target.value))} style={{ width: '100%' }} />
      </label>
      <div data-bake-preview style={{ position: 'relative', height: 150, background: '#1b1a22', borderRadius: 4 }}>
        {d && <Canvas camera={{ position: [0, 0.2, 4.4], fov: 40 }} style={{ position: 'absolute', inset: 0 }}>
          <ambientLight intensity={0.55} /><directionalLight position={[2, 3, 4]} intensity={1.1} />
          <Shape m={d} x={-1.35} tint={TINT[piece]} xf={xf} />
          {b && <Shape m={b.near} x={0} tint={TINT[piece]} xf={xf} />}
          {b && <Shape m={b.far} x={1.35} tint={TINT[piece]} xf={xf} />}
        </Canvas>}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 2, display: 'flex', justifyContent: 'space-around', fontSize: 10, color: '#cfc8dc', pointerEvents: 'none' }}>
          <span data-bake-tris="dense">dense {d ? tris(d) : '-'}</span>
          <span data-bake-tris="near">baked {b ? tris(b.near) : '-'}</span>
          <span data-bake-tris="far">far {b ? tris(b.far) : '-'}</span>
        </div>
      </div>
      {b && <div style={{ fontSize: 10, color: '#9a94a8' }}>silhouette diff {(b.sil * 100).toFixed(2)}% near, {(b.farSil * 100).toFixed(2)}% far{b.sym ? ' · mirrored' : ''}</div>}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        <button data-bake-run onClick={bakeAll} disabled={busy || !Object.keys(dense).length} style={chip}>Bake all</button>
        <button data-bake-save onClick={() => void save()} disabled={busy || !Object.keys(bakes).length} style={chip}>Save bake</button>
        <button data-bake-use data-on={stored.use ? '1' : '0'} onClick={() => void setUse(!stored.use)} style={{ ...chip, opacity: stored.use ? 1 : 0.55 }}>Use baked in game: {stored.use ? 'on' : 'off'}</button>
      </div>
      <div style={{ fontSize: 10, color: stale ? '#e0a050' : '#9a94a8' }}>{sb ? `saved bake: ${sb.near.index.length / 3} / ${sb.far.index.length / 3} tris${stale ? ' (stale: re-sculpted since, bake again)' : ''}` : 'no saved bake'}</div>
      {status && <div data-bake-status style={{ fontSize: 10, color: '#cfc8dc' }}>{status}</div>}
    </div>
  )
}
