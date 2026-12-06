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
  CARD3, PILE_SPOT, discardSpot, OVERHEAD, viewTarget, viewStep, ease, handFan, handCentre, HAND3, DRAW_S, drawOf } from './lib/table3d'
import { subscribeTable, subscribeTableSleeve, type TableView } from './lib/table3d-store'
import { sleeveOf } from './lib/store'
import { cardArt, CURSIVE_M } from './lib/card-face2'
import { ELEMENTS, type Card } from './lib/data'

/** a pointer-down on anything the 2D UI answers is the UI's, never a drag */
const UI_HIT = 'button,a,input,select,textarea,label,[role="button"],[data-closes],.cursor-pointer'
/** M413 FIX: each opponent's 2D panel (name, hand, discard) is pinned on the table in front of that seat: this far in from the centre */
const PANEL_R = TABLE_HALF * 0.72

/** M490 FIX: a card's back (the cards2 back: the radial, the border, a hairline, the cursive M) on a canvas. M490 FIX s2: in the
 *  HOST's sleeve colours (lib/store SLEEVES; classic = the old violet + gold) */
function backCanvas(sleeve: string, c: HTMLCanvasElement = document.createElement('canvas')): HTMLCanvasElement {
  const sl = sleeveOf(sleeve); c.width = 160; c.height = 224
  const g = c.getContext('2d')!, gr = g.createRadialGradient(80, 112, 4, 80, 112, 130)
  gr.addColorStop(0, sl.inner); gr.addColorStop(0.7, sl.outer); g.fillStyle = gr; g.fillRect(0, 0, 160, 224)
  g.strokeStyle = sl.edge; g.lineWidth = 6; g.strokeRect(3, 3, 154, 218)
  g.globalAlpha = 0.35; g.strokeStyle = sl.ink; g.lineWidth = 2; g.strokeRect(10, 10, 140, 204); g.globalAlpha = 1
  // the 2D back's svg: viewBox (x0 y0 w h) + scale(1,-1) on the path; mapped into a 128 px wide box centred on the card
  const [x0, y0, vw, vh] = CURSIVE_M.viewBox.split(' ').map(Number), k = 128 / vw
  g.save(); g.translate(16 - x0 * k, 112 - vh * k / 2 - y0 * k); g.scale(k, -k)
  g.fillStyle = sl.ink; g.fill(new Path2D(CURSIVE_M.d)); g.restore()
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
    let sleeve = 'classic', backUrl = ''
    const backCv = backCanvas(sleeve)
    const backTex = new THREE.CanvasTexture(backCv); backTex.colorSpace = THREE.SRGBColorSpace; backTex.anisotropy = 4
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
    const t0 = performance.now()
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
    // ── M490 FIX s2: each opponent's hand in 3D: card backs (the host's sleeve) in a fan in front of their seat (lib/table3d handFan),
    // floating up on a mana glow on their turn. One instanced mesh for all three hands. (Your own hand stays the 2D one: it floats on
    // your turn, CSS below.)
    const MAX_HAND = 14
    const handGeo = new THREE.PlaneGeometry(CARD3.w * HAND3.scale, CARD3.h * HAND3.scale)
    const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.8, side: THREE.DoubleSide })
    const hands = new THREE.InstancedMesh(handGeo, backMat, 3 * MAX_HAND); hands.count = 0; hands.frustumCulled = false; hands.userData.t3 = 'hands'; scene.add(hands)
    const manaCv = document.createElement('canvas'); manaCv.width = manaCv.height = 64
    { const g = manaCv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      gr.addColorStop(0, 'rgba(150,215,255,0.9)'); gr.addColorStop(0.45, 'rgba(120,150,255,0.35)'); gr.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }
    const manaTex = new THREE.CanvasTexture(manaCv)
    const manas = [1, 2, 3].map(() => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(HAND3.maxW + 0.35, 0.34), new THREE.MeshBasicMaterial({ map: manaTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
      m.visible = false; scene.add(m); return m
    })
    const fl = [0, 0, 0, 0]   // each seat's float (0 rest, 1 their turn), eased
    const dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ'
    const shown = [0, 0, 0, 0]   // backs drawn per seat (a card in flight is not in the fan yet)
    const placeHands = (t: number) => {
      if (!tv) return
      let idx = 0
      for (let k = 1; k < SEATS; k++) {
        const n = Math.min(MAX_HAND, Math.max(0, tv.hands[k] - (flights.some(f => f.k === k) ? 1 : 0))), bob = Math.sin(t * 2.1 + k * 1.3) * 0.012 * fl[k]
        shown[k] = n
        for (let i = 0; i < n; i++) {
          const f = handFan(k, n, i, fl[k]); dummy.position.set(f.x, f.y + bob, f.z); dummy.rotation.set(-f.tilt, f.yaw, f.roll); dummy.updateMatrix()
          hands.setMatrixAt(idx++, dummy.matrix)
        }
        const mana = manas[k - 1], c = handCentre(k, fl[k]); mana.visible = fl[k] > 0.02
        mana.position.set(c.x, c.y - 0.16 + bob, c.z); mana.rotation.set(-Math.PI / 2, 0, seatSpot(k).yaw, 'YXZ'); (mana.material as THREE.MeshBasicMaterial).opacity = 0.75 * fl[k]
      }
      hands.count = idx; hands.instanceMatrix.needsUpdate = true
    }
    // ── M490 FIX s2: a DRAWN card goes from where it lay on the table (the pile face down, or a discard face up) up into the hand. An
    // opponent's flies in 3D to their fan; yours is a DOM card (a back that flips, or the face) from the 3D spot to your 2D choice slot.
    type Draw = { seat: number; from: 'pile' | number; ms: number; at: number; done: boolean; start?: { x: number; y: number; w: number; h: number }; end?: { x: number; y: number; w: number; h: number } }
    const draws: Draw[] = []
    const flyFace = [1, 2, 3].map(() => new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }))
    const flyers = [1, 2, 3].map((_, i) => { const m = new THREE.Mesh(handGeo, backMat); m.visible = false; m.rotation.order = 'YXZ'; m.userData.t3 = `draw${i + 1}`; scene.add(m); return m })
    const flights: { k: number; from: THREE.Vector3; q0: THREE.Quaternion; t0: number; rec: Draw }[] = []
    const srcSpot = (from: 'pile' | number, v: TableView) => {
      const at = from === 'pile' ? PILE_SPOT : discardSpot(from), n = from === 'pile' ? v.deck + 1 : (v.discards[from]?.length ?? 0) + 1
      return new THREE.Vector3(at.x, TABLE_TOP_Y + n * CARD3.t + 0.002, at.z)
    }
    const qOf = (pitch: number, yaw: number, roll = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))
    const tickFlights = (now: number) => {
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i], m = flyers[f.k - 1], p = Math.min(1, (now - f.t0) / 1000 / DRAW_S), e = ease(p)
        const n = tv ? Math.max(1, tv.hands[f.k]) : 1, to = handFan(f.k, n, n - 1, fl[f.k])
        m.position.set(f.from.x + (to.x - f.from.x) * e, f.from.y + (to.y - f.from.y) * e + Math.sin(Math.PI * p) * 0.22, f.from.z + (to.z - f.from.z) * e)
        m.quaternion.slerpQuaternions(f.q0, qOf(-to.tilt, to.yaw, to.roll), e)
        if (p >= 1) { m.visible = false; f.rec.done = true; flights.splice(i, 1) }
      }
    }
    const scrRect = (c: THREE.Vector3) => {   // a card lying flat at c, on screen (px, viewport)
      const hr = el.getBoundingClientRect(), v = new THREE.Vector3()
      let l = Infinity, t = Infinity, rr = -Infinity, bb = -Infinity
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        v.set(c.x + dx * CARD3.w / 2, c.y, c.z + dz * CARD3.h / 2).project(cam)
        const x = hr.left + (v.x + 1) / 2 * hr.width, y = hr.top + (1 - v.y) / 2 * hr.height
        l = Math.min(l, x); rr = Math.max(rr, x); t = Math.min(t, y); bb = Math.max(bb, y)
      }
      return { x: l, y: t, w: rr - l, h: bb - t }
    }
    const flyMine = (rec: Draw, from: 'pile' | number, src: THREE.Vector3, tries = 0) => {
      const pend = document.querySelector('[data-testid="magii-pending-card"]') as HTMLElement | null
      if (!pend) { if (tries < 20) requestAnimationFrame(() => flyMine(rec, from, src, tries + 1)); else rec.done = true; return }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { rec.done = true; return }
      pend.getAnimations({ subtree: true }).forEach(x => { try { x.finish() } catch { /* infinite */ } })   // its own enter pop would move the target; it is hidden under the flight anyway
      const tr = pend.getBoundingClientRect(), sr = scrRect(src)
      rec.start = sr; rec.end = { x: tr.left, y: tr.top, w: tr.width, h: tr.height }
      const fly = document.createElement('div'); fly.dataset.m490DrawFlyer = from === 'pile' ? 'pile' : `discard${from}`
      fly.style.cssText = `position:fixed;left:${tr.left}px;top:${tr.top}px;width:${tr.width}px;height:${tr.height}px;z-index:45;pointer-events:none;transform-style:preserve-3d;transform-origin:50% 50%`
      const back = document.createElement('div'), face = pend.cloneNode(true) as HTMLElement
      back.style.cssText = `position:absolute;inset:0;border-radius:6px;background:url(${backUrl}) center/100% 100%;backface-visibility:hidden;box-shadow:0 6px 14px rgba(0,0,0,.55)`
      face.removeAttribute('data-testid'); face.querySelectorAll('[data-testid]').forEach(x => x.removeAttribute('data-testid'))
      face.style.cssText = 'position:absolute;inset:0;margin:0;transform:rotateY(180deg);backface-visibility:hidden'
      fly.append(back, face); document.body.appendChild(fly)
      const dx = sr.x + sr.w / 2 - (tr.left + tr.width / 2), dy = sr.y + sr.h / 2 - (tr.top + tr.height / 2)
      const sx = Math.max(0.15, sr.w / tr.width), sy = Math.max(0.15, sr.h / tr.height)
      const up = from === 'pile' ? 0 : 180   // the pile lies face down (flip on the way up); a discard already face up
      const ms = Math.round(DRAW_S * 1000) + 150
      const a = fly.animate([
        { transform: `perspective(900px) translate(${dx}px,${dy}px) scale(${sx},${sy}) rotateY(${up}deg)` },
        { transform: `perspective(900px) translate(${dx * 0.45}px,${dy * 0.45 - 50}px) scale(${(sx + 1.15) / 2},${(sy + 1.15) / 2}) rotateY(${(up + 180) / 2}deg)`, offset: 0.55 },
        { transform: 'perspective(900px) translate(0,0) scale(1,1) rotateY(180deg)' },
      ], { duration: ms, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' })
      const hide = pend.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms, fill: 'none' })
      rec.ms = ms
      const end = () => { fly.remove(); hide.cancel(); rec.done = true }
      a.finished.then(end, end); window.setTimeout(end, ms + 4000)   // a backstop: never a card left in the air
    }
    let tvPrev: TableView | null = null
    const onDraw = (v: TableView) => {
      const d = drawOf(tvPrev, v); tvPrev = v
      if (!d) return
      const rec: Draw = { seat: d.seat, from: d.from, ms: 0, at: performance.now(), done: false }
      draws.push(rec); if (draws.length > 30) draws.shift()
      const src = srcSpot(d.from, v)
      if (d.seat === 0) { flyMine(rec, d.from, src); return }
      const m = flyers[d.seat - 1]
      if (d.from === 'pile') m.material = backMat
      else { const top = lastDiscards[d.from]; const fm = flyFace[d.seat - 1]; if (top) { fm.map = texOf(top); fm.needsUpdate = true } m.material = fm }
      m.position.copy(src); m.visible = true
      const q0 = qOf(-Math.PI / 2, 0, 0)   // flat on the table: the pile's back up, or a discard's face up (both sides drawn)
      for (let i = flights.length - 1; i >= 0; i--) if (flights[i].k === d.seat) { flights[i].rec.done = true; flights.splice(i, 1) }
      flights.push({ k: d.seat, from: src, q0, t0: performance.now(), rec: (rec.ms = Math.round(DRAW_S * 1000), rec) })
    }
    let lastDiscards: (Card | undefined)[] = [undefined, undefined, undefined, undefined]
    const unsub = subscribeTable(v => {
      onDraw(v); tv = v; drawCards(); placeHands((performance.now() - t0) / 1000)
      lastDiscards = v.discards.map(p => p[p.length - 1])
      el.dataset.myturn = v.myTurn ? '1' : '0'
    })
    const unsubSleeve = subscribeTableSleeve(id => {
      sleeve = id; backCanvas(id, backCv); backTex.needsUpdate = true; backUrl = backCv.toDataURL('image/png')
      el.dataset.sleeve = id
    })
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
          const flow = hand.hasAttribute('data-m490-opp-hand') ? name : hand   // M490 FIX s2: the hand is pinned on the 3D fan now (its own spot): only the name plate rides up
          const handB = flow.getBoundingClientRect().bottom + was, nameT = Math.min(name.getBoundingClientRect().top, flow.getBoundingClientRect().top) + was
          const clipT = ((across.closest('.magii-table') as HTMLElement | null) ?? box).getBoundingClientRect().top   // the board clips its top
          const room = Math.max(0, nameT - Math.max(hr.top, clipT) - 4), lift = ov > 0 || (flow === name && nameT >= hr.top + face.b) ? 0 : Math.min(room, Math.ceil(Math.max(0, handB - (hr.top + face.t) + 4) / 8) * 8)   // 8 px steps: the head bobs, the panel holds still; M490 FIX: overhead you see the top of the head, no lift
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
        // M490 FIX s2: the 2D face-down hand is gone (see-through), pinned over the 3D fan (at rest) so the deal still lands there
        const hand = panel.querySelector('[data-m490-opp-hand]') as HTMLElement | null
        if (hand) {
          const c = handCentre(k), v = new THREE.Vector3(c.x, c.y, c.z).project(playCam), a = handFan(k, 9, 0), b = handFan(k, 9, 8)
          const pa = new THREE.Vector3(a.x, a.y, a.z).project(playCam), pb = new THREE.Vector3(b.x, b.y, b.z).project(playCam)
          const fanW = Math.abs(pa.x - pb.x) / 2 * hr.width + 20, natW = hand.scrollWidth || 1
          hand.style.left = `${Math.round(hr.left + (v.x + 1) / 2 * hr.width - pr.left)}px`; hand.style.top = `${Math.round(hr.top + (1 - v.y) / 2 * hr.height - pr.top)}px`
          hand.style.setProperty('--t3-hs', String(Math.max(0.35, Math.min(1, fanW / natW)).toFixed(3)))
        }
      }
    }
    let raf = 0, frames = 0, last = performance.now(), fps = 0
    let lastT = t0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const now = performance.now(), t = (now - t0) / 1000, wall = (now - lastT) / 1000, dt = Math.min(0.1, wall); lastT = now
      let moved = false
      if (!drag && (look.yaw || look.pitch)) { look = lookSpring(look, (now - lastDrag) / 1000, dt); moved = true }
      const want = viewTarget(!!tv?.myTurn, tabHeld)
      if (ov !== want) { ov = viewStep(ov, want, wall); moved = true }   // wall time: the move ends on time however slow the frames
      if (moved || drag) { place(); pinPanels() }
      // M490 FIX s2: each opponent's hand floats on their turn (eased, wall time), their fan + mana follow; a drawn card flies
      for (let k = 1; k < SEATS; k++) { const want = tv?.turn === k ? 1 : 0; if (fl[k] !== want) fl[k] = viewStep(fl[k], want, wall) }
      placeHands(t); tickFlights(now)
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
      /** M490 FIX s2: the host's sleeve the backs are drawn in, a pixel of the back's radial near its top (= the sleeve's outer colour, hex), and its image (the DOM flyers use it) */
      sleeve: () => sleeve,
      backUrl: () => backUrl,
      backPixel: () => { const d = backCv.getContext('2d')!.getImageData(80, 20, 1, 1).data; return '#' + [d[0], d[1], d[2]].map(x => x.toString(16).padStart(2, '0')).join('') },
      /** M490 FIX s2: each opponent's 3D hand: the hand size, backs drawn, its float (0 rest, 1 their turn) and its middle on screen */
      hands: () => [1, 2, 3].map(k => { const c = handCentre(k, fl[k]), v = new THREE.Vector3(c.x, c.y, c.z).project(cam), hr = el.getBoundingClientRect()
        return { k, n: tv?.hands[k] ?? 0, shown: shown[k], float: fl[k], turn: tv?.turn === k, mana: manas[k - 1].visible, x: hr.left + (v.x + 1) / 2 * hr.width, y: hr.top + (1 - v.y) / 2 * hr.height, instanced: hands.isInstancedMesh } }),
      /** M490 FIX s2: the draws seen (seat, from, ms, done; yours: the flyer's start on the table + its end at your choice slot) */
      draws: () => draws.map(d => ({ ...d })),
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
      cancelAnimationFrame(raf); unsub(); unsubSleeve(); manaTex.dispose(); document.querySelectorAll('[data-m490-draw-flyer]').forEach(x => x.remove())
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
[data-testid="magii-my-discard"]>*{visibility:hidden}
[data-magi-opps]>*>[data-m490-opp-hand]{position:absolute;margin:0;transform:translate(-50%,-50%) scale(var(--t3-hs,1))!important;visibility:hidden}
body:has([data-magi-table3d][data-myturn="1"]) [data-testid="m387-hand"]{animation:m490float 2.6s ease-in-out infinite}
body:has([data-magi-table3d][data-myturn="1"]) [data-testid="m387-hand"]::before{content:'';position:absolute;left:-6%;right:-6%;bottom:-22px;height:46px;pointer-events:none;
background:radial-gradient(ellipse at center,rgba(150,215,255,.42),rgba(120,150,255,.14) 45%,transparent 70%);animation:m490mana 2.6s ease-in-out infinite}
@keyframes m490float{0%,100%{transform:translateY(-3px)}50%{transform:translateY(-9px)}}
@keyframes m490mana{0%,100%{opacity:.75}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){body:has([data-magi-table3d]) [data-testid="m387-hand"]{animation:none!important}}`}</style>
      <div ref={setHost} data-magi-table3d className="fixed inset-0" style={{ zIndex: -5 }} aria-hidden />
    </>
  )
}
