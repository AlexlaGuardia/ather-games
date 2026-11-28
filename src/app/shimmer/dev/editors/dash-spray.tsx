'use client'
// BETA M260 s1: THE SPRAY CAN, one more tool in the World Builder on the 'dash' map (Alex 11-28: "the editor itself should give me
// all the options as the glade editor plus a spray can to mark the actual path of the course"). M247 s1's course layer, unchanged
// (dash-course.ts: strokes -> the smoothed line, width, section markers, start / finish, tight-turn + cam-in-the-wall checks), now
// laid on the floor Alex sculpts with every other tool:
//   useDashCourse  the course state + its own undo + the pointer (begin / move / end in WORLD metres, from the 2D map or Fly)
//   SprayPanel     the can's modes (Spray / Erase / Section + kind / Start / Finish), width, undo, clear, the checks
//   CourseOverlay  the course drawn over the 2D map (world-coord SVG, like the zone / settlement overlays)
// The builder store carries it as the layer's `course` (world/builder.ts), so draft / Publish / roll back move it with the terrain.
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  WIDTH_MIN, WIDTH_MAX, KINDS, COURSE_UI as U, emptyCourse, sprayPoint, eraseAt, courseLine, cumul, project, pointAt, raceSpan,
  courseSections, tightTurns, camBlocked, minTurn, onFloor, type DashCourse, type Pt,
} from '../../open/ather/dash-course'
import type { SectionKind } from '../../open/ather/fair-dash-race'
import { DASH_UI } from '../../open/ather/fair-dash-rules'

export const KIND_COL: Record<SectionKind, string> = { run: '#d9b36c', swim: '#4aa3df', climb: '#9a7550', glide: '#b58adf', blocks: '#d0603a' }
const OFF_COL = '#6d6458'
const ERASE_R = 2.5
export type SprayMode = 'spray' | 'erase' | 'section' | 'start' | 'finish'
export const hasCourse = (c: DashCourse) => !!(c.strokes.length || c.marks.length || c.start || c.finish)
export type CourseRun = { col: string; pts: Pt[]; kind: string }

/** the course's derived shape: the line, its sections, the race span, the checks, the line cut into coloured runs */
export function useCourseShape(course: DashCourse) {
  const line = useMemo(() => courseLine(course.strokes), [course.strokes])
  const cum = useMemo(() => cumul(line), [line])
  const span = useMemo(() => (line.length >= 2 ? raceSpan(course, line, cum) : { s0: 0, s1: 0 }), [course, line, cum])
  const secs = useMemo(() => courseSections(course, line, cum), [course, line, cum])
  const tight = useMemo(() => tightTurns(line, course.width, cum).filter(s => s.s >= span.s0 && s.s <= span.s1), [line, course.width, cum, span])
  const cam = useMemo(() => (line.length >= 2 ? camBlocked(line, cum, span.s0, span.s1) : []), [line, cum, span])
  const runs = useMemo(() => {
    if (line.length < 2) return [] as CourseRun[]
    const colAt = (s: number) => { if (s < span.s0 - 1e-6 || s > span.s1 + 1e-6) return ['off', OFF_COL]; let k: SectionKind = 'run'; for (const x of secs) if (span.s0 + x.at <= s + 1e-6) k = x.kind; return [k, KIND_COL[k]] }
    const out: CourseRun[] = []
    line.forEach((p, i) => { const [k, col] = colAt(cum[i]); const l = out[out.length - 1]; if (l && l.kind === k) l.pts.push(p); else out.push({ col, kind: k, pts: i ? [line[i - 1], p] : [p] }) })
    return out
  }, [line, cum, secs, span])
  return { line, cum, span, secs, tight, cam, runs }
}

/** the course state + the spray can's pointer. `onDirty` = the editor's dirty set (autosave / Save / Publish pick it up). */
export function useDashCourse(onDirty: () => void) {
  const [course, setCourseS] = useState<DashCourse>(emptyCourse)
  const ref = useRef(course); ref.current = course
  const [mode, setMode] = useState<SprayMode>('spray')
  const [kind, setKind] = useState<SectionKind>('swim')
  const [msg, setMsg] = useState('')
  const hist = useRef<DashCourse[]>([]), lastAct = useRef(''), drag = useRef<null | 'spray' | 'erase'>(null)
  const opts = useRef({ mode, kind }); opts.current = { mode, kind }
  const put = (c: DashCourse) => { ref.current = c; setCourseS(c) }
  const edit = useCallback((f: (c: DashCourse) => DashCourse, act: string) => {
    if (act !== lastAct.current || act === 'stroke' || act === 'mark') { hist.current.push(ref.current); if (hist.current.length > 200) hist.current.shift() }
    lastAct.current = act
    put(f(ref.current)); onDirty()
  }, [onDirty])
  /** a stored course (draft load, roll back): replaces it, history cleared, not dirty */
  const load = useCallback((c: DashCourse | null | undefined) => { put(c ?? emptyCourse()); hist.current = []; lastAct.current = '' }, [])
  const undo = useCallback(() => { const p = hist.current.pop(); if (p) { put(p); onDirty(); lastAct.current = '' } }, [onDirty])
  const clear = useCallback(() => edit(c => ({ ...emptyCourse(), width: c.width }), 'clear'), [edit])
  const setWidth = useCallback((w: number) => edit(c => ({ ...c, width: w }), 'width'), [edit])
  const onLine = (p: Pt): Pt | null => {
    const line = courseLine(ref.current.strokes); if (line.length < 2) return null
    const cum = cumul(line), q = project(line, cum, p[0], p[1]); if (q.d > Math.max(ref.current.width, 6)) return null
    const o = pointAt(line, cum, q.s); return [Math.round(o.x * 100) / 100, Math.round(o.z * 100) / 100]
  }
  const eraseHere = (p: Pt) => edit(c => ({ ...c, strokes: eraseAt(c.strokes, p[0], p[1], ERASE_R), marks: c.marks.filter(m => Math.hypot(m.x - p[0], m.z - p[1]) > ERASE_R),
    start: c.start && Math.hypot(c.start[0] - p[0], c.start[1] - p[1]) <= ERASE_R ? null : c.start, finish: c.finish && Math.hypot(c.finish[0] - p[0], c.finish[1] - p[1]) <= ERASE_R ? null : c.finish }), 'erase')
  /** pointer down at world (x, z) with the spray can in hand */
  const begin = useCallback((x: number, z: number, force?: SprayMode) => {
    const p = onFloor(x, z), m = force ?? opts.current.mode, k = opts.current.kind
    setMsg('')
    if (m === 'spray') { drag.current = 'spray'; edit(c => ({ ...c, strokes: [...c.strokes, [p]] }), 'stroke') }
    else if (m === 'erase') { drag.current = 'erase'; lastAct.current = ''; eraseHere(p) }
    else { const q = onLine(p); if (!q) { setMsg('click on the course line'); return }
      if (m === 'section') edit(c => ({ ...c, marks: [...c.marks, { x: q[0], z: q[1], kind: k }] }), 'mark')
      else edit(c => ({ ...c, [m]: q }), 'mark') }
  }, [edit])   // eslint-disable-line react-hooks/exhaustive-deps
  const move = useCallback((x: number, z: number) => {
    if (!drag.current) return false
    const p = onFloor(x, z)
    if (drag.current === 'spray') { const s = ref.current.strokes.slice(); s[s.length - 1] = sprayPoint(s[s.length - 1], p[0], p[1]); put({ ...ref.current, strokes: s }) }
    else eraseHere(p)
    return true
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const end = useCallback(() => {
    if (!drag.current) return false
    if (drag.current === 'spray') { const c = ref.current, l = c.strokes[c.strokes.length - 1]; if (l && l.length < 2) put({ ...c, strokes: c.strokes.slice(0, -1) }) }
    drag.current = null; onDirty(); return true
  }, [onDirty])
  return { course, ref, mode, setMode, kind, setKind, msg, begin, move, end, load, undo, clear, setWidth, canUndo: () => hist.current.length > 0 }
}
export type DashCourseApi = ReturnType<typeof useDashCourse>

/** the spray can's panel (under the Brush buttons while the Spray tool is in hand) */
export function SprayPanel({ api, shape, btn, on, off }: { api: DashCourseApi; shape: ReturnType<typeof useCourseShape>; btn: string; on: string; off: string }) {
  const { course } = api, { line, span, secs, tight, cam } = shape
  return (
    <div className="flex flex-col gap-1.5 mt-2" data-testid="spray-panel">
      <div className="flex flex-wrap gap-1">
        {(['spray', 'erase', 'section', 'start', 'finish'] as const).map(t => <button key={t} className={`${btn} ${api.mode === t ? on : off}`} onClick={() => api.setMode(t)} data-testid={`dash-tool-${t}`}>{U[t]}</button>)}
        <select value={api.kind} onChange={e => { api.setKind(e.target.value as SectionKind); api.setMode('section') }} data-testid="dash-kind" className="bg-black/40 border border-white/15 rounded px-1 py-1 text-xs font-mono">
          {KINDS.map(k => <option key={k} value={k}>{DASH_UI.sections[k]}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-1 text-xs font-mono text-white/60">{U.width}
        <input type="range" min={WIDTH_MIN} max={WIDTH_MAX} step={0.5} value={course.width} data-testid="dash-width" onChange={e => api.setWidth(Number(e.target.value))} />
        <span className="tabular-nums w-10">{course.width} m</span></label>
      <div className="flex gap-1">
        <button className={`${btn} ${off}`} onClick={api.undo} data-testid="dash-undo">{U.undo}</button>
        <button className={`${btn} ${off}`} onClick={api.clear} data-testid="dash-clear">{U.clear}</button>
      </div>
      <div className="text-xs font-mono text-white/70" data-testid="dash-length">{line.length >= 2 ? `${Math.round(span.s1 - span.s0)} m` : U.noLine}</div>
      <div className="flex flex-wrap gap-1 text-[11px] font-mono" data-testid="dash-sections">
        {secs.map((s, i) => <span key={i} className="px-1.5 py-0.5 rounded" style={{ background: KIND_COL[s.kind], color: '#1a1208' }}>{DASH_UI.sections[s.kind]} {Math.round(s.len)} m</span>)}
      </div>
      <div className="flex flex-col gap-0.5 text-xs font-mono" data-testid="dash-checks">
        {line.length >= 2 && !tight.length && !cam.length && <div className="text-emerald-300/80">{U.checksOk}</div>}
        {tight.map((s, i) => <div key={`t${i}`} className="text-red-300" data-check="tight">{U.tight(s.r ?? 0, minTurn(course.width))} at {Math.round(s.s - span.s0)} m</div>)}
        {cam.map((s, i) => <div key={`c${i}`} className="text-orange-300" data-check="cam">{U.blocked} at {Math.round(Math.max(0, s.s - span.s0))} m</div>)}
      </div>
      {api.msg && <div className="text-[11px] font-mono text-amber-300/80">{api.msg}</div>}
      <div className="text-[11px] text-white/40 leading-snug">Spray: drag on the floor. Section / Start / Finish: click on the line. Erase also takes markers off.</div>
    </div>
  )
}

/** the course over the 2D map, in world coords (the tile's own viewBox), never taking the pointer */
export function CourseOverlay({ box, course, shape, runner }: { box: { x0: number; z0: number; sx: number; sz: number }; course: DashCourse; shape: ReturnType<typeof useCourseShape>; runner?: { x: number; z: number } | null }) {
  const { line, runs, tight, cam } = shape
  const ps = (pts: Pt[]) => pts.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ')
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`${box.x0} ${box.z0} ${box.sx} ${box.sz}`} preserveAspectRatio="none" data-testid="dash-map">
      {course.strokes.map((s, i) => <polyline key={i} points={ps(s)} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={0.25} strokeDasharray="0.8 0.6" />)}
      {runs.map((r, i) => <polyline key={i} points={ps(r.pts)} fill="none" stroke={r.col} strokeOpacity={0.8} strokeWidth={course.width} strokeLinecap="round" strokeLinejoin="round" data-run={r.kind} />)}
      {line.length >= 2 && <polyline points={ps(line)} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={0.2} data-testid="dash-line" />}
      {tight.map((s, i) => <circle key={`t${i}`} cx={s.x} cy={s.z} r={3.2} fill="none" stroke="#ff2a2a" strokeWidth={0.5} data-spot="tight" />)}
      {cam.map((s, i) => <circle key={`c${i}`} cx={s.x} cy={s.z} r={2.6} fill="none" stroke="#ff9a1a" strokeWidth={0.5} strokeDasharray="1 0.6" data-spot="cam" />)}
      {course.marks.map((m, i) => <g key={i} data-mark={m.kind}><circle cx={m.x} cy={m.z} r={1.5} fill={KIND_COL[m.kind]} stroke="#1a1208" strokeWidth={0.3} /><text x={m.x} y={m.z - 2} fontSize={2} textAnchor="middle" fill="#1a1208">{DASH_UI.sections[m.kind]}</text></g>)}
      {course.start && <g data-testid="dash-start"><circle cx={course.start[0]} cy={course.start[1]} r={1.7} fill="#3ccf6e" stroke="#0b2" strokeWidth={0.3} /><text x={course.start[0]} y={course.start[1] + 0.7} fontSize={2} textAnchor="middle" fill="#04210f">S</text></g>}
      {course.finish && <g data-testid="dash-finish"><circle cx={course.finish[0]} cy={course.finish[1]} r={1.7} fill="#f4f4f4" stroke="#111" strokeWidth={0.3} /><text x={course.finish[0]} y={course.finish[1] + 0.7} fontSize={2} textAnchor="middle" fill="#111">F</text></g>}
      {runner && <circle cx={runner.x} cy={runner.z} r={1} fill="#ffd86a" stroke="#3a2a10" strokeWidth={0.25} data-testid="dash-runner" />}
    </svg>
  )
}
