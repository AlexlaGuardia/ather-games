// BETA M493 s14: PLACEHOLDER FIGURES for the Throne's constructs (the sprites lane models the Three + a suit later; these are the
// slots those models drop into: same origin (feet on the floor), same facing (+z forward), same height (human, ~1.8 m), the gun
// in the right hand). Magii's brief CANON/design-briefs/puppet-guards.md (1e5e68d / 7d5f1de):
//   SEREN the Proud   feet planted wide, arms loose at her sides, chin up; armour that fits like it grew there, NO decoration
//   CADE the Greedy   weight on the back foot, hands moving (one at a belt pouch), quality leather, pouches, rings
//   WREN the Doubtful weight centred but coiled (knees bent), hands half-raised, armour that does not catch light
//   the SUITS         grey manalic armour, empty (a helm with a dark slit, pauldrons), standing straight on a stand
// The Three are IN COLOUR (not grey). Their own soul-frequency colour is unpinned (canon GAP), so their armour here is a placeholder
// warm amber family (the Guard's wall colour); faces a plain skin tone. Each figure is ONE merged geometry with vertex colours.
// Uses three (no react). The flake (a hit greys the colour) is a material uniform: guardMaterial(flake) below.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { GuardId } from '../../play3d/puppet-guards'

type V3 = [number, number, number]
interface Piece { s: V3; p: V3; r?: V3; col: string }
const SKIN = '#c99f7e', GUN = '#3b3a38', GUN_HI = '#55524d'

function build(pieces: Piece[]): THREE.BufferGeometry {
  const parts = pieces.map(q => {
    const g = new THREE.BoxGeometry(q.s[0], q.s[1], q.s[2])
    if (q.r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(q.r[0], q.r[1], q.r[2])))
    g.translate(q.p[0], q.p[1], q.p[2])
    const c = new THREE.Color(q.col), n = g.attributes.position.count, a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    return g
  })
  const m = mergeGeometries(parts, false)!
  parts.forEach(p => p.dispose())
  return m
}

/** a long gun in the right hand: grip at `at`, barrel along the direction set by `r` */
const gun = (at: V3, r: V3, len = 0.75): Piece[] => {
  const e = new THREE.Euler(r[0], r[1], r[2]), f = new THREE.Vector3(0, 0, 1).applyEuler(e)
  const mid: V3 = [at[0] + f.x * len * 0.35, at[1] + f.y * len * 0.35, at[2] + f.z * len * 0.35]
  return [{ s: [0.09, 0.12, len], p: mid, r, col: GUN }, { s: [0.05, 0.05, len * 0.4], p: [mid[0] + f.x * len * 0.55, mid[1] + f.y * len * 0.55 + 0.03, mid[2] + f.z * len * 0.55], r, col: GUN_HI }]
}

export function figureGeometry(id: GuardId): THREE.BufferGeometry {
  if (id === 'seren') {
    const A = '#b4853f', A2 = '#9c7134'   // fitted plate, no decoration
    return build([
      { s: [0.17, 0.9, 0.2], p: [-0.3, 0.45, 0], r: [0, 0, -0.12], col: A2 },   // legs planted WIDE
      { s: [0.17, 0.9, 0.2], p: [0.3, 0.45, 0], r: [0, 0, 0.12], col: A2 },
      { s: [0.46, 0.22, 0.26], p: [0, 0.98, 0], col: A2 },                       // hips
      { s: [0.5, 0.58, 0.28], p: [0, 1.36, 0], col: A },                         // torso, straight
      { s: [0.13, 0.62, 0.14], p: [-0.34, 1.3, 0], r: [0, 0, 0.06], col: A },   // arms LOOSE at her sides
      { s: [0.13, 0.62, 0.14], p: [0.34, 1.3, 0], r: [0, 0, -0.06], col: A },
      { s: [0.1, 0.16, 0.12], p: [0, 1.73, 0], col: SKIN },                      // neck
      { s: [0.22, 0.26, 0.24], p: [0, 1.9, 0.01], r: [-0.22, 0, 0], col: SKIN },// head, CHIN UP
      ...gun([0.37, 0.98, 0.04], [0.9, 0, 0], 0.8),                              // the Backbone hanging from the loose right hand
    ])
  }
  if (id === 'cade') {
    const L = '#7b5332', L2 = '#5f3f25', T = '#c8963c', RING = '#e0c060'
    return build([
      { s: [0.17, 0.88, 0.2], p: [-0.14, 0.44, -0.18], r: [0.22, 0, 0], col: L2 }, // weight on the BACK foot
      { s: [0.17, 0.9, 0.2], p: [0.16, 0.45, 0.12], r: [-0.12, 0, 0], col: L2 },
      { s: [0.44, 0.22, 0.26], p: [0, 0.96, -0.04], col: L2 },
      { s: [0.48, 0.56, 0.28], p: [0, 1.32, -0.08], r: [-0.1, 0, 0], col: L }, // leaning back a touch
      { s: [0.5, 0.07, 0.3], p: [0, 1.04, -0.04], col: T },                      // belt
      { s: [0.12, 0.13, 0.08], p: [-0.2, 1.0, 0.13], col: T },                   // pouches
      { s: [0.12, 0.13, 0.08], p: [0.04, 0.99, 0.14], col: T },
      { s: [0.12, 0.13, 0.08], p: [0.24, 1.0, 0.1], col: T },
      { s: [0.13, 0.36, 0.14], p: [-0.33, 1.42, -0.06], r: [0, 0, 0.1], col: L },// left arm: upper
      { s: [0.12, 0.34, 0.13], p: [-0.27, 1.13, 0.06], r: [0.9, 0, 0.3], col: L },//   forearm: hand at a pouch
      { s: [0.05, 0.04, 0.05], p: [-0.2, 1.03, 0.16], col: RING },               //   a ring
      { s: [0.13, 0.36, 0.14], p: [0.33, 1.42, -0.06], r: [0, 0, -0.1], col: L },// right arm: the Roar at the hip
      { s: [0.12, 0.34, 0.13], p: [0.33, 1.15, 0.1], r: [1.3, 0, 0], col: L },
      { s: [0.05, 0.04, 0.05], p: [0.33, 1.09, 0.27], col: RING },
      { s: [0.1, 0.16, 0.12], p: [0, 1.68, -0.1], col: SKIN },
      { s: [0.22, 0.26, 0.24], p: [0, 1.85, -0.1], col: SKIN },
      ...gun([0.33, 1.08, 0.26], [0.05, 0, 0], 0.6),
    ])
  }
  // wren
  const W = '#6b5330', W2 = '#57432a'   // matte, does not catch light (but in colour, not grey)
  return build([
    { s: [0.17, 0.5, 0.2], p: [-0.2, 0.25, 0.08], r: [-0.4, 0, 0], col: W2 },   // shins: knees bent, COILED
    { s: [0.17, 0.5, 0.2], p: [0.2, 0.25, -0.04], r: [-0.4, 0, 0], col: W2 },
    { s: [0.17, 0.48, 0.2], p: [-0.2, 0.66, 0.02], r: [0.55, 0, 0], col: W2 },  // thighs
    { s: [0.17, 0.48, 0.2], p: [0.2, 0.66, -0.1], r: [0.55, 0, 0], col: W2 },
    { s: [0.42, 0.2, 0.26], p: [0, 0.88, -0.14], col: W2 },
    { s: [0.44, 0.54, 0.26], p: [0, 1.2, -0.06], r: [0.18, 0, 0], col: W },     // torso leaning in
    { s: [0.12, 0.32, 0.13], p: [-0.3, 1.3, 0.02], r: [0.5, 0, 0.1], col: W }, // upper arms
    { s: [0.12, 0.32, 0.13], p: [0.3, 1.3, 0.02], r: [0.5, 0, -0.1], col: W },
    { s: [0.11, 0.3, 0.12], p: [-0.26, 1.42, 0.24], r: [1.2, 0, 0], col: W },  // forearms: hands HALF-RAISED
    { s: [0.11, 0.3, 0.12], p: [0.26, 1.42, 0.24], r: [1.2, 0, 0], col: W },
    { s: [0.1, 0.14, 0.12], p: [0, 1.52, 0.0], col: SKIN },
    { s: [0.2, 0.24, 0.22], p: [0, 1.68, 0.04], r: [0.12, 0, 0], col: SKIN },   // head low, eyes forward
    ...gun([0.26, 1.48, 0.36], [0.05, 0, 0], 1.0),                              // the Lance, held up and ready
  ])
}

/** a suit of grey manalic armour, empty: straight, helm with a dark slit, pauldrons, a player gun in the right hand (no sigil) */
export function suitGeometry(): THREE.BufferGeometry {
  const G = '#8d8d8a', G2 = '#767673', SLIT = '#1d1d1c'
  return build([
    { s: [0.2, 0.9, 0.22], p: [-0.17, 0.45, 0], col: G2 },
    { s: [0.2, 0.9, 0.22], p: [0.17, 0.45, 0], col: G2 },
    { s: [0.5, 0.24, 0.3], p: [0, 0.99, 0], col: G2 },
    { s: [0.56, 0.62, 0.32], p: [0, 1.4, 0], col: G },
    { s: [0.26, 0.14, 0.34], p: [-0.38, 1.66, 0], col: G2 },   // pauldrons
    { s: [0.26, 0.14, 0.34], p: [0.38, 1.66, 0], col: G2 },
    { s: [0.15, 0.64, 0.16], p: [-0.38, 1.3, 0], col: G },
    { s: [0.15, 0.36, 0.16], p: [0.38, 1.46, 0], col: G },
    { s: [0.14, 0.32, 0.15], p: [0.38, 1.2, 0.14], r: [1.2, 0, 0], col: G },
    { s: [0.28, 0.32, 0.3], p: [0, 1.9, 0], col: G },           // helm
    { s: [0.2, 0.04, 0.02], p: [0, 1.93, 0.155], col: SLIT },   // the slit: nobody inside
    ...gun([0.38, 1.12, 0.3], [0.05, 0, 0], 0.7),
  ])
}

/** the flake (s14 hit tell): vertex colours mixed toward the grey underneath by uFlake (0 = all colour, 1 = all grey) */
export const FLAKE_GREY = new THREE.Color('#8d8d8a')
export function guardMaterial(): THREE.MeshLambertMaterial & { userData: { flake: { value: number } } } {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }) as THREE.MeshLambertMaterial & { userData: { flake: { value: number } } }
  m.userData.flake = { value: 0 }
  m.onBeforeCompile = sh => {
    sh.uniforms.uFlake = m.userData.flake
    sh.uniforms.uGrey = { value: FLAKE_GREY }
    sh.fragmentShader = 'uniform float uFlake;\nuniform vec3 uGrey;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, uGrey, uFlake);')
  }
  return m
}
