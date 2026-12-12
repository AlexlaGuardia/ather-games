'use client'
// BETA M493 s2: the Crucible's City floor drawn (crucible-map.ts builds it). Like tower-view.tsx: every part is ONE instance of a
// unit cube tinted by its kind, one flat-shaded material, one draw call. Graybox: no art, no text.
// s3: the whole climb (Dawn, Throne, Vault) is in the same mesh: still ONE draw call.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { walkGrid, padRoute, climbRoute, crucibleSpawnPad, type Crucible, type CruciblePartKind, type WalkGrid } from './crucible-map'
import { seatMatch, stepSquads, squadSummary, crucibleSquads, type CrucibleBot } from './crucible-squads'
import { newArena, setArena, activeArena, stepArena, levelAt, BODY_HP } from './crucible-pvp'   // BETA M493 s5
import { matchCode, matchSearch, squadWish } from './crucible-match'   // BETA M493 s6
import { newMatchNet, tickMatchNet, closeMatchNet, matchRead, matchStartMs } from './crucible-match-net'
import { airlockTune, airlockAt, shutGates, setGates, stairOpen, setAirlockLive, airlockLive, clockLine, hatchTrim, HATCH_PLATE, TRIM_COL, type AirlockState } from './crucible-airlock'   // BETA M493 s12
import { pressureStep } from './crucible-pvp'
import { newThrone, stepThrone, openDoor, vaultDoor, setThroneLive, myResult, squadsStanding, liveResultLine, liveShots, turnCueOn, constructHit, liveChips, SHOT_FX_S, SHOT_FX_KEEP, ROUND_COL, WAKE_S, SUIT_STAND_H, CHIP_S, CHIP_KEEP, AIM_HOLD, type GuardShot } from './crucible-guards'   // BETA M493 s13
import { loadThroneModels, throneGuard, suitBodyGeometry, suitStandGeometry, wakeSlot, poseWake, armWakeSlot, WAKE_POOL, aimArm, barrelDir, recoilKick, wakeLift, type ThroneModels, type WakeSlot } from './crucible-guard-models'   // BETA M493 s14b
import { CONSTRUCT_GREY } from '../shared/puppet-guards'

/** s14b: a guard's tracer is this thick (m) (s13c's 0.09 x (0.5..1.5) thinned to a hairline at range: review s14 'barely visible') */
const TRACER_W = 0.16
/** s13c: a guard's tracer stops this far short of the body it was fired at (m) */
const TRACER_SHORT = 2.5
/** s14c (review s14b: a pale hexagon by the camera in the wake frames = a round's box seen end-on from inside a metre): no round's tracer,
 *  muzzle flash or landing flash is drawn nearer the camera than this (m): the tracer is clipped where it passes, flashes are skipped */
export const FX_NEAR = 3.5
/** s14c: the dark edge drawn round every round (m added to each side): a pale suit round reads on the pale stone */
const FX_INK = 0.035
/** s14c: a turned / firing Guard's gun comes up over this many game s (and drops back the same) */
const AIM_RISE_S = 0.22
/** s14c: a round fired AT the camera draws this fraction of its path from the gun */
const AT_ME_K = 0.4
/** s14c: the muzzle of an awake suit's raised gun, in the suit's frame (the aim pose: arm-r level forward from the shoulder at 1.43 + the gun) */
const SUIT_MUZZLE = { x: -0.25, y: 1.42, z: 1.0 }
const TINT: Record<CruciblePartKind, string> = {
  floor: '#8d8f94', outer: '#a6a8ad', door: '#6f6a62', wall: '#9a9ca1', ruin: '#7c7f86',
  stair: '#b9b4a6', landing: '#c7b98f', core: '#b3a27c',
  // s3 (graybox tints, not art): the upper floors a shade warmer per storey is done below; wood reads as wood, the dais as gold-ish
  deck: '#8d8f94', rail: '#c7b98f', cover: '#7c7f86', pillar: '#a6a8ad', dais: '#b3a27c', throne: '#c9b46a', plinth: '#9a9ca1',
  vaultdoor: '#7a5233', pedestal: '#c9b46a',
  // s10 cover + props (graybox tints, the tower kit's family): crates a dead warm grey-brown, lintels + columns the wall stone, rubble
  // darker, vats the machine's dark iron with their band a dim gold (canon: gold is rare, where the machine still holds), stalls wood-grey
  crate: '#7d705e', lintel: '#8f9196', column: '#9fa1a6', rubble: '#6d6a66', vat: '#5e5b57', vatrim: '#9c8a52', stall: '#8a7b63', awning: '#6c645a',
  pad: '#888',   // per chamber below
}
// the four chambers' pads, told apart (graybox markers, not a team colour scheme)
const PAD = ['#b0675c', '#5c7fb0', '#6fa863', '#b39b55']

export function CrucibleView({ c }: { c: Crucible }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const gl = useThree(t => t.gl)
  const geo = useMemo(() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0.5, 0.5, 0.5); return g }, [])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), col = new THREE.Color()
    c.parts.forEach((p, i) => {
      o.position.set(p.x0, p.y0, p.z0); o.scale.set(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0); o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      col.set(p.kind === 'pad' ? PAD[p.chamber] ?? TINT.pad : TINT[p.kind])
      // a little per-chamber shade on the walls and ruins so the four read apart from above
      if (p.kind === 'ruin' || p.kind === 'wall') col.multiplyScalar(0.9 + (p.chamber % 2) * 0.08)
      // s3: each storey up a touch lighter, so the floors read apart from outside
      if (p.kind === 'deck' || p.kind === 'outer') col.offsetHSL(0, 0, p.level * 0.035)
      m.setColorAt(i, col)
    })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [c])
  // read-only probe (scripts/m493-crucible-check.mts): what was drawn and each pad's way to a stair
  useEffect(() => {
    const w = window as unknown as { __crucible?: unknown }
    let grid: ReturnType<typeof walkGrid> | null = null, grids: WalkGrid[] | null = null
    w.__crucible = { seed: c.seed, cx: c.cx, cz: c.cz, y: c.y, half: c.half, parts: c.parts.length, drawn: () => ref.current?.count ?? 0,
      pads: c.pads, stairs: c.stairs, doors: c.doors, centre: c.centre,
      route: (pad: number) => { grid ??= walkGrid(c); const r = padRoute(c, grid, c.pads[pad]); return r },
      // M493 s3: the whole climb City -> Dawn -> Throne -> the Vault's door, with the arrival index + y on each floor
      floors: c.floors, vaultEntrance: c.vaultEntrance,
      // M493 s10 (scripts/m493-cover-check.mts): the cover + props clusters (set, zone, level, centre, footprint)
      props: c.props,
      climb: (pad: number) => { grids ??= [0, 1, 2, 3].map(l => walkGrid(c, l)); return climbRoute(c, grids, c.pads[pad]) },
      at: (x: number, y: number, z: number, r = 0.08) => c.solids(x - r, y - r, z - r, x + r, y + r, z + r).map(p => p.kind),
      // M493 s2b perf A/B (same page, same pose): hide / show the drawn City; the walker's solids stay (it reads crucible-map, not the mesh)
      show: (on: boolean) => { if (ref.current) ref.current.visible = on; return ref.current?.visible ?? null },
      info: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles }) }
    return () => { delete w.__crucible }
  }, [c, gl])
  const squads = useMemo(() => crucibleSquads(location.search), [])
  return <>
    <instancedMesh ref={ref} args={[geo, mat, c.parts.length]} castShadow receiveShadow frustumCulled name="m493-crucible" />
    {squads > 0 && <CrucibleSquads c={c} squads={squads} />}
  </>
}

/** BETA M493 s4 (&squads=N with ?crucible=1): N squads of 4 on their chambers' pads, bots fill round the keeper, and climb
 *  (crucible-squads.ts). Graybox bodies: one capsule a bot, tinted by squad, ONE instanced draw call, no shadow pass. */
function CrucibleSquads({ c, squads }: { c: Crucible; squads: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const gl = useThree(t => t.gl)
  // BETA M493 s6: &match=<code> = a match room (crucible-match.ts): every slot starts a bot (squad k on chamber k), keepers take seats
  const code = useMemo(() => matchCode(matchSearch()), [])
  const match = useMemo(() => {
    const grids = [0, 1, 2, 3].map(l => walkGrid(c, l))
    const climb = (pad: number) => climbRoute(c, grids, c.pads[pad])
    if (code) return seatMatch(c, grids, climb, squads, [], 0)
    const humanChamber = c.pads[crucibleSpawnPad(location.search)].chamber
    return seatMatch(c, grids, climb, squads, [{ id: 'keeper', name: 'Keeper' }], humanChamber)
  }, [c, squads, code])
  const bots = useMemo(() => match.bots.filter(b => b.bot), [match])
  // BETA M493 s5: the PvP arena lives exactly as long as these squads (combat-layer reads activeArena(); gone = no PvP anywhere)
  const arena = useMemo(() => newArena(match, c.floors), [match, c])
  useEffect(() => { setArena(arena); return () => { if (activeArena() === arena) setArena(null) } }, [arena])
  // s6: my wish = &sq, else my pad's chamber (a lone keeper sits where s4 / s5 put it; squad k = chamber k in a match room)
  const net = useMemo(() => code ? newMatchNet(code, squads, squadWish(matchSearch(), squads) ?? c.pads[crucibleSpawnPad(matchSearch())].chamber % squads, arena, { cx: c.cx, cz: c.cz, floors: c.floors }) : null, [code, squads, arena, c])
  useEffect(() => () => { if (net) closeMatchNet(net) }, [net])
  // the slots drawn: solo = the bots as seated; a match room = every slot (a keeper's slot is drawn at nothing: the keeper has a figure)
  const slots = () => (net ? match.bots : bots)
  const geo = useMemo(() => new THREE.CapsuleGeometry(0.35, 1.1, 2, 6), [])
  const gateGeo = useMemo(() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0.5, 0.5, 0.5); return g }, [])
  useEffect(() => () => gateGeo.dispose(), [gateGeo])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  const o = useMemo(() => new THREE.Object3D(), [])
  const place = () => {
    const m = ref.current; if (!m) return
    // s5: a body that went down drops out of the match (scaled to nothing: the instance count stays, one draw call)
    slots().forEach((b, i) => { o.position.set(b.x, b.y + 0.9, b.z); o.rotation.set(0, b.yaw, 0); o.scale.setScalar(b.down || !b.bot ? 0 : 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere()
  }
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const col = new THREE.Color()
    slots().forEach((b, i) => m.setColorAt(i, col.set(PAD[b.chamber] ?? TINT.pad)))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    place()
  }, [bots])   // eslint-disable-line react-hooks/exhaustive-deps
  // BETA M493 s12: THE AIRLOCK CLOCK (crucible-airlock.ts). Solo = the match's game seconds; a room = wall seconds since its first keeper.
  const tune = useMemo(() => airlockTune(matchSearch()), [])
  const clock = useRef<AirlockState | null>(null)
  const skew = useRef(0)   // automation only (probe.jump): seconds added to the clock
  const gatesRef = useRef<THREE.InstancedMesh>(null)
  // s12b: the hatch trim (frame, hazard blocks, split + leaf seams, bolts; both faces), ONE more draw call, shown with its hatch
  const trimRef = useRef<THREE.InstancedMesh>(null)
  const trim = useMemo(() => c.stairs.flatMap((s, si) => hatchTrim(s.hatch).map(b => ({ si, b }))), [c])
  // s12b: the plate is LIGHTER than the deck (a shut hatch, not a pit) and lifted by a little emissive so its underside never reads black
  const gateMat = useMemo(() => new THREE.MeshLambertMaterial({ color: HATCH_PLATE, emissive: '#3a362f', flatShading: true }), [])
  // the trim is unlit (graybox paint: the hazard rim reads the same from the dark room under the hatch as from the deck)
  const trimMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), [])
  const drawGates = () => {
    const g = gatesRef.current; if (!g) return
    const shut = c.stairs.map(s => c.gates.some(p => p.x0 === s.hatch.x0 && p.z0 === s.hatch.z0 && p.level === s.level + 1))
    c.stairs.forEach((s, i) => {
      const on = shut[i]
      o.position.set(s.hatch.x0, s.hatch.y0, s.hatch.z0); o.rotation.set(0, 0, 0)
      o.scale.set(on ? s.hatch.x1 - s.hatch.x0 : 0, on ? s.hatch.y1 - s.hatch.y0 + 0.04 : 0, on ? s.hatch.z1 - s.hatch.z0 : 0); o.updateMatrix(); g.setMatrixAt(i, o.matrix)
    })
    g.instanceMatrix.needsUpdate = true; g.computeBoundingSphere()
    const t = trimRef.current; if (!t) return
    trim.forEach(({ si, b }, i) => {
      const on = shut[si]
      o.position.set(b.x0, b.y0, b.z0); o.rotation.set(0, 0, 0)
      o.scale.set(on ? b.x1 - b.x0 : 0, on ? b.y1 - b.y0 : 0, on ? b.z1 - b.z0 : 0); o.updateMatrix(); t.setMatrixAt(i, o.matrix)
    })
    t.instanceMatrix.needsUpdate = true; t.computeBoundingSphere()
  }
  useEffect(() => () => { setAirlockLive(null); setGates(c, []) }, [c])
  // BETA M493 s13: THE THRONE (crucible-guards.ts): the Three Puppet Guards on their plinths, their turn, the last squad, the door
  const throne = useMemo(() => newThrone(c), [c, match])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setThroneLive({ t: throne, me: () => arena.me }); return () => { setThroneLive(null); c.opened.clear() } }, [throne, arena, c])
  useEffect(() => { arena.construct = (ax, ay, az, bx, by, bz, d) => constructHit(throne, ax, ay, az, bx, by, bz, d); return () => { arena.construct = undefined } }, [arena, throne])
  // s14 (Alex 12-12 + Magii's brief): the Three are PLACEHOLDER human figures in three stances, IN COLOUR (crucible-guard-figures.ts; the
  // sprites lane's models drop into the same slots); a hit flakes the colour toward the grey underneath (one material each: 3 draws).
  // The hall's suits of grey armour stand on stands (one instanced draw for the suits, one for the stands); NO red anywhere (s13c's
  // ember turn colour is gone: colour = soul frequency, never a mood light).
  // s14b: the placeholders are gone: the sprites lane's glbs (crucible-guard-models.ts). Nothing of the Three / the suits draws until they load.
  const [models, setModels] = useState<ThroneModels | null>(null)
  useEffect(() => { let dead = false; loadThroneModels().then(m => { if (!dead) setModels(m) }).catch(e => console.warn('[M493] guard glbs', e)); return () => { dead = true } }, [])
  const figs = useMemo(() => models ? throne.guards.map(g => throneGuard(models, g.id, g.gun.id)) : [], [models, throne])
  const wounded = useRef<number[]>([]), wv = useMemo(() => new THREE.Vector3(), [])   // hits already grown into wounds, per figure
  useEffect(() => { wounded.current = [] }, [figs])
  const chipMat = useMemo(() => new THREE.MeshLambertMaterial({ color: CONSTRUCT_GREY, flatShading: true }), [])
  // the suits: one instanced mesh per gun the hall carries (rest pose + gun + ink hull baked; 2 draws each), the stands one more
  const hall = useMemo(() => {
    if (!models) return null
    const guns = [...new Set(throne.suits.map(u => u.gun.id))]
    const toon = new THREE.MeshToonMaterial({ vertexColors: true }), ink = new THREE.MeshBasicMaterial({ color: 0x1c1712, side: THREE.BackSide })
    const per = guns.map(id => { const n = throne.suits.filter(u => u.gun.id === id).length, m = new THREE.InstancedMesh(suitBodyGeometry(models, id), [toon, ink], n)
      m.frustumCulled = false; m.name = `m493-suits-${id}`; return { id, m } })
    // s14c: an awake suit HUNTS with its gun up: the same suit baked with the arm raised level (one more instanced mesh per gun)
    const perAim = guns.map(id => { const n = throne.suits.filter(u => u.gun.id === id).length, m = new THREE.InstancedMesh(suitBodyGeometry(models, id, true), [toon, ink], n)
      m.frustumCulled = false; m.name = `m493-suits-aim-${id}`; return { id, m } })
    const slot = throne.suits.map(u => { const g = per.find(q => q.id === u.gun.id)!, ga = perAim.find(q => q.id === u.gun.id)!; const k = throne.suits.filter(v => v.gun.id === u.gun.id && v.i < u.i).length; return { m: g.m, ma: ga.m, k } })
    const standMat = new THREE.MeshToonMaterial({ vertexColors: true })
    const stands = new THREE.InstancedMesh(suitStandGeometry(models), standMat, throne.suits.length); stands.frustumCulled = false; stands.name = 'm493-suit-stands'
    const pool: WakeSlot[] = Array.from({ length: WAKE_POOL }, () => wakeSlot(models))
    const mats = new Map<string, string>()   // the glb's own colours (the check reads them: grey, no red)
    models.suit.traverse(o => { const m = (o as THREE.Mesh).material; for (const x of (Array.isArray(m) ? m : m ? [m] : []) as THREE.MeshStandardMaterial[]) if (x.color) mats.set(x.name, '#' + x.color.getHexString()) })
    return { per, perAim, slot, stands, pool, toon, ink, standMat, cols: { suit: mats.get('suit-plate') ?? '#000000', stand: mats.get('stand-stone') ?? '#000000' } }
  }, [models, throne])
  useEffect(() => () => { if (!hall) return; hall.per.forEach(q => q.m.geometry.dispose()); hall.perAim.forEach(q => q.m.geometry.dispose()); hall.stands.geometry.dispose(); hall.toon.dispose(); hall.ink.dispose(); hall.standMat.dispose() }, [hall])
  useEffect(() => () => { chipMat.dispose() }, [chipMat])
  const chipsRef = useRef<THREE.InstancedMesh>(null)
  // s13c: every round is DRAWN: a muzzle flash at the gun, a tracer to the body it fired on, a flash where it lands. s14: per-instance
  // colour: a suit's round trails NO colour (dead grey); the Three's the amber of their walls (placeholder: their frequency is unpinned).
  const fxRef = useRef<THREE.InstancedMesh>(null)
  const fxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  // s14c: OPAQUE (the s13c 0.95 see-through box read as a glassy pane) with a dark edge: the ink mesh, every round's boxes a little bigger, back faces
  const fxMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), [])
  const fxInkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: 0x1c1712, side: THREE.BackSide }), [])
  const fxInkRef = useRef<THREE.InstancedMesh>(null)
  useEffect(() => () => { fxGeo.dispose(); fxMat.dispose(); fxInkMat.dispose() }, [fxGeo, fxMat, fxInkMat])
  const fxNear = useRef<{ min: number; n: number }>({ min: Infinity, n: 0 })   // s14c probe: the nearest any drawn round came to the camera this frame
  const fxSuitAt = useRef<{ x: number; y: number; z: number } | null>(null)    // s14c probe: the middle of a drawn suit tracer (world), for the pixel check
  const tv = useMemo(() => new THREE.Vector3(), [])
  const wakeShow = useRef<{ i: number; k: number } | null>(null)   // s14b automation only: hold one suit's wake clip at k (a look of the motion)
  const frozenShots = useRef<GuardShot[] | null>(null)   // s14c: the rounds of the frozen moment (automation only)
  const fxShown = useRef(0), fxFreeze = useRef<number | null>(null)   // fxFreeze: automation only (a check's screenshot): draw the rounds of that moment
  const RCOL = useMemo(() => ({ suit: new THREE.Color(ROUND_COL.suit), three: new THREE.Color(ROUND_COL.three) }), [])
  const scene = useThree(t => t.scene), camera = useThree(t => t.camera)
  const mine = (b: CrucibleBot) => b === arena.me || (b.bot && (!arena.runs || arena.runs(b)))
  const drawGuards = (dt = 0) => {
    const now0 = fxFreeze.current ?? throne.now
    throne.guards.forEach((q, i) => {
      const f = figs[i]; if (!f) return
      f.root.position.set(q.x, q.y, q.z); f.root.rotation.set(0, q.yaw, 0)
      // s14c THE AIM: a turned Guard with a quarry, or a holding one that fired in the last AIM_HOLD s, raises its gun at the target (the arm
      // turns at the shoulder) and a round kicks it up; otherwise it eases back to its canon stance
      const want = q.aim && (throne.mode === 'turned' || now0 - q.firedAt < AIM_HOLD) ? 1 : 0
      f.aimW = fxFreeze.current !== null ? f.aimW : Math.max(0, Math.min(1, f.aimW + Math.sign(want - f.aimW) * dt / AIM_RISE_S))
      if (f.rig) { f.root.updateMatrixWorld(true); aimArm(f.rig, q.aim ? tv.set(q.aim.x, q.aim.y, q.aim.z) : null, f.aimW, recoilKick(now0 - q.firedAt)) }
      // s14b: each hit grows a ragged grey wound WHERE it landed (sprites s3 addHit), not an even flake over the figure
      const done = wounded.current[i] ?? 0
      if (q.hitsTaken > done) {
        f.root.updateMatrixWorld(true)
        for (const h of q.wounds.slice(-Math.min(q.wounds.length, q.hitsTaken - done))) f.addHit(wv.set(h.x, h.y, h.z), 1)
        wounded.current[i] = q.hitsTaken
      }
    })
    if (hall) {
      const sd = hall.stands
      const show = wakeShow.current
      for (const w of hall.pool) if (w.suit >= 0 && throne.suits[w.suit]?.phase !== 'waking' && show?.i !== w.suit) { w.suit = -1; w.root.visible = false }
      throne.suits.forEach((u, i) => {
        o.position.set(u.stand.x, u.stand.y, u.stand.z); o.rotation.set(0, u.standYaw, 0); o.scale.setScalar(1); o.updateMatrix(); sd.setMatrixAt(i, o.matrix)
        const { m, ma, k: at } = hall.slot[i]
        let aimed = false   // s14c: an awake suit draws in its gun-up pose (ma), every other phase in the rest pose (m)
        if (u.phase === 'asleep') { o.position.set(u.x, u.y + SUIT_STAND_H, u.z); o.rotation.set(0, u.standYaw, 0) }
        else if (u.phase === 'waking' || show?.i === i) {
          // the wake: the glb's own 'wake' clip (off the stand, a step forward) on a pooled clone, the root carrying the rest of the
          // game's step (1.4 m off the stand) and the turn toward its quarry. wakeShow (automation only) holds one suit's wake at k for a look.
          const k = show?.i === i ? show.k : Math.min(1, ((fxFreeze.current ?? throne.now) - (u.wokeAt ?? throne.now)) / WAKE_S)
          const w = hall.pool.find(x => x.suit === i) ?? hall.pool.find(x => x.suit < 0)
          if (w) {
            if (w.suit !== i) { w.suit = i; armWakeSlot(w, u.gun.id) }
            const fx = Math.sin(u.standYaw) * 0.7 * k, fz = Math.cos(u.standYaw) * 0.7 * k
            w.root.position.set(u.stand.x + fx, u.stand.y, u.stand.z + fz); w.root.rotation.set(0, show?.i === i ? u.standYaw : u.standYaw + (u.yaw - u.standYaw) * k, 0)
            poseWake(w, k); w.root.visible = true; w.k = k
            // s14c: the gun comes up as it wakes (none in the first WAKE_LIFT0 of the clip, on its quarry by the end)
            if (w.rig) { w.root.updateMatrixWorld(true); const fwd = tv.set(w.root.position.x + Math.sin(w.root.rotation.y) * 20, u.stand.y + 1.4, w.root.position.z + Math.cos(w.root.rotation.y) * 20)
              aimArm(w.rig, u.aim && show?.i !== i ? tv.set(u.aim.x, u.aim.y, u.aim.z) : fwd, wakeLift(k)) }
            o.scale.setScalar(0)
          } else {
            const lift = Math.sin(k * Math.PI) * 0.35, fx = Math.sin(u.standYaw) * 1.4 * k, fz = Math.cos(u.standYaw) * 1.4 * k
            o.position.set(u.stand.x + fx, u.y + SUIT_STAND_H * (1 - k) + lift, u.stand.z + fz)
            o.rotation.set(0, u.standYaw + (u.yaw - u.standYaw) * k, 0)
          }
        } else if (u.phase === 'awake') {
          // s14c: gun up (the aim pose), and a round rocks it back a touch (recoil)
          const kick = recoilKick(now0 - u.firedAt) / 0.32
          o.position.set(u.x - Math.sin(u.yaw) * 0.06 * kick, u.y, u.z - Math.cos(u.yaw) * 0.06 * kick); o.rotation.set(-0.08 * kick, u.yaw, 0, 'YXZ'); aimed = true
        }
        else { o.position.set(u.x, u.y + 0.2, u.z); o.rotation.set(-Math.PI / 2, u.yaw, 0, 'YXZ') }   // down: fallen on its back
        o.updateMatrix(); (aimed ? ma : m).setMatrixAt(at, o.matrix); o.rotation.order = 'XYZ'; o.scale.setScalar(1)
        o.scale.setScalar(0); o.updateMatrix(); (aimed ? m : ma).setMatrixAt(at, o.matrix); o.scale.setScalar(1)
      })
      for (const q of [...hall.per, ...hall.perAim]) { q.m.instanceMatrix.needsUpdate = true; q.m.computeBoundingSphere() }
      sd.instanceMatrix.needsUpdate = true; sd.computeBoundingSphere()
    }
    const ch = chipsRef.current
    if (ch) {
      let n = 0
      for (const c0 of liveChips(throne, now0)) for (let j = 0; j < 5 && n < ch.count; j++) {
        const k = (now0 - c0.at) / CHIP_S, a0 = j * 1.2566 + c0.at * 7
        o.position.set(c0.x + Math.cos(a0) * k * 0.9, c0.y + k * 0.6 - k * k * 1.4, c0.z + Math.sin(a0) * k * 0.9); o.rotation.set(a0, a0 * 2, 0)
        o.scale.setScalar(0.12 * (1 - k * 0.6)); o.updateMatrix(); ch.setMatrixAt(n++, o.matrix)
      }
      for (let i = n; i < ch.count; i++) { o.position.set(0, -1e4, 0); o.scale.setScalar(0); o.updateMatrix(); ch.setMatrixAt(i, o.matrix) }
      ch.instanceMatrix.needsUpdate = true; ch.computeBoundingSphere()
    }
    const f = fxRef.current, fi = fxInkRef.current; if (!f || !fi) return
    // s14c run 2: a frozen moment draws the rounds SNAPSHOT at the freeze (the kept list rolls on: new rounds pushed the frozen ones out)
    const now = fxFreeze.current ?? throne.now, live = fxFreeze.current !== null && frozenShots.current ? frozenShots.current : liveShots(throne, now), dir = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1), gv = new THREE.Vector3()
    const cam = camera.position
    let n = 0, near = Infinity, suitAt: { x: number; y: number; z: number } | null = null
    // one box of a round (+ its ink box, FX_INK bigger on every side); the probe keeps the nearest the box comes to the camera
    const put = (x: number, y: number, zz: number, sx: number, sy: number, sz: number, q: THREE.Quaternion | null, c: THREE.Color) => {
      o.position.set(x, y, zz); if (q) o.quaternion.copy(q); else o.rotation.set(0, 0, 0)
      o.scale.set(sx, sy, sz); o.updateMatrix(); f.setMatrixAt(n, o.matrix); f.setColorAt(n, c)
      o.scale.set(sx + FX_INK * 2, sy + FX_INK * 2, sz + FX_INK * 2); o.updateMatrix(); fi.setMatrixAt(n, o.matrix)
      n++
      // nearest point of this box's long axis to the camera, less its half width
      const ax = q ? tv.set(0, 0, 1).applyQuaternion(q) : tv.set(0, 0, 0), dx = cam.x - x, dy = cam.y - y, dz = cam.z - zz
      const t = Math.max(-sz / 2, Math.min(sz / 2, dx * ax.x + dy * ax.y + dz * ax.z))
      near = Math.min(near, Math.hypot(dx - ax.x * t, dy - ax.y * t, dz - ax.z * t) - Math.max(sx, sy) / 2 - FX_INK)
    }
    const far = (x: number, y: number, zz: number) => Math.hypot(x - cam.x, y - cam.y, zz - cam.z) > FX_NEAR
    for (const s0 of live) {
      if (n + 3 > f.count) break
      const k = 1 - (now - s0.at) / SHOT_FX_S   // 1 -> 0 over the round's life
      // s14b: from the gun in the hand (the Three's glb 'hand-r'; s14c: the barrel's end, the arm raised) not a point before the chest
      const gun = s0.gi >= 0 ? figs[s0.gi]?.gun : null, su = s0.si >= 0 ? throne.suits[s0.si] : null
      // s14c: a suit's round leaves the muzzle of its raised gun (SUIT_MUZZLE in the suit's frame), not a point over its head
      const s = gun ? { ...s0, ...(() => { gun.getWorldPosition(gv); return { x0: gv.x, y0: gv.y, z0: gv.z } })() }
        : su ? { ...s0, x0: su.x + SUIT_MUZZLE.x * Math.cos(su.yaw) + SUIT_MUZZLE.z * Math.sin(su.yaw), y0: su.y + SUIT_MUZZLE.y, z0: su.z - SUIT_MUZZLE.x * Math.sin(su.yaw) + SUIT_MUZZLE.z * Math.cos(su.yaw) } : s0
      dir.set(s.x1 - s.x0, s.y1 - s.y0, s.z1 - s.z0); const len = dir.length(); if (len < 0.01) continue
      dir.multiplyScalar(1 / len)
      const q = new THREE.Quaternion().setFromUnitVectors(z, dir)
      const col = s.si >= 0 ? RCOL.suit : RCOL.three
      // the tracer: a round at MY keeper stops TRACER_SHORT short. s14c: and the stretch of any tracer that passes within FX_NEAR of the
      // camera is cut (review s14b: a box seen end-on beside the camera read as a pale hexagon pane); the longer piece left is drawn
      // s14c run 1: a round AT the camera, cut at FX_NEAR, still showed its end cap head-on as an inked slab: such a round draws only its first
      // AT_ME_K of the way, at half width (it reads as a streak leaving the gun, never a block in the face)
      const atMe = Math.hypot(s.x1 - cam.x, s.y1 - cam.y, s.z1 - cam.z) < TRACER_SHORT + 0.5
      let a0 = 0, a1 = atMe ? Math.min(Math.max(0.5, len - TRACER_SHORT), len * AT_ME_K) : len
      { const ox = cam.x - s.x0, oy = cam.y - s.y0, oz = cam.z - s.z0, tc = ox * dir.x + oy * dir.y + oz * dir.z, d2 = ox * ox + oy * oy + oz * oz - tc * tc, R = FX_NEAR + TRACER_W
        if (d2 < R * R) { const h = Math.sqrt(R * R - d2), c0 = tc - h, c1 = tc + h
          if (c1 > a0 && c0 < a1) { if (c0 - a0 >= a1 - c1) a1 = Math.min(a1, c0); else a0 = Math.max(a0, c1) } } }
      const w0 = TRACER_W * (0.6 + 0.4 * k) * (atMe ? 0.5 : 1)
      // s14c run 3: even a short at-me tracer read head-on as a white slab (w-wake-4): a round at MY keeper draws only its muzzle flash
      if (!atMe && a1 - a0 > 0.3) {
        const m = (a0 + a1) / 2
        put(s.x0 + dir.x * m, s.y0 + dir.y * m, s.z0 + dir.z * m, w0, w0, a1 - a0, q, col)
        if (s.si >= 0 && !suitAt) suitAt = { x: s.x0 + dir.x * m, y: s.y0 + dir.y * m, z: s.z0 + dir.z * m }
      }
      // the muzzle flash: a short bright spike along the barrel (s14c: not a cube: a cube seen corner-on IS a hexagon), never by the camera
      const mf = 0.12 + 0.16 * k
      if (far(s.x0, s.y0, s.z0)) put(s.x0 + dir.x * mf * 0.8, s.y0 + dir.y * mf * 0.8, s.z0 + dir.z * mf * 0.8, mf * 0.9, mf * 0.9, mf * 2.6, q, col)
      if (s.hit && far(s.x1, s.y1, s.z1)) put(s.x1, s.y1, s.z1, 0.3 * k + 0.12, 0.3 * k + 0.12, 0.3 * k + 0.12, q, col)   // where it lands
    }
    fxShown.current = live.length; fxNear.current = { min: near, n }; fxSuitAt.current = suitAt
    for (let i = n; i < f.count; i++) { o.position.set(0, -1e4, 0); o.scale.setScalar(0); o.updateMatrix(); f.setMatrixAt(i, o.matrix); fi.setMatrixAt(i, o.matrix) }
    f.instanceMatrix.needsUpdate = true; if (f.instanceColor) f.instanceColor.needsUpdate = true; f.computeBoundingSphere()
    fi.instanceMatrix.needsUpdate = true; fi.computeBoundingSphere()
  }
  /** the wooden door's instance in the floor mesh, scaled to nothing once it is open (its solid is gone from crucible-map's solids()) */
  const hideDoor = () => {
    const m = scene.getObjectByName('m493-crucible') as THREE.InstancedMesh | undefined, d = vaultDoor(c); if (!m || !d) return
    const i = c.parts.indexOf(d); if (i < 0) return
    o.position.set(d.x0, d.y0, d.z0); o.rotation.set(0, 0, 0); o.scale.setScalar(0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true
  }
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1); if (net) tickMatchNet(net, dt)
    let st: AirlockState | null = null
    if (tune.on) {
      const el = (net ? (Date.now() - matchStartMs(net)) / 1000 : match.t + dt) + skew.current
      st = airlockAt(el, tune); clock.current = st; setAirlockLive({ st, tune })
      // never seal a body into the wall: an airlock my keeper stands inside stays open until it is out
      const me = arena.me, inside = (h: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }) => !!me && me.x > h.x0 - 0.4 && me.x < h.x1 + 0.4 && me.z > h.z0 - 0.4 && me.z < h.z1 + 0.4 && me.y + 1.8 > h.y0 && me.y < h.y1
      if (setGates(c, shutGates(c, st, h => !inside(h)))) drawGates()
    }
    stepSquads(match, dt, arena.runs, st ? (lv => stairOpen(st!, { level: lv })) : undefined)
    stepArena(arena, dt)
    if (st) pressureStep(arena, dt, lv => st!.floors[lv]?.dps ?? 0)
    stepThrone(throne, arena, dt, st, mine)
    if (throne.doorOpen && openDoor(c)) hideDoor()
    drawGuards(dt)
    place()
  })
  // read-only probe (scripts/m493-squads-check.mts)
  useEffect(() => {
    const w = window as unknown as { __crucibleSquads?: unknown }
    w.__crucibleSquads = { summary: () => squadSummary(match), drawn: () => ref.current?.count ?? 0,
      info: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles }),
      show: (on: boolean) => { if (ref.current) ref.current.visible = on; return ref.current?.visible ?? null },
      // s5 (scripts/m493-pvp-check.mts): the arena's counts, every bot's vitals, the hits that landed
      pvp: () => ({ shots: arena.shots, hits: arena.hits, kills: arena.kills, maxHp: BODY_HP, log: arena.log.slice(-12),
        bodies: match.bots.filter(b => b.bot).map(b => ({ id: b.id, squad: b.squad, level: b.level, x: b.x, y: b.y, z: b.z, down: !!b.down, ...arena.vit.get(b.id)! })),
        me: arena.me && { squad: arena.me.squad, level: arena.me.level, down: !!arena.me.down } }),
      // automation only: hold one bot still (a long wait timer: its brain leaves it standing) so a check can aim at it
      hold: (id: string, s = 600) => { const b = match.bots.find(o => o.id === id); if (!b || !b.bot) return false; b.mode = 'wait'; b.wait = s; return true },
      place: (id: string, x: number, y: number, z: number) => { const b = match.bots.find(o => o.id === id); if (!b || !b.bot) return false; b.x = x; b.y = y; b.z = z; b.level = levelAt(c.floors, y); return true },   // s13: + its floor
      // s6 (scripts/m493-match-check.mts): the match room's book (null = no &match)
      match: () => (net ? matchRead(net) : null),
      // s12 (scripts/m493-airlock-check.mts): the clock, the shut airlocks, the pressure; jump = automation only (adds seconds)
      clock: () => { const st = clock.current; return st && { on: tune.on, tune, elapsed: st.elapsed, glyph: st.glyph, floors: st.floors,
        line: [0, 1, 2, 3].map(l => clockLine(st, l, tune)), gates: c.gates.map(g => ({ level: g.level, x0: g.x0, x1: g.x1, y0: g.y0, y1: g.y1, z0: g.z0, z1: g.z1 })),
        hatches: c.stairs.map(s => ({ level: s.level, ...s.hatch })), pressureDowns: arena.pressureDowns, live: !!airlockLive(),
        // s12b: trim instances drawn (non-zero scale) of the total, and the plate colour (a shut hatch, not a pit)
        trim: (() => { const t = trimRef.current, m = new THREE.Matrix4(), v = new THREE.Vector3(); let shown = 0
          if (t) for (let i = 0; i < t.count; i++) { t.getMatrixAt(i, m); v.setFromMatrixScale(m); if (v.x * v.y * v.z > 0) shown++ }
          return { shown, total: trim.length, perHatch: c.stairs.length ? trim.length / c.stairs.length : 0, plate: '#' + gateMat.color.getHexString() } })() } },
      jump: (s: number) => { skew.current += s; return skew.current },
      // s13 (scripts/m493-throne-check.mts): the Throne's state; down(id) / downSquad(sq) = automation only (a body drops out, as at 0 hp)
      throne: () => ({ mode: throne.mode, winner: throne.winner, doorOpen: throne.doorOpen, opened: c.opened.size, shots: throne.shots, hits: throne.hits, turnedAt: throne.turnedAt,
        standing: squadsStanding(match.bots), result: myResult(throne, arena.me), line: liveResultLine(), drawn: figs.filter(f => !!f.root.parent).length,
        guards: throne.guards.map((g, i) => ({ id: g.id, name: g.name, x: g.x, y: g.y, z: g.z, post: g.post, gun: g.gun.id, sigils: g.gun.sigils, flake: g.flake, hitsTaken: g.hitsTaken,
          shown: figs[i]?.coverage() ?? null, wounds: wounded.current[i] ?? 0, tris: figs[i]?.tris ?? 0, meshes: figs[i]?.meshes ?? 0, node: figs[i]?.root.name ?? null, gunProp: figs[i]?.gun?.name ?? null })),
        // s14b: the figures ARE the sprites lane's glbs (not s14's placeholder boxes): what loaded, and what the scene holds
        models: { loaded: !!models, urls: models?.urls ?? [], wakeClip: models?.wake ? { name: models.wake.name, duration: models.wake.duration } : null,
          sceneGuards: throne.guards.map(g => !!scene.getObjectByName(`m493-guard-${g.id}`)?.getObjectByName('hand-r')),
          suitMeshes: hall?.per.map(q => ({ gun: q.id, count: q.m.count, tris: ((q.m.geometry.index?.count ?? q.m.geometry.attributes.position.count) / 3) | 0 })) ?? [],
          waking: hall?.pool.filter(w => w.suit >= 0 && w.root.visible).map(w => ({ suit: w.suit, k: +w.k.toFixed(3), clipT: +(w.action?.time ?? -1).toFixed(3), gun: w.gun })) ?? [],
          placeholders: !!scene.getObjectByName('m493-suits') },
        // s14: the suits (phase, wake time after the turn, gun, sigils, where), the drawn suit count, chips flying, every material's colour
        suits: throne.suits.map(u => ({ i: u.i, phase: u.phase, wakeIn: u.wakeIn, wokeAt: u.wokeAt, gun: u.gun.id, sigils: u.gun.sigils, hp: u.hp, x: u.x, y: u.y, z: u.z, stand: u.stand })),
        suitsDrawn: hall ? hall.per.reduce((a, q) => a + q.m.count, 0) : 0, chips: liveChips(throne, fxFreeze.current ?? throne.now).length, struck: throne.struck,
        cols: { suit: hall?.cols.suit ?? '#000000', stand: hall?.cols.stand ?? '#000000', chip: '#' + chipMat.color.getHexString(), roundSuit: ROUND_COL.suit, roundThree: ROUND_COL.three,
          figures: figs.map(f => { let c = '#000000'; f.root.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial | undefined; if (c === '#000000' && m && !Array.isArray(m) && m.color && /-(plate|leather|wrap)$/.test(m.name)) c = '#' + m.color.getHexString() }); return c }) },
        // s13c: the rounds drawn right now (the fx mesh's live instances), the last rounds' times, the turn cue + the guards' colour
        now: throne.now, fx: throne.fx.map(f => ({ at: f.at, hit: f.hit, gi: f.gi, x1: f.x1, z1: f.z1 })), drawnShots: fxShown.current, cue: turnCueOn(throne),
        fxSi: throne.fx.map(f => f.si),
        // s14c: the nearest any drawn round came to the camera this frame (m; Infinity = none drawn) and how many boxes; the aim of each of
        // the Three (weight 0..1, the barrel's angle off its target in deg) and of each awake suit (its facing off its target, deg); the middle
        // of a drawn suit tracer on the screen (px, for the pixel check)
        fxNear: { min: Number.isFinite(fxNear.current.min) ? fxNear.current.min : 999, n: fxNear.current.n },   // 999 = no box drawn
        aims: figs.map((f, i) => { const q = throne.guards[i]; if (!f.rig || !q.aim) return { w: +f.aimW.toFixed(2), err: null, kick: 0 }
          f.root.updateMatrixWorld(true); const h = f.rig.hand.getWorldPosition(new THREE.Vector3()), b = barrelDir(f.rig)
          return { w: +f.aimW.toFixed(2), err: +(b.angleTo(new THREE.Vector3(q.aim.x, q.aim.y, q.aim.z).sub(h)) * 180 / Math.PI).toFixed(1), kick: +(recoilKick((fxFreeze.current ?? throne.now) - q.firedAt) * 180 / Math.PI).toFixed(1), aim: q.aim } }),
        suitAims: throne.suits.filter(u => u.phase === 'awake' && u.aim).map(u => { const a = u.aim!, dy = Math.atan2(a.x - u.x, a.z - u.z) - u.yaw
          return { i: u.i, err: +(Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy))) * 180 / Math.PI).toFixed(1), d: +Math.hypot(a.x - u.x, a.z - u.z).toFixed(1) } }),
        suitTracer: (() => { const a = fxSuitAt.current; if (!a) return null; const v = new THREE.Vector3(a.x, a.y, a.z).project(camera)
          return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? { x: Math.round((v.x + 1) / 2 * gl.domElement.clientWidth), y: Math.round((1 - v.y) / 2 * gl.domElement.clientHeight), d: +camera.position.distanceTo(new THREE.Vector3(a.x, a.y, a.z)).toFixed(1) } : { off: true } })(),
        transparentNear: (() => { const out: string[] = []; const sph = new THREE.Sphere()
          // the Throne's own meshes only (m493-*: guards, suits, rounds, chips); the keeper's first-person hands/gun are not this view's
          const own = (x: THREE.Object3D | null): boolean => { for (; x; x = x.parent) if (x.name.startsWith('m493-')) return true; return false }
          scene.traverseVisible(o2 => { const mm = o2 as THREE.Mesh; if (!mm.isMesh || (mm as unknown as THREE.InstancedMesh).isInstancedMesh || !own(mm)) return
            const mats = (Array.isArray(mm.material) ? mm.material : [mm.material]) as THREE.Material[]
            if (!mats.some(x => x.transparent && x.opacity > 0.05)) return
            if (!mm.geometry.boundingSphere) mm.geometry.computeBoundingSphere()
            sph.copy(mm.geometry.boundingSphere!).applyMatrix4(mm.matrixWorld); if (sph.distanceToPoint(camera.position) < 1.5) out.push(mm.name || mm.type) })
          return out })() }),
      // s13c automation only: hold the drawn rounds of this moment on screen (true) / let them run again (false), for a screenshot
      fxFreeze: (on: boolean) => { fxFreeze.current = on ? throne.now : null; frozenShots.current = on ? liveShots(throne, throne.now).map(f => ({ ...f })) : null; return fxFreeze.current },
      // s14b automation only: draw suit i at fraction k of its wake clip (null = off), so a check can shoot the motion frame by frame
      wakeShow: (i: number | null, k = 0) => { wakeShow.current = i === null ? null : { i, k }; return wakeShow.current },
      // s14 automation only: a keeper-style round from a -> b against the constructs (the same path arenaRound takes), for the flake check
      strike: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, d = 5) => constructHit(throne, ax, ay, az, bx, by, bz, d),
      // s14 automation only: put a construct somewhere (a guard by index / a suit by -1 - i) so a check can frame it
      putC: (gi: number, x: number, z: number, yaw?: number) => { const g = gi >= 0 ? throne.guards[gi] : throne.suits[-1 - gi]; if (!g) return false; g.x = x; g.z = z; if (yaw !== undefined) g.yaw = yaw; return true },
      down: (id: string) => { const b = match.bots.find(o => o.id === id); if (!b || !b.bot) return false; b.down = true; return true },
      downSquad: (sq: number) => match.bots.filter(b => b.bot && b.squad === sq).map(b => { b.down = true; return b.id }) }
    return () => { delete w.__crucibleSquads }
  }, [match, gl, arena, net, c, tune, trim, gateMat, throne, figs, hall, models, scene, chipMat, camera])
  useEffect(() => () => { gateMat.dispose(); trimMat.dispose() }, [gateMat, trimMat])
  useLayoutEffect(() => {
    const t = trimRef.current
    if (t) { const col = new THREE.Color(); trim.forEach(({ b }, i) => t.setColorAt(i, col.set(TRIM_COL[b.kind]))); if (t.instanceColor) t.instanceColor.needsUpdate = true }
    drawGates()
  }, [c, trim])   // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <instancedMesh ref={ref} args={[geo, mat, net ? match.bots.length : bots.length]} frustumCulled={false} name="m493-squads" />
    {/* s12: the airlocks, one box per stair, scaled to nothing while open (ONE draw call, the unit cube of the floor mesh) */}
    {tune.on && <instancedMesh ref={gatesRef} args={[gateGeo, gateMat, c.stairs.length]} frustumCulled={false} name="m493-airlocks" />}
    {/* s14b: the Three Puppet Guards (the sprites lane's glbs, dressed: toon + ink + flake); the hall's suits (instanced per gun) + stands;
        the waking suits (pooled clones playing the glb's 'wake' clip) */}
    {figs.map(f => <primitive key={f.root.uuid} object={f.root} />)}
    {hall && hall.per.map(q => <primitive key={q.id} object={q.m} />)}
    {hall && <primitive object={hall.stands} />}
    {hall && hall.pool.map((w, i) => <primitive key={'wake' + i} object={w.root} />)}
    {/* s14: a hit's grey chips (the colour flaking to the grey underneath), ONE draw call */}
    <instancedMesh ref={chipsRef} args={[fxGeo, chipMat, CHIP_KEEP * 5]} frustumCulled={false} name="m493-guard-chips" />
    {/* s13c: the guards' rounds (muzzle flash, tracer, landing flash), ONE draw call */}
    <instancedMesh ref={fxRef} args={[fxGeo, fxMat, SHOT_FX_KEEP * 3]} frustumCulled={false} name="m493-guard-shots" />
    {/* s14c: their dark edge (back faces of a slightly bigger box), ONE draw call */}
    <instancedMesh ref={fxInkRef} args={[fxGeo, fxInkMat, SHOT_FX_KEEP * 3]} frustumCulled={false} name="m493-guard-shots-ink" />
    {tune.on && <instancedMesh ref={trimRef} args={[gateGeo, trimMat, trim.length]} frustumCulled={false} name="m493-airlock-trim" />}
  </>
}

/** BETA M493 s9: THE CRUCIBLE'S OWN AIR, mounted INSTEAD of the Ather sky (VoxelDayNight) while the Crucible is up
 *  (crucible-zone.ts atherSkyOn): a dark neutral backdrop, no sky dome, fog that starts past the whole City (CRUCIBLE_AIR) so
 *  the map reads from above and from outside the pyramid, and its own plain light (graybox: the gold bell light is later). */
export function CrucibleAir({ bg, fogNear, fogFar }: { bg: string; fogNear: number; fogFar: number }) {
  const scene = useThree(t => t.scene)
  useLayoutEffect(() => {
    const prevBg = scene.background, prevFog = scene.fog
    const fog = new THREE.Fog(bg, fogNear, fogFar)
    scene.background = new THREE.Color(bg); scene.fog = fog
    const w = window as unknown as { __fog?: THREE.Fog; __crucibleAir?: unknown }; w.__fog = fog
    w.__crucibleAir = { bg, near: fog.near, far: fog.far }
    return () => { scene.background = prevBg; scene.fog = prevFog; if (w.__fog === fog) delete w.__fog; delete w.__crucibleAir }
  }, [scene, bg, fogNear, fogFar])
  return <>
    <hemisphereLight args={['#e9e4d8', '#3d3b37', 1.1]} />
    <directionalLight position={[180, 320, 120]} intensity={1.6} />
    <ambientLight intensity={0.25} />
  </>
}
