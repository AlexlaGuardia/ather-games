'use client'
// BETA M296 s1 (shared with M292 Move Workbench): THE KEYFRAME TIMELINE. One row per track, a diamond per key at its t (0..1 of
// the clip). Click a row = scrub there + select that track; click a diamond = select it (and jump to it); drag a diamond = move
// it; Delete / Backspace = delete the selected key. Transport: play / pause, loop, rate (1x / 0.5x / 0.25x), a scrub bar.
// The CLOCK is a ref (it ticks every frame); the playhead + readout are written straight to the DOM by a rAF.
import { useEffect, useRef } from 'react'
import { moveKey, deleteKey, clipU, isLoopEnd, type AnimClip } from '../../../open/shared/anim-clips'

export interface AnimClock { t: number; playing: boolean; rate: number }
export const RATES = [1, 0.5, 0.25] as const
export interface KeySel { track: string; i: number }

const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '4px 9px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
const LABEL_W = 92

export function Timeline({ clip, tracks, track, sel, clock, onClip, onTrack, onSel, onTick }: {
  clip: AnimClip; tracks: string[]; track: string; sel: KeySel | null; clock: React.MutableRefObject<AnimClock>
  onClip: (c: AnimClip) => void; onTrack: (t: string) => void; onSel: (s: KeySel | null) => void
  /** called when the user moves the clock (scrub / jump), so the pose panel can re-read */
  onTick: () => void
}) {
  const head = useRef<HTMLDivElement>(null), readout = useRef<HTMLSpanElement>(null), scrub = useRef<HTMLInputElement>(null)
  const rows = useRef<HTMLDivElement>(null)
  const clipRef = useRef(clip); clipRef.current = clip
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const c = clipRef.current, u = clipU(c, clock.current.t)
      if (head.current) head.current.style.left = `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${u})`
      if (readout.current) readout.current.textContent = `${(u * c.dur).toFixed(2)} / ${c.dur.toFixed(2)} s  ${clock.current.rate}x`
      if (scrub.current && document.activeElement !== scrub.current) scrub.current.value = String(u)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [clock])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!sel || (e.key !== 'Delete' && e.key !== 'Backspace')) return
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      onClip(deleteKey(clipRef.current, sel.track, sel.i)); onSel(null)
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [sel, onClip, onSel])
  const seek = (u: number) => { const c = clipRef.current; clock.current.t = Math.min(1, Math.max(0, u)) * c.dur * (c.loop && u >= 1 ? 0.9999 : 1); onTick() }
  const uFromX = (x: number) => { const r = rows.current!.getBoundingClientRect(); return Math.min(1, Math.max(0, (x - r.left - LABEL_W) / (r.width - LABEL_W))) }
  const dragKey = (track: string, i: number, e: React.PointerEvent) => {
    e.stopPropagation(); onTrack(track); onSel({ track, i })
    let cur = { track, i }, moved = false
    const mv = (ev: PointerEvent) => {
      const u = Math.round(uFromX(ev.clientX) * 120) / 120   // snaps to 1/120 of the clip
      const before = clipRef.current, next = moveKey(before, cur.track, cur.i, u)
      if (next === before) return
      moved = true
      const ni = next.tracks[cur.track]?.findIndex(k => Math.abs(k.t - u) < 1e-4) ?? -1
      cur = { track: cur.track, i: ni }; clipRef.current = next; onClip(next); onSel(ni >= 0 ? cur : null)
      seek(u)
    }
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (!moved) seek(clipRef.current.tracks[track]?.[i]?.t ?? 0) }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up)
  }
  const play = clock.current.playing
  return (
    <div data-timeline style={{ color: '#ddd6ea', fontSize: 11 }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
        <button data-act="play" style={{ ...chip, minWidth: 54 }} onClick={() => { clock.current.playing = !clock.current.playing; onTick() }}>{play ? 'Pause' : 'Play'}</button>
        <button data-act="loop" style={{ ...chip, opacity: clip.loop ? 1 : 0.45 }} onClick={() => onClip({ ...clip, loop: !clip.loop })}>Loop</button>
        {RATES.map(r => <button key={r} data-rate={r} style={{ ...chip, opacity: clock.current.rate === r ? 1 : 0.45 }} onClick={() => { clock.current.rate = r; onTick() }}>{r}x</button>)}
        <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}>length
          <input data-knob="dur" type="number" min={0.05} max={60} step={0.05} value={clip.dur} style={{ width: 56, background: '#211f2b', color: '#ddd6ea', border: '1px solid #38344a', fontSize: 11 }}
            onChange={e => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0.05) onClip({ ...clip, dur: Math.min(60, v) }) }} /> s</label>
        <span ref={readout} data-readout style={{ fontVariantNumeric: 'tabular-nums', color: '#9a94a8', marginLeft: 'auto' }} />
      </div>
      <input ref={scrub} data-knob="scrub" type="range" min={0} max={1} step={0.001} defaultValue={0} style={{ width: '100%' }}
        onChange={e => { clock.current.playing = false; seek(Number(e.target.value)) }} />
      <div ref={rows} style={{ position: 'relative', marginTop: 4, maxHeight: 190, overflowY: 'auto' }}>
        {tracks.map(name => (
          <div key={name} data-track={name} style={{ display: 'flex', height: 20, alignItems: 'center', borderTop: '1px solid #26232f', background: name === track ? '#221f2e' : undefined, cursor: 'pointer' }}
            onPointerDown={e => { onTrack(name); onSel(null); clock.current.playing = false; seek(uFromX(e.clientX)) }}>
            <span style={{ width: LABEL_W, flex: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: name === track ? '#e8b04a' : '#b5afc2' }}>{name}</span>
            <div style={{ position: 'relative', flex: 1, height: '100%' }}>
              {(clip.tracks[name] ?? []).map((k, i) => {
                const on = sel?.track === name && sel.i === i
                // M296 s3: a loop's END key is its start key: drawn hollow (linked), never dragged or selected; a click scrubs to the
                // end of the loop (the pose there IS key 0, which the sliders then edit) without wrapping the playhead to 0
                if (isLoopEnd(clip, k.t)) return <div key={i} data-key={`${name}:${i}`} data-linked="1" title="loop end = the first key (edit the first key)"
                  onPointerDown={e => { e.stopPropagation(); onTrack(name); onSel(null); clock.current.playing = false; seek(1) }}
                  style={{ position: 'absolute', left: `${k.t * 100}%`, top: 4, width: 11, height: 11, marginLeft: -5.5, transform: 'rotate(45deg)', background: 'transparent', border: '1px dashed #a99fd0', cursor: 'pointer', touchAction: 'none' }} />
                return <div key={i} data-key={`${name}:${i}`} onPointerDown={e => dragKey(name, i, e)}
                  style={{ position: 'absolute', left: `${k.t * 100}%`, top: 4, width: 11, height: 11, marginLeft: -5.5, transform: 'rotate(45deg)', background: on ? '#e8b04a' : '#a99fd0', border: '1px solid #14131a', cursor: 'ew-resize', touchAction: 'none' }} />
              })}
            </div>
          </div>
        ))}
        <div ref={head} style={{ position: 'absolute', top: 0, bottom: 0, width: 1, background: '#e8b04a', pointerEvents: 'none', left: LABEL_W }} />
      </div>
    </div>
  )
}
