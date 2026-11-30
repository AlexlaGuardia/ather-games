// ── A GUN IN ANOTHER KEEPER'S HAND (BETA M27 slice 4) ─────────────────────────────────────────────────────────────────────
// Code-built and small: a remote keeper is a few metres off at best, so the read is "what kind of gun, what colour", not the
// first-person model. The SHAPE comes from the gun's slot (a sidearm is short, a longbarrel long, a breacher stubby and fat),
// the COLOUR from the rack's palette (gunplay.ts RANGE_GUNS .color). Built once per gun id and cloned per keeper.
// Barrel points down the hand's -Z (a keeper's forward); origin at the grip.
import * as THREE from 'three'
import { RANGE_GUNS } from './gunplay'
import { isLiveFamily, liveModel, oldGuns } from './live-guns'
import { modelGeometry, KIT_MATS } from './gun-kit-geo'
import type { Model, PartColor } from './gun-kit'
import { builtModel, gameBuild } from './gun-build'
import { RIGHT_PARTS, twinPivots } from './twins-place'

// M150 s6 LIVE (Alex 11-29 "All 6 now"): a family gun in a keeper's hand is its family model on the game's build, on its irons (a peer's
// fitted sight is not sent), shrunk by PROP_K so the Backbone stands about as long as the old long-barrel prop (0.62 m vs 1.03 m) on the
// figure. Lit Lambert, one mesh per colour; the crystal / etched bits are skipped (unreadable at a few metres, and draw calls on a phone).
export const PROP_K = 0.6
const SKIP = new Set<PartColor>(['glass', 'dot', 'etch', 'lens', 'view'])
const lambert = new Map<string, THREE.MeshLambertMaterial>()
const matOf = (c: PartColor) => {
  let m = lambert.get(c)
  if (!m) { const k = (KIT_MATS as Record<string, { color: string }>)[c]; m = new THREE.MeshLambertMaterial({ color: k?.color ?? '#3a3632' }); lambert.set(c, m) }
  return m
}
function familyProp(id: Parameters<typeof liveModel>[0]): THREE.Group {
  const m = liveModel(id, null, 'irons'), g = new THREE.Group(); g.name = `gun:${id}`; g.userData.family = true
  const inner = new THREE.Group(); inner.scale.setScalar(PROP_K); g.add(inner)
  for (const [c, geo] of modelGeometry(m)) {
    if (SKIP.has(c)) { geo.dispose(); continue }
    const x = new THREE.Mesh(geo, matOf(c)); x.position.set(-m.grip[0], -m.grip[1], -m.grip[2]); inner.add(x)
  }
  return g
}

/** M152 s2: THE TWINS in a keeper's hands, one gun each hand (the pair on the game's build, at PROP_K, Lambert like the family).
 *  The prop is a group of two children: 'twin-r' (its origin the right gun's grip) rides the right hand like every gun, and 'twin-l'
 *  (its origin the left gun's grip) is lifted out by the figure (keeper-figure-view) onto the LEFT hand. Nothing else is drawn. */
export const TWIN_L = 'twin-l', TWIN_R = 'twin-r'
function twinsProp(): THREE.Group {
  const b = gameBuild('twins'), m = builtModel('twins', null, b), piv = twinPivots(m, b.scale * b.width)
  const g = new THREE.Group(); g.name = 'gun:twins'; g.userData.family = true; g.userData.pair = true
  const half = (name: string, parts: Model['parts'], at: readonly number[]) => {
    const h = new THREE.Group(); h.name = name; g.add(h)
    const inner = new THREE.Group(); inner.scale.setScalar(PROP_K); h.add(inner)
    for (const [c, geo] of modelGeometry({ ...m, parts })) {
      if (SKIP.has(c)) { geo.dispose(); continue }
      const x = new THREE.Mesh(geo, matOf(c)); x.position.set(-at[0], -at[1], -at[2]); inner.add(x)
    }
  }
  half(TWIN_R, m.parts.slice(0, RIGHT_PARTS), piv.right); half(TWIN_L, m.parts.slice(RIGHT_PARTS), piv.left)
  return g
}

const SHAPE: Record<string, { len: number; w: number; h: number }> = {
  SIDEARM: { len: 0.26, w: 0.05, h: 0.07 }, SHORTBARREL: { len: 0.36, w: 0.06, h: 0.08 }, LONGBARREL: { len: 0.62, w: 0.055, h: 0.08 },
  BREACHER: { len: 0.44, w: 0.09, h: 0.1 }, REACHER: { len: 0.72, w: 0.05, h: 0.07 },
}
const cache = new Map<string, THREE.Group>()
const dark = new THREE.MeshLambertMaterial({ color: '#2a221c' })

export function gunProp(id: string): THREE.Group {
  let base = cache.get(id)
  if (!base && isLiveFamily(id) && !oldGuns()) { base = familyProp(id); cache.set(id, base) }
  if (!base && id === 'twins' && !oldGuns()) { base = twinsProp(); cache.set(id, base) }
  if (!base) {
    const g = RANGE_GUNS.find(x => x.id === id)
    const s = SHAPE[g?.slot ?? 'SIDEARM'] ?? SHAPE.SIDEARM
    const body = new THREE.MeshLambertMaterial({ color: g?.color ?? '#8a7a66' })
    base = new THREE.Group(); base.name = `gun:${id}`
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.len), body); barrel.position.set(0, s.h * 0.5, -s.len * 0.4)
    const grip = new THREE.Mesh(new THREE.BoxGeometry(s.w * 0.8, s.h * 1.4, s.w * 1.1), dark); grip.position.set(0, -s.h * 0.35, 0.02)
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(s.w * 0.7, s.h * 0.55, 0.05), dark); muzzle.position.set(0, s.h * 0.55, -s.len * 0.9)
    base.add(barrel, grip, muzzle)
    cache.set(id, base)
  }
  const c = base.clone(); c.name = base.name   // shares geometry + materials
  return c
}
