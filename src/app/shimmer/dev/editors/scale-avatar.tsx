'use client'
// ── BETA M400 (Alex 12-03: "for all the map editors ... have the player avatar standing on the ground for reference and make him
// moveable, like I can click him and set him down somewhere else"): THE SCALE AVATAR in the World Builder's Fly view (every map:
// the Wilds, the Glade, Nyx, the Dash course, the Home Green, the new plane). A static copy of the keeper's OWN figure (his look +
// his worn sculpt, the game's KeeperFigure at the game's scale 1) stands on the draft's ground (heightAt every frame, so a stroke
// under him keeps him on it), SPAWN_OFF m off where the editor opens. Click him: he follows the cursor over the ground (the
// crosshair when the mouse is locked); click again: he is set down there; Esc: back where he was. His clicks never reach the
// brush or the pointer lock. Rules: scale-avatar-core.ts. Probe: window.__scaleAvatar (scripts/m400-scale-avatar-check.mts).
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { KeeperFigure } from '../../open/shared/keeper-figure-view'
import { useLook } from '../../open/shared/look-store'
import { useSculptWear } from '../../open/shared/sculpt-wear'
import { buildKeeper } from '../../open/shared/keeper-figure'
import { spawnSpot, hitsAvatar, clickCarry, escCarry, IDLE, type Carry, type Spot } from './scale-avatar-core'

type Ground = (x: number, z: number) => number
const HALF_W = 0.35   // m: half his body width, for the click's reach on screen
const CENTRE = new THREE.Vector2(0, 0)

export function ScaleAvatar({ heightAt, focus, waterY }: { heightAt: Ground; focus: Spot; waterY?: number }) {
  const { gl, camera, scene, raycaster } = useThree()
  const look = useLook(), sculpt = useSculptWear()
  const host = useRef<THREE.Group>(null)
  const pos = useRef<Spot | null>(null), carry = useRef<Carry>(IDLE), ptr = useRef<THREE.Vector2 | null>(null)
  const live = useRef({ heightAt, focus, waterY }); live.current = { heightAt, focus, waterY }
  // stands near where the editor opens; a new tile / map = a new focus = he stands there again
  useEffect(() => { pos.current = spawnSpot(focus, live.current.heightAt, live.current.waterY); carry.current = IDLE }, [focus.x, focus.z])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = gl.domElement
    const locked = () => document.pointerLockElement === el
    const ndc = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1) }
    const screen = (v: THREE.Vector3) => { const r = el.getBoundingClientRect(), p = v.clone().project(camera); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, behind: p.z > 1 || p.z < -1 } }
    const onHim = (px: number, py: number) => {
      const g = host.current, s = pos.current; if (!g || !s || !g.visible) return false
      const box = new THREE.Box3().setFromObject(g)
      const f = screen(new THREE.Vector3(s.x, box.min.y, s.z)), c = screen(new THREE.Vector3(s.x, box.max.y, s.z))
      const side = screen(new THREE.Vector3(s.x, (box.min.y + box.max.y) / 2, s.z).addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), HALF_W))
      const mid = screen(new THREE.Vector3(s.x, (box.min.y + box.max.y) / 2, s.z))
      return hitsAvatar(px, py, f, c, Math.hypot(side.x - mid.x, side.y - mid.y))
    }
    const down = (e: PointerEvent) => {
      if (e.target !== el || e.button !== 0 || !pos.current) return
      const r = el.getBoundingClientRect(), px = locked() ? r.width / 2 : e.clientX - r.left, py = locked() ? r.height / 2 : e.clientY - r.top
      const s = pos.current, { next, mine } = clickCarry(carry.current, !carry.current.carrying && onHim(px, py), s, Number.isFinite(live.current.heightAt(s.x, s.z)))
      if (!mine) return
      carry.current = next; if (next.carrying) ptr.current = locked() ? null : ndc(e)
      e.stopImmediatePropagation(); e.preventDefault()   // his click: no stroke, no pointer lock, nothing else in the view
    }
    const move = (e: PointerEvent) => { if (carry.current.carrying && e.target === el && !locked()) ptr.current = ndc(e) }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const r = escCarry(carry.current); if (!r) return
      carry.current = r.next; pos.current = r.back
      e.stopImmediatePropagation()   // Esc here only puts him back (the browser still frees a locked mouse itself)
    }
    window.addEventListener('pointerdown', down, true); window.addEventListener('pointermove', move, true); window.addEventListener('keydown', key, true)
    return () => { window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointermove', move, true); window.removeEventListener('keydown', key, true) }
  }, [gl, camera])

  useFrame(() => {
    const g = host.current, s = pos.current; if (!g) return
    if (!s) { g.visible = false; return }
    if (carry.current.carrying) {   // follows the ground under the cursor (the crosshair when locked)
      const at = document.pointerLockElement === gl.domElement ? CENTRE : ptr.current
      if (at) {
        camera.updateMatrixWorld(); raycaster.setFromCamera(at, camera)
        const terrain: THREE.Object3D[] = []; scene.traverse(o => { if (o.userData?.terrain) terrain.push(o) })
        const h = raycaster.intersectObjects(terrain, false)[0]
        if (h && Number.isFinite(live.current.heightAt(h.point.x, h.point.z))) { s.x = h.point.x; s.z = h.point.z }
      }
    }
    const y = live.current.heightAt(s.x, s.z)
    g.visible = Number.isFinite(y)
    if (g.visible) g.position.set(s.x, y, s.z)
  })

  // read-only probe for the check: where he stands, the ground there, his drawn size, the game's own crown height for this look
  useEffect(() => {
    const w = window as unknown as { __scaleAvatar?: unknown }
    w.__scaleAvatar = () => {
      const g = host.current, s = pos.current; if (!g || !s) return null
      const box = new THREE.Box3().setFromObject(g); let meshes = 0
      g.traverse(o => { if ((o as THREE.Mesh).isMesh && o.visible) meshes++ })
      const k = buildKeeper(look)
      const r = gl.domElement.getBoundingClientRect(), m = new THREE.Vector3(s.x, (box.min.y + box.max.y) / 2, s.z).project(camera)
      return { x: s.x, z: s.z, y: g.position.y, ground: live.current.heightAt(s.x, s.z), visible: g.visible, meshes, minY: box.min.y, maxY: box.max.y,
        drawnH: box.max.y - box.min.y, crown: k.height, sculpt: !!sculpt, carrying: carry.current.carrying, look,
        /** his body's middle on the page (px), for a real click */ page: { x: r.left + (m.x + 1) / 2 * r.width, y: r.top + (1 - m.y) / 2 * r.height } }
    }
    return () => { delete w.__scaleAvatar }
  }, [look, sculpt, gl, camera])

  return <group ref={host} name="scale-avatar" userData={{ scaleAvatar: true }} visible={false}><KeeperFigure look={look} sculpt={sculpt} /></group>
}
