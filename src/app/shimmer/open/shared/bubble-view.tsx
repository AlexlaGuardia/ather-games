'use client'
// BETA M451 THRESHOLD = AN INSTANT BUBBLE, the page half (rules + wire: shared/bubble.ts). Mounted inside a page's Canvas (the Ather
// page: the plot, the Glade, the Wilds). While mounted, a Threshold cast (use-casts.ts) comes here: on the next frame the bubble goes
// on the chord mate under the crosshair within its range, or on the caster, and the room is told. Each frame: answer what the room
// says, tell the room when the bubble around ME is spent, draw every bubble on its wearer.
// The blows: combat-layer hands wornBubble() to the Wilds' Combat each frame and combat.ts hurtKeeper drains it FIRST (the store's own
// object, so the drain is the store's). `net` = relay over the open-world socket; `chord` = in a chord (only then is a mate a target).
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { openNet, openPeers } from './open-mp'
import { hudSay } from './game-hud'
import { freshBubbles, putBubble, liveBubbles, wornBy, pickWearer, dropBubble, bubbleAlpha, encodePut, decodePut, hearPut, casterOf,
  PUT_KIND, POP_KIND, type Bubble, type Mate } from './bubble'

const now = () => performance.now() / 1000
const st = freshBubbles()
let mounted = 0, selfId = 'me'
let checkSecs = 0   // automation only (__bubble.secs): a slow check box (EliteDesk swiftshader, a frame every 1-3 s) holds bubbles longer
let cam: THREE.Camera | null = null, mates: () => Mate[] = () => []
let waiting: { hp: number; secs: number; range: number; label: string }[] = []
const stats = { thrown: 0, onMate: 0, onSelf: 0, popped: 0, heardPuts: 0, heardPops: 0 }

/** use-casts calls this on a Threshold cast: true = the view is here and throws it; false = nothing here to hold it */
export function throwBubble(sp: { fieldHp: number; areaSecs: number; castRange: number; label: string }): boolean {
  if (!mounted) return false
  waiting.push({ hp: sp.fieldHp, secs: checkSecs || sp.areaSecs, range: sp.castRange, label: sp.label }); return true
}
/** the bubble wrapping THIS keeper now (the store's object: a drain on it is the store's), or null. The Wilds' combat reads it each frame. */
export function wornBubble(): Bubble | null { return mounted ? wornBy(st, selfId, now()) : null }

const MAX = 6
const GEO = new THREE.SphereGeometry(1, 24, 16)
const COLOUR = '#bfe6ff', RIM = '#ffe2a8'
const R = 1.1, CY = 0.95

export function BubbleView({ me, ground, net, chord }: {
  me: () => { x: number; z: number } | null
  ground: (x: number, z: number) => number
  net: boolean
  chord: boolean
}) {
  const p = useRef({ me, ground, net, chord }); p.current = { me, ground, net, chord }
  const meshes = useRef<THREE.Group[]>([])
  const self = () => (p.current.net ? openNet()?.self : '') || 'me'
  const relay = (kind: string, data: unknown) => { const n = p.current.net ? openNet() : null; if (n) n.relay(kind, data) }
  const at = (id: string): { x: number; y: number; z: number } | null => {
    if (id === self()) { const m = p.current.me(); return m ? { x: m.x, y: p.current.ground(m.x, m.z), z: m.z } : null }
    const q = openPeers().current?.get(id)
    return q ? { x: q.x, y: Number.isFinite(q.y) ? q.y : p.current.ground(q.x, q.z), z: q.z } : null
  }

  useEffect(() => {
    mounted++
    const g = window as unknown as { __bubble?: unknown }
    g.__bubble = { list: () => liveBubbles(st, now()).map(b => ({ caster: b.caster, wearer: b.wearer, hp: +b.hp.toFixed(2), max: b.max, left: +(b.until - now()).toFixed(2) })),
      worn: () => { const b = wornBubble(); return b ? { caster: b.caster, hp: +b.hp.toFixed(2), max: b.max, left: +(b.until - now()).toFixed(2) } : null },
      stats: () => ({ ...stats }), self: () => self(),
      secs: (n: number) => { if (navigator.webdriver && n >= 0 && n <= 30) checkSecs = n; return checkSecs },
      aim: (range = 6) => { const m = p.current.me(); if (!cam || !m) return null; const d = new THREE.Vector3(); cam.getWorldDirection(d); return pickWearer(mates(), cam.position, d, m, range, selfId) } }   // checks READ only (scripts/m451-threshold-bubble-check.mts)
    return () => { mounted--; waiting = []; st.bubbles.clear(); if (!mounted) delete g.__bubble }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // hearing: (re)subscribe whenever the page's socket hands a new relay (mend-orbs-view.tsx's shape)
  const heard = useRef<{ on: unknown; off: () => void } | null>(null)
  useEffect(() => () => { heard.current?.off(); heard.current = null }, [])
  const acc = useRef(1)

  useFrame((state, dt) => {
    const t = now()
    selfId = self(); cam = state.camera
    mates = () => { const out: Mate[] = []; if (p.current.chord && p.current.net) for (const q of openPeers().current?.values() ?? []) out.push({ id: q.id, x: q.x, y: q.y, z: q.z }); return out }
    if ((acc.current += dt) >= 0.5) {
      acc.current = 0
      const n = p.current.net ? openNet() : null, on = n?.onRelay ?? null
      if (heard.current?.on !== on) {
        heard.current?.off(); heard.current = null
        if (n && on) heard.current = { on, off: on(m => {
          if (m.kind === PUT_KIND) { const b = decodePut(m.data, m.from, now()); if (b) { hearPut(st, b); stats.heardPuts++ } }
          else if (m.kind === POP_KIND) { const c = casterOf(m.data); if (c !== null) { const b = st.bubbles.get(c); if (b && b.wearer === m.from) { dropBubble(st, c); stats.heardPops++ } } }
        }) }
      }
    }
    // a waiting throw: the mate under the crosshair in range, else me
    const m0 = p.current.me()
    if (waiting.length && m0) {
      const cam = state.camera, dir = new THREE.Vector3(); cam.getWorldDirection(dir)
      const list = mates()
      for (const w of waiting) {
        const who = pickWearer(list, cam.position, dir, m0, w.range, selfId)
        const b = putBubble(st, selfId, who, w.hp, w.secs, t)
        relay(PUT_KIND, encodePut(b, t))
        stats.thrown++
        if (who === selfId) { stats.onSelf++; hudSay(w.label, 'item') }
        else { stats.onMate++; hudSay(`${w.label} · ${openPeers().current?.get(who)?.name ?? ''}`.replace(/ · $/, ''), 'item') }
      }
      waiting = []
    }
    // the bubble around ME spent (combat.ts drained it): it goes, and the room hears it
    for (const b of st.bubbles.values()) if (b.wearer === selfId && b.hp <= 0) { st.bubbles.delete(b.caster); relay(POP_KIND, { c: b.caster }); stats.popped++ }
    // draw
    const list = liveBubbles(st, t)
    meshes.current.forEach((g, j) => {
      if (!g) return
      const b = list[j], w = b ? at(b.wearer) : null
      g.visible = !!(b && w)
      if (!b || !w) return
      g.position.set(w.x, w.y + CY, w.z)
      const a = bubbleAlpha(b, t), k = b.max > 0 ? b.hp / b.max : 0, wob = 1 + Math.sin(t * 3 + j) * 0.015
      g.scale.setScalar(R * wob)
      ;(g.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = (0.08 + 0.12 * k) * a
      ;(g.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = (0.25 + 0.35 * k) * a
    })
  })

  return (
    <group>
      {Array.from({ length: MAX }, (_, j) => (
        <group key={j} ref={g => { if (g) meshes.current[j] = g }} visible={false}>
          <mesh geometry={GEO}><meshBasicMaterial color={COLOUR} transparent depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
          <mesh geometry={GEO} scale={1.01}><meshBasicMaterial color={RIM} transparent depthWrite={false} toneMapped={false} wireframe blending={THREE.AdditiveBlending} /></mesh>
        </group>
      ))}
    </group>
  )
}
