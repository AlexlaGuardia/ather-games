'use client'
// THE KEEPER CREATOR (BETA M29; the options + the save in shared/keeper-look.ts, the body in shared/keeper-figure.ts). Alex's
// signed-off mock (docs/looks/keeper-creator.html) in the Carved Hearth frame: a preview you turn with a drag (M225) and one row per choice.
// Shown right after the birth rune (birth-gate.tsx) and from the Character tab (Change look). ★ Never a gate a new keeper can
// get stuck in (hub 11-19): RANDOM and LOOKS GOOD are always there, Looks good saves whatever is showing (the default if
// nothing was touched). Phone first: on a narrow screen the preview sits on top and the rows scroll under it.
import { useEffect, useRef, useState, type ElementRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { HearthFrame, HearthButton, H, hearthDisplay } from '../ui/hearth'
import { OPT, CREATOR_ROWS, CREATOR_COLOURS, FRAME_NOTE, creatorValue, pickCreator, setLook, randomLook, type CreatorId, type Look, type LookKey } from './shared/keeper-look'
import { getLook, saveLook } from './shared/look-store'
import { play as sfx } from './shared/sfx'   // M339
import { KeeperFigure } from './shared/keeper-figure-view'


// M225 (Alex 11-27 "a huge qol thing is for the keepers avatar to not spin in the editor but let the mouse rotate it"): the
// preview holds still; a drag (one finger on a phone) turns the view round the keeper, the wheel / a pinch zooms a little.
function Preview({ look }: { look: Look }) {
  const orbit = useRef<ElementRef<typeof OrbitControls>>(null)
  useEffect(() => {   // read-only probe (scripts/m225-bench-check.mts): the view's turn round the keeper
    (window as unknown as { __creatorOrbit?: () => number[] }).__creatorOrbit = () => { const o = orbit.current; return o ? [o.getAzimuthalAngle(), o.getPolarAngle(), o.getDistance()] : [] }
  }, [])
  return (
    <Canvas data-creator-preview camera={{ position: [0, 1.1, 4.3], fov: 30 }} dpr={[1, 1.75]} style={{ width: '100%', height: '100%' }}>
      <hemisphereLight args={['#fff4e0', '#6a7d6e', 0.75]} />
      <directionalLight position={[2, 3, 2.5]} intensity={1.1} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.001}><circleGeometry args={[0.55, 32]} /><meshBasicMaterial color="#000" transparent opacity={0.12} /></mesh>
      <KeeperFigure look={look} yaw={-0.4} />
      <OrbitControls ref={orbit} target={[0, 0.88, 0]} enablePan={false} minDistance={2.2} maxDistance={6.5} minPolarAngle={0.6} maxPolarAngle={Math.PI / 2} />
    </Canvas>
  )
}

const RowLabel = ({ text }: { text: string }) => <div className="text-[11px] font-bold uppercase tracking-[.14em] mb-1" style={{ color: H.inkSoft }}>{text}</div>
function Chip({ on, i, label, display, onClick }: { on: boolean; i: number; label: string; display: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={on} data-opt={i} onClick={onClick}
    className="px-2.5 h-8 rounded-[9px] text-[13px] font-semibold transition-transform active:scale-95"
    style={{ ...(display ? hearthDisplay : {}), color: on ? '#fff' : H.ink, background: on ? H.ember : H.paperHi, boxShadow: `inset 0 0 0 1px ${H.rule}` }}>{label}</button>
}
function Swatches({ look, k, pick }: { look: Look; k: LookKey; pick: (k: LookKey, i: number) => void }) {
  return <div className="flex flex-wrap gap-1.5">
    {OPT[k].map((v, i) => <button key={i} type="button" aria-pressed={look[k] === i} data-opt={i} onClick={() => pick(k, i)} title={v}
      className="w-8 h-8 rounded-full transition-transform active:scale-90"
      style={{ background: v, boxShadow: look[k] === i ? `0 0 0 2.5px ${H.paperHi}, 0 0 0 4.5px ${H.ember}` : `inset 0 0 0 1px ${H.rule}` }} />)}
  </div>
}

export function KeeperCreator({ onDone, first = false }: { onDone: () => void; first?: boolean }) {
  const [look, setL] = useState<Look>(() => getLook())
  // M339: every choice = creator-pick, 'Looks good' (or closing) = creator-confirm; the creator's buttons skip the generic tap
  const pick = (k: LookKey, i: number) => { setL(l => setLook(l, k, i)); sfx('creator-pick') }
  const pickRow = (id: CreatorId, i: number) => { setL(l => pickCreator(l, id, i)); sfx('creator-pick') }
  const done = () => { saveLook(look); onDone(); sfx('creator-confirm') }
  return (
    <HearthFrame title={first ? 'Who are you?' : 'Your look'} maxWidth={820} onClose={done} dataPanel="keeper-creator" fixed closable={!first}
      footer={
        <div className="flex items-center justify-between gap-3 px-4 py-3" data-sfx-own>
          <HearthButton onClick={() => { setL(l => randomLook(l)); sfx('creator-pick') }}><span data-creator-random>Random</span></HearthButton>
          <HearthButton primary onClick={done}><span data-creator-done>Looks good</span></HearthButton>
        </div>
      }>
      <div className="grid gap-3 p-3 sm:grid-cols-[300px_1fr]" style={{ minHeight: 0 }}>
        <div className="rounded-[14px] overflow-hidden h-[220px] sm:h-[420px] sm:sticky sm:top-0" style={{ background: 'radial-gradient(circle at 50% 35%, #fbf4e4, #e8d8b8)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}>
          <Preview look={look} />
        </div>
        <div className="grid gap-3 content-start" data-sfx-own>
          {/* M300: exactly the creator list (keeper-look.ts CREATOR_ROWS, the bench renders the same), then the lone colours */}
          {CREATOR_ROWS.map(r => (
            <div key={r.id} data-creator-row={r.id}>
              <RowLabel text={r.label} />
              <div className="flex flex-wrap gap-1.5">
                {r.opts.map((v, i) => <Chip key={i} on={creatorValue(look, r.id) === i} i={i} label={v} display={r.id === 'size'} onClick={() => pickRow(r.id, i)} />)}
              </div>
              {r.id === 'size' && <p data-frame-note className="mt-1 text-[12.5px]" style={{ color: H.inkSoft }}>{FRAME_NOTE[look.frame]}</p>}
              {r.colour && <div data-creator-colour={r.colour.key} className="mt-2">
                <RowLabel text={r.colour.label} />
                <Swatches look={look} k={r.colour.key} pick={pick} />
              </div>}
            </div>
          ))}
          {CREATOR_COLOURS.map(c => (
            <div key={c.key} data-creator-colour={c.key}>
              <RowLabel text={c.label} />
              <Swatches look={look} k={c.key} pick={pick} />
            </div>
          ))}
        </div>
      </div>
    </HearthFrame>
  )
}
