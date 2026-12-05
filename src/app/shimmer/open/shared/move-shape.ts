// BETA M409 s1: the SHAPE LAYERS on the GPU (pure half + the knobs: move-shape-core.ts). One ShapeLayer per scene holds ONE ring
// mesh and ONE instanced dome: one draw call each while it plays, zero once it is gone (visible = false). Nothing is allocated per
// cast or per frame: play() writes uniforms (and, for the dome, at most 12 puff seats), the shaders run the motion off the same
// clock as the FX pool (window.__fxNow pins it, so the Move Workbench timeline scrubs a shape exactly like the particles).
// A new cast of the same kind restarts that mesh (a shape is one live instance per scene, on purpose: cheap).
import * as THREE from 'three'
import { DOME_MAX_PUFFS, lineReach, puffLineSeat, puffSeat, shapeLife, shapeStart, type DomeShape, type MoveShape, type RingShape } from './move-shape-core'
/** M443: a cloud laid along a LINE wall: the line's axis angle on the ground (wall-line.ts lineAngleAcross), length, width (m) */
export interface PuffLine { ang: number; len: number; w: number }

const clock = () => { const w = typeof window !== 'undefined' ? (window as unknown as { __fxNow?: unknown }).__fxNow : undefined
  return typeof w === 'number' ? w : performance.now() / 1000 }

// RING: one quad on the ground (scaled to the max radius + thickness), the band drawn in the fragment shader (ringAt's formula).
const RING_VERT = /* glsl */`
varying vec2 vP;
void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const RING_FRAG = /* glsl */`
uniform float uT, uT0, uR, uGrow, uFade, uTh, uRim, uExt;
uniform vec3 uC;
varying vec2 vP;
void main() {
  float a0 = uT - uT0;
  if (a0 < 0.0 || a0 > uGrow + uFade) discard;
  float k = clamp(a0 / uGrow, 0.0, 1.0), e = 1.0 - pow(1.0 - k, 3.0);
  float r = uR * e, al = a0 <= uGrow ? 1.0 : 1.0 - (a0 - uGrow) / uFade;
  float d = abs(length(vP) * uExt - r), h = uTh * 0.5;
  if (d > h) discard;
  float x = d / h;                         // 0 = centre line of the band, 1 = its edge
  float body = (1.0 - x * x) * 0.55;       // the soft band
  float rim = exp(-pow((length(vP) * uExt - (r + h * 0.6)) / (h * 0.25 + 0.01), 2.0));   // the bright leading edge
  vec3 c = uC * body + mix(uC, vec3(1.0), 0.6) * rim * uRim * 0.5;
  gl_FragColor = vec4(c, al * clamp(body + rim * 0.6, 0.0, 1.0));
}`

// DOME: instanced soft billboards. Each puff sits at its seat (aSeat, METRES from the centre: a dome's seat x radius, or a line's
// seat already turned onto the line), churns (a dome round its axis; a line's puffs each on a small circle of their own) and breathes.
// ★ M443 THE PUFF FAMILY: size, size range, rise, bob, drift and softness are the shape's PUFF_PARAMS (move-shape-core); their
// defaults are the numbers this shader had hard-coded (size 0.9 +/- 0.15 x reach, bob 0.05, (1-d^2)^2), so an old cloud is unchanged.
const DOME_VERT = /* glsl */`
attribute vec3 aSeat;
uniform float uT, uT0, uRef, uChurn, uLine, uSize, uRange, uRise, uBob, uDrift;
varying vec2 vUv; varying float vI;
void main() {
  float t = uT - uT0, i = float(gl_InstanceID);
  float ang = uChurn * t * (0.6 + 0.4 * fract(i * 0.37)), ca = cos(ang), sa = sin(ang);
  vec3 s = uLine > 0.5
    ? aSeat + vec3(cos(ang + i) - cos(i), 0.0, sin(ang + i) - sin(i)) * 0.2 * uRef
    : vec3(aSeat.x * ca - aSeat.z * sa, aSeat.y, aSeat.x * sa + aSeat.z * ca);
  s.y += uBob * uRef * sin(t * 1.3 + i) + uRise * max(t, 0.0);
  s.xz += vec2(sin(t * 0.7 + i * 2.1), cos(t * 0.6 + i * 1.3)) * uDrift * uRef;
  vec4 mv = modelViewMatrix * vec4(s, 1.0);
  float size = uRef * (uSize + uRange * sin(t * 0.9 + i * 1.7));   // puffs overlap: one soft mass, not dots
  mv.xy += position.xy * size;             // billboard: the quad lies in view space
  vUv = position.xy; vI = i;
  gl_Position = projectionMatrix * mv;
}`
const DOME_FRAG = /* glsl */`
uniform float uA, uSoft; uniform vec3 uC;
varying vec2 vUv; varying float vI;
void main() {
  float d = length(vUv) * 2.0;
  if (d > 1.0) discard;
  float m = pow(1.0 - d * d, 2.0 * uSoft);   // softness 1 = (1-d^2)^2, the old falloff
  gl_FragColor = vec4(uC * (0.85 + 0.15 * fract(vI * 0.61)), m * uA);
}`

export class ShapeLayer {
  readonly ring: THREE.Mesh
  readonly dome: THREE.InstancedMesh
  private ru = { uT: { value: 0 }, uT0: { value: -1e9 }, uR: { value: 1 }, uGrow: { value: 0.4 }, uFade: { value: 0.5 }, uTh: { value: 0.2 }, uRim: { value: 1 }, uExt: { value: 1 }, uC: { value: new THREE.Color() } }
  private du = { uT: { value: 0 }, uT0: { value: -1e9 }, uRef: { value: 1 }, uChurn: { value: 0.5 }, uLine: { value: 0 }, uSize: { value: 0.9 }, uRange: { value: 0.15 }, uRise: { value: 0 }, uBob: { value: 0.05 }, uDrift: { value: 0 }, uSoft: { value: 1 }, uA: { value: 0 }, uC: { value: new THREE.Color() } }
  private domeLine: PuffLine | null = null
  private ringEnd = -1e9
  private domeShape: DomeShape | null = null
  private seats = new Float32Array(DOME_MAX_PUFFS * 3)
  private seatAttr: THREE.InstancedBufferAttribute
  /** counters for the checks */
  stats = { rings: 0, domes: 0 }

  constructor() {
    // a 2x2 quad (local xy in [-1,1]) laid flat by the mesh's rotation; scaled to radius + thickness, so length(xy) * uExt = metres
    const rq = new THREE.PlaneGeometry(2, 2)
    const ring = new THREE.Mesh(rq, new THREE.ShaderMaterial({ uniforms: this.ru, vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }))
    ring.rotation.x = -Math.PI / 2
    ring.name = 'move-shape-ring'; ring.frustumCulled = false; ring.renderOrder = 11; ring.visible = false
    ring.onBeforeRender = () => { const now = clock(); this.ru.uT.value = now; if (now > this.ringEnd) ring.visible = false }
    this.ring = ring

    const q = new THREE.PlaneGeometry(1, 1)
    this.seatAttr = new THREE.InstancedBufferAttribute(this.seats, 3)
    q.setAttribute('aSeat', this.seatAttr)
    const dome = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ uniforms: this.du, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, transparent: true, depthWrite: false, toneMapped: false }), DOME_MAX_PUFFS)
    dome.name = 'move-shape-dome'; dome.frustumCulled = false; dome.renderOrder = 11; dome.visible = false
    dome.onBeforeRender = () => {
      const now = clock(), s = this.domeShape
      this.du.uT.value = now
      if (!s) { dome.visible = false; return }
      const t = now - this.du.uT0.value
      if (t > s.duration) { dome.visible = false; return }
      const inK = s.fadeIn > 0 ? Math.min(1, Math.max(0, t) / s.fadeIn) : 1, outK = Math.min(1, (s.duration - t) / Math.max(1e-3, s.fadeOut))   // puffAlpha, inline
      this.du.uA.value = t < 0 ? 0 : Math.min(inK, outK) * s.opacity
    }
    this.dome = dome
  }

  /** play `s` at (x, y, z), `radius` m (move-fx shapeRadius), starting `at` s on the shape clock (default now). M443: a cloud with a
   *  `line` (puff + Line: the move's LINE wall, move-fx puffLineOf) lays its puffs along that line in place of a dome. */
  play(s: MoveShape, x: number, y: number, z: number, radius: number, at = clock(), line: PuffLine | null = null) {
    if (s.kind === 'ring') this.playRing(s, x, y, z, radius, at)
    else this.playDome(s, x, y, z, radius, at, line)
  }
  private playRing(s: RingShape, x: number, y: number, z: number, radius: number, at: number) {
    const ext = radius + s.thickness
    const u = this.ru
    u.uT0.value = at + shapeStart(s); u.uR.value = radius; u.uGrow.value = s.grow; u.uFade.value = s.fade; u.uTh.value = s.thickness
    u.uRim.value = s.rim; u.uExt.value = ext; u.uC.value.set(s.color)
    this.ring.position.set(x, y + 0.03, z); this.ring.scale.setScalar(ext)
    this.ringEnd = at + shapeStart(s) + shapeLife(s)
    this.ring.visible = true; this.stats.rings++
  }
  private playDome(s: DomeShape, x: number, y: number, z: number, radius: number, at: number, line: PuffLine | null) {
    const n = Math.min(DOME_MAX_PUFFS, s.density)
    const ca = line ? Math.cos(line.ang) : 1, sa = line ? Math.sin(line.ang) : 0
    for (let i = 0; i < n; i++) {
      if (line) {   // [along, up, across] in the line's frame -> world offsets (axis u = (cos, sin), across = (sin, -cos): wall-line.ts)
        const [al, up, ac] = puffLineSeat(i, n, line.len, line.w, s.puffSize)
        this.seats[i * 3] = ca * al + sa * ac; this.seats[i * 3 + 1] = up; this.seats[i * 3 + 2] = sa * al - ca * ac
      } else { const p = puffSeat(i, n); this.seats[i * 3] = p[0] * radius; this.seats[i * 3 + 1] = p[1] * radius; this.seats[i * 3 + 2] = p[2] * radius }
    }
    this.seatAttr.needsUpdate = true
    this.dome.count = n
    const u = this.du
    u.uT0.value = at; u.uRef.value = line ? lineReach(line.w) : radius; u.uLine.value = line ? 1 : 0; u.uChurn.value = s.churn; u.uC.value.set(s.color)
    u.uSize.value = s.puffSize; u.uRange.value = s.puffRange; u.uRise.value = s.rise; u.uBob.value = s.bob; u.uDrift.value = s.drift; u.uSoft.value = s.softness
    this.domeLine = line
    this.dome.position.set(x, y, z)
    this.domeShape = s
    this.dome.visible = true; this.stats.domes++
  }
  /** stop both now (the bench re-fires on a scrub / a knob change) */
  stop() { this.ring.visible = false; this.ringEnd = -1e9; this.domeShape = null; this.dome.visible = false }
  /** M407 s4: end the dome now, only if `s` (the exact object handed to play) is still the one playing: a HELD field's dome
   *  (Grey Arena) lasts the field, not its saved `duration`, and must not stop a newer cast's dome */
  stopDome(s: MoveShape) { if (this.domeShape === s) { this.domeShape = null; this.dome.visible = false } }
  /** what the dome is playing now (the checks) */
  get domePlaying(): DomeShape | null { return this.domeShape }
  get domeRadius(): number { return this.du.uRef.value }
  /** M443: the cloud's puff knobs as the GPU has them now, and its line (null = a dome) (the checks) */
  get puffNow() { const u = this.du; return { reach: u.uRef.value, size: u.uSize.value, range: u.uRange.value, rise: u.uRise.value, bob: u.uBob.value, drift: u.uDrift.value, soft: u.uSoft.value, line: this.domeLine } }
  /** force visible again after a scrub back in time (the bench) */
  wake() { this.ring.visible = this.ringEnd > -1e9; this.dome.visible = !!this.domeShape }
  addTo(scene: THREE.Object3D) { scene.add(this.ring, this.dome) }
  dispose() {
    for (const m of [this.ring, this.dome]) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose() }
  }
}

const layers = new WeakMap<THREE.Scene, ShapeLayer>()
/** the scene's one shape layer (made + added on first use) */
export function shapeLayerFor(scene: THREE.Scene): ShapeLayer {
  let l = layers.get(scene)
  if (!l) { l = new ShapeLayer(); l.addTo(scene); layers.set(scene, l) }
  return l
}
