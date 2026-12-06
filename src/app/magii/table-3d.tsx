'use client'
// BETA M413 s1: THE 3D TABLE (desktop) GRAYBOX, behind ?table3d=1 (default off), >= 1024 px only. A three.js scene BEHIND the
// 2D match UI: the in-Ather card table (the Nyx kit's 'card-table' piece, the one the Kindled Mug places, M345/M359), four keeper
// figures (buildKeeper, the game's keeper body). M413 FIX (Alex 12-06): FIRST PERSON from your seat: the three others SIT round
// the table, the camera is your eyes (a drag / right-drag on open space looks round, clamped, and springs back to the play view),
// and each opponent's 2D panel is pinned on the table in front of their seat. No new art, no words. The 2D UI stays on top as is; the
// wood board goes see-through under the flag so the table reads behind it (the layout call is Alex's).
// M490 FIX (Alex 12-06 look "table realism"): a BIGGER table (lib/table3d TABLE_HALF); the draw pile lies face down in the middle and
// each seat's discards lie face up on the felt (3D meshes; the 2D pile + discard cards become see-through click targets pinned over
// them); hold TAB = the overhead view, and on your own turn the camera goes overhead by itself (pick a pile, then discard) and comes
// back to your seat after the discard. Every 2D pin follows the LIVE camera.
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { buildKeeper, poseKeeper, type KeeperBody } from '../shimmer/open/shared/keeper-figure'
import { mergeKeeper } from '../shimmer/open/shared/keeper-merge'
import { seatSpot, SEATS, TABLE_TOP_Y, TABLE_HALF, SEAT_TOP_Y, TABLE_GROW, SIT_LIFT, seatedRest, TABLE_LOOKS, VIEW, eyeSpot, lookDrag, lookSpring, lookAngles, type Look3,
  CARD3, PILE_SPOT, discardSpot, OVERHEAD, viewTarget, viewStep, ease } from './lib/table3d'
import { subscribeTable, type TableView } from './lib/table3d-store'
import { cardArt, CURSIVE_M } from './lib/card-face2'
import { ELEMENTS, type Card } from './lib/data'

/** a pointer-down on anything the 2D UI answers is the UI's, never a drag */
const UI_HIT = 'button,a,input,select,textarea,label,[role="button"],[data-closes],.cursor-pointer'
/** M413 FIX: each opponent's 2D panel (name, hand, discard) is pinned on the table in front of that seat: this far in from the centre */
const PANEL_R = TABLE_HALF * 0.72

/** M490 FIX: a card's back (the classic cards2 back: dark violet, gold hairline, the cursive M) on a canvas */
function backCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 160; c.height = 224
  const g = c.getContext('2d')!, gr = g.createRadialGradient(80, 112, 4, 80, 112, 130)
  gr.addColorStop(0, '#1a1628'); gr.addColorStop(0.7, '#0e0c18'); g.fillStyle = gr; g.fillRect(0, 0, 160, 224)
  g.strokeStyle = '#2a2540'; g.lineWidth = 6; g.strokeRect(3, 3, 154, 218)
  g.strokeStyle = 'rgba(212,168,67,0.35)'; g.lineWidth = 2; g.strokeRect(10, 10, 140, 204)
  // the 2D back's svg: viewBox (x0 y0 w h) + scale(1,-1) on the path; mapped into a 128 px wide box centred on the card
  const [x0, y0, vw, vh] = CURSIVE_M.viewBox.split(' ').map(Number), k = 128 / vw
  g.save(); g.translate(16 - x0 * k, 112 - vh * k / 2 - y0 * k); g.scale(k, -k)
  g.fillStyle = '#d4a843'; g.fill(new Path2D(CURSIVE_M.d)); g.restore()
  return c
}
/** M490 FIX: a card's face for the table: its art (the 2D face's), the element's rim + a gold hairline; drawn once per card */
function faceCanvas(card: Card, onLoad: () => void): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 160; c.height = 224
  const g = c.getContext('2d')!, col = ELEMENTS[card.element]?.color ?? '#888888'
  const frame = () => {
    g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(4, 4, 152, 216)
    g.strokeStyle = 'rgba(212,168,67,0.6)'; g.lineWidth = 2; g.strokeRect(12, 12, 136, 200)
  }
  const gr = g.createRadialGradient(80, 95, 4, 80, 95, 120); gr.addColorStop(0, col + '88'); gr.addColorStop(0.5, col + '28'); gr.addColorStop(1, '#07060c')
  g.fillStyle = gr; g.fillRect(0, 0, 160, 224); frame()
  const src = cardArt(card.spirit, card.element)
  if (src) { const im = new Image(); im.onload = () => { g.drawImage(im, 0, 0, 160, 224); frame(); onLoad() }; im.src = src }
  return c
}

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
    // M490 FIX: a BIG table in the Mug kit's colours (wood rim, green felt, legs) + four stools the kit's distance out from its edge
    void kit
    const wood = std(0x7a5a36), felt = new THREE.MeshStandardMaterial({ color: 0x2f5a3c, roughness: 0.95 }), legM = std(0x6b4e2e), stoolM = std(0xa5834f)
    const top = new THREE.Mesh(new THREE.BoxGeometry(TABLE_HALF * 2 + 0.12, 0.08, TABLE_HALF * 2 + 0.12), wood); top.position.y = TABLE_TOP_Y - 0.045; scene.add(top)
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(TABLE_HALF * 2 - 0.1, 0.012, TABLE_HALF * 2 - 0.1), felt); cloth.position.y = TABLE_TOP_Y - 0.006; scene.add(cloth)
    top.userData.t3 = 'table'
    for (const [lx, lz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, TABLE_TOP_Y - 0.08, 0.13), legM); leg.position.set(lx * (TABLE_HALF - 0.18), (TABLE_TOP_Y - 0.08) / 2, lz * (TABLE_HALF - 0.18)); scene.add(leg)
    }
    for (let i = 0; i < SEATS; i++) {
      const s = seatSpot(i), st = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, SEAT_TOP_Y, 14), stoolM); st.position.set(s.x, SEAT_TOP_Y / 2, s.z); scene.add(st)
    }
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: 0xffcf7a })); lantern.position.set(0, 2.9, -0.2); scene.add(lantern)
    const lamp = new THREE.PointLight(0xffc271, 7, 11, 1.4); lamp.position.set(0, 2.6, 0); scene.add(lamp)
    // ── M490 FIX: the cards ON the table. The draw pile (face down, middle) and four discard piles (face up, in front of each seat);
    // a pile is one box: card-edge cream sides, its top face the back / the top card's face; a takeable discard glows gold under it.
    const backTex = new THREE.CanvasTexture(backCanvas()); backTex.colorSpace = THREE.SRGBColorSpace; backTex.anisotropy = 4
    const edgeM = new THREE.MeshStandardMaterial({ color: 0xd9cfb8, roughness: 0.9 })
    const pileBox = (topMat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(CARD3.w, 1, CARD3.h), [edgeM, edgeM, topMat, edgeM, edgeM, edgeM]); m.visible = false; scene.add(m); return m
    }
    const setStack = (m: THREE.Mesh, n: number, x: number, z: number, yaw: number) => {
      m.visible = n > 0; const h = Math.max(1, n) * CARD3.t; m.scale.y = h; m.position.set(x, TABLE_TOP_Y + h / 2, z); m.rotation.y = yaw
    }
    const drawPile = pileBox(new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.8 })); drawPile.userData.t3 = 'pile'
    const faceTex = new Map<string, THREE.CanvasTexture>()
    const texOf = (card: Card) => {
      let t = faceTex.get(card.id)
      if (!t) { const tt = new THREE.CanvasTexture(faceCanvas(card, () => { tt.needsUpdate = true })); tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 4; faceTex.set(card.id, tt); t = tt }
      return t
    }
    const discards = [0, 1, 2, 3].map(k => { const m = pileBox(new THREE.MeshStandardMaterial({ roughness: 0.75 })); m.userData.t3 = `discard${k}`; return m })
    const glowM = new THREE.MeshBasicMaterial({ color: 0xd4a843, transparent: true, opacity: 0.5, depthWrite: false })
    const glows = [0, 1, 2, 3].map(k => {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(CARD3.w + 0.06, CARD3.h + 0.06), glowM); g.rotation.x = -Math.PI / 2
      const d = discardSpot(k); g.position.set(d.x, TABLE_TOP_Y + 0.0015, d.z); g.visible = false; scene.add(g); return g
    })
    let tv: TableView | null = null
    const drawCards = () => {
      if (!tv) return
      setStack(drawPile, tv.deck, PILE_SPOT.x, PILE_SPOT.z, 0.04)
      for (let k = 0; k < 4; k++) {
        const pile = tv.discards[k], d = discardSpot(k), m = discards[k], topCard = pile[pile.length - 1]
        setStack(m, pile.length, d.x, d.z, (k - 1.5) * 0.05)
        if (topCard) { const mat = (m.material as THREE.MeshStandardMaterial[])[2]; const t = texOf(topCard); if (mat.map !== t) { mat.map = t; mat.needsUpdate = true } }
        glows[k].visible = !!tv.takeable[k] && pile.length > 0
      }
    }
    const unsub = subscribeTable(v => { tv = v; drawCards() })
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
    // M490 FIX: the camera blends between your seat (ov 0) and the overhead view (ov 1); a look drag turns either (half as far overhead)
    const seatQ = new THREE.Quaternion(), overQ = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ')
    const seatP = new THREE.Vector3(eye.x, eye.y, eye.z), overP = new THREE.Vector3(0, OVERHEAD.y, OVERHEAD.z)
    const overPitch = -Math.atan2(OVERHEAD.y - TABLE_TOP_Y, OVERHEAD.z - OVERHEAD.lookZ)
    let ov = 0, tabHeld = false
    const place = () => {
      const a = lookAngles(look); eul.set(a.pitch, a.yaw, 0); seatQ.setFromEuler(eul)
      eul.set(Math.max(-1.55, overPitch + look.pitch * 0.5), look.yaw * 0.5, 0); overQ.setFromEuler(eul)
      const e = ease(ov); cam.position.lerpVectors(seatP, overP, e); cam.quaternion.slerpQuaternions(seatQ, overQ, e); cam.updateMatrixWorld()
    }
    place()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const t = e.target as Element | null; if (t?.closest?.('input,textarea,select,[contenteditable="true"]')) return
      e.preventDefault(); tabHeld = e.type === 'keydown'
    }
    const onBlur = () => { tabHeld = false }
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey); window.addEventListener('blur', onBlur)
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
    const playCam = cam   // M490 FIX: every pin follows the LIVE camera (your seat, overhead, or between)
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
          const room = Math.max(0, nameT - Math.max(hr.top, clipT) - 4), lift = ov > 0 ? 0 : Math.min(room, Math.ceil(Math.max(0, handB - (hr.top + face.t) + 4) / 8) * 8)   // 8 px steps: the head bobs, the panel holds still; M490 FIX: overhead you see the top of the head, no lift
          box.style.setProperty('--t3-alift', `${Math.round(lift)}px`)
        }
      }
      void slot
      // M490 FIX: the 2D draw pile + each opponent's discard are see-through click targets pinned over their 3D piles
      const scr = (x: number, z: number) => { const v = new THREE.Vector3(x, TABLE_TOP_Y, z).project(playCam); return { x: hr.left + (v.x + 1) / 2 * hr.width, y: hr.top + (1 - v.y) / 2 * hr.height } }
      if (pile) {
        const q = scr(PILE_SPOT.x, PILE_SPOT.z)
        box.style.setProperty('--t3-py', `${Math.round(q.y - br.top)}px`); box.style.setProperty('--t3-ps', '1')
        box.style.setProperty('--t3-px', `${Math.round(q.x - br.left)}px`)
      }
      for (let k = 1; k < SEATS; k++) {
        const panel = row.children[k - 1] as HTMLElement | undefined, disc = panel?.querySelector('[data-testid="m376-seat-discard"]') as HTMLElement | null
        if (!panel || !disc) continue
        const q = scr(discardSpot(k).x, discardSpot(k).z), pr = panel.getBoundingClientRect()
        disc.style.left = `${Math.round(q.x - pr.left)}px`; disc.style.top = `${Math.round(q.y - pr.top)}px`
      }
    }
    let raf = 0, frames = 0, last = performance.now(), fps = 0
    const t0 = performance.now(); let lastT = t0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const now = performance.now(), t = (now - t0) / 1000, wall = (now - lastT) / 1000, dt = Math.min(0.1, wall); lastT = now
      let moved = false
      if (!drag && (look.yaw || look.pitch)) { look = lookSpring(look, (now - lastDrag) / 1000, dt); moved = true }
      const want = viewTarget(!!tv?.myTurn, tabHeld)
      if (ov !== want) { ov = viewStep(ov, want, wall); moved = true }   // wall time: the move ends on time however slow the frames
      if (moved || drag) { place(); pinPanels() }
      lantern.visible = ov < 0.5   // it hangs over the middle: overhead it would hide the pile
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
      /** M490 FIX: the view blend (0 your seat, 1 overhead), what it heads for, TAB held, your turn */
      view: () => ({ ov, want: viewTarget(!!tv?.myTurn, tabHeld), tab: tabHeld, myTurn: !!tv?.myTurn }),
      tableHalf: TABLE_HALF, tableGrow: TABLE_GROW,
      /** M490 FIX: the 3D piles: shown, cards in it, its top on screen (px), and (discards) whether its face carries a texture */
      cards: () => {
        const at = (m: THREE.Mesh) => { const v = m.position.clone(); v.y = TABLE_TOP_Y + m.scale.y; v.project(cam); const hr = el.getBoundingClientRect(); return { x: hr.left + (v.x + 1) / 2 * hr.width, y: hr.top + (1 - v.y) / 2 * hr.height } }
        return {
          pile: { mesh: drawPile.isMesh, visible: drawPile.visible, n: Math.round(drawPile.scale.y / CARD3.t), parent: drawPile.parent === scene, ...at(drawPile) },
          discards: discards.map((m, k) => ({ k, mesh: m.isMesh, visible: m.visible, n: Math.round(m.scale.y / CARD3.t), faceUp: !!(m.material as THREE.MeshStandardMaterial[])[2].map, glow: glows[k].visible, ...at(m) })),
        }
      },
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
      cancelAnimationFrame(raf); unsub()
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur)
      backTex.dispose(); faceTex.forEach(x => x.dispose())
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
[data-magi-pile]>div>span{position:absolute;left:100%;top:50%;transform:translateY(-50%);margin-left:6px}
[data-magi-opps] [data-testid="m376-seat-discard"]{position:absolute;transform:translate(-50%,-50%);margin:0}
[data-magi-opps] [data-testid="m376-seat-discard"]>span{display:none}
[data-magi-opps] [data-testid="m376-seat-discard"] *,[data-magi-pile] button *{visibility:hidden}
[data-magi-pile] button span{visibility:visible;text-shadow:0 1px 3px #000;font-size:12px;position:absolute;left:0;right:0;top:auto;bottom:calc(50% + 16px)}
[data-testid="magii-my-discard"]>*{visibility:hidden}`}</style>
      <div ref={setHost} data-magi-table3d className="fixed inset-0" style={{ zIndex: -5 }} aria-hidden />
    </>
  )
}
