'use client'
// BETA M380 (assets, 2026-12-03): THE ENEMIES GALLERY, /shimmer/dev/enemies (owner: the /shimmer/dev gate, src/proxy.ts). Desktop only.
// Alex 12-03: "a dedicated enemies tool to replace [the walkers tool] and any other mob tools starting to stack up, so I have a place to
// easily look at mobs and their animations etc, like the spirit gallery but for enemies".
// LEFT: every mob the game spawns (enemies.ts MOBS, keyed off the game's own kind unions). RIGHT: the selected mob on a stage, drawn
// by the game's own bodies (Rootwalker / Vine / Roller / the champion's mantle are the game's components; the walker, flit and pooler
// are drawn off the game's own factories walker-body / flit-body / hollow-body, because their components are private to
// combat-layer.tsx), each act button plays the state the sim would be in, orbit camera, a keeper for scale, and its stats off the
// game's tables. Folds in the old benches: /shimmer/dev/walker and /shimmer/dev/champion redirect here (next.config.ts) with that
// mob selected; their controls live on: ground colour, day / night, front-side-back turn, the keeper's eye (?cam=eye), and the
// champion's A / B / C look bench (?v=). Labels are plain functional UI words (for @lark). window.__enemies for checks.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { MOBS, mobOf, spawnMob, statsOf, phasesOf, phaseAt, applyPhase, windupFor, type Mob, type MobId } from './enemies'
import type { Combat } from '../../open/ather/combat'
import type { GoopWorld } from '../../open/ather/combat-layer'
import { makeWalker, poseWalker, spillGeometry } from '../../open/ather/walker-body'
import { poseFlit, flitMats, flitGeometry, FLIT } from '../../open/ather/flit-body'
import { sprout, poseSprout, lumpyGeometry } from '../../open/ather/hollow-body'
import { sharedGoop } from '../../open/ather/hollow-goop'
import { poolerScale } from '../../open/ather/combat'
import { CHAMP2 } from '../../open/ather/champ2'
import { formScale } from '../../open/ather/hollows2'
import { RootwalkerBody, RootSettles } from '../../open/ather/rootwalker-body'
import { VineBody, RollerBody } from '../../open/ather/rootwalker-variants'
import { Champ2Bodies } from '../../open/ather/champion-view'
import { championGeometry, CHAMP_VARIANTS, type ChampVariant } from '../../open/ather/champion-body'
import { buildKeeper, poseKeeper } from '../../open/shared/keeper-figure'
import { DEFAULT_LOOK } from '../../open/shared/keeper-look'
import { EYE_STAND } from '../../open/shared/locomotion'

type Ref<T> = React.MutableRefObject<T>
const KEEPER_AT = { x: 2.6, z: 1.4 }
const SEEN = { drawn: {} as Record<string, number>, state: '', phase: -1, act: '', mob: '' }

// ── the three bodies combat-layer keeps private, drawn off the game's own factories, posed as combat-layer poses them ──
function WalkerMob({ c, ground }: { c: Ref<Combat>; ground: string }) {
  const g = useRef<THREE.Group>(null), mat = sharedGoop(ground, true, 'skin')
  const W = useMemo(() => makeWalker(mat), [])   // eslint-disable-line react-hooks/exhaustive-deps -- the material follows the ground
  const st = useRef({ tell: 0, fall: 0, walk: 0 })
  useEffect(() => { W.mesh.material = mat }, [W, mat])
  useEffect(() => () => W.dispose(), [W])
  useFrame(({ clock }, dt) => {
    const h = c.current.hollows[0]; if (!h || !g.current) return
    const s = st.current, e = 1 - Math.exp(-dt * 14)
    g.current.position.set(h.x, h.y, h.z); g.current.rotation.y = h.yaw
    g.current.scale.setScalar(h.shed && !h.form ? CHAMP2.crawler.scale : formScale(h))
    const tellTo = h.state === 'windup' ? 1 - h.t / windupFor(h) : 0
    s.tell += (Math.max(0, Math.min(1, tellTo)) - s.tell) * (tellTo > s.tell ? 1 : e)
    s.fall += ((h.state === 'lunge' ? 1 : 0) - s.fall) * e
    s.walk += ((h.state === 'chase' ? 1 : h.state === 'wander' ? 0.45 : 0) - s.walk) * e
    poseWalker(W.bones, { t: clock.elapsedTime, tell: s.tell, fall: s.fall, walk: s.walk, knock: Math.min(1, h.hitFlash * 8) })
    SEEN.drawn.walker = (SEEN.drawn.walker ?? 0) + 1
  })
  return <group ref={g}><primitive object={W.mesh} dispose={null} />
    <mesh position-y={0.03} rotation-x={-Math.PI / 2} geometry={spillGeometry()} dispose={null}><meshBasicMaterial color="#17181b" transparent opacity={0.85} /></mesh></group>
}
function FlitMob({ c, ground }: { c: Ref<Combat>; ground: string }) {
  const g = useRef<THREE.Group>(null), im = useRef<THREE.InstancedMesh>(null), mat = sharedGoop(ground, true), mats = useMemo(flitMats, [])
  useFrame(() => {
    const h = c.current.hollows[0], M = im.current; if (!h || !g.current || !M || !h.flit) return
    g.current.position.set(h.x, h.y, h.z); g.current.rotation.y = h.yaw
    poseFlit(h.flit, mats); for (let i = 0; i < mats.length; i++) M.setMatrixAt(i, mats[i]); M.instanceMatrix.needsUpdate = true
    SEEN.drawn.flit = (SEEN.drawn.flit ?? 0) + 1
  })
  return <group ref={g}><instancedMesh ref={im} args={[flitGeometry(), undefined, FLIT.count]} material={mat} frustumCulled={false} /></group>
}
function SproutMob({ c, ground }: { c: Ref<Combat>; ground: string }) {
  const g = useRef<THREE.Group>(null), im = useRef<THREE.InstancedMesh>(null), mat = sharedGoop(ground, true)
  const S = useMemo(() => sprout('pooler'), []), mats = useMemo(() => S.lumps.map(() => new THREE.Matrix4()), [S])
  const st = useRef({ tell: 0, fall: 0, walk: 0 })
  useFrame(({ clock }, dt) => {
    const h = c.current.hollows[0], M = im.current; if (!h || !g.current || !M) return
    g.current.position.set(h.x, h.y, h.z); g.current.rotation.y = h.yaw; g.current.scale.setScalar(poolerScale(h.mass))
    const s = st.current, e = 1 - Math.exp(-dt * 14), tellTo = h.state === 'windup' ? 1 - h.t / windupFor(h) : 0
    s.tell += (Math.max(0, Math.min(1, tellTo)) - s.tell) * (tellTo > s.tell ? 1 : e)
    s.fall += ((h.state === 'lunge' ? 1 : 0) - s.fall) * e
    s.walk += ((h.state === 'chase' ? 1 : h.state === 'wander' ? 0.45 : 0) - s.walk) * e
    poseSprout(S, { t: clock.elapsedTime, tell: s.tell, fall: s.fall, walk: s.walk, knock: Math.min(1, h.hitFlash * 8) }, mats)
    for (let i = 0; i < mats.length; i++) M.setMatrixAt(i, mats[i]); M.instanceMatrix.needsUpdate = true
    SEEN.drawn.sprout = (SEEN.drawn.sprout ?? 0) + 1
  })
  return <group ref={g}><instancedMesh ref={im} args={[lumpyGeometry(), mat, S.lumps.length]} frustumCulled={false} />
    <mesh position-y={0.03} rotation-x={-Math.PI / 2}><circleGeometry args={[0.55, 9]} /><meshBasicMaterial color="#55585b" transparent opacity={0.55} /></mesh></group>
}
/** the old champion bench's A / B / C looks (champion-body.ts), static, beside the keeper (?v=) */
function ChampLook({ v, free, ground, kh }: { v: ChampVariant; free: boolean; ground: string; kh: number }) {
  const geo = useMemo(() => championGeometry(v, free ? 'free' : 'rooted'), [v, free])
  useFrame(() => { SEEN.drawn.look = (SEEN.drawn.look ?? 0) + 1 })
  return <group scale={CHAMP_VARIANTS[v].keepers * kh}><mesh geometry={geo} material={sharedGoop(ground)} dispose={null} /></group>
}

// ── the director: plays the act by writing the sim's state every frame ──
function Director({ c, mob, act, pooler, onAlive }: { c: Ref<Combat>; mob: Mob; act: string; pooler: number; onAlive: (a: boolean) => void }) {
  const st = useRef({ t0: -1, i: -1, alive: true })
  const P = useMemo(() => phasesOf(mob.id, act, pooler), [mob.id, act, pooler])
  useEffect(() => { st.current = { t0: -1, i: -1, alive: true } }, [P])
  useFrame(({ clock }, dt) => {
    const s = st.current; if (s.t0 < 0) s.t0 = clock.elapsedTime
    const { p, i, left } = phaseAt(P, clock.elapsedTime - s.t0), fresh = i !== s.i; s.i = i
    const C = c.current, h0 = C.hollows[0]
    const alive = applyPhase(C, mob.id, p, left, fresh, Math.min(dt, 0.05), KEEPER_AT)
    if (alive !== s.alive) {   // a beaten Rootwalker: out of the sim with one more settled (rootwalker-body.tsx plays the settle), then back
      s.alive = alive
      if (!alive && h0 && C.roots) { C.roots.settled++; (C as Combat & { __gone?: unknown }).__gone = h0; C.hollows.length = 0 }
      if (alive) { const g = (C as Combat & { __gone?: Combat['hollows'][0] }).__gone; if (g && !C.hollows.length) { g.x = 0; g.z = 0; C.hollows.push(g) } }
      onAlive(alive)
    }
    const h = C.hollows[0]
    SEEN.state = mob.id === 'champion' ? `${C.champ?.state}:${C.champ?.root}:${C.champ?.attack ?? ''}${(C.champ?.rouseP ?? 0) > 0.3 ? ':rousing' : ''}`
      : h ? `${h.state}:${h.root?.act ?? ''}${h.root?.link ? ':linked' : ''}${h.flit && h.flit.zip > 0.5 ? ':zip' : ''}` : 'gone'
    SEEN.phase = i; SEEN.act = act; SEEN.mob = mob.id
  })
  return null
}
function Keeper({ show }: { show: boolean }) {
  const k = useMemo(() => { const b = buildKeeper(DEFAULT_LOOK); poseKeeper(b, 0.4, 0); return b }, [])
  return <primitive object={k.group} position={[KEEPER_AT.x, 0, KEEPER_AT.z]} rotation-y={-Math.PI / 2 - 0.5} visible={show} />
}
function Cam({ eye, frame, look }: { eye: boolean; frame: number; look: number }) {
  const { camera, gl } = useThree(), ctl = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  useEffect(() => {
    if (eye) camera.position.set(KEEPER_AT.x + 0.6, EYE_STAND, KEEPER_AT.z + frame * 1.4)
    else camera.position.set(frame * 0.9, frame * 0.55, frame * 1.9)
    const ty = eye ? Math.max(EYE_STAND, look) : look
    camera.lookAt(0, ty, 0); if (ctl.current) { ctl.current.target.set(0, ty, 0); ctl.current.update() }
  }, [camera, eye, frame, look])
  useEffect(() => { (window as unknown as { __enemiesGl?: unknown }).__enemiesGl = () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles }) }, [gl])
  return <OrbitControls ref={ctl} makeDefault enableDamping={false} />
}

/** how tall each body stands (m), to frame the stage */
const FRAME: Record<MobId, number> = { walker: 2, flit: 3, pooler: 1.6, crawler: 1.8, stalker: 2, warden: 2.4, champion: 6.5, rootwalker: 3.2, vine: 3, roller: 2.4 }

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
    ;(window as unknown as { __enemies?: unknown }).__enemies = { count: MOBS.length, ids: MOBS.map(m => m.id), mob: mob.id, act, acts: mob.acts.map(a => a.id), stats, seen: SEEN,
      gl: () => (window as unknown as { __enemiesGl?: () => unknown }).__enemiesGl?.() }
  }, [mob, act, stats])
  const pick = (m: Mob) => { setMob(m); setAct(m.acts[0].id); setLook(null) }
  const showLook = mob.id === 'champion' && look
  const frame = FRAME[mob.id] * (mob.id === 'pooler' ? poolerScale(pooler) * 2 : 1)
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
            {showLook ? <ChampLook v={look} free={act === 'free'} ground={ground} kh={kh} /> : <>
              <Director c={c} mob={mob} act={act} pooler={pooler} onAlive={setAlive} />
              {mob.body === 'walker' && <WalkerMob c={c} ground={ground} />}
              {mob.body === 'flit' && <FlitMob c={c} ground={ground} />}
              {mob.body === 'sprout' && <SproutMob c={c} ground={ground} />}
              {mob.body === 'champion' && <Champ2Bodies c={c} world={world} heightAt={() => 0} />}
              {mob.body === 'root' && alive && <RootwalkerBody c={c} id={c.current.hollows[0]?.id ?? 1} />}
              {mob.body === 'root' && <RootSettles />}
              {mob.body === 'vine' && <VineBody c={c} id={c.current.hollows[0]?.id ?? 1} />}
              {mob.body === 'roller' && <RollerBody c={c} id={c.current.hollows[0]?.id ?? 1} />}
            </>}
          </group>
          <Keeper show={keeper} />
          <Cam eye={eye} frame={showLook ? CHAMP_VARIANTS[look].keepers * kh * 1.3 : frame} look={(showLook ? CHAMP_VARIANTS[look].keepers * kh : FRAME[mob.id]) * 0.45} />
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
