'use client'
// BETA M413 s1: THE 3D TABLE (desktop) GRAYBOX, behind ?table3d=1 (default off), >= 1024 px only. A three.js scene BEHIND the
// 2D match UI: the in-Ather card table (the Nyx kit's 'card-table' piece, the one the Kindled Mug places, M345/M359), four keeper
// figures (buildKeeper, the game's keeper body) standing at the four seats, yours nearest the camera, an orbit camera the player
// drags round the table (clamped above the tabletop, wheel zoom clamped). No new art, no words. The 2D UI stays on top as is; the
// wood board goes see-through under the flag so the table reads behind it (the layout call is Alex's).
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { fillerGeometry } from '../shimmer/open/ather/scenery-filler'
import { buildKeeper, poseKeeper, type KeeperBody } from '../shimmer/open/shared/keeper-figure'
import { DEFAULT_LOOK, type Look } from '../shimmer/open/shared/keeper-look'
import { seatSpot, SEATS, orbitStart, orbitDrag, orbitZoom, orbitEye, TABLE_TOP_Y, type Orbit } from './lib/table3d'

/** four keepers from the creator's own options (palette indices only), so the seats read apart */
const LOOKS: Look[] = [
  DEFAULT_LOOK,
  { ...DEFAULT_LOOK, torso: 1, skin: 3, hair: 0, topColor: 2, scarf: 1, hairStyle: 2 },
  { ...DEFAULT_LOOK, skin: 0, hair: 4, topColor: 3, scarf: 2, hairStyle: 0 },
  { ...DEFAULT_LOOK, torso: 1, skin: 4, hair: 7, topColor: 1, scarf: 3, hairStyle: 3 },
]
/** a pointer-down on anything the 2D UI answers is the UI's, never a drag */
const UI_HIT = 'button,a,input,select,textarea,label,[role="button"],[data-closes],.cursor-pointer'

export default function Table3d() {
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = host; if (!el) return
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })   // graybox: a check reads the canvas
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); r.setSize(el.clientWidth, el.clientHeight)
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.domElement.dataset.testid = 'magi-table3d-canvas'
    el.appendChild(r.domElement)
    // the Mug's warm hall light (mug-hall-view.tsx): dark wood room, a lantern over the table
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x120c08); scene.fog = new THREE.Fog(0x120c08, 7, 16)
    const cam = new THREE.PerspectiveCamera(50, el.clientWidth / el.clientHeight, 0.05, 40)
    const std = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), std(0x5a3e26)); floor.rotation.x = -Math.PI / 2; scene.add(floor)
    const kit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    scene.add(new THREE.Mesh(fillerGeometry('card-table'), kit))
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: 0xffcf7a })); lantern.position.set(0, 2.35, 0); scene.add(lantern)
    const lamp = new THREE.PointLight(0xffc271, 5, 7, 1.6); lamp.position.set(0, 2.1, 0); scene.add(lamp)
    scene.add(new THREE.HemisphereLight(0xffe2b8, 0x2a1a10, 0.7))
    // the four keepers, standing at the seats (seat 0 = you, nearest the camera)
    const keepers: KeeperBody[] = []
    for (let i = 0; i < SEATS; i++) {
      const s = seatSpot(i), k = buildKeeper(LOOKS[i])
      k.group.position.set(s.x, 0, s.z); k.group.rotation.y = s.yaw; k.group.userData.seat = i
      scene.add(k.group); keepers.push(k)
    }
    // the orbit camera
    let o: Orbit = orbitStart()
    const place = () => { const e = orbitEye(o); cam.position.set(e.x, e.y, e.z); cam.lookAt(0, TABLE_TOP_Y, 0) }
    place()
    let drag: { x: number; y: number; id: number } | null = null, drags = 0
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const t = e.target as Element | null
      if (t && t !== r.domElement && t.closest?.(UI_HIT)) return
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      o = orbitDrag(o, e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; drags++; place()
    }
    const onUp = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) drag = null }
    const onWheel = (e: WheelEvent) => {
      const t = e.target as Element | null
      if (t && t !== r.domElement && t.closest?.(UI_HIT)) return
      o = orbitZoom(o, e.deltaY); place()
    }
    window.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp)
    window.addEventListener('wheel', onWheel, { passive: true })
    let raf = 0, frames = 0, last = performance.now(), fps = 0
    const t0 = performance.now()
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const t = (performance.now() - t0) / 1000
      keepers.forEach((k, i) => poseKeeper(k, t + i * 1.7, 0))
      r.render(scene, cam)
      frames++; const n = performance.now(); if (n - last >= 1000) { fps = frames * 1000 / (n - last); frames = 0; last = n }
    }
    tick()
    const onResize = () => { r.setSize(el.clientWidth, el.clientHeight); cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix() }
    window.addEventListener('resize', onResize)
    const w = window as unknown as { __magiTable3d?: unknown }
    w.__magiTable3d = {
      fps: () => fps, calls: () => r.info.render.calls, tris: () => r.info.render.triangles, drags: () => drags,
      keepers: keepers.length, cam: () => ({ ...o, x: cam.position.x, y: cam.position.y, z: cam.position.z }),
      /** where each keeper is on screen (px), for a check */
      onScreen: () => keepers.map(k => { const v = new THREE.Vector3(); k.group.getWorldPosition(v); v.y += 1; v.project(cam); return { x: (v.x + 1) / 2 * el.clientWidth, y: (1 - v.y) / 2 * el.clientHeight, inView: Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z < 1 } }),
    }
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('wheel', onWheel); window.removeEventListener('resize', onResize)
      delete w.__magiTable3d
      scene.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mm = m.material; (Array.isArray(mm) ? mm : [mm]).forEach(q => q.dispose()) } })
      r.dispose(); r.domElement.remove()
    }
  }, [host])
  return (
    <>
      {/* under the flag only: the wood board goes see-through so the 3D table reads behind the 2D UI */}
      <style>{'.magii-table{background:rgba(10,6,3,0.18)!important}'}</style>
      <div ref={setHost} data-magi-table3d className="fixed inset-0" style={{ zIndex: -5 }} aria-hidden />
    </>
  )
}
