'use client'
// BETA M213 s1 (sprites, 2026-11-26): THE SPIRIT GALLERY, /shimmer/dev?mode=spirits (owner: the /shimmer/dev gate, src/proxy.ts).
// Alex 11-26 18:0x: "lets give the models a home in the /dev page with a tool that just shows the grimiore basically ... a dial that
// scrolls up and down just showing the number, icon and name of the spirit.. starting with the base spirits and onward".
// LEFT: the dial (wheel, drag, arrow keys, click), rows = number, icon, name (spirit-gallery.ts: base 10, then the 40 forms in
// discovery order). RIGHT: the selected spirit LIVE as the game mounts her (SpiritStage = spirit-model.tsx's own SpiritModel: glb,
// rig, materials, form fx, glow accent), orbit + zoom, her clips; a form with no model yet shows her locked art, NOT BUILT.
// Labels are plain functional UI words (for @lark). The grimoire look gets tuned here later; desktop first.
// M277 (assets, 11-29): the dial is GalleryDial, drawn twice: the spirits, and right under it the Mana'mals (ManamalGallery.tsx's
// rows); the last dial touched owns the stage (same stage, keeper, size slider + Copy values; a Mana'mal's slot is 'manamal:<id>').
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { GALLERY, dialStep, galleryNo, STEEP_ELS, STEEP_NONE, steepAdd, steepMeals, steepTotal, type GalleryRow, type SteepMix } from './spirit-gallery'
import { accentOf } from '../../open/ather/spirit-accent'
import { SpiritStage } from '../../open/ather/spirit-model'
import { AWAKENED_FORMS, formLook, spiritModelFor, type SpiritLook } from '../../open/ather/spirit-models'
import { basePreviewFor } from '../../open/ather/spirit-base-preview'
import { RIG_CLIPS, type RigClip } from '../../open/ather/spirit-rig'
import { ELEMENT_COLORS } from '../../spirits/spirit'
import { cleanScale, loadSizes, saveSize, sizeLines, sizeSlot, SIZE_MAX, SIZE_MIN, SIZE_STEP, type SizeForm } from './gallery-size'
import { StageKeeper } from './gallery-size-view'
import { MANAMAL_ROWS, MANAMAL_TARGET, ManamalStageBody } from './ManamalGallery'   // M274 s1, M277: the Mana'mal dial
import { MANAMAL_CLIPS, type ManamalClip } from '../../open/shared/manamal-models'
import { doneCount, SHIMMER_DEFAULT, type Shimmer } from '../../open/shared/shimmer'   // M294 s1: the shimmer tool
import { ShimmerPanel, ShimmerTint, useShimmers } from './shimmer-tint-view'

const ROW = 52, SHOWN = 11, M_SHOWN = 5
const GAME = 'var(--font-game), system-ui, sans-serif'

// M174: a base form built but not yet OK'd by Alex shows here (this page is owner-only) via basePreviewFor
const lookOf = (r: GalleryRow): SpiritLook | null => (r.aw ? AWAKENED_FORMS[r.aw.look] ?? null : r.el ? formLook(r.sp, r.el) : spiritModelFor(r.sp) ?? basePreviewFor(r.sp))

// M249: what the size slider sizes (one slot per form: base by species, a form by its look name)
const sizeFormOf = (r: GalleryRow, look: SpiritLook | null): SizeForm | null =>
  !look ? null : r.aw ? { kind: 'awakened', name: r.aw.look } : r.el ? { kind: 'form', name: look.name } : { kind: 'base', sp: r.sp }
const KEEPER_FRAME = 1.8   // the stage frames at least a keeper's height (he stands beside her)

const initialIndex = () => {
  if (typeof window === 'undefined') return 0
  const n = Number(new URLSearchParams(window.location.search).get('spirit'))
  return Number.isFinite(n) && n >= 1 && n <= GALLERY.length ? n - 1 : 0
}
// M277: ?manamal=<id> opens on that Mana'mal
const initialManamal = () => {
  if (typeof window === 'undefined') return -1
  const id = new URLSearchParams(window.location.search).get('manamal')
  return id ? MANAMAL_ROWS.findIndex(r => r.id === id) : -1
}

export default function SpiritGallery() {
  const [i, setI] = useState(initialIndex)
  const [clip, setClip] = useState<RigClip>('idle')
  // M277: the Mana'mal dial; mOn = a Mana'mal owns the stage (the last dial touched)
  const [mi, setMi] = useState(() => Math.max(0, initialManamal())), [mOn, setMOn] = useState(() => initialManamal() >= 0)
  const [mclip, setMclip] = useState<ManamalClip>('idle')
  const mrow = mOn ? MANAMAL_ROWS[mi] ?? null : null
  const row = GALLERY[i], look = mrow ? null : lookOf(row)
  // M213 s2: the glow is a STEEP MIX preview (her 10-slot bar, set by element), default none; it stays as you turn the dial
  const [mix, setMix] = useState<SteepMix>(STEEP_NONE)
  const go = useCallback((by: number) => setI(v => dialStep(v, by)), [])
  const mgo = useCallback((by: number) => setMi(v => dialStep(v, by, MANAMAL_ROWS.length)), [])
  // M249: the size slider, per form, this browser's (loaded after mount: no localStorage on the server)
  const [sizes, setSizes] = useState<Record<string, number>>({})
  const [copied, setCopied] = useState('')
  // M277 s2: a Mana'mal's size SAVES on the server (open/shared/manamal-sizes.json, owner route), not only in this browser. On load the
  // server's height wins; a different value already in this browser is OFFERED (stray), never silently dropped; one the server has no entry for stays as the unsaved working value.
  const [msaved, setMsaved] = useState<Record<string, number>>({}), [stray, setStray] = useState<Record<string, number>>({}), [mstate, setMstate] = useState('')
  useEffect(() => {
    const local = loadSizes()
    setSizes(local)
    fetch('/shimmer/save-manamal-sizes', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(new Error(`load ${r.status}`)))
      .then((j: { sizes: Record<string, number> }) => {
        const srv = j.sizes ?? {}, next = { ...local }, st: Record<string, number> = {}
        for (const r of MANAMAL_ROWS) {
          const slot = sizeSlot({ kind: 'manamal', id: r.id }), sc = srv[r.id] != null ? cleanScale(srv[r.id] / r.spec.h) : null
          if (sc == null) continue
          if (local[slot] != null && Math.abs(local[slot] - sc) > 0.004) st[slot] = local[slot]
          next[slot] = sc; saveSize(slot, sc)
        }
        setMsaved(srv); setSizes(next); setStray(st)
      }).catch(e => setMstate(`Sizes not loaded: ${e instanceof Error ? e.message : e}`))
  }, [])
  const sf: SizeForm | null = mrow ? { kind: 'manamal', id: mrow.id } : sizeFormOf(row, look), slot = sf ? sizeSlot(sf) : '', scale = (slot && sizes[slot]) || 1
  const lines = sf ? sizeLines(sf, scale) : []
  const sizeEl = useRef<HTMLDivElement>(null)
  const setScale = (v: number | null) => { if (slot) setSizes(saveSize(slot, v)) }
  const saveMsize = async () => {
    if (!mrow) return
    setMstate('Saving…')
    const h = Math.round(mrow.spec.h * scale * 1000) / 1000, remove = Math.abs(scale - 1) < 0.004
    try {
      const r = await fetch('/shimmer/save-manamal-sizes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(remove ? { id: mrow.id, remove: true } : { id: mrow.id, h }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error ?? `save ${r.status}`)
      setMsaved(j.sizes); setStray(({ [slot]: _x, ...o }) => o); setMstate(remove ? `Cleared ${mrow.id} (the table's h stands)` : `Saved ${mrow.id}: ${h} m`)
    } catch (e) { setMstate(`Not saved: ${e instanceof Error ? e.message : e}`) }
  }
  const msavedH = mrow ? msaved[mrow.id] ?? null : null
  const mIsSaved = mrow ? (msavedH == null ? Math.abs(scale - 1) < 0.004 : Math.abs(msavedH - mrow.spec.h * scale) < 0.0015) : false
  const copy = () => { const txt = lines.join('\n'); setCopied(txt); navigator.clipboard?.writeText(txt).catch(() => {}) }
  useEffect(() => { setCopied(''); setMstate('') }, [slot])
  // M294 s1: the shimmer of the form on the stage (working copy > saved > default); Done ticks save at once; N / M over every built form
  const sh = useShimmers(slot), cur: Shimmer = sh.work[slot] ?? sh.saved[slot] ?? SHIMMER_DEFAULT
  const allSlots = useMemo(() => [...GALLERY.flatMap(r => { const f = sizeFormOf(r, lookOf(r)); return f ? [sizeSlot(f)] : [] }),
    ...MANAMAL_ROWS.map(r => sizeSlot({ kind: 'manamal', id: r.id }))], [])
  const setSh = (p: Partial<Shimmer>) => { if (!slot) return; const n = { ...cur, ...p }; sh.setWork(w => ({ ...w, [slot]: n })); if ('done' in p) void sh.save(slot, n) }

  // the clip goes back to idle on a new spirit
  useEffect(() => { setClip('idle')
    const u = new URL(window.location.href); u.searchParams.set('spirit', String(row.num)); window.history.replaceState({}, '', u.toString()) }, [row])
  // M277: the same for a Mana'mal (?manamal=<id> while one owns the stage)
  useEffect(() => { setMclip('idle')
    const u = new URL(window.location.href); if (mrow) u.searchParams.set('manamal', mrow.id); else u.searchParams.delete('manamal')
    window.history.replaceState({}, '', u.toString()) }, [mrow])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : e.key === 'PageDown' ? 5 : e.key === 'PageUp' ? -5 : 0
      if (by) { e.preventDefault(); (mOn ? mgo : go)(by) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, mgo, mOn])

  const meals = steepMeals(mix), total = steepTotal(mix), accent = accentOf(meals)

  return (
    <div data-spirit-gallery style={{ display: 'flex', gap: 16, minHeight: 640, color: '#f3e6cc' }}>
      {/* the dial */}
      <div style={{ width: 300, flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontFamily: GAME, fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.55 }}>Spirits · {GALLERY.length}</div>
        <GalleryDial i={i} setI={k => { setI(k); setMOn(false) }} go={by => { go(by); setMOn(false) }} shown={SHOWN} on={!mOn}
          attrs={{ dial: 'data-gallery-dial', row: 'data-gallery-row', name: 'data-gallery-name' }}
          rows={GALLERY.map(r => ({ key: String(r.num), no: galleryNo(r.num), icon: r.icon, name: r.name, color: r.el ? ELEMENT_COLORS[r.el] : ELEMENT_COLORS.base, tag: lookOf(r) ? '' : 'ART' }))} />
        <div style={{ fontSize: 11, opacity: 0.45 }}>Wheel, drag or ↑ ↓ to turn the dial.</div>
        {MANAMAL_ROWS.length > 0 && <>
          <div style={{ fontFamily: GAME, fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.55, marginTop: 8 }}>Mana&apos;mals · {MANAMAL_ROWS.length}</div>
          <GalleryDial i={mi} setI={k => { setMi(k); setMOn(true) }} go={by => { mgo(by); setMOn(true) }} shown={M_SHOWN} on={mOn}
            attrs={{ dial: 'data-manamal-dial', row: 'data-manamal-row', name: 'data-manamal-name' }}
            rows={MANAMAL_ROWS.map(r => ({ key: r.id, no: '', icon: r.spec.icon, name: r.name, color: '#f5c542', tag: '' }))} />
        </>}
      </div>

      {/* the stage */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
          {!mrow && <span style={{ fontFamily: GAME, fontVariantNumeric: 'tabular-nums', fontSize: 13, opacity: 0.6 }}>{galleryNo(row.num)}</span>}
          <span data-gallery-title style={{ fontFamily: GAME, fontWeight: 700, fontSize: 22, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{mrow ? mrow.name : row.name}</span>
          <span style={{ fontFamily: GAME, fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.5 }}>{mrow ? 'Mana\u2019mal' : <>{row.el ?? 'base'}{row.aw ? ` · ${row.aw.branch}` : ''}{look ? ` · ${look.name}` : ''}</>}</span>
        </div>
        <div data-gallery-state={mrow ? 'manamal' : look ? 'model' : 'art'} data-manamal-stage={mrow?.id ?? ''} style={{ position: 'relative', height: 'clamp(320px, calc(100vh - 330px), 520px)', borderRadius: 12, overflow: 'hidden',
          background: 'radial-gradient(circle at 50% 40%, rgba(255,236,190,.30), rgba(36,24,14,.92) 75%)', border: '1px solid rgba(245,197,66,.18)' }}>
          <SpiritStage sp={row.sp} look={look} clip={clip} meals={meals} scale={scale} frame={look ? Math.max(look.h * scale, KEEPER_FRAME) : mrow ? Math.max(mrow.spec.h * scale, KEEPER_FRAME) : undefined}>
            {look && <StageKeeper out={sizeEl} ruler={Math.max(2, Math.ceil(look.h * scale * 1.1))} />}
            {mrow && <><ManamalStageBody row={mrow} clip={mclip} scale={scale} /><StageKeeper out={sizeEl} target={MANAMAL_TARGET} ruler={2} /></>}
            <ShimmerTint s={sh.on && (look || mrow) ? cur : null} />
          </SpiritStage>
          {!look && !mrow && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img data-gallery-art src={row.icon} alt={row.name} style={{ maxWidth: '62%', maxHeight: 400, objectFit: 'contain', filter: 'saturate(.85)' }} />
              <span data-gallery-unbuilt style={{ fontFamily: GAME, fontSize: 12, letterSpacing: '0.24em', textTransform: 'uppercase', padding: '4px 10px', borderRadius: 6, background: 'rgba(0,0,0,.45)', opacity: 0.85 }}>Not built</span>
            </div>
          )}
        </div>
        {(look || mrow) && sf && <div ref={sizeEl} data-gallery-size={slot} data-gallery-scale={scale.toFixed(2)} data-gallery-design-h={((mrow ? mrow.spec.h : look?.h ?? 0) * scale).toFixed(3)}
          style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span style={{ fontFamily: GAME, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.5, width: 44 }}>Size</span>
          <input type="range" data-gallery-size-slider min={SIZE_MIN} max={SIZE_MAX} step={SIZE_STEP} value={scale} aria-label="Size"
            onChange={e => setScale(Number(e.target.value))} style={{ width: 220, accentColor: '#f5c542' }} />
          <span data-gallery-size-n style={{ fontFamily: GAME, fontSize: 11, fontVariantNumeric: 'tabular-nums', minWidth: 230 }}>x{scale.toFixed(2)} · <span data-gallery-size-h /></span>
          <Btn on={false} attr={{ 'data-gallery-size-copy': '' }} onClick={copy}>Copy values</Btn>
          <Btn on={false} attr={{ 'data-gallery-size-reset': '' }} onClick={() => setScale(null)}>Reset</Btn>
          {mrow && <Btn on={false} attr={{ 'data-gallery-size-save': '', 'data-gallery-size-saved': String(mIsSaved) }} onClick={() => void saveMsize()}>{mIsSaved ? 'Saved' : 'Save'}</Btn>}
          {mrow && stray[slot] != null && <Btn on={false} attr={{ 'data-gallery-size-stray': '' }} onClick={() => { setScale(stray[slot]); setStray(({ [slot]: _x, ...o }) => o) }}>{`Use this browser's x${stray[slot].toFixed(2)}`}</Btn>}
          {mrow && mstate && <span data-gallery-size-state style={{ flexBasis: '100%', fontSize: 11, opacity: 0.7 }}>{mstate}</span>}
          {copied && <pre data-gallery-size-line style={{ flexBasis: '100%', margin: 0, fontSize: 11, padding: '6px 8px', borderRadius: 6, background: 'rgba(0,0,0,.4)', whiteSpace: 'pre-wrap' }}>{copied}</pre>}
        </div>}
        {(look || mrow) && slot && <ShimmerPanel slot={slot} s={cur} on={sh.on} setOn={sh.setOn} set={setSh} save={() => void sh.save(slot, cur)}
          saved={!sh.work[slot] && !!sh.saved[slot]} state={sh.state} doneN={doneCount(sh.saved, allSlots)} total={allSlots.length} />}
        {look && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontFamily: GAME, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.5, width: 44 }}>Clip</span>
          {RIG_CLIPS.map(c => <Btn key={c} on={clip === c} attr={{ 'data-gallery-clip': c }} onClick={() => setClip(c)}>{c}</Btn>)}
        </div>}
        {mrow && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontFamily: GAME, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.5, width: 44 }}>Clip</span>
          {MANAMAL_CLIPS.map(c => <Btn key={c} on={mclip === c} attr={{ 'data-manamal-clip': c }} onClick={() => setMclip(c)}>{c}</Btn>)}
        </div>}
        {look && <div data-gallery-steep={meals.join()} data-gallery-accent={accent?.hex ?? ''} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontFamily: GAME, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.5, width: 44 }}>Steep</span>
          {STEEP_ELS.map(e => (
            <span key={e} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, marginRight: 6 }}>
              <Btn on={false} color={ELEMENT_COLORS[e]} attr={{ 'data-gallery-steep-less': e, 'aria-label': `${e} minus one` }} onClick={() => setMix(m => steepAdd(m, e, -1))}>−</Btn>
              <span data-gallery-steep-n={e} style={{ fontFamily: GAME, fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', minWidth: 64, textAlign: 'center', color: mix[e] ? ELEMENT_COLORS[e] : '#f3e6cc', opacity: mix[e] ? 1 : 0.55 }}>{e} {mix[e]}</span>
              <Btn on={false} color={ELEMENT_COLORS[e]} attr={{ 'data-gallery-steep-more': e, 'aria-label': `${e} plus one` }} onClick={() => setMix(m => steepAdd(m, e, 1))}>+</Btn>
            </span>
          ))}
          <Btn on={total === 0} attr={{ 'data-gallery-steep-none': '' }} onClick={() => setMix(STEEP_NONE)}>none</Btn>
          {/* her bar, slot by slot in feed order, and the glow it gives (the game's accentOf) */}
          <span style={{ display: 'inline-flex', gap: 2, marginLeft: 10 }}>
            {Array.from({ length: 10 }, (_, k) => <span key={k} style={{ width: 9, height: 14, borderRadius: 2, background: meals[k] ? ELEMENT_COLORS[meals[k]] : 'rgba(255,236,190,.12)', border: '1px solid rgba(245,197,66,.25)' }} />)}
          </span>
          <span style={{ fontFamily: GAME, fontSize: 11, letterSpacing: '0.12em', opacity: 0.7, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {total}/10{accent && <><span style={{ width: 14, height: 14, borderRadius: 7, background: accent.hex, boxShadow: `0 0 8px ${accent.hex}` }} />{accent.hex}{accent.locked ? ' · locked' : ''}</>}
          </span>
        </div>}
        <div style={{ fontSize: 11, opacity: 0.45 }}>{look || mrow ? 'Drag to turn, wheel to zoom. The game’s own model, rig and effects.' : 'No model yet: this is the locked art.'}</div>
      </div>
    </div>
  )
}

function Btn({ on, onClick, children, color, attr }: { on: boolean; onClick: () => void; children: string; color?: string; attr: Record<string, string> }) {
  return (
    <button type="button" {...attr} aria-pressed={on} onClick={onClick}
      style={{ fontFamily: GAME, fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', padding: '6px 10px', borderRadius: 6, cursor: 'pointer',
        color: on ? '#1c130b' : '#f3e6cc', background: on ? (color ?? '#f5c542') : 'rgba(24,16,10,.8)', border: `1px solid ${color ?? 'rgba(245,197,66,.4)'}`, opacity: on ? 1 : 0.6 }}>
      {children}
    </button>
  )
}

// M277: THE DIAL, one component for the spirits and the Mana'mals (wheel, drag, tap; arrow keys are the page's, sent to the dial
// that owns the stage). attrs = the data-* names its rows carry (the spirit dial keeps its M213 names, the checks read them).
type DialRow = { key: string; no: string; icon: string; name: string; color: string; tag: string }
function GalleryDial({ rows, i, setI, go, shown, on, attrs }: { rows: DialRow[]; i: number; setI: (k: number) => void; go: (by: number) => void
  shown: number; on: boolean; attrs: { dial: string; row: string; name: string } }) {
  const hf = Math.floor(shown / 2)
  // the wheel: one row per notch (a mouse notch is ~100 px in one event = one row; a trackpad's small deltas add up to one)
  const dial = useRef<HTMLDivElement>(null), wheelAcc = useRef(0), goRef = useRef(go)
  goRef.current = go
  useEffect(() => {
    const el = dial.current; if (!el) return
    const onWheel = (e: WheelEvent) => { e.preventDefault(); wheelAcc.current += e.deltaY
      if (Math.abs(wheelAcc.current) >= 50) { goRef.current(Math.sign(wheelAcc.current)); wheelAcc.current = 0 } }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])
  // the drag: one row per ROW px dragged, opposite the finger (drag up = further down the list)
  const drag = useRef<{ y: number; moved: boolean } | null>(null)
  const onDown = (e: RPointerEvent) => { drag.current = { y: e.clientY, moved: false }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }
  const onMove = (e: RPointerEvent) => { const d = drag.current; if (!d) return
    const n = Math.trunc((d.y - e.clientY) / ROW); if (n) { go(n); d.y -= n * ROW; d.moved = true } }
  // M213 fix: a tap (no drag) selects the row under the pointer. The row's own onClick never fired: the dial holds pointer capture
  // from the press, so the click lands on the dial, not the row. Read the row off the pointer's height instead.
  const onUp = (e: RPointerEvent) => { const d = drag.current; drag.current = null
    if (!d || d.moved || !dial.current) return
    const k = i + Math.floor((e.clientY - dial.current.getBoundingClientRect().top) / ROW) - hf
    setI(k >= 0 && k < rows.length ? k : i) }
  const onCancel = () => { drag.current = null }
  return (
    <div ref={dial} {...{ [attrs.dial]: '' }} data-dial-on={on ? '1' : '0'} tabIndex={0} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}
      style={{ position: 'relative', height: ROW * shown, overflow: 'hidden', borderRadius: 10, background: 'rgba(24,16,10,.82)', border: `1px solid rgba(245,197,66,${on ? 0.22 : 0.1})`,
        touchAction: 'none', userSelect: 'none', cursor: 'ns-resize', outline: 'none' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: hf * ROW, height: ROW, background: `rgba(245,197,66,${on ? 0.1 : 0.04})`, borderTop: '1px solid rgba(245,197,66,.45)', borderBottom: '1px solid rgba(245,197,66,.45)', opacity: on ? 1 : 0.4, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, transform: `translateY(${(hf - i) * ROW}px)`, transition: 'transform 140ms ease-out' }}>
        {rows.map((r, k) => {
          const d = Math.abs(k - i), sel = k === i, lit = sel && on
          const a = { [attrs.row]: r.key, [attrs.name]: r.name, 'data-selected': lit ? '1' : '0' }
          if (d > hf + 1) return <div key={r.key} {...a} style={{ height: ROW }} />
          return (
            <div key={r.key} {...a}
              style={{ height: ROW, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', cursor: 'pointer',
                opacity: lit ? 1 : sel ? 0.75 : Math.max(0.22, 0.62 - d * 0.08), transform: `scale(${sel ? 1 : Math.max(0.9, 1 - d * 0.02)})`, transformOrigin: 'left center' }}>
              {r.no && <span style={{ fontFamily: GAME, fontVariantNumeric: 'tabular-nums', fontSize: 12, letterSpacing: '0.06em', width: 40, opacity: sel ? 0.9 : 0.6 }}>{r.no}</span>}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.icon} alt="" draggable={false} style={{ width: 38, height: 38, objectFit: 'contain', borderRadius: 8, background: 'rgba(255,236,190,.08)', boxShadow: lit ? `0 0 0 1px ${r.color}` : 'none' }} />
              <span style={{ fontFamily: GAME, fontWeight: 600, fontSize: 14, letterSpacing: '0.12em', textTransform: 'uppercase', color: lit ? '#ffe9b0' : '#f3e6cc' }}>{r.name}</span>
              {r.tag && <span style={{ marginLeft: 'auto', fontFamily: GAME, fontSize: 9, letterSpacing: '0.16em', opacity: 0.45 }}>{r.tag}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
