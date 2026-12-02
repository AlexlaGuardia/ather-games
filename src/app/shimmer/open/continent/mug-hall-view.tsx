'use client'
// ── BETA M359: THE KINDLED MUG, OPEN (behind ?mugroom=1, default off). The Mug's door (`front:kindled-mug`) opens into a graybox
// tavern hall instead of the "closed for now" panel: the Nyx kit's card tables (scenery-filler 'card-table', scaled for the hall)
// and its register as the bar, a hearth, the door you came in by. First person: W/S walk, A/D step aside, arrows or a mouse drag
// turn. E at a table opens the existing queue panel (mug-room.tsx MugTable) and PLAY goes to the Lantern Well; Leave there brings
// you back to the hall. E at the door (or Esc) walks you back out into the world, where you stood. One table is the player's own
// (violet lantern + floor ring): a marker only. Layout + reach: mug-hall.ts. No new player text: the prompts show the panel's
// 'Card table' (lark 12-02a) and the door's own name.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { MugTable } from './mug-room'
import { useInterior } from '../shared/interior-mode'
import { MUG_LABELS as L } from './mug-queue'
import { FRONT_SHOPS } from '../business/doors'
import { fillerGeometry } from '../ather/scenery-filler'
import { HALL, MUG_TABLES, RESERVED_TABLE, TABLE_SCALE, BAR, DOOR, ENTRY, hallReach, hallMove, type HallReach } from './mug-hall'

const MUG_NAME = FRONT_SHOPS['kindled-mug'].name
const WALK = 2.6, TURN = 1.9
const reachKey = (r: HallReach) => (r ? (r.kind === 'door' ? 'door' : `table:${r.i}`) : '')

export function MugHall({ onClose }: { onClose: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const [table, setTable] = useState<number | null>(null)
  const [reach, setReach] = useState<HallReach>(null)
  const tableRef = useRef(table); tableRef.current = table
  const reachRef = useRef(reach); reachRef.current = reach
  const close = useRef(onClose); close.current = onClose
  useInterior('mug-hall')   // M359 perf: the world under the hall sleeps (no sim, no draw) until you walk back out

  useEffect(() => {
    const el = host.current; if (!el) return
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })   // graybox: lets a check read the canvas
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); r.setSize(el.clientWidth, el.clientHeight)
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.domElement.dataset.testid = 'mug-hall-canvas'
    el.appendChild(r.domElement)
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x120c08); scene.fog = new THREE.Fog(0x120c08, 9, 20)
    const cam = new THREE.PerspectiveCamera(66, el.clientWidth / el.clientHeight, 0.05, 40); cam.rotation.order = 'YXZ'
    const me: { x: number; z: number; yaw: number; pitch: number } = { x: ENTRY.x, z: ENTRY.z, yaw: ENTRY.yaw, pitch: -0.12 }
    const W = HALL.w / 2, D = HALL.d / 2
    const std = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra })
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); return o }
    // the room: plank floor, plaster walls (inside faces), a dark beamed ceiling
    const floor = add(new THREE.PlaneGeometry(HALL.w, HALL.d), std(0x5a3e26), 0, 0, 0); floor.rotation.x = -Math.PI / 2
    for (let k = -6; k <= 6; k += 1) add(new THREE.BoxGeometry(0.02, 0.005, HALL.d), std(0x3e2a19), k, 0.003, 0)   // plank seams
    add(new THREE.BoxGeometry(HALL.w, HALL.h, HALL.d), std(0x8a7358, { side: THREE.BackSide }), 0, HALL.h / 2, 0)
    for (let z = -D + 1; z < D; z += 2) add(new THREE.BoxGeometry(HALL.w, 0.22, 0.26), std(0x3a2616), 0, HALL.h - 0.11, z)   // ceiling beams
    for (const [x, z] of [[-W + 0.15, -D + 0.15], [W - 0.15, -D + 0.15], [-W + 0.15, D - 0.15], [W - 0.15, D - 0.15]]) add(new THREE.BoxGeometry(0.3, HALL.h, 0.3), std(0x3a2616), x, HALL.h / 2, z)
    // the door you came in by: a frame and a warm gap of outside light
    add(new THREE.BoxGeometry(1.6, 2.4, 0.12), std(0x3a2616), DOOR.x, 1.2, D - 0.04)
    add(new THREE.BoxGeometry(1.2, 2.1, 0.02), new THREE.MeshBasicMaterial({ color: 0xffd89a }), DOOR.x, 1.05, D - 0.11)
    // the bar: the Nyx kit's register piece, four side by side, a back shelf of bottles
    const kit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    for (let k = 0; k < 4; k++) { const o = add(fillerGeometry('register'), kit, BAR.x - BAR.w / 2 + 0.75 + k * 1.5, 0, BAR.z); o.scale.set(1.15, 1.1, 1.3) }
    add(new THREE.BoxGeometry(BAR.w + 1, 0.06, 0.4), std(0x6b4e2e), 0, 1.6, -D + 0.25); add(new THREE.BoxGeometry(BAR.w + 1, 0.06, 0.4), std(0x6b4e2e), 0, 2.2, -D + 0.25)
    const glass = [0x6aa36f, 0x9c5a3c, 0xc9a24a, 0x5a6fa8]
    for (let k = 0; k < 18; k++) add(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), std(glass[k % 4], { roughness: 0.3 }), -3.4 + k * 0.4, k % 2 ? 1.78 : 2.38, -D + 0.25)
    // the hearth on the west wall: stone, a glowing bed of embers
    add(new THREE.BoxGeometry(0.7, 1.6, 2.2), std(0x6c6660), -W + 0.35, 0.8, 0.6)
    add(new THREE.BoxGeometry(0.1, 0.55, 1.2), new THREE.MeshBasicMaterial({ color: 0xff8a3a }), -W + 0.72, 0.35, 0.6)
    const fire = new THREE.PointLight(0xff9a4a, 7, 9, 1.6); fire.position.set(-W + 1.3, 0.8, 0.6); scene.add(fire)
    // the card tables (the kit's piece), lanterns over each; the player's own gets a violet lantern + a ring on the floor
    const lamps: THREE.PointLight[] = []
    MUG_TABLES.forEach((t, i) => {
      const o = add(fillerGeometry('card-table'), kit, t.x, 0, t.z, 0.0); o.scale.setScalar(TABLE_SCALE); o.userData.mugTable = i
      const mine = i === RESERVED_TABLE
      add(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: mine ? 0xb48cff : 0xffcf7a }), t.x, 2.35, t.z)
      add(new THREE.CylinderGeometry(0.01, 0.01, HALL.h - 2.5, 4), std(0x222222), t.x, (HALL.h + 2.5) / 2, t.z)
      const lp = new THREE.PointLight(mine ? 0xa57cff : 0xffc271, mine ? 5 : 4, 6, 1.6); lp.position.set(t.x, 2.1, t.z); scene.add(lp); lamps.push(lp)
      if (mine) { const ring = add(new THREE.TorusGeometry(1.9, 0.03, 6, 64), new THREE.MeshBasicMaterial({ color: 0xb48cff }), t.x, 0.02, t.z); ring.rotation.x = Math.PI / 2 }
    })
    scene.add(new THREE.HemisphereLight(0xffe2b8, 0x2a1a10, 0.55))
    const barLight = new THREE.PointLight(0xffc98a, 4, 8, 1.5); barLight.position.set(0, 2.6, BAR.z + 0.8); scene.add(barLight)

    const keys = new Set<string>()
    let drag: { x: number; y: number } | null = null
    const down = (e: KeyboardEvent) => {
      if (tableRef.current !== null) return   // the queue panel / the room has the keys
      if (e.code === 'Escape') { close.current(); return }
      if (e.code === 'KeyE') {
        const rc = reachRef.current
        if (rc?.kind === 'table') { keys.clear(); setTable(rc.i) } else if (rc?.kind === 'door') close.current()
        return
      }
      keys.add(e.code)
    }
    const up = (e: KeyboardEvent) => keys.delete(e.code)
    const pd = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY } }
    const pm = (e: PointerEvent) => { if (!drag || tableRef.current !== null) return; me.yaw -= (e.clientX - drag.x) * 0.005; me.pitch = Math.max(-0.9, Math.min(0.6, me.pitch - (e.clientY - drag.y) * 0.004)); drag = { x: e.clientX, y: e.clientY } }
    const pu = () => { drag = null }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    r.domElement.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu)

    let raf = 0, frames = 0, last = performance.now(), fps = 0, prev = performance.now(), shownReach = ''
    const t0 = performance.now()
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const n = performance.now(), dt = Math.min(0.1, (n - prev) / 1000); prev = n
      if (tableRef.current !== null) return   // seated: the hall holds still and does not draw under the panel / the room
      const k = (c: string) => keys.has(c)
      if (k('ArrowLeft')) me.yaw += TURN * dt
      if (k('ArrowRight')) me.yaw -= TURN * dt
      const fwd = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0), side = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0)
      if (fwd || side) {
        const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), sx = Math.cos(me.yaw), sz = -Math.sin(me.yaw), s = WALK * dt / Math.hypot(fwd, side)
        const p = hallMove(me.x, me.z, me.x + (fx * fwd + sx * side) * s, me.z + (fz * fwd + sz * side) * s); me.x = p.x; me.z = p.z
      }
      const rc = hallReach(me.x, me.z), rk = reachKey(rc)
      if (rk !== shownReach) { shownReach = rk; setReach(rc) }
      cam.position.set(me.x, HALL.eye, me.z); cam.rotation.set(me.pitch, me.yaw, 0)
      const fl = 0.85 + 0.15 * Math.sin((n - t0) / 1000 * 7.3) * Math.sin((n - t0) / 1000 * 3.1); fire.intensity = 7 * fl
      r.render(scene, cam)
      frames++; if (n - last >= 1000) { fps = frames * 1000 / (n - last); frames = 0; last = n }
    }
    tick()
    const onResize = () => { r.setSize(el.clientWidth, el.clientHeight); cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix() }
    window.addEventListener('resize', onResize)
    ;(window as unknown as { __mugHall?: unknown }).__mugHall = {
      tables: MUG_TABLES.length, reserved: RESERVED_TABLE, fps: () => fps, calls: () => r.info.render.calls, tris: () => r.info.render.triangles,
      pos: () => ({ ...me }), reach: () => reachRef.current, seated: () => tableRef.current,
      /** test hook: stand at (x, z) facing yaw (held by the walls and tables like a walk) */
      tp: (x: number, z: number, yaw = me.yaw) => { const p = hallMove(me.x, me.z, x, z); me.x = p.x; me.z = p.z; me.yaw = yaw },
      /** test hook: where table i sits */
      table: (i: number) => MUG_TABLES[i] ?? null, door: () => ({ ...DOOR }),
    }
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu)
      delete (window as unknown as { __mugHall?: unknown }).__mugHall
      scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mm = m.material; (Array.isArray(mm) ? mm : [mm]).forEach(x => x.dispose()) } })
      r.dispose(); r.domElement.remove()
    }
  }, [])

  const tip = reach?.kind === 'table' ? L.title : reach?.kind === 'door' ? MUG_NAME : null
  return (
    <div data-panel="mug-hall" className="fixed inset-0 z-[55] bg-black">
      <div ref={host} className="absolute inset-0 cursor-grab" />
      {tip && table === null && (
        <div data-testid="mug-hall-prompt" data-reach={reach?.kind === 'table' ? `table:${reach.i}` : 'door'} data-reserved={reach?.kind === 'table' && reach.i === RESERVED_TABLE ? '1' : '0'}
          className="pointer-events-none absolute bottom-[14vh] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-200/40 bg-black/60 px-3 py-1.5 text-amber-50">
          <span className="rounded border border-amber-200/60 px-1.5 font-mono text-xs">E</span>
          <span className="text-sm font-semibold tracking-wide">{tip}</span>
        </div>
      )}
      {table === null && (
        <div className="absolute right-0 top-0 p-2">
          <button type="button" data-testid="mug-hall-leave" onClick={() => close.current()}
            className="rounded border border-amber-200/40 bg-black/60 px-3 py-1 text-sm text-amber-100 hover:bg-black/80">Leave (Esc)</button>
        </div>
      )}
      {table !== null && <MugTable onClose={() => setTable(null)} />}
    </div>
  )
}
