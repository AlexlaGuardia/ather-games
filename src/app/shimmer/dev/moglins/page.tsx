'use client'
/**
 * THE MOGLIN BENCH (BETA M303 s1, Alex 11-29: "hook up the moglin bench so that we can tweak these a bit and clean up the stale
 * versions to finally settle on one style that all npcs follow").
 *
 * ONE Moglin (open/shared/moglin-figure.ts, the Glade's locked body since M299 s4): pick a look (the Glade's five) or a plain
 * coat, a pose, a view (close-up / play distance / orbit). The DIALS (open/shared/moglin-dials.ts) tune that one body for every
 * Moglin at once; they apply live here, and Save (owner) writes moglin-dials.json through /shimmer/save-moglin-dials, which the
 * game reads at the next deploy. The old plush / chibi pair is gone: both had been this same body since M299 s4.
 * window.__moglinBench: { dials(), set(partial), calls(), saved(), joint(name), tris() } for the checks.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { MoglinModel, MOGLIN_ACTIONS, MOGLIN_GARBS, FUR_TONES, type MoglinAction, type MoglinGarb } from '../../open/shared/moglin-model'
import { MoglinLookModel } from '../../open/shared/moglin-look-model'
import { MOGLIN_LOOKS, type MoglinLook } from '../../open/shared/moglin-figure'
import { MOGLIN_DIALS, DEFAULT_MOGLIN_DIALS, cleanMoglinDials, moglinDials, setMoglinDials, changedMoglinDials, type MoglinDials, type MoglinDialKey } from '../../open/shared/moglin-dials'
import { KeeperDoll } from '../../open/shared/keeper-doll'
import { EYE_STAND } from '../../open/shared/locomotion'

const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '5px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
type View = 'close-up' | 'play distance' | 'orbit'
const VIEWS: readonly View[] = ['close-up', 'play distance', 'orbit']
type Who = { kind: 'look'; id: MoglinLook } | { kind: 'coat'; id: string }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** close-up = a portrait at the Moglin's height; play distance = a keeper's eye (EYE_STAND) 9 m back, how it reads in the world */
function ViewCam({ view }: { view: View }) {
  const cam = useThree(s => s.camera)
  useEffect(() => {
    if (view === 'close-up') { cam.position.set(0, 0.62, 2.1); cam.lookAt(0, 0.48, 0) }
    if (view === 'play distance') { cam.position.set(0, EYE_STAND, 9); cam.lookAt(0, 0.5, 0) }
  }, [cam, view])
  return null
}
function Probe({ api }: { api: { dials: () => MoglinDials; set: (p: Partial<MoglinDials>) => void; saved: () => MoglinDials | null } }) {
  const gl = useThree(s => s.gl), scene = useThree(s => s.scene)
  useEffect(() => { (window as unknown as { __moglinBench?: unknown }).__moglinBench = { ...api, calls: () => gl.info.render.calls,
    /** a live joint: [scale x, scale y, turn z, lift y] (MoglinModel names them moglin-<joint>) */
    joint: (n: string) => { const o = scene.getObjectByName(`moglin-${n}`); return o ? [o.scale.x, o.scale.y, o.rotation.z, o.position.y] : null },
    tris: () => gl.info.render.triangles } }, [gl, scene, api])
  return null
}

export default function MoglinBench() {
  const [who, setWho] = useState<Who>({ kind: 'coat', id: FUR_TONES[0].id })
  const [action, setAction] = useState<MoglinAction>('idle')
  const [garb, setGarb] = useState<MoglinGarb>('none')
  const [keeper, setKeeper] = useState(true), [view, setView] = useState<View>('close-up')
  const [dials, setDials] = useState<MoglinDials>(() => moglinDials())
  const [saved, setSaved] = useState<MoglinDials | null>(null)
  const [status, setStatus] = useState('loading the saved dials')
  const [open, setOpen] = useState(true)
  const dialsRef = useRef(dials); dialsRef.current = dials
  const savedRef = useRef(saved); savedRef.current = saved

  const apply = useCallback((d: MoglinDials) => { setMoglinDials(d); setDials(moglinDials()) }, [])
  // the saved file, live (the bundle's copy is the last deploy's)
  useEffect(() => {
    fetch('/shimmer/save-moglin-dials', { cache: 'no-store' }).then(async r => {
      if (!r.ok) { setStatus(r.status === 403 ? 'owner only: dials are live here, Save is off' : `GET ${r.status}`); return }
      const j = await r.json() as { dials?: unknown }, d = cleanMoglinDials(j.dials)
      setSaved(d); apply(d); setStatus('saved dials loaded')
    }).catch(e => setStatus(`load failed: ${e instanceof Error ? e.message : e}`))
  }, [apply])
  const save = async () => {
    setStatus('saving...')
    try {
      const r = await fetch('/shimmer/save-moglin-dials', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dials: dialsRef.current }) })
      const j = await r.json() as { dials?: unknown; error?: string }
      if (!r.ok) { setStatus(`save refused: ${j.error ?? r.status}`); return }
      const d = cleanMoglinDials(j.dials); setSaved(d); setStatus('saved: live in the game at the next deploy')
    } catch (e) { setStatus(`save failed: ${e instanceof Error ? e.message : e}`) }
  }
  const setOne = (k: MoglinDialKey, v: number) => apply({ ...dialsRef.current, [k]: v })
  const api = useRef({ dials: () => dialsRef.current, set: (p: Partial<MoglinDials>) => apply({ ...dialsRef.current, ...p }), saved: () => savedRef.current }).current
  const dirty = !!saved && MOGLIN_DIALS.some(d => Math.abs(dials[d.key] - saved[d.key]) > 1e-9)
  const moved = Object.keys(changedMoglinDials(dials)).length
  const coat = who.kind === 'coat' ? FUR_TONES.find(t => t.id === who.id) ?? FUR_TONES[0] : null

  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: '#14131a' }} data-bench="moglins">
      <header style={{ padding: '10px 14px', borderBottom: '1px solid #2c2a38' }}>
        <h1 className="gx-title" style={{ margin: 0, fontSize: 15, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8e3d8' }}>The Moglin Bench</h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#9a94a8', maxWidth: 780, lineHeight: 1.5 }}>
          One Moglin body for every Moglin. Pick a look or a coat, then tune the body with the dials; Save makes it the game&apos;s
          at the next deploy.
        </p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {MOGLIN_LOOKS.map(id => <button key={id} data-who={`look:${id}`} onClick={() => setWho({ kind: 'look', id })} style={{ ...chip, opacity: who.kind === 'look' && who.id === id ? 1 : 0.45 }}>{cap(id)}</button>)}
          {FUR_TONES.map(t => <button key={t.id} data-who={`coat:${t.id}`} onClick={() => setWho({ kind: 'coat', id: t.id })} style={{ ...chip, opacity: coat?.id === t.id ? 1 : 0.45, borderColor: t.fur }}>{t.label}</button>)}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          {MOGLIN_ACTIONS.map(a => <button key={a} onClick={() => setAction(a)} style={{ ...chip, opacity: action === a ? 1 : 0.45, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{a}</button>)}
          {coat && MOGLIN_GARBS.map(g => <button key={g.id} title={g.note} onClick={() => setGarb(g.id)} style={{ ...chip, opacity: garb === g.id ? 1 : 0.45 }}>{g.label}</button>)}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          {VIEWS.map(v => <button key={v} data-view={v} onClick={() => setView(v)} style={{ ...chip, opacity: view === v ? 1 : 0.45 }}>{v}</button>)}
          <button onClick={() => setKeeper(!keeper)} style={{ ...chip, opacity: keeper ? 1 : 0.45 }}>{keeper ? 'Keeper for height' : 'No keeper'}</button>
        </div>
      </header>
      <div style={{ flex: 1, minHeight: 0 }}>
        <Canvas shadows camera={{ position: [0, 0.62, 2.1], fov: 40 }}>
          <color attach="background" args={['#cfe3ef']} />
          <hemisphereLight args={['#cfe3ef', '#7d9455', 0.9]} />
          <directionalLight position={[3, 6, 4]} intensity={1.15} castShadow shadow-mapSize={[1024, 1024]} />
          <directionalLight position={[-2, 2, 5]} intensity={0.35} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#7d9455" roughness={1} /></mesh>
          <group rotation={[0, 0.3, 0]}>
            {who.kind === 'look'
              ? <MoglinLookModel who={who.id} action={action} />
              : <MoglinModel action={action} garb={garb} tone={coat ?? FUR_TONES[0]} />}
          </group>
          {keeper && <group position={[0.95, 0, -0.5]} rotation={[0, -0.5, 0]}><KeeperDoll action="idle" limbs fps={0} speed={1} /></group>}
          {view === 'orbit' ? <OrbitControls target={[0, 0.5, 0]} maxPolarAngle={Math.PI / 2 - 0.02} /> : <ViewCam view={view} />}
          <Probe api={api} />
        </Canvas>
      </div>
      <section style={{ borderTop: '1px solid #2c2a38', maxHeight: open ? '40dvh' : undefined, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', padding: '8px 14px' }}>
          <button data-dials-toggle onClick={() => setOpen(o => !o)} style={{ ...chip, opacity: 1 }}>{open ? 'Hide dials' : 'Dials'}</button>
          <button data-save onClick={save} disabled={!saved} style={{ ...chip, opacity: saved ? 1 : 0.35, borderColor: dirty ? '#c8b98a' : '#38344a' }}>Save</button>
          <button data-revert onClick={() => saved && apply(saved)} disabled={!dirty} style={{ ...chip, opacity: dirty ? 1 : 0.35 }}>Back to saved</button>
          <button data-reset onClick={() => apply(DEFAULT_MOGLIN_DIALS)} style={{ ...chip, opacity: moved ? 1 : 0.35 }}>Today&apos;s body</button>
          <span data-status style={{ fontSize: 11, color: dirty ? '#c8b98a' : '#8b8598' }}>{dirty ? 'unsaved changes · ' : ''}{status}</span>
        </div>
        {open && (
          <div style={{ overflowY: 'auto', padding: '0 14px 10px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '6px 18px' }}>
            {MOGLIN_DIALS.map(d => (
              <label key={d.key} title={d.note} style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', fontSize: 11, color: '#c9c2d8', gap: 2 }}>
                <span>{d.label}{d.note ? <span style={{ color: '#6f6980' }}> · {d.note}</span> : null}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: Math.abs(dials[d.key] - d.def) > 1e-9 ? '#c8b98a' : '#8b8598' }}>{dials[d.key].toFixed(d.step < 0.01 ? 3 : 2)}</span>
                <input data-dial={d.key} type="range" min={d.min} max={d.max} step={d.step} value={dials[d.key]} onChange={e => setOne(d.key, Number(e.target.value))} style={{ gridColumn: '1 / 3', width: '100%' }} />
              </label>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
