'use client'
// BETA M380 (assets, 2026-12-03): THE ENEMIES GALLERY, /shimmer/dev/enemies (owner: the /shimmer/dev gate, src/proxy.ts). Desktop only.
// Alex 12-03: "a dedicated enemies tool to replace [the walkers tool] and any other mob tools starting to stack up, so I have a place to
// easily look at mobs and their animations etc, like the spirit gallery but for enemies".
// LEFT: every mob the game spawns (enemies.ts MOBS, keyed off the game's own kind unions). RIGHT: the selected mob on a stage, drawn
// by the game's own bodies (Rootwalker / Vine / Roller / the champion's mantle, and since M380 s2 combat-layer's own WalkerBody /
// FlitBody / SproutBody + Dispersals), each act button plays the state the sim would be in (Death plays the mob's own death), an orbit
// camera auto-framed by the mob's drawn bounds, a keeper for scale standing clear of it, and its stats off the
// game's tables. Folds in the old benches: /shimmer/dev/walker and /shimmer/dev/champion redirect here (next.config.ts) with that
// mob selected; their controls live on: ground colour, day / night, front-side-back turn, the keeper's eye (?cam=eye), and the
// champion's A / B / C look bench (?v=). Labels are plain functional UI words (for @lark). window.__enemies for checks.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { MOBS, mobOf, spawnMob, statsOf, phasesOf, phaseAt, applyPhase, WALK_R, NODE, FLAT, deathOf, fallChampion, stepDeath, crumbleProg, type Mob } from './enemies'
import type { Combat } from '../../open/ather/combat'
import { WalkerBody, FlitBody, SproutBody, Dispersals, DISPERSE_SEEN, type GoopWorld, type Dispersal } from '../../open/ather/combat-layer'   // M380 s2: the game's own Hollow bodies + their death
import { sharedGoop } from '../../open/ather/hollow-goop'
import { RootwalkerBody, RootSettles } from '../../open/ather/rootwalker-body'
import { VineBody, RollerBody } from '../../open/ather/rootwalker-variants'
import { Champ2Bodies } from '../../open/ather/champion-view'
import { InfectMask, CrumbleBits, CRUMBLE_SEEN } from '../../open/ather/champ-crumble-view'   // M380 s3: the champion's real death, the M252 ground crumble
import { championGeometry, CHAMP_VARIANTS, type ChampVariant } from '../../open/ather/champion-body'
import { buildKeeper, poseKeeper } from '../../open/shared/keeper-figure'
import { DEFAULT_LOOK } from '../../open/shared/keeper-look'
import { EYE_STAND } from '../../open/shared/locomotion'

type Ref<T> = React.MutableRefObject<T>
const KEEPER_AT = { x: 2.6, z: 1.4 }
const SEEN = { drawn: {} as Record<string, number>, state: '', phase: -1, act: '', mob: '', /** M380 s2: deaths played (a Dispersal fed / a Rootwalker settled) */ deaths: 0 }

/** the old champion bench's A / B / C looks (champion-body.ts), static, beside the keeper (?v=) */
function ChampLook({ v, free, ground, kh }: { v: ChampVariant; free: boolean; ground: string; kh: number }) {
  const geo = useMemo(() => championGeometry(v, free ? 'free' : 'rooted'), [v, free])
  useFrame(() => { SEEN.drawn.look = (SEEN.drawn.look ?? 0) + 1 })
  return <group scale={CHAMP_VARIANTS[v].keepers * kh}><mesh geometry={geo} material={sharedGoop(ground)} dispose={null} /></group>
}

// ── the director: plays the act by writing the sim's state every frame ──
/** M380 s2: a DEATH takes the mob out of the sim the way the game does (the sim drops the dead at once) and plays its own death
 *  where it stood: a Hollow's Dispersal (combat-layer's own, fed as the layer feeds it on a kill), the champion the same bloom, a
 *  Rootwalker one more settled (rootwalker-body.tsx RootSettles). The act loops, so it is put back for the next go. */
function Director({ c, mob, act, pooler, ground, dispersals, onAlive }: { c: Ref<Combat>; mob: Mob; act: string; pooler: number; ground: string; dispersals: Ref<Dispersal[]>; onAlive: (a: boolean) => void }) {
  const st = useRef({ t0: -1, i: -1, alive: true })
  const gone = useRef<{ h?: Combat['hollows'][0]; ch?: Combat['champ'] } | null>(null)
  const P = useMemo(() => phasesOf(mob.id, act, pooler), [mob.id, act, pooler])
  useEffect(() => { st.current.t0 = -1; st.current.i = -1 }, [P])
  useFrame(({ clock }, dt) => {
    const s = st.current; if (s.t0 < 0) s.t0 = clock.elapsedTime
    const { p, i, left } = phaseAt(P, clock.elapsedTime - s.t0), fresh = i !== s.i; s.i = i
    const C = c.current, g = gone.current
    if (g && !p.gone) {   // back for the next go
      if (g.h && !C.hollows.length) { g.h.x = 0; g.h.z = 0; g.h.hp = g.h.maxHp; C.hollows.push(g.h) }
      if (g.ch && !C.champ) { C.champ = g.ch; C.crumbles = [] }   // its ground whole again for the next go
      gone.current = null
    }
    const alive = applyPhase(C, mob.id, p, left, fresh, Math.min(dt, 0.05), KEEPER_AT)
    if (!alive && !gone.current) {
      const h0 = C.hollows[0], ch = C.champ, how = deathOf(mob.id)
      if (how === 'crumble') { if (ch && fallChampion(C)) SEEN.deaths++ }   // M380 s3: champion.ts's fall: dropChamp + startCrumble (no bloom)
      else if (how === 'disperse' && h0) { dispersals.current.push({ x: h0.x, y: h0.y, z: h0.z, at: performance.now() / 1000, colour: ground }); SEEN.deaths++ }
      else if (how === 'settle' && h0 && C.roots) { C.roots.settled++; SEEN.deaths++ }
      gone.current = { h: h0, ch }; C.hollows.length = 0; if (ch) C.champ = undefined
    }
    stepDeath(C, Math.min(dt, 0.25))   // the game's stepCrumbles: the fallen champion's ground crumbling (on the wall clock like the act's phases, so a slow box still sees it through)
    if (alive !== s.alive) { s.alive = alive; onAlive(alive) }
    const h = C.hollows[0]
    SEEN.state = mob.id === 'champion' ? `${C.champ?.state}:${C.champ?.root}:${C.champ?.attack ?? ''}${(C.champ?.rouseP ?? 0) > 0.3 ? ':rousing' : ''}`
      : h ? `${h.state}:${h.root?.act ?? ''}${h.root?.link ? ':linked' : ''}${h.flit && h.flit.zip > 0.5 ? ':zip' : ''}` : 'gone'
    SEEN.phase = i; SEEN.act = act; SEEN.mob = mob.id
  })
  return null
}
function Keeper({ show }: { show: boolean }) {
  const k = useMemo(() => { const b = buildKeeper(DEFAULT_LOOK); poseKeeper(b, 0.4, 0); return b }, [])
  useFrame(() => { k.group.position.set(KEEPER_AT.x, 0, KEEPER_AT.z) })   // the framer moves it out past a big mob
  return <primitive object={k.group} rotation-y={-Math.PI / 2 - 0.5} visible={show} />
}

// ── M380 s2: auto-frame by the mob's DRAWN bounds (Alex's nit: on a big mob the scale keeper stood too close to the camera) ──
/** the world box of everything VISIBLE under `root` (posed instanced / skinned meshes re-measured) */
const _b = new THREE.Box3()
function visibleBox(root: THREE.Object3D, out: THREE.Box3): THREE.Box3 {
  out.makeEmpty(); root.updateWorldMatrix(true, true)
  const walk = (o: THREE.Object3D) => {
    if (!o.visible) return
    const m = o as THREE.Mesh & { computeBoundingBox?: () => void; boundingBox?: THREE.Box3 | null }
    if (m.isMesh && m.geometry) {
      let local: THREE.Box3 | null | undefined
      if ((m as unknown as THREE.InstancedMesh).isInstancedMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh) { m.computeBoundingBox?.(); local = m.boundingBox }
      else { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); local = m.geometry.boundingBox }
      if (local && !local.isEmpty()) out.union(_b.copy(local).applyMatrix4(m.matrixWorld))
    }
    for (const k of o.children) walk(k)
  }
  walk(root); return out
}
/** what the framer fitted: the mob's footprint radius + height (m), and how many fits it took */
const FIT = { r: 0, h: 0, fits: 0, user: false }
const FOV = 38, DIR = new THREE.Vector3(0.45, 0.3, 1).normalize()
function Framer({ mobRef, eye, fitKey, kh }: { mobRef: Ref<THREE.Group | null>; eye: boolean; fitKey: string; kh: number }) {
  const { camera, gl } = useThree(), controls = useThree(st => st.controls) as unknown as (THREE.EventDispatcher<{ start: object }> & { target: THREE.Vector3; update: () => void }) | null
  const st = useRef({ t0: -1, next: 0 }), box = useMemo(() => new THREE.Box3(), [])
  useEffect(() => { st.current = { t0: -1, next: 0 }; FIT.r = 0; FIT.h = 0; FIT.fits = 0; FIT.user = false; KEEPER_AT.x = WALK_R + 0.4 }, [fitKey, eye])
  useEffect(() => { if (!controls) return; const f = () => { FIT.user = true }; controls.addEventListener('start', f); return () => controls.removeEventListener('start', f) }, [controls])
  useFrame(({ clock }) => {
    const s = st.current, t = clock.elapsedTime; if (s.t0 < 0) s.t0 = t
    if (t - s.t0 > 3 || t < s.next || FIT.user || !mobRef.current) return   // fits over the first 3 s (a glb lands late), never after the user orbits
    s.next = t + 0.25
    visibleBox(mobRef.current, box); if (box.isEmpty()) return
    const r = Math.min(14, Math.max(0.4, -box.min.x, box.max.x, -box.min.z, box.max.z)), h = Math.min(20, Math.max(0.5, box.max.y))
    if (FIT.fits && Math.abs(r - FIT.r) < 0.05 * FIT.r && Math.abs(h - FIT.h) < 0.05 * FIT.h) return
    FIT.r = r; FIT.h = h; FIT.fits++
    KEEPER_AT.x = Math.max(WALK_R + 0.4, r + 0.9)   // beside the mob, never inside it (and clear of a walk's circle)
    const H = Math.max(h, kh), x0 = -r, x1 = KEEPER_AT.x + 0.5, z = Math.max(r, KEEPER_AT.z + 0.5)
    const cx = (x0 + x1) / 2, cy = H / 2, R = 0.5 * Math.hypot(x1 - x0, H, 2 * z)
    const dist = R / Math.sin((FOV / 2) * Math.PI / 180)
    let ty: number
    if (eye) { camera.position.set(KEEPER_AT.x + 0.6, EYE_STAND, KEEPER_AT.z + Math.max(2, h * 1.4)); ty = Math.max(EYE_STAND, h * 0.45); camera.lookAt(0, ty, 0) }
    else { camera.position.set(cx, cy, 0).addScaledVector(DIR, dist); ty = cy; camera.lookAt(cx, cy, 0) }
    if (controls) { controls.target.set(eye ? 0 : cx, ty, 0); controls.update() }
  })
  useEffect(() => {
    const w = window as unknown as { __enemiesGl?: unknown; __enemiesFrame?: unknown }
    w.__enemiesGl = () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles })
    /** the fit, and whether the mob's box and the keeper both project inside the view (NDC within +-1) */
    w.__enemiesFrame = () => {
      const m = mobRef.current ? visibleBox(mobRef.current, new THREE.Box3()) : new THREE.Box3()
      const k = new THREE.Box3(new THREE.Vector3(KEEPER_AT.x - 0.3, 0, KEEPER_AT.z - 0.3), new THREE.Vector3(KEEPER_AT.x + 0.3, kh, KEEPER_AT.z + 0.3))
      const inView = (b: THREE.Box3) => { if (b.isEmpty()) return false; b.min.y = Math.max(0, b.min.y); const v = new THREE.Vector3(); camera.updateMatrixWorld()
        for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera); if (Math.abs(v.x) > 1.001 || Math.abs(v.y) > 1.001) return false } return true }
      const kd = camera.position.distanceTo(new THREE.Vector3(KEEPER_AT.x, kh / 2, KEEPER_AT.z)), md = camera.position.distanceTo(m.isEmpty() ? new THREE.Vector3() : m.getCenter(new THREE.Vector3()))
      return { ...FIT, keeperX: KEEPER_AT.x, mobIn: inView(m.clone()), keeperIn: inView(k), keeperDist: kd, mobDist: md, outside: KEEPER_AT.x - 0.3 > Math.max(-m.min.x, m.max.x, 0) }
    }
  }, [gl, camera, mobRef, kh])
  return <OrbitControls makeDefault enableDamping={false} />
}


export default function EnemiesGallery() {
  const [q, setQ] = useState<URLSearchParams | null>(null)
  useEffect(() => setQ(new URLSearchParams(window.location.search)), [])
  if (!q) return null
  return <Gallery q={q} />
}
const OLD_ACT: Record<string, string> = { rest: 'idle', tell: 'lunge', fall: 'lunge', walk: 'walk', knock: 'hit' }   // the walker bench's ?act=

function Gallery({ q }: { q: URLSearchParams }) {
  const [mob, setMob] = useState<Mob>(() => mobOf(q.get('mob')))
  const [act, setAct] = useState<string>(() => { const a = q.get('act'), m = mobOf(q.get('mob')); const id = a ? OLD_ACT[a] ?? a : q.get('pose') === 'free' ? 'free' : ''; return m.acts.some(x => x.id === id) ? id : m.acts[0].id })
  const [pooler, setPooler] = useState(1)
  const [ground, setGround] = useState('#' + (q.get('ground') ?? '9cc46a'))
  const [night, setNight] = useState(q.get('time') === 'night')
  const [eye, setEye] = useState(q.get('cam') === 'eye')
  const [keeper, setKeeper] = useState(true)
  const [turn, setTurn] = useState(Number(q.get('turn') ?? (q.get('turns') ?? '0').split(',')[0]) || 0)
  const [look, setLook] = useState<ChampVariant | null>(() => { const v = q.get('v')?.toUpperCase(); return v && v in CHAMP_VARIANTS ? v as ChampVariant : null })
  const [alive, setAlive] = useState(true)
  const c = useRef<Combat>(spawnMob(mob.id))
  const [gen, setGen] = useState(0)
  useEffect(() => { c.current = spawnMob(mob.id, { mass: pooler }); setAlive(true); setGen(g => g + 1) }, [mob.id, pooler])
  const world = useRef<GoopWorld>({ groundAt: () => ground, nodes: [] })
  world.current = { groundAt: () => ground, nodes: [] }
  const stats = useMemo(() => statsOf(mob.id, pooler), [mob.id, pooler])
  const kh = useMemo(() => buildKeeper(DEFAULT_LOOK).height, [])
  useEffect(() => {
    const u = new URL(window.location.href); u.searchParams.set('mob', mob.id); u.searchParams.set('act', act); window.history.replaceState(null, '', u)
    ;(window as unknown as { __enemies?: unknown }).__enemies = { count: MOBS.length, ids: MOBS.map(m => m.id), mob: mob.id, act, acts: mob.acts.map(a => a.id), stats, seen: SEEN, dispersed: () => ({ ...DISPERSE_SEEN }), crumble: () => ({ ...CRUMBLE_SEEN, prog: crumbleProg(c.current) }), frame: () => (window as unknown as { __enemiesFrame?: () => unknown }).__enemiesFrame?.(),
      gl: () => (window as unknown as { __enemiesGl?: () => unknown }).__enemiesGl?.() }
  }, [mob, act, stats])
  const pick = (m: Mob) => { setMob(m); setAct(m.acts[0].id); setLook(null) }
  const showLook = mob.id === 'champion' && look
  const mobRef = useRef<THREE.Group | null>(null), dispersals = useRef<Dispersal[]>([])
  const hid = useMemo(() => c.current.hollows[0]?.id ?? 1, [gen])   // eslint-disable-line react-hooks/exhaustive-deps -- c is respawned with gen
  const btn = (on: boolean) => `px-3 py-1.5 rounded-md border text-[13px] transition-all ${on ? 'border-amber-300/70 bg-amber-300/15 text-white' : 'border-white/10 bg-white/[0.03] text-white/75 hover:border-white/30 hover:text-white'}`
  let group = ''
  return (
    <div className="flex h-[100dvh] bg-[#101216] text-white" data-bench="enemies">
      <aside className="w-[230px] shrink-0 border-r border-white/10 overflow-y-auto py-3" data-mob-list>
        <h1 className="px-4 font-display text-xl text-gold tracking-wide mb-2">Enemies <span className="text-[11px] text-white/40 tabular-nums">{MOBS.length}</span></h1>
        {MOBS.map(m => { const head = m.group !== group; group = m.group
          return <div key={m.id}>{head && <div className="px-4 mt-3 mb-1 text-[10px] uppercase tracking-[0.16em] text-white/35">{m.group}</div>}
            <button data-mob={m.id} onClick={() => pick(m)} className={`block w-full text-left px-4 py-1.5 text-[14px] ${m.id === mob.id ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'}`}>{m.label}</button></div> })}
      </aside>
      <main className="flex-1 relative">
        <Canvas key={gen} camera={{ fov: 38, near: 0.1, far: 400 }}>
          <color attach="background" args={[night ? '#0a0f24' : '#cfe3ef']} />
          {night ? <><hemisphereLight args={['#33406a', '#10131c', 0.5]} /><directionalLight position={[-4, 9, -6]} intensity={0.35} color="#b8c4ff" /></>
            : <><hemisphereLight args={['#cfe3ef', '#7d9455', 0.9]} /><directionalLight position={[3, 6, 4]} intensity={1.15} /></>}
          <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[300, 300]} /><meshStandardMaterial color={night ? '#26331f' : ground} roughness={1} /></mesh>
          <group rotation-y={turn * Math.PI / 180}>
            <group ref={mobRef}>
            {showLook ? <ChampLook v={look} free={act === 'free'} ground={ground} kh={kh} /> : <>
              <Director c={c} mob={mob} act={act} pooler={pooler} ground={ground} dispersals={dispersals} onAlive={setAlive} />
              {/* M380 s2: the game's own Hollow bodies (combat-layer.tsx), mounted while the sim has the mob, as the layer mounts them */}
              {mob.body === 'walker' && alive && <WalkerBody c={c} id={hid} world={world} />}
              {mob.body === 'flit' && alive && <FlitBody c={c} id={hid} world={world} />}
              {mob.body === 'sprout' && alive && <SproutBody c={c} id={hid} kind="pooler" world={world} />}
              {mob.body === 'champion' && <Champ2Bodies c={c} world={world} heightAt={() => 0} />}
              {mob.body === 'root' && alive && <RootwalkerBody c={c} id={hid} />}
              {mob.body === 'vine' && <VineBody c={c} id={hid} />}
              {mob.body === 'roller' && <RollerBody c={c} id={hid} />}
            </>}
            </group>
            {mob.body === 'root' && <RootSettles />}
            <Dispersals list={dispersals} />
            {/* M380 s3: the champion's infected ground (combat-layer mounts one per node), outside the framed group: it is 60 m wide */}
            {mob.body === 'champion' && !showLook && <><InfectMask n={NODE} T={FLAT} c={c} cleared={() => !c.current.champ} /><CrumbleBits c={c} /></>}
          </group>
          <Keeper show={keeper} />
          <Framer mobRef={mobRef} eye={eye} fitKey={`${mob.id}|${pooler}|${look ?? ''}|${turn}|${gen}`} kh={kh} />
        </Canvas>
        <div className="absolute left-4 top-3 right-4 flex flex-wrap items-center gap-1.5" data-acts>
          <span className="mr-2 font-display text-2xl tracking-wide" style={{ color: night ? '#dfe6ff' : '#1c2430' }}>{mob.label}</span>
          {mob.acts.map(a => <button key={a.id} data-act={a.id} onClick={() => setAct(a.id)} className={btn(a.id === act)}>{a.label}</button>)}
        </div>
        <div className="absolute left-4 bottom-4 w-[380px] rounded-lg bg-black/65 border border-white/10 p-3 text-[13px] leading-relaxed" data-stats>
          <div><span className="text-white/45 w-16 inline-block">HP</span><span data-stat="hp">{stats.hp}</span></div>
          <div><span className="text-white/45 w-16 inline-block">Speed</span><span data-stat="speed">{stats.speed}</span></div>
          <div><span className="text-white/45 w-16 inline-block">Damage</span><span data-stat="damage">{stats.damage}</span></div>
          <div><span className="text-white/45 w-16 inline-block">Drops</span><span data-stat="drops">{stats.drops}</span></div>
          <div className="text-[11px] text-white/40 mt-1">{mob.code}{mob.flag ? ` · in game behind ${mob.flag}` : ''}</div>
        </div>
        <div className="absolute right-4 bottom-4 flex flex-col items-end gap-1.5 text-[12px]" data-controls>
          <div className="flex gap-1.5">{[0, 90, 180].map(d => <button key={d} onClick={() => setTurn(d)} className={btn(turn === d)}>{d === 0 ? 'Front' : d === 90 ? 'Side' : 'Back'}</button>)}</div>
          <div className="flex gap-1.5">
            <button onClick={() => setNight(!night)} className={btn(night)}>Night</button>
            <button onClick={() => setEye(!eye)} className={btn(eye)}>Keeper eye</button>
            <button onClick={() => setKeeper(!keeper)} className={btn(keeper)}>Keeper</button>
            <label className="flex items-center gap-1 text-white/60">Ground <input type="color" value={ground} onChange={e => setGround(e.target.value)} className="w-7 h-6 bg-transparent" /></label>
          </div>
          {mob.id === 'pooler' && <div className="flex gap-1.5 items-center text-white/60">Mass {[1, 2, 4, 8].map(m => <button key={m} onClick={() => setPooler(m)} className={btn(pooler === m)}>{m}</button>)}</div>}
          {mob.id === 'champion' && <div className="flex gap-1.5 items-center text-white/60">Look bench {(['A', 'B', 'C'] as ChampVariant[]).map(v => <button key={v} data-look={v} onClick={() => setLook(look === v ? null : v)} className={btn(look === v)}>{v}</button>)}</div>}
        </div>
      </main>
    </div>
  )
}
