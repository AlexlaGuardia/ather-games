'use client'
// BETA M413 s1: THE 3D TABLE (desktop) GRAYBOX, behind ?table3d=1 (default off), >= 1024 px only. A three.js scene BEHIND the
// 2D match UI: the in-Ather card table (the Nyx kit's 'card-table' piece, the one the Kindled Mug places, M345/M359), four keeper
// figures (buildKeeper, the game's keeper body). M413 FIX (Alex 12-06): FIRST PERSON from your seat: the three others SIT round
// the table, the camera is your eyes (a drag / right-drag on open space looks round, clamped, and springs back to the play view),
// and each opponent's 2D panel is pinned on the table in front of their seat. No new art, no words. The 2D UI stays on top as is; the
// wood board goes see-through under the flag so the table reads behind it (the layout call is Alex's).
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { fillerGeometry } from '../shimmer/open/ather/scenery-filler'
import { buildKeeper, poseKeeper, type KeeperBody } from '../shimmer/open/shared/keeper-figure'
import { mergeKeeper } from '../shimmer/open/shared/keeper-merge'
import { seatSpot, SEATS, TABLE_TOP_Y, TABLE_SCALE, TABLE_HALF, SIT_LIFT, seatedRest, TABLE_LOOKS, VIEW, eyeSpot, lookDrag, lookSpring, lookAngles, type Look3 } from './lib/table3d'

/** a pointer-down on anything the 2D UI answers is the UI's, never a drag */
const UI_HIT = 'button,a,input,select,textarea,label,[role="button"],[data-closes],.cursor-pointer'
/** M413 FIX: each opponent's 2D panel (name, hand, discard) is pinned on the table in front of that seat: this far in from the centre */
const PANEL_R = TABLE_HALF * 0.72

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
    const cam = new THREE.PerspectiveCamera(VIEW.fov, el.clientWidth / el.clientHeight, 0.05, 40)
    cam.rotation.order = 'YXZ'
    const std = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), std(0x5a3e26)); floor.rotation.x = -Math.PI / 2; scene.add(floor)
    const kit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    // M413 FIX: the Mug's kit table, scaled to the keepers (seated, they would otherwise sit with their chins on it)
    const table = new THREE.Mesh(fillerGeometry('card-table'), kit); table.scale.setScalar(TABLE_SCALE); scene.add(table)
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: 0xffcf7a })); lantern.position.set(0, 2.75, -0.2); scene.add(lantern)
    const lamp = new THREE.PointLight(0xffc271, 6, 8, 1.6); lamp.position.set(0, 2.5, 0); scene.add(lamp)
    scene.add(new THREE.HemisphereLight(0xffe2b8, 0x2a1a10, 0.8))
    // the keepers SIT at seats 1-3 (left, across, right); seat 0 is you: the camera is your eyes, your own body is not drawn
    const keepers: KeeperBody[] = []
    for (let i = 1; i < SEATS; i++) {
      const s = seatSpot(i), k = mergeKeeper(buildKeeper(TABLE_LOOKS[i]))   // M413 s2a: ~70 meshes -> ~14 draws a keeper, same look (keeper-merge.ts)
      k.group.position.set(s.x, SIT_LIFT, s.z); k.group.rotation.y = s.yaw; k.group.userData.seat = i
      for (const name of ['hand-l', 'hand-r', 'foot-l', 'foot-r']) {
        const m = k.group.getObjectByName(name); const r = m && seatedRest(name, m.position.x)
        if (m && r) { m.position.set(r.x, r.y, r.z); m.userData.rest = m.position.clone() }   // poseKeeper bobs round these
      }
      scene.add(k.group); keepers.push(k)
    }
    // the seated camera: your eyes on seat 0; a drag on open space looks round, it springs back to the play view
    const eye = eyeSpot(); cam.position.set(eye.x, eye.y, eye.z)
    let look: Look3 = { yaw: 0, pitch: 0 }, lastDrag = -1e9
    const place = () => { const a = lookAngles(look); cam.rotation.set(a.pitch, a.yaw, 0) }
    place()
    let drag: { x: number; y: number; id: number } | null = null, drags = 0
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) return
      const t = e.target as Element | null
      if (t && t !== r.domElement && t.closest?.(UI_HIT)) return
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      look = lookDrag(look, e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; drags++; lastDrag = performance.now(); place()
    }
    const onUp = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) { drag = null; lastDrag = performance.now() } }
    const onMenu = (e: MouseEvent) => { const t = e.target as Element | null; if (!t?.closest?.(UI_HIT)) e.preventDefault() }   // right-drag looks round
    window.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp)
    window.addEventListener('contextmenu', onMenu)
    // pin each opponent's 2D panel on the table in front of their seat (the play view; it holds still while you look round)
    const playCam = cam.clone(); playCam.rotation.set(VIEW.playPitch, 0, 0); playCam.updateMatrixWorld()
    /** seat i's face (head) on screen in the play view, px from the canvas corner */
    const faceRect = (seat: number) => {
      const head = keepers.find(k => k.group.userData.seat === seat)?.group.getObjectByName('head'); if (!head) return null
      const b = new THREE.Box3().setFromObject(head), v = new THREE.Vector3(), W = el.clientWidth, H = el.clientHeight
      let l = Infinity, t = Infinity, rr = -Infinity, bb = -Infinity
      for (let c = 0; c < 8; c++) {
        v.set(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z).project(playCam)
        const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H
        l = Math.min(l, x); rr = Math.max(rr, x); t = Math.min(t, y); bb = Math.max(bb, y)
      }
      return { l, t, r: rr, b: bb }
    }
    const pinPanels = () => {
      const row = document.querySelector('[data-magi-opps]') as HTMLElement | null, box = row?.parentElement
      if (!row || !box) return
      const hr = el.getBoundingClientRect(), br = box.getBoundingClientRect()
      for (let k = 1; k < SEATS; k++) {
        const s = seatSpot(k), d = Math.hypot(s.x, s.z), pr = k === 2 ? TABLE_HALF : PANEL_R   // across: on the far edge, in their hands
        const v = new THREE.Vector3(s.x / d * pr, TABLE_TOP_Y, s.z / d * pr).project(playCam)
        box.style.setProperty(`--t3-o${k}x`, `${Math.round(hr.left + (v.x + 1) / 2 * hr.width - br.left)}px`)
        box.style.setProperty(`--t3-o${k}y`, `${Math.round(hr.top + (1 - v.y) / 2 * hr.height - br.top)}px`)
      }
      // the draw pile: on the table between the across player's panel and your choice slot, never over either (scaled down to fit)
      const pile = box.querySelector('[data-magi-pile]') as HTMLElement | null, across = row.children[1] as HTMLElement | undefined
      const slot = box.querySelector('[data-testid="m376-pending-slot"]') as HTMLElement | null
      // M413 s3: the across player's face stays clear: their name plate (beside it) + face-down hand ride up over the head, the
      // discard stays on the table edge in front of them, a little onto the felt (under the chin). Lift = how far the hand runs into the face, kept on the board.
      const face = faceRect(2)
      if (across && face) {
        const name = across.children[0] as HTMLElement | undefined, hand = across.children[1] as HTMLElement | undefined
        const was = parseFloat(box.style.getPropertyValue('--t3-alift')) || 0
        if (name && hand) {
          const handB = hand.getBoundingClientRect().bottom + was, nameT = Math.min(name.getBoundingClientRect().top, hand.getBoundingClientRect().top) + was
          const clipT = ((across.closest('.magii-table') as HTMLElement | null) ?? box).getBoundingClientRect().top   // the board clips its top
          const room = Math.max(0, nameT - Math.max(hr.top, clipT) - 4), lift = Math.min(room, Math.ceil(Math.max(0, handB - (hr.top + face.t) + 4) / 8) * 8)   // 8 px steps: the head bobs, the panel holds still
          box.style.setProperty('--t3-alift', `${Math.round(lift)}px`)
        }
      }
      if (pile && across && slot) {
        const top = across.getBoundingClientRect().bottom + 3 - br.top, bot = slot.getBoundingClientRect().top - 4 - br.top
        const h = pile.offsetHeight || 1, k = Math.max(0.5, Math.min(1, (bot - top) / h))
        box.style.setProperty('--t3-py', `${Math.round((top + bot) / 2)}px`); box.style.setProperty('--t3-ps', String(k.toFixed(3)))
        box.style.setProperty('--t3-px', `${Math.round(hr.left + hr.width / 2 - br.left)}px`)
      }
    }
    let raf = 0, frames = 0, last = performance.now(), fps = 0
    const t0 = performance.now(); let lastT = t0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.1, (now - lastT) / 1000); lastT = now
      if (!drag && (look.yaw || look.pitch)) { look = lookSpring(look, (now - lastDrag) / 1000, dt); place() }
      keepers.forEach((k, i) => poseKeeper(k, t + i * 1.7, 0))
      r.render(scene, cam)
      frames++; const n = performance.now(); if (n - last >= 1000) { fps = frames * 1000 / (n - last); frames = 0; last = n }
    }
    tick()
    const onResize = () => {
      r.setSize(el.clientWidth, el.clientHeight); cam.aspect = playCam.aspect = el.clientWidth / el.clientHeight
      cam.updateProjectionMatrix(); playCam.updateProjectionMatrix(); pinPanels()
    }
    pinPanels()
    const pinT = window.setInterval(pinPanels, 500)   // the 2D board settles / scrolls after mount
    window.addEventListener('resize', onResize)
    const w = window as unknown as { __magiTable3d?: unknown }
    w.__magiTable3d = {
      fps: () => fps, calls: () => r.info.render.calls, tris: () => r.info.render.triangles, drags: () => drags,
      keepers: keepers.length, seats: keepers.map(k => k.group.userData.seat as number),
      /** M413 s3: each seat's face on screen (play view, px from the viewport corner) */
      faces: () => [1, 2, 3].map(i => { const f = faceRect(i), hr = el.getBoundingClientRect(); return f && { seat: i, l: f.l + hr.left, t: f.t + hr.top, r: f.r + hr.left, b: f.b + hr.top } }),
      cam: () => { const f = new THREE.Vector3(); cam.getWorldDirection(f); return { ...look, x: cam.position.x, y: cam.position.y, z: cam.position.z, fx: f.x, fy: f.y, fz: f.z } },
      /** seat i's stool spot + the eye spot the view should sit at */
      seat: (i: number) => seatSpot(i), eye: () => eyeSpot(), sitLift: SIT_LIFT, tableTop: TABLE_TOP_Y,
      /** each keeper's group height (seated = lifted onto the stool, its feet down on the floor) */
      pose: () => keepers.map(k => { const f = new THREE.Vector3(); k.group.getObjectByName('foot-l')?.getWorldPosition(f); return { y: k.group.position.y, footY: f.y } }),
      /** where each keeper is on screen (px), for a check */
      onScreen: () => keepers.map(k => { const v = new THREE.Vector3(); k.group.getWorldPosition(v); v.y += 1; v.project(cam); return { x: (v.x + 1) / 2 * el.clientWidth, y: (1 - v.y) / 2 * el.clientHeight, inView: Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z < 1 } }),
    }
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('contextmenu', onMenu); window.removeEventListener('resize', onResize); clearInterval(pinT)
      delete w.__magiTable3d
      scene.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mm = m.material; (Array.isArray(mm) ? mm : [mm]).forEach(q => q.dispose()) } })
      r.dispose(); r.domElement.remove()
    }
  }, [host])
  return (
    <>
      {/* under the flag only: the wood board goes see-through so the 3D table reads behind the 2D UI, its rune layers hide, and
          (M413 FIX) each opponent's panel sits on the table in front of their seat (vars set by pinPanels) */}
      <style>{`.magii-table{background:transparent!important;border-color:transparent!important;box-shadow:none!important;min-height:calc(100dvh - 5rem)!important}
.magii-table-circuits,.magii-table-nodes,.magii-table-rune,.magii-table-edge{display:none!important}
[data-magi-opps]{height:0;overflow:visible}
[data-magi-opps]>*{position:absolute;transform:translate(-50%,-50%);z-index:1;pointer-events:none}
[data-magi-opps]>:nth-child(2){transform:translate(-50%,calc(-100% + 12px))}
[data-magi-opps]>:nth-child(2)>:not([data-testid="m376-seat-discard"]){transform:translateY(calc(-1 * var(--t3-alift,0px)))}
[data-magi-opps]>:nth-child(2)>:first-child{position:absolute;top:0;right:calc(100% + 8px);white-space:nowrap}
[data-magi-opps] [data-testid="m376-seat-discard"] *{pointer-events:auto}
[data-magi-opps]>:nth-child(1){left:var(--t3-o1x);top:var(--t3-o1y)}
[data-magi-opps]>:nth-child(2){left:var(--t3-o2x);top:var(--t3-o2y)}
[data-magi-opps]>:nth-child(3){left:var(--t3-o3x);top:var(--t3-o3y)}
[data-magi-pile]{position:absolute;left:var(--t3-px);top:var(--t3-py);transform:translate(-50%,-50%) scale(var(--t3-ps,1));margin:0;z-index:1}
[data-magi-pile]>div>span{position:absolute;left:100%;top:50%;transform:translateY(-50%);margin-left:6px}`}</style>
      <div ref={setHost} data-magi-table3d className="fixed inset-0" style={{ zIndex: -5 }} aria-hidden />
    </>
  )
}
