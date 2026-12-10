'use client'
// BETA M493 s11: THE CRUCIBLE'S OWN MINIMAP (crucible-minimap.ts holds the rules). The Ather minimap's box, frame, keeper arrow
// and N/E/S/W rim (minimap.tsx), the picture = the floor the keeper stands on. Each floor is composed ONCE into an offscreen
// canvas (2 px a metre, the whole footprint); a frame crops it round the keeper + draws her squad + her. No click target (the
// Crucible has no fold map). data-map="crucible" (never "mini": that is the Ather's, and the Crucible must not have it).
import { useEffect, useRef } from 'react'
import { HearthMapFrame } from '../../ui/hearth-hud'
import { hudMapBox } from '../../ui/hearth-hud-layer'
import type { HudSize } from '../../ui/hud-flag'
import { drawKeeper } from '../../ui/map-kit'
import { screenHeading } from '../../voxel3d/map-heading'
import { drawRim } from './minimap-rim'
import type { CompassPose } from '../shared/game-hud'
import type { Crucible } from './crucible-map'
import { activeArena } from './crucible-pvp'
import { CRU_PX_M, CRU_REACH, MINI_VOID, miniAt, miniFrame, miniLayers, miniLevel, miniMates } from './crucible-minimap'

const MATE = '#7fe3c8'   // my squad (graybox marker)

function compose(c: Crucible, level: number): HTMLCanvasElement {
  const f = miniFrame(c), cv = document.createElement('canvas'); cv.width = cv.height = f.px
  const g = cv.getContext('2d')!
  g.fillStyle = MINI_VOID; g.fillRect(0, 0, f.px, f.px)
  for (const r of miniLayers(c, level)) {
    g.fillStyle = r.col
    const x = (r.x0 - f.x0) * CRU_PX_M, y = (r.z0 - f.z0) * CRU_PX_M
    g.fillRect(x, y, Math.max(1, (r.x1 - r.x0) * CRU_PX_M), Math.max(1, (r.z1 - r.z0) * CRU_PX_M))
  }
  return cv
}

export function CrucibleMiniMap({ size, c, pose, feetY }: {
  size: HudSize; c: Crucible
  pose: React.RefObject<CompassPose | null>
  /** the keeper's feet (which floor she is on) */
  feetY: React.RefObject<number>
}) {
  const box = hudMapBox(size)
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = cv.current; if (!el) return
    el.width = box.size * 2; el.height = box.size * 2
    const pics = new Map<number, HTMLCanvasElement>()
    const fr = miniFrame(c)
    let id = 0, last = ''
    const tick = () => {
      id = requestAnimationFrame(tick)
      const p = pose.current; if (!p) return
      const fy = feetY.current ?? c.y
      const level = miniLevel(c.floors, p.x, fy, p.z)
      const a = activeArena()
      const me = a?.me ? { id: a.me.id, squad: a.me.squad } : null
      const mates = a ? miniMates(me, a.m.bots, c.floors, level) : []
      const key = `${level},${Math.round(p.x * 2)},${Math.round(p.z * 2)},${Math.round(p.yaw * 30)},${mates.map(m => `${m.id}${Math.round(m.x)},${Math.round(m.z)}${m.here ? 1 : 0}`).join()}`
      if (key === last) return
      last = key
      let pic = pics.get(level); if (!pic) { pic = compose(c, level); pics.set(level, pic) }
      const ctx = el.getContext('2d')!, S = el.width
      ctx.fillStyle = MINI_VOID; ctx.fillRect(0, 0, S, S)
      // the crop: the picture placed so the keeper sits in the middle
      const k = S / (2 * CRU_REACH)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(pic, S / 2 + (fr.x0 - p.x) * k, S / 2 + (fr.z0 - p.z) * k, (fr.px / CRU_PX_M) * k, (fr.px / CRU_PX_M) * k)
      let shown = 0
      for (const m of mates) {   // held on the rim when off the crop (the Ather's mate dots, minimap.tsx)
        const at = miniAt(S, p.x, p.z, m.x, m.z), qx = at.px - S / 2, qz = at.py - S / 2, lim = S / 2 - 10, f = Math.min(1, lim / Math.max(Math.abs(qx), Math.abs(qz), 1))
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(S / 2 + qx * f, S / 2 + qz * f, 5.5, 0, Math.PI * 2)
        if (m.here) { ctx.fillStyle = MATE; ctx.fill(); shown++ } else { ctx.strokeStyle = MATE; ctx.lineWidth = 3 }
        ctx.stroke()
      }
      drawRim(ctx, S, null, 'wilds')
      drawKeeper(ctx, S / 2, S / 2, screenHeading(-Math.sin(p.yaw), -Math.cos(p.yaw)), 6)
      el.dataset.level = String(level); el.dataset.mates = String(mates.length); el.dataset.matesHere = String(shown)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [box.size, c, pose, feetY])
  return (
    <>
      <canvas ref={cv} data-map="crucible" style={{ position: 'fixed', top: box.top, right: box.right, width: box.size, height: box.size,
        zIndex: box.z, borderRadius: 12, boxShadow: '0 4px 18px rgba(0,0,0,0.35)' }} />
      <HearthMapFrame face="full" box={box} />
    </>
  )
}
