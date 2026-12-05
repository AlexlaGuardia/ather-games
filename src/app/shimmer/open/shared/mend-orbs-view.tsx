'use client'
// BETA M434 MEND ORBS, the page half (rules + wire: shared/mend-orbs.ts). Mounted inside a page's Canvas (the Ather page: the
// plot, the Glade, the Wilds). While mounted, a Mend cast (use-casts.ts) drops orbs here instead of healing on the spot; a page
// without this view keeps the old instant self-heal. Each frame: lay any waiting drop at the keeper's feet (and tell the room),
// take the orb the keeper touches when below full health (own orb = at once; a mate's = ask its owner), draw what stands.
// `net` = relay over the open-world socket (false in a cluster room: its frames differ, so orbs stay local there).
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { openNet } from './open-mp'
import { play } from './sfx'
import { hudSay } from './game-hud'
import { freshOrbs, spawnOrbs, liveOrbs, touched, grant, healOf, orbAlpha, encodeOrb, decodeOrb, hearOrb, idOf, byOf, orbKey,
  ORB_KIND, TAKE_KIND, GONE_KIND, MEND_ORBS, type Orb } from './mend-orbs'

const now = () => performance.now() / 1000
const st = freshOrbs()
let mounted = 0
let waiting: { heal: number; label: string }[] = []
const stats = { drops: 0, taken: 0, healed: 0, asked: 0, granted: 0 }

/** use-casts calls this on a Mend cast: true = the orbs view is here and takes the heal (as orbs); false = heal on the spot as before */
export function dropMendOrbs(heal: number, label: string): boolean {
  if (!mounted) return false
  waiting.push({ heal, label }); return true
}

const MAX = 24
const GEO = new THREE.SphereGeometry(0.2, 16, 12), HALO = new THREE.SphereGeometry(0.38, 16, 12)
const COLOUR = '#8fe3a0'

export function MendOrbs({ me, ground, vitals, heal, net }: {
  me: () => { x: number; z: number; yaw?: number } | null
  ground: (x: number, z: number) => number
  vitals: () => { hp: number; hpMax: number }
  heal: (n: number) => void
  net: boolean
}) {
  const p = useRef({ me, ground, vitals, heal, net }); p.current = { me, ground, vitals, heal, net }
  const meshes = useRef<THREE.Group[]>([])
  const self = () => (p.current.net ? openNet()?.self : '') || 'me'
  const relay = (kind: string, data: unknown, to?: string) => { const n = p.current.net ? openNet() : null; if (n) n.relay(kind, data, to) }
  const take = (o: Orb) => {
    const v = p.current.vitals(), n = healOf(o, v)
    if (n > 0) p.current.heal(n)
    stats.taken++; stats.healed += n
    play('move-mend-impact')
    hudSay(`Mend · +${n}`, 'item')
  }

  useEffect(() => {
    mounted++
    const g = window as unknown as { __mendOrbs?: unknown }
    g.__mendOrbs = { list: () => liveOrbs(st, now()).map(o => ({ key: o.key, owner: o.owner, x: o.x, y: o.y, z: o.z, amount: o.amount, left: +(o.expiresAt - now()).toFixed(2), life: +(o.expiresAt - (o.laidAt ?? o.expiresAt)).toFixed(2), pending: !!o.pending })),
      stats: () => ({ ...stats }), self: () => self(),
      secs: (n: number) => { if (navigator.webdriver && n > 0 && n <= 60) MEND_ORBS.secs = n; return MEND_ORBS.secs },   // automation only: a slow check box (EliteDesk swiftshader frames take seconds) holds orbs longer for its touch legs
      vitals: () => { const v = p.current.vitals(); return { hp: v.hp, hpMax: v.hpMax } } }   // checks READ only (m434-mend-orbs-check)
    return () => { mounted--; waiting = []; st.orbs.clear(); if (!mounted) delete g.__mendOrbs }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // hearing: (re)subscribe whenever the page's socket hands a new relay (party-ping-view.tsx's shape)
  const heard = useRef<{ on: unknown; off: () => void } | null>(null)
  useEffect(() => () => { heard.current?.off(); heard.current = null }, [])
  const acc = useRef(1)

  useFrame((_, dt) => {
    const t = now()
    if ((acc.current += dt) >= 0.5) {
      acc.current = 0
      const n = p.current.net ? openNet() : null, on = n?.onRelay ?? null
      if (heard.current?.on !== on) {
        heard.current?.off(); heard.current = null
        if (n && on) heard.current = { on, off: on(m => {
          if (m.kind === ORB_KIND) { const o = decodeOrb(m.data, m.from, now()); if (o) hearOrb(st, o) }
          else if (m.kind === TAKE_KIND) {   // I own it: first ask wins
            const i = idOf(m.data); if (i === null) return
            const o = grant(st, orbKey(self(), i), now())
            if (o) { stats.granted++; relay(GONE_KIND, { i, by: m.from }) }
          } else if (m.kind === GONE_KIND) {
            const i = idOf(m.data); if (i === null) return
            const key = orbKey(m.from, i), o = st.orbs.get(key)
            st.orbs.delete(key)
            if (o && byOf(m.data) === self()) take(o)
          }
        }) }
      }
    }
    // a waiting drop lands at the keeper's feet
    const at = p.current.me()
    if (waiting.length && at) {
      for (const w of waiting) {
        const y = p.current.ground(at.x, at.z)
        for (const o of spawnOrbs(st, self(), { x: at.x, y, z: at.z }, w.heal, t, at.yaw ?? 0)) relay(ORB_KIND, encodeOrb(o, t))
        stats.drops++
        hudSay(w.label, 'item')
      }
      waiting = []
    }
    // a touch (below full health only: touched() returns null at full)
    if (at) {
      const o = touched(st, { x: at.x, z: at.z, ...p.current.vitals() }, t)
      if (o) {
        if (o.owner === self()) { grant(st, o.key, t); relay(GONE_KIND, { i: o.i, by: self() }); take(o) }
        else { o.pending = true; stats.asked++; relay(TAKE_KIND, { i: o.i }, o.owner) }
      }
    }
    // draw
    const list = liveOrbs(st, t).filter(o => !o.pending)
    meshes.current.forEach((g, j) => {
      const o = list[j]
      if (!g) return
      g.visible = !!o
      if (!o) return
      const a = orbAlpha(o, t), bob = Math.sin(t * 3 + o.i) * 0.08
      g.position.set(o.x, o.y + 0.7 + bob, o.z)
      g.scale.setScalar(0.6 + 0.4 * a)
      ;(g.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.95 * a
      ;(g.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = (0.25 + 0.1 * Math.sin(t * 5 + o.i)) * a
    })
  })

  return (
    <group>
      {Array.from({ length: MAX }, (_, j) => (
        <group key={j} ref={g => { if (g) meshes.current[j] = g }} visible={false}>
          <mesh geometry={GEO}><meshBasicMaterial color={COLOUR} transparent depthWrite={false} toneMapped={false} /></mesh>
          <mesh geometry={HALO}><meshBasicMaterial color={COLOUR} transparent depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>
        </group>
      ))}
    </group>
  )
}
