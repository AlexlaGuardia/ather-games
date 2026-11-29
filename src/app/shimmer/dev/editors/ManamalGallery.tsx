'use client'
// BETA M274 s1: THE MANA'MALS' ROWS in the owner spirit gallery (/shimmer/dev?mode=spirits): one row per built Mana'mal model
// (shared/manamal-models.ts), its icon + name, and a small live stage playing the clip picked (idle walk run sit lie), the game's
// own ManamalModel. Kept out of GALLERY (the grimoire's numbered spirit dial).
import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { ManamalModel } from '../../open/shared/manamal-model'
import { MANAMAL_CLIPS, MANAMAL_MODELS, type ManamalClip } from '../../open/shared/manamal-models'
import { companionDef, type CompanionId } from '../../open/shared/companion'

const GAME = 'var(--font-game), system-ui, sans-serif'

export function ManamalGallery() {
  const rows = Object.entries(MANAMAL_MODELS) as [CompanionId, NonNullable<(typeof MANAMAL_MODELS)[CompanionId]>][]
  const [clip, setClip] = useState<ManamalClip>('idle')
  if (!rows.length) return null
  return (
    <div data-manamal-gallery style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
      <div style={{ fontFamily: GAME, fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.55 }}>Mana&apos;mals · {rows.length}</div>
      {rows.map(([id, spec]) => (
        <div key={id} data-manamal-row={id} style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, borderRadius: 10, background: 'rgba(24,16,10,.82)', border: '1px solid rgba(245,197,66,.22)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-manamal-icon src={spec.icon} alt="" style={{ width: 38, height: 38, objectFit: 'contain', borderRadius: 8 }} />
            <span style={{ fontFamily: GAME, fontWeight: 600, fontSize: 14, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{companionDef(id).name}</span>
            <span style={{ marginLeft: 'auto', fontFamily: GAME, fontSize: 9, letterSpacing: '0.16em', opacity: 0.45 }}>{spec.h.toFixed(2)} m</span>
          </div>
          <div data-manamal-stage={id} style={{ height: 240, borderRadius: 8, overflow: 'hidden', background: 'radial-gradient(circle at 50% 40%, #3b3020, #120c07)' }}>
            <Canvas dpr={[1, 2]} frameloop="always" gl={{ antialias: true, alpha: true }} camera={{ position: [spec.h * 1.4, spec.h * 0.9, spec.h * 2.2], fov: 32, near: 0.01, far: 100 }}>
              <ambientLight intensity={0.9} />
              <directionalLight position={[1.5, 3, 2.5]} intensity={1.3} />
              <mesh rotation-x={-Math.PI / 2} position-y={-0.002}><circleGeometry args={[spec.h * 1.2, 40]} /><meshBasicMaterial color="#3a2a1c" transparent opacity={0.55} /></mesh>
              <Suspense fallback={null}><ManamalModel spec={spec} clip={clip} tag={`gallery-${id}`} /></Suspense>
              <OrbitControls makeDefault target={[0, spec.h * 0.45, 0]} enablePan={false} minDistance={spec.h * 0.6} maxDistance={spec.h * 8} />
            </Canvas>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {MANAMAL_CLIPS.map(c => (
              <button key={c} type="button" data-manamal-clip={c} aria-pressed={clip === c} onClick={() => setClip(c)}
                style={{ fontFamily: GAME, fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', padding: '5px 8px', borderRadius: 6, cursor: 'pointer',
                  color: clip === c ? '#1c130b' : '#f3e6cc', background: clip === c ? '#f5c542' : 'rgba(24,16,10,.8)', border: '1px solid rgba(245,197,66,.4)', opacity: clip === c ? 1 : 0.6 }}>{c}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
