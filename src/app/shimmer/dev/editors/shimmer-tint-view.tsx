'use client'
// BETA M294 s1 (sprites, 2026-11-29): THE SHIMMER TOOL in the owner gallery (SpiritGallery.tsx, spirits + Mana'mals on one stage).
// Alex 11-29: "in the gallery we add a toggle with a color picker that i could see how it would look in real time.. ill go through
// and do the whole gallery and when im done if you can have an easy way to get those values".
//   <ShimmerTint>  mounts INSIDE the stage canvas: every frame it finds the model's group ('gallery-spirit' / 'gallery-manamal'),
//                  patches each new material ONCE (a shader hook on top of the model's own, uniforms shared), so the pickers move
//                  the live model with no rebuild. Off = the hook does nothing (her normal colours). The keeper + floor are never
//                  touched (outside those groups).
//   <ShimmerPanel> the row under the size slider: Shimmer on/off, body colour + mode + strength (or hue turn), glow colour +
//                  strength, Done, Save (owner route /shimmer/save-shimmers -> open/shared/shimmers.json), "N / M done".
// What gets tinted: toon materials (body: vertex colour hue; glow: emissive + the gold rim), the back-face hull (glow colour).
// Eyes (basic, vertex-coloured) and form fx keep their own colours. Labels are plain dev-tool words (owner-only, no @lark).
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GLOW_I_MAX, hexHsv, type Shimmer, type ShimmerMode } from '../../open/shared/shimmer'

const GAME = 'var(--font-game), system-ui, sans-serif'
export const SHIMMER_GROUPS = ['gallery-spirit', 'gallery-manamal'] as const

type U = { uShOn: { value: number }; uShMode: { value: number }; uShHsv: { value: THREE.Vector3 }; uShAmt: { value: number }; uShShift: { value: number }
  uShGlow: { value: THREE.Color }; uShGlowI: { value: number } }

const HEAD = `uniform float uShOn; uniform float uShMode; uniform vec3 uShHsv; uniform float uShAmt; uniform float uShShift; uniform vec3 uShGlow; uniform float uShGlowI;
vec3 shm_rgb2hsv(vec3 c){ vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x); }
vec3 shm_hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
vec3 shm_body(vec3 c){ if (uShOn < 0.5) return c; vec3 h = shm_rgb2hsv(c);
  if (uShMode < 0.5) { h.x = uShHsv.x; h.y = mix(h.y, uShHsv.y, 0.6); } else h.x = fract(h.x + uShShift);
  return mix(c, shm_hsv2rgb(h), uShAmt); }
vec3 shm_rim(){ return uShOn > 0.5 ? mix(vec3(1.0, 0.86, 0.32), uShGlow, 0.85) : vec3(1.0, 0.86, 0.32); }
`

/** hook a material onto the shimmer uniforms (on top of the model's own onBeforeCompile). 'toon' = body + glow, 'hull' = glow only */
function patch(m: THREE.Material, kind: 'toon' | 'hull', u: U) {
  const prev = m.onBeforeCompile?.bind(m), prevKey = m.customProgramCacheKey?.bind(m)
  m.onBeforeCompile = (sh, r) => {
    prev?.(sh, r)
    Object.assign(sh.uniforms, u)
    let f = sh.fragmentShader
    if (kind === 'toon') {
      f = f.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = shm_body(diffuseColor.rgb);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (uShOn > 0.5) { float shE = max(max(totalEmissiveRadiance.r, totalEmissiveRadiance.g), totalEmissiveRadiance.b); totalEmissiveRadiance = uShGlow * max(shE, 0.06) * uShGlowI; }`)
        .split('vec3(1.0, 0.86, 0.32)').join('shm_rim()')
    } else {
      f = f.replace('#include <color_fragment>', '#include <color_fragment>\n if (uShOn > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, uShGlow, 0.85);')
    }
    sh.fragmentShader = HEAD + f
  }
  m.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|shimmer-${kind}`
  m.needsUpdate = true
}

/** mount inside the gallery's stage canvas; `s` null = shimmer off */
export function ShimmerTint({ s }: { s: Shimmer | null }) {
  const scene = useThree(st => st.scene)
  const u = useMemo<U>(() => ({ uShOn: { value: 0 }, uShMode: { value: 0 }, uShHsv: { value: new THREE.Vector3() }, uShAmt: { value: 0 }, uShShift: { value: 0 },
    uShGlow: { value: new THREE.Color() }, uShGlowI: { value: 1 } }), [])
  const done = useRef(new WeakSet<THREE.Material>())
  useEffect(() => {
    u.uShOn.value = s ? 1 : 0
    if (!s) return
    u.uShMode.value = s.mode === 'shift' ? 1 : 0
    // the shader works on LINEAR colours: take the hue + saturation of the picked colour in linear space
    const lin = new THREE.Color(s.body), [h, sat] = hexHsv('#' + lin.getHexString(THREE.LinearSRGBColorSpace))
    u.uShHsv.value.set(h, sat, 1); u.uShAmt.value = s.amt; u.uShShift.value = s.shift
    u.uShGlow.value.set(s.glow); u.uShGlowI.value = s.glowI
  }, [s, u])
  useFrame(() => {
    let n = 0
    for (const name of SHIMMER_GROUPS) scene.getObjectByName(name)?.traverse(o => {
      const mats = (o as THREE.Mesh).material; if (!mats) return
      for (const m of Array.isArray(mats) ? mats : [mats]) {
        if (done.current.has(m)) { n++; continue }
        const kind = (m as THREE.MeshToonMaterial).isMeshToonMaterial || (m as THREE.MeshStandardMaterial).isMeshStandardMaterial ? 'toon'
          : (m as THREE.MeshBasicMaterial).isMeshBasicMaterial && !m.vertexColors && m.side === THREE.BackSide ? 'hull' : null
        if (!kind) continue
        patch(m, kind, u); done.current.add(m); n++
      }
    })
    probe().patched = n; probe().on = u.uShOn.value === 1
  })
  return null
}

type Probe = { patched: number; on: boolean }
const probe = (): Probe => { const w = window as unknown as { __shimmerTint?: Probe }; return (w.__shimmerTint ??= { patched: 0, on: false }) }

/** the gallery row: toggle, pickers, done, save, count */
export function ShimmerPanel({ slot, s, on, setOn, set, save, saved, state, doneN, total }: { slot: string; s: Shimmer; on: boolean; setOn: (v: boolean) => void
  set: (p: Partial<Shimmer>) => void; save: () => void; saved: boolean; state: string; doneN: number; total: number }) {
  const lab = (t: string) => <span style={{ fontFamily: GAME, fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.55 }}>{t}</span>
  const btn = (pressed: boolean, attr: Record<string, string>, onClick: () => void, t: string) => (
    <button type="button" {...attr} aria-pressed={pressed} onClick={onClick}
      style={{ fontFamily: GAME, fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', padding: '6px 10px', borderRadius: 6, cursor: 'pointer',
        color: pressed ? '#1c130b' : '#f3e6cc', background: pressed ? '#9ff0ff' : 'rgba(24,16,10,.8)', border: '1px solid rgba(159,240,255,.5)', opacity: pressed ? 1 : 0.7 }}>{t}</button>)
  return (
    <div data-shimmer-panel={slot} data-shimmer-on={on ? '1' : '0'} data-shimmer-saved={saved ? '1' : '0'} data-shimmer-done={s.done ? '1' : '0'}
      style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '8px 10px', borderRadius: 8, background: 'rgba(20,30,36,.55)', border: '1px solid rgba(159,240,255,.22)' }}>
      <span style={{ fontFamily: GAME, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.6, width: 64 }}>Shimmer</span>
      {btn(!on, { 'data-shimmer-toggle': 'normal' }, () => setOn(false), 'Normal')}
      {btn(on, { 'data-shimmer-toggle': 'shimmer' }, () => setOn(true), 'Shimmer')}
      <span style={{ width: 1, height: 22, background: 'rgba(159,240,255,.25)' }} />
      {lab('Body')}
      <input type="color" data-shimmer-body value={s.body} aria-label="Body colour" onChange={e => set({ body: e.target.value })} style={{ width: 34, height: 26, border: 0, background: 'none', cursor: 'pointer' }} />
      {btn(s.mode === 'replace', { 'data-shimmer-mode': 'replace' }, () => set({ mode: 'replace' as ShimmerMode }), 'Replace hue')}
      {btn(s.mode === 'shift', { 'data-shimmer-mode': 'shift' }, () => set({ mode: 'shift' as ShimmerMode }), 'Shift hue')}
      {s.mode === 'shift'
        ? <>{lab('Turn')}<input type="range" data-shimmer-shift min={0} max={1} step={0.01} value={s.shift} aria-label="Hue turn" onChange={e => set({ shift: Number(e.target.value) })} style={{ width: 110, accentColor: '#9ff0ff' }} /></>
        : null}
      {lab('Strength')}<input type="range" data-shimmer-amt min={0} max={1} step={0.01} value={s.amt} aria-label="Body strength" onChange={e => set({ amt: Number(e.target.value) })} style={{ width: 90, accentColor: '#9ff0ff' }} />
      <span style={{ width: 1, height: 22, background: 'rgba(159,240,255,.25)' }} />
      {lab('Glow')}
      <input type="color" data-shimmer-glow value={s.glow} aria-label="Glow colour" onChange={e => set({ glow: e.target.value })} style={{ width: 34, height: 26, border: 0, background: 'none', cursor: 'pointer' }} />
      <input type="range" data-shimmer-glowi min={0} max={GLOW_I_MAX} step={0.05} value={s.glowI} aria-label="Glow strength" onChange={e => set({ glowI: Number(e.target.value) })} style={{ width: 90, accentColor: '#9ff0ff' }} />
      <span style={{ fontFamily: GAME, fontSize: 11, fontVariantNumeric: 'tabular-nums', opacity: 0.7, minWidth: 34 }}>x{s.glowI.toFixed(2)}</span>
      <span style={{ width: 1, height: 22, background: 'rgba(159,240,255,.25)' }} />
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: GAME, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', cursor: 'pointer' }}>
        <input type="checkbox" data-shimmer-donebox checked={s.done} onChange={e => set({ done: e.target.checked })} />Done</label>
      {btn(false, { 'data-shimmer-save': '' }, save, saved ? 'Saved' : 'Save')}
      <span data-shimmer-count={`${doneN}/${total}`} style={{ marginLeft: 'auto', fontFamily: GAME, fontSize: 12, fontVariantNumeric: 'tabular-nums', letterSpacing: '0.1em' }}>{doneN} / {total} done</span>
      {state && <span data-shimmer-state style={{ flexBasis: '100%', fontSize: 11, opacity: 0.7 }}>{state}</span>}
    </div>
  )
}

/** the gallery's shimmer state: the saved file (from the owner route), the slot's working copy, save */
export function useShimmers(slot: string) {
  const [saved, setSaved] = useState<Record<string, Shimmer>>({})
  const [work, setWork] = useState<Record<string, Shimmer>>({})
  const [on, setOn] = useState(false)
  const [state, setState] = useState('')
  useEffect(() => {
    fetch('/shimmer/save-shimmers', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(new Error(`load ${r.status}`)))
      .then((j: { shimmers: Record<string, Shimmer> }) => setSaved(j.shimmers ?? {})).catch(e => setState(String(e.message ?? e)))
  }, [])
  useEffect(() => { setState('') }, [slot])
  const save = async (id: string, s: Shimmer) => {
    setState('Saving…')
    try {
      const r = await fetch('/shimmer/save-shimmers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, shimmer: s }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error ?? `save ${r.status}`)
      setSaved(j.shimmers); setWork(w => { const n = { ...w }; delete n[id]; return n }); setState(`Saved ${id}`)
    } catch (e) { setState(`Not saved: ${e instanceof Error ? e.message : e}`) }
  }
  return { saved, work, setWork, on, setOn, state, save }
}
