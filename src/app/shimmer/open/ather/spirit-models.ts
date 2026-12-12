// M102 (sprites, 2026-11-23): THE SPIRIT MODEL REGISTRY, PER SPECIES. Alex 11-23 OK'd the Manalotl look ("the manalotl
// looks good"), so the "Vulnyx stands in for all" rule ends: a bloomed planter shows ITS OWN species' model when one is
// listed here and the gold orb otherwise. For every keeper since the M107 ship (talk/party/training stay owner + ?spirits=3d).
//
// ★ PURE data (no three, no React). Each entry: the glb, its world height (the glb is 1 unit tall), the look (toon skin
// emissive, the translucent hull, an optional glowing PART with a slow pulse), the shader sway rules (which way the tail
// runs, which way it swings), an optional head tilt (a vertex bend round a pivot, weighted by how far forward a vertex
// sits), and the trot dials (spirit-trot.ts TROT, overridden per species).
// Manner = the temperament column of world/spirits-species.md (canon: "the temperament column ... IS the behaviour spec"):
//  · Vulnyx  "Clever, quick, light on feet ... trickster energy": darting legs, snappy glances, mostly alert look-rounds.
//  · Manalotl "Aquatic, regenerative, feathery gills that pulse with mana light. Eternal smile, wide eyes, head tilt" and
//    heel-high young, "flows along the ground" (grown 0.90 m nose to tail): a slow, curious, low amble, long looks, head tilts, lies down.
import type { Species } from '../../spirits/spirit'
import { TROT, type TrotDials } from './spirit-trot'
import { GROWN, formAnchor } from '../../sprites/creature-size'
import type { RigLook } from './spirit-rig'
import { BASE_PREVIEW, LUMINARA_UNIT } from './spirit-base-preview'   // M202 the Croakling line builds off the owner-preview base (type-only import back, no cycle)

// ── SPIRITS DRAW FULL-GROWN (Alex 2026-11-24 "the manalotl is way too small"; Magii RULED-AFK athernyx 2a8b028) ─────────
// The heights come from creature-size.ts GROWN (canon-diffed by `npm run canon`, gate grown-sizes). The model is scaled
// UNIFORMLY, so its proportions, the sit/sniff pitch, the turntable framing (framed by h) and the bob (x h / 0.55) all keep
// the look Alex OK'd at the old size. What does NOT scale by itself is every trot dial written in metres, so grownTrot()
// rescales those from the size each species was tuned at (TUNED_H): lengths (stride, hop heights, the bound over a piece)
// go with size; speeds go with sqrt(size), the walking-animal rule (Froude: a bigger body takes longer, slower-cadence
// strides). Times, fractions and angles stay. World-fixed spacing (the follow slot, the planter perch) is the keeper's and
// the garden's, not hers, so it is untouched.
/** the size each species' trot dials were tuned at (M102 / M107 / M110) */
const TUNED_H = { fox: 0.55, axolotl: 0.15 } as const
/** The Manalotl glb's nose-to-tail extent in glb units (z -0.643..0.647; it is 1 unit tall). spirit-size.test.ts reads the
 *  glb and pins this. Canon gives her LENGTH (0.90) and the model is stockier than 0.35 tall at 0.90 long, so length wins
 *  (the number Alex gave): she draws ~0.70 tall. */
export const MANALOTL_GLB_LEN = 1.29
const LEN_KEYS = ['stride', 'hopH', 'happyH', 'playH'] as const
const SPEED_KEYS = ['speed', 'dash', 'playV'] as const
/** Rescale a species' trot dials from the height they were tuned at to the height it draws at. `keepSpeed` = the
 *  species' speeds are its MANNER and stay (the Manalotl's slow amble; spirit-trot.test pins it under half the Vulnyx's). */
export function grownTrot(d: Partial<TrotDials>, fromH: number, toH: number, keepSpeed = false): Partial<TrotDials> {
  const k = toH / fromH, out: Partial<TrotDials> = { ...d }
  const r = <T extends keyof TrotDials>(key: T, f: number) => { (out as Record<string, unknown>)[key] = (d[key] as number ?? TROT[key] as number) * f }
  for (const key of LEN_KEYS) r(key, k)
  if (!keepSpeed) for (const key of SPEED_KEYS) r(key, Math.sqrt(k))
  return out
}
const FOX_H = GROWN.fox.height
const AXOLOTL_H = GROWN.axolotl.length! / MANALOTL_GLB_LEN

/** Tail sway in the vertex shader. Weight = smoothstep(from, to, sign * position[along]); the tail swings along `dir`. */
export type SpiritSway = { along: 'x' | 'z'; sign: 1 | -1; from: number; to: number; dir: 'x' | 'z'; amp: number; ampRun: number; hz: number; hzRun: number; lag: number }
/** Head tilt: a roll about the forward (+z) axis round (px, py), weight = smoothstep(from, to, position.z) (glb units). */
export type SpiritTilt = { from: number; to: number; px: number; py: number; max: number }
export type SpiritLook = {
  name: string
  url: string
  /** world height in metres (the glb is 1 unit tall) */
  h: number
  skin: { emissive: string; emissiveI: number }
  hull: { color: string; opacity: number }
  /** a glb node drawn with its own toon + a pulsing emissive (the Manalotl's frills: the element's expression point) */
  glow?: { part: string; emissive: string; lo: number; hi: number; hz: number; /** BETA M250: the part is ENERGY (lightning, storm): drawn see-through + additive, no outline, and it crackles (spirit-rig-body glowAt / energize; rigged looks) */ energy?: boolean
    /** BETA M314 (Alex 11-30 'her own colours, see-through'): the part is a GHOST of her (her idle copies): her own vertex colours + her body's emissive,
     *  drawn see-through at this opacity, normal blending (not additive), no outline, no pulse (spirit-rig-body ghostify; rigged looks) */ ghost?: number
    /** M314 s2 (Arcet 12-12): her own LAMP shares the ghost part (after the copies, glb extras ghostIndices): it keeps her old solid glow (rigged looks) */ lamp?: { emissive: string; lo: number; hi: number; hz: number }
    /** M314 s2: a ghost draws only its FRONT surface (a depth pre-pass): no shards of its far side blending through (rigged looks) */ front?: true }
  sway: SpiritSway
  /** the Vulnyx's ear-tip flick (top of the head, off the tail side) */
  ears?: boolean
  tilt?: SpiritTilt
  trot: Partial<TrotDials>
  /** M132 s2: the glb carries bones + clips (spirit-rig.ts); without it the model is the unrigged one */
  rig?: RigLook
  /** M202: this look is a SECOND FORM (the element she evolved by); always rigged */
  form?: SpiritElement
}

const MANALOTL_TROT: Partial<TrotDials> = {
  speed: 0.42, dash: 0.62,            // a slow amble (the Vulnyx runs 1.15 / darts 1.7)
  stride: 0.12, hopH: 0.012, stretch: 0.025, squash: 0.05, squashK: 10,   // she flows, barely a hop
  lean: 0.04, leanMax: 0.12, turnK: 3.5,
  hopArc: 0.62, hopArcH: 0.16, sitY: 0.93, sitPitch: -0.08, sniffPitch: 0.14,   // "sit" = lies along the ground
  chain: 0.97, checkS: [1.0, 2.0], legMax: 2,   // M107 ship: calmer (Alex 11-23 "more pauses"), short slow legs
  playV: 0.5, playH: 0.06,           // M110 s1: she flows across a training piece, a low bound
  toyLean: { grd: 1.4, vig: 1, agi: 1, pwr: 0.8 },   // M110 s2 her manner: a steady, patient wall, she likes to hold the gap
  beat: { look: 0.36, sniff: 0.14, sit: 0.14, tilt: 0.36 },
  lookS: [4.0, 6.5], sniffS: [2.4, 3.8], sitS: [5.5, 8.5], tiltS: [3.2, 5.2],
  glance: 0.6, glanceHold: [0.9, 1.6], glanceMax: 0.6, tiltK: 3, lookTilt: 0.55,
  happyHops: 3, happyHop: 0.45, happyH: 0.035, happyWig: 0.1,   // M109 s2 fed: three soft bobs, not bounces (she flows)
}

// ── M173 (Alex 11-24 approved both looks; 11-25 "spirits first"): ATHOWL + NOCTYX. Manner = the temperament column of world/spirits-species.md.
//  · Athowl "Nocturnal, silent flight, all-seeing ... patient stillness punctuated by sudden precise movement": long still looks,
//    slow turns of the head, few moves, and when she goes she goes straight and quick on the wing. She rarely sniffs.
//  · Noctyx "Echo-based, nocturnal, shadow-dwelling ... wrapped-wing poses": short stops, snappy glances, longer darts, sits wrapped.
const ATHOWL_TROT: Partial<TrotDials> = {
  speed: 1.0, dash: 1.9, turnK: 7, hopH: 0, stretch: 0, squash: 0, lean: 0, planted: 1,
  chain: 0.97, checkS: [1.2, 2.2], legMax: 4,
  beat: { look: 0.62, sniff: 0.03, sit: 0.2, tilt: 0.15 },
  lookS: [4.5, 7.5], sitS: [5.0, 8.0], tiltS: [2.4, 4.0],
  glance: 0.28, glanceHold: [1.2, 2.2], glanceMax: 0.85, tiltK: 3, lookTilt: 0.2,
  happyHops: 3, happyHop: 0.4, happyH: 0.08, happyWig: 0.08,
}
const NOCTYX_TROT: Partial<TrotDials> = {
  speed: 1.3, dash: 2.2, turnK: 12, hopH: 0, stretch: 0, squash: 0, lean: 0, planted: 1,
  chain: 0.85, checkS: [0.4, 0.9], legMax: 3.5,
  beat: { look: 0.45, sniff: 0.1, sit: 0.4, tilt: 0.05 },
  lookS: [1.6, 3.0], sitS: [3.0, 5.0],
  glance: 0.11, glanceHold: [0.35, 0.8], glanceMax: 0.85,
  happyHops: 5, happyHop: 0.26, happyH: 0.1, happyWig: 0.16,
}

// ── M173 s2 (Alex 11-24 approved both v2 looks): DEWBEAR + HOVARI. Manner = the temperament column of world/spirits-species.md.
//  · Dewbear "Round, squishy, nearly indestructible ... Zero personal space: will waddle right up to you and stay": a slow,
//    sturdy waddle, short legs out, long sits and looks, sniffs about; she rarely darts and never hurries off far.
//  · Hovari "Fast, jewel-toned, hovering ... Precise, controlled movements. Delicate but fierce. Default pose: hovering": quick
//    darts that stop dead, snap glances, short holds, few rests; she settles IN THE AIR (her sit / sleep clips never land).
const DEWBEAR_TROT: Partial<TrotDials> = {
  speed: 0.7, dash: 1.1, turnK: 4, hopH: 0, stretch: 0, squash: 0, lean: 0, planted: 1,
  chain: 0.95, checkS: [1.2, 2.4], legMax: 2.2,
  beat: { look: 0.35, sniff: 0.3, sit: 0.35, tilt: 0 },
  lookS: [3.0, 5.0], sniffS: [2.0, 3.4], sitS: [6.0, 10.0],
  glance: 0.45, glanceHold: [1.0, 1.8], glanceMax: 0.5,
  happyHops: 2, happyHop: 0.55, happyH: 0.03, happyWig: 0.12,
}
const HOVARI_TROT: Partial<TrotDials> = {
  speed: 1.4, dash: 2.6, turnK: 16, hopH: 0, stretch: 0, squash: 0, lean: 0, planted: 1,
  chain: 0.8, checkS: [0.3, 0.7], legMax: 3.5,
  beat: { look: 0.6, sniff: 0.05, sit: 0.2, tilt: 0.15 },
  lookS: [1.2, 2.4], sitS: [2.5, 4.0], tiltS: [0.8, 1.4],
  glance: 0.08, glanceHold: [0.3, 0.7], glanceMax: 0.85,
  happyHops: 4, happyHop: 0.22, happyH: 0.06, happyWig: 0.1,
}
/** the Hovari glb unit her line was TUNED on: 0.219 m (docs/looks/hovari-2026-11-24 v2: beak tip to tail tip 0.300 m) */
export const HOVARI_TUNED_UNIT = 0.219
/** M249 s4: the Hovari glb, one unit in metres, from her GROWN length (canon re-ruled ~0.53 m long, athernyx fa70790): beak tip to
 *  tail tip = GROWN.hummingbird.length. Her forms keep the size they were tuned at (formAnchor), on HOVARI_TUNED_UNIT. */
export const HOVARI_UNIT = GROWN.hummingbird.length! * (HOVARI_TUNED_UNIT / 0.300)

export const SPIRIT_MODELS: Partial<Record<Species, SpiritLook>> = {
  // Vulnyx: grown 0.70 m (shipped M102/M107 at 0.55), gold; tail out along +x, swings in z; ear flick; trot = TROT's
  // defaults, grown (grownTrot).
  fox: {
    name: 'vulnyx', url: '/open/spirits/vulnyx.glb', h: FOX_H,
    skin: { emissive: '#ffd24a', emissiveI: 0.18 }, hull: { color: '#fff0b8', opacity: 0.38 },
    sway: { along: 'x', sign: 1, from: 0.25, to: 0.62, dir: 'z', amp: 0.07, ampRun: 0.05, hz: 1.7, hzRun: 6.3, lag: 0.06 },
    ears: true,
    // M110 s1/s2 her MANNER at the training pieces (stands in for temperament until garden spirits carry one): clever, quick,
    //    light on her feet = the hurdle and the ring draw her more, holding a gap still draws her less. Dial table, Jin's.
    trot: grownTrot({ toyLean: { agi: 1.5, vig: 1.3, pwr: 1, grd: 0.7 } }, TUNED_H.fox, FOX_H),
  },
  // Manalotl (look proof 5baffc0c): faces +z (eyes at z 0.58..0.65), head + frills z > 0.1, tail runs back along -z.
  // Tints = the proof render: rose emissive floor, pale-rose hull, frills rose-glow pulsing slowly; the gold rim is shared.
  axolotl: {
    // grown: 0.90 m nose to tail (canon), so ~0.70 m tall at this model's proportions (was 0.15 tall)
    name: 'manalotl', url: '/open/spirits/manalotl.glb', h: AXOLOTL_H,
    skin: { emissive: '#ff9fb2', emissiveI: 0.18 }, hull: { color: '#ffe0e6', opacity: 0.38 },
    glow: { part: 'frills', emissive: '#ff6f9c', lo: 0.55, hi: 1.25, hz: 0.22 },
    sway: { along: 'z', sign: -1, from: 0.15, to: 0.64, dir: 'x', amp: 0.08, ampRun: 0.06, hz: 0.9, hzRun: 2.6, lag: 0.03 },
    // the head (z > ~0.1, frills and eyes with it) rolls round the neck at x 0.1 (the head's own centre), y 0.35
    tilt: { from: -0.05, to: 0.2, px: 0.1, py: 0.35, max: 0.38 },
    trot: grownTrot(MANALOTL_TROT, TUNED_H.axolotl, AXOLOTL_H, true),   // tuned at 0.15; her slow amble speeds are her manner and stay
  },
  // Athowl: faces +z, wings folded, a short fan of tail down the back. 0.50 m (GROWN), lavender-silver floor, pale hull.
  owl: {
    name: 'athowl', url: '/open/spirits/athowl.glb', h: GROWN.owl.height,
    skin: { emissive: '#e7ddff', emissiveI: 0.10 }, hull: { color: '#f3ecff', opacity: 0.38 },
    sway: { along: 'z', sign: -1, from: 0.3, to: 0.5, dir: 'x', amp: 0.02, ampRun: 0.02, hz: 0.6, hzRun: 2, lag: 0 },
    trot: ATHOWL_TROT,
  },
  // Noctyx: the darkest of the four, so the violet floor and hull stay (the look proof's note). 0.45 m; no tail, so no sway.
  bat: {
    name: 'noctyx', url: '/open/spirits/noctyx.glb', h: GROWN.bat.height,
    skin: { emissive: '#9985f0', emissiveI: 0.10 }, hull: { color: '#b8a3ff', opacity: 0.38 },
    sway: { along: 'z', sign: -1, from: 2, to: 3, dir: 'x', amp: 0, ampRun: 0, hz: 1, hzRun: 1, lag: 0 },
    trot: NOCTYX_TROT,
  },
  // Dewbear: 0.50 m (GROWN), the approved v2's own tints (the look proof): dew-blue floor, pale-blue hull. Tail too small to sway.
  'water-bear': {
    name: 'dewbear', url: '/open/spirits/dewbear.glb', h: GROWN['water-bear'].height,
    skin: { emissive: '#cdf3ff', emissiveI: 0.10 }, hull: { color: '#d8f4ff', opacity: 0.38 },
    sway: { along: 'z', sign: -1, from: 2, to: 3, dir: 'x', amp: 0, ampRun: 0, hz: 1, hzRun: 1, lag: 0 },
    trot: DEWBEAR_TROT,
  },
  // Hovari: GROWN length beak to tail (0.53 m since the M249 s4 re-rule; 0.30 m before); the v2 proof's tints (emissive 0.14, hull 0.50); the wing blur `shimmer` glows.
  hummingbird: {
    name: 'hovari', url: '/open/spirits/hovari.glb', h: HOVARI_UNIT,
    skin: { emissive: '#6bf2db', emissiveI: 0.14 }, hull: { color: '#adfff0', opacity: 0.50 },
    sway: { along: 'z', sign: -1, from: 2, to: 3, dir: 'x', amp: 0, ampRun: 0, hz: 1, hzRun: 1, lag: 0 },
    trot: HOVARI_TROT,
  },
  // M226 (Alex OK 11-27 "they all look good for now"): the last four bases (M174) leave owner preview. Their data stays in
  // spirit-base-preview.ts BASE_PREVIEW; each is rigged only (no old unrigged body), so the model and the rig are the same look.
  rabbit: BASE_PREVIEW.rabbit, turtle: BASE_PREVIEW.turtle, frog: BASE_PREVIEW.frog, firefly: BASE_PREVIEW.firefly,
}

// ── M132 s2 THE RIGGED MANALOTL (every keeper's since 11-24, spirit-model.tsx useSpiritRig; Alex 11-24 OK'd the v2 look and the size: 0.90 m
// nose to tail, canon's own figure). Her tail is out behind now (it was curled round her side), so 0.90 m long makes her ~0.39 m
// tall standing (0.42 to the frill tops), near canon's 0.35; the unrigged model at 0.90 was 0.70. Same manner, look and tints.
export const MANALOTL_RIG: RigLook = {
  glbLen: 2.145, pivot: { x: 0.07, z: 0 },
  clipV: { walk: 0.42 / (0.9 / MANALOTL_GLB_LEN), run: 0.62 / (0.9 / MANALOTL_GLB_LEN) },   // built at the unrigged height: 0.42 / 0.62 m/s there
  runAt: [0.5, 0.44], hull: 0.026, neck: 'b_neck', head: 'b_head', avatar: { z: -0.42, far: 1.9 },
}
const RIG_H = GROWN.axolotl.length! / MANALOTL_RIG.glbLen
// ── M102 THE NEW VULNYX, RIGGED (the same switch; Alex 11-24 approved the look, docs/looks/vulnyx-2026-11-24 b-v2).
// Grown 0.70 m tall standing (GROWN, ear tips, body without the hull). Same tints as the model she replaces. Manner: darting legs (she runs whenever she goes
// anywhere, a walk is her first and last step), snappy glances, mostly alert; no hop, the gallop carries its own air.
export const VULNYX_RIG: RigLook = {
  glbLen: 1.466, pivot: { x: 0, z: -0.015 },
  clipV: { walk: 0.55 / 0.7, run: 2.8 / 0.7 },
  runAt: [0.9, 0.75], hull: 0.024, neck: 'b_neck', head: 'b_head', lie: true,
  // behind a keeper sprinting at 6.5 m/s she closes the gap in bursts of up to 9 m/s (FOLLOW.vMax) = 7.4 strides/s: at the shared 5.5
  // her feet slid on 416 of 539 of those frames, so her legs may go as fast as she ever does
  cadence: 7.5, avatar: { z: -0.22, far: 1.35 },
}
/** her glb's height standing (the idle clip's mean), glb units */
export const VULNYX_GLB_TALL = 1.003
const VRIG_H = GROWN.fox.height / VULNYX_GLB_TALL
// ── M173 the fliers' rigs: walk = a two-footed hop (planted), run = FLIGHT, so `fly` (spirit-fly.ts) and no stride there.
export const ATHOWL_RIG: RigLook = {
  glbLen: 0.777, pivot: { x: 0, z: 0 }, clipV: { walk: 0.55 / 0.5, run: 2.8 / 0.5 }, runAt: [0.9, 0.75], hull: 0.024,
  neck: 'b_neck', head: 'b_head', lie: true, fly: { alt: 0.3, up: 2.2, down: 4, flap: [0.75, 1.25] }, avatar: { z: -0.04, far: 1.1 },
}
export const NOCTYX_RIG: RigLook = {
  glbLen: 0.434, pivot: { x: 0, z: 0 }, clipV: { walk: 0.55 / 0.45, run: 2.8 / 0.45 }, runAt: [0.9, 0.75], hull: 0.024,
  neck: 'b_neck', head: 'b_head', lie: true, fly: { alt: 0.45, up: 4, down: 5, flap: [1.1, 1.8] }, avatar: { z: 0.02, far: 1.1 },
}
/** their glbs' heights standing (the idle clips' means), glb units */
export const ATHOWL_GLB_TALL = 1.005, NOCTYX_GLB_TALL = 0.999
// ── M173 s2: the Dewbear walks (the README's wiring numbers); her stubby legs go as fast as she ever does behind a sprinting keeper (FOLLOW.vMax 9 m/s = 14.6 strides/s: a
// scuttle), so the cadence cap is hers. The Hovari HOVERS (hover: every clip hangs ~0.9 m up, Alex 11-24 "near eye level").
export const DEWBEAR_RIG: RigLook = {
  glbLen: 1.58, pivot: { x: 0, z: 0 }, clipV: { walk: 1.0 / 0.5, run: 2.8 / 0.5 }, runAt: [1.0, 0.85], hull: 0.024,
  neck: 'b_neck', head: 'b_head', lie: true, cadence: 15, avatar: { z: 0, far: 1.3 },
}
// M249 s4: the rig is in glb UNITS (the clips hang her ~4 units up), so it reads the unit it was tuned on: the 0.53 m Hovari
// hangs 0.53 / 0.30 as high as the 0.30 m one did (her clips, scaled with her)
export const HOVARI_RIG: RigLook = {
  glbLen: 1.09, pivot: { x: 0, z: 0 }, clipV: { walk: 0.8 / HOVARI_TUNED_UNIT, run: 4.0 / HOVARI_TUNED_UNIT }, runAt: [1.4, 1.1], hull: 0.030,
  neck: 'b_neck', head: 'b_head', lie: true,
  hover: { flap: [1.0, 1.25], low: 0.874 / HOVARI_TUNED_UNIT, top: 1.16 / HOVARI_TUNED_UNIT },
  cull: { c: [0, 4.4, 0.07], r: 1.3, min: [-0.95, 3.4, -0.9], max: [0.95, 5.4, 1.05] },
  avatar: { z: 0.07, far: 1.6, y: 4.0 },
}
export const DEWBEAR_GLB_TALL = 1.0
export const SPIRIT_RIGS: Partial<Record<Species, SpiritLook>> = {
  axolotl: {
    ...SPIRIT_MODELS.axolotl!, url: '/open/spirits/manalotl-rigged.glb', h: RIG_H, rig: MANALOTL_RIG, tilt: undefined,
    // her manner unchanged; she ambles on her legs, so the hop, the squash and the turn-lean are 0. The bound over a training
    // piece is the piece's height, not hers, so it stays what it was.
    trot: { ...grownTrot(MANALOTL_TROT, TUNED_H.axolotl, RIG_H, true), playH: SPIRIT_MODELS.axolotl!.trot.playH, hopH: 0, stretch: 0, squash: 0, lean: 0, planted: 1 },
  },
  fox: {
    ...SPIRIT_MODELS.fox!, url: '/open/spirits/vulnyx-rigged.glb', h: VRIG_H, rig: VULNYX_RIG, ears: undefined,
    trot: { ...SPIRIT_MODELS.fox!.trot, hopH: 0, stretch: 0, squash: 0, lean: 0, planted: 1 },
  },
  owl: { ...SPIRIT_MODELS.owl!, url: '/open/spirits/athowl-rigged.glb', h: GROWN.owl.height / ATHOWL_GLB_TALL, rig: ATHOWL_RIG },
  bat: { ...SPIRIT_MODELS.bat!, url: '/open/spirits/noctyx-rigged.glb', h: GROWN.bat.height / NOCTYX_GLB_TALL, rig: NOCTYX_RIG },
  // the very glb Blue wears at Greg's bench (he re-tones his own copy, glade-blue.tsx); every other Dewbear keeps its colours
  'water-bear': { ...SPIRIT_MODELS['water-bear']!, url: '/open/spirits/dewbear-rigged.glb', h: GROWN['water-bear'].height / DEWBEAR_GLB_TALL, rig: DEWBEAR_RIG },
  hummingbird: { ...SPIRIT_MODELS.hummingbird!, url: '/open/spirits/hovari-rigged.glb', rig: HOVARI_RIG,
    glow: { part: 'shimmer', emissive: '#b8fff0', lo: 0.35, hi: 0.6, hz: 0.5 } },
  // M226: the four OK'd bases, rigged only (the same look as SPIRIT_MODELS lists)
  rabbit: BASE_PREVIEW.rabbit, turtle: BASE_PREVIEW.turtle, frog: BASE_PREVIEW.frog, firefly: BASE_PREVIEW.firefly,
}
/** the look to draw: the rigged one where there is one and `on`. A second form IS rigged: it stays as it is with `on`, and
 *  with `?rig=0` (the old unrigged bodies, a frame-measure switch) she falls back to her species' old model. */
export const rigLook = (sp: Species, look: SpiritLook, on: boolean): SpiritLook =>
  (look.form ? (on ? look : SPIRIT_MODELS[sp] ?? look) : on ? SPIRIT_RIGS[sp] ?? look : look)

// ── M202 s1 THE SECOND FORMS, Vulnyx line first (Magii + Alex 11-26, athernyx b0f1d0d: model + rig all 40, awakened held).
// Sculpted in code off the live Vulnyx (same body, so the M132 rig plan fits as is) and coloured / marked from the LOCKED art
// /root/athernyx/assets/stage2/ 001 Vulnara, 011 Vulnarc, 012 Vulnore, 013 Vulnix (docs/looks/m202-vulnyx-2026-11-26).
// SIZE: canon (spirits-species.md, Spirit Scale) rules every evolution grows the spirit and leaves the metre figure to the
// build: a second form draws FORM_GROW x her base's grown height (Vulnyx 0.70 -> 0.84 m). Tints = each picture's coat.
export type SpiritElement = 'mana' | 'storm' | 'earth' | 'water'
export const SPIRIT_ELEMENTS: readonly SpiritElement[] = ['mana', 'storm', 'earth', 'water']
export const FORM_GROW = 1.2
// M202 v2 (Alex 11-26: "a little size increase as well since the awakened forms can get bigger than the player"): ONE SIZE DIAL
// PER FORM, x her base's grown height; a form not listed draws FORM_GROW. Vulnore (v2, her own body: carapace, pillar legs,
// docs/looks/m202-vulnore-v2-2026-11-26) 1.4: Vulnyx 0.70 -> ~0.99 m standing (a keeper is ~1.75 m). Her glb keeps the
// Vulnyx's nose-to-tail and standing height in glb units, so the Vulnyx rig numbers (glbLen, clip speeds) still fit her.
// Vulnara (v2, her own body: lean and leggy, tall tufted ears, a raised brow crystal, raised rune rings, a big brush with
// amethyst shards; docs/looks/m202-vulnara-v2-2026-11-26) 1.4 too: her head and body sit at the Vulnyx's glb scale.
// Vulnarc (v2, her own body: crackled storm plates with pale seams, a jagged crest from crown down the spine, a brush kinked like
// a bolt, big paws, the chest carried low; docs/looks/m202-vulnarc-v2-2026-11-26) 1.4 as her sisters.
// Vulnix (v2, her own body: long, slim and level, a wave tail that rises and breaks forward with flame tongues, current ridges
// and bubble domes on the coat, a water curl on the withers, webbed toes; docs/looks/m202-vulnix-v2-2026-11-26) 1.4 as her
// sisters; her floor + hull are deeper than s1's so she keeps the art's teal (Vulnarc read paler than her art).
// Marlotl (Manalotl's Water form, the first of the Manalotl line; her own body: webbed gill fins, a dorsal crest, a tall paddle
// tail fin, a long slim trunk on sprawled legs; docs/looks/m202-marlotl-2026-11-26) 1.4 x the Manalotl's 0.90 m nose to tail.
export const FORM_GROW_BY: Readonly<Record<string, number>> = { vulnore: 1.9, vulnara: 1.4, vulnarc: 1.69, vulnix: 1.82, marlotl: 1.82, cragbear: 2.25, aurlotl: 2.27, arclotl: 2.25, craglotl: 2.8, lumebear: 2.14, voltbear: 2.13, tidebear: 2.3, noctarc: 1.45, noctara: 1.78, noctore: 1.89, noctix: 1.9, mystowl: 1.68, voltowl: 1.88, cragowl: 1.88, tideowl: 1.89, croakrill: 2.27, croakara: 2.11, croakore: 2.49, croakarc: 2.81, mesamere: 1.97, aurmere: 1.95, voltmere: 1.95, tidemere: 2.1, lepaura: 1.99, leparc: 1.89, lepore: 2.25, lepnix: 2.24, voltari: 3.75, lumari: 3.75, obsidari: 3.75, tidari: 3.75, luminel: 2.7, luminarc: 2.81, luminore: 2.25, luminix: 2.25 }
export const formGrow = (name: string): number => FORM_GROW_BY[name] ?? FORM_GROW
const secondForm = (sp: Species, form: SpiritElement, name: string, emissive: string, hull: string): SpiritLook => {
  const b = SPIRIT_RIGS[sp]!, g = formGrow(name) * formAnchor(sp)   // M249 s4: x the base size her dial was tuned on
  return { ...b, name, form, url: `/open/spirits/${name}-rigged.glb`, h: b.h * g, skin: { emissive, emissiveI: 0.14 }, hull: { color: hull, opacity: 0.38 },
    trot: grownTrot(b.trot, b.h, b.h * g) }
}
// M202 Marlotl: her own skeleton (rig_marlotl.py: the M132 quadruped plan, a salamander's sprawl for both gaits, sit + lie), so
// her own RigLook; sized by length like her base (GROWN.axolotl.length x her dial over her glb's nose-to-tail).
export const MARLOTL_RIG: RigLook = {
  glbLen: 1.92, pivot: { x: 0, z: 0 }, clipV: { walk: 0.30 / 0.69, run: 0.95 / 0.69 }, runAt: [0.6, 0.5], hull: 0.026,
  neck: 'b_neck', head: 'b_head', lie: true, cadence: 9, avatar: { z: -0.3, far: 1.9 },
}
const marlotl = (): SpiritLook => {
  const L = secondForm('axolotl', 'water', 'marlotl', '#3fc4c0', '#b4f0ea'), h = GROWN.axolotl.length! * formAnchor('axolotl') * formGrow('marlotl') / MARLOTL_RIG.glbLen
  return { ...L, h, rig: MARLOTL_RIG }
}
/** her glb's height standing (the idle clip's mean), glb units (rig metrics) */
export const MARLOTL_GLB_TALL = 0.735
// M202 the rest of the Manalotl line (docs/looks/m202-manalotl-line-2026-11-26): Aurlotl (Mana: tall pear, chest high, a crown of
// arcing feather plumes, gold glyph-panel infusion markings (no sigil: Magii 0d6d577), a tail stub), Arclotl (Storm: round barrel, saw-tooth gill spikes with forked tendrils, a flat
// paddle tail, crackle veins), Craglotl (Earth: the widest and lowest, head and body one dome, stones in her back, moss, short leaf
// gills). Each her own skeleton (rig_lotl.py, the M132 quadruped plan from her own landmarks). All four forms are sculpted in ONE
// number space (Marlotl's), so they share Marlotl's world scale (her dial 1.4 over the Manalotl's 0.90 m) and read at true relative
// size: a short form is short, not blown up to Marlotl's length.
const LOTL_UNIT = GROWN.axolotl.length! * formAnchor('axolotl') * formGrow('marlotl') / MARLOTL_RIG.glbLen
const lotlRig = (glbLen: number, avatarZ: number): RigLook => ({ ...MARLOTL_RIG, glbLen, avatar: { z: avatarZ, far: 1.7 } })
export const AURLOTL_RIG = lotlRig(1.14, -0.1), ARCLOTL_RIG = lotlRig(1.59, -0.2), CRAGLOTL_RIG = lotlRig(1.48, -0.15)
const lotlForm = (el: SpiritElement, name: string, emissive: string, hull: string, rig: RigLook): SpiritLook =>
  ({ ...secondForm('axolotl', el, name, emissive, hull), h: LOTL_UNIT * formGrow(name) / formGrow('marlotl'), rig })
/** each form's glb height standing (the idle clip's mean, gill tips), glb units (rig metrics); the prod check sizes her by it */
export const LOTL_GLB_TALL: Readonly<Record<string, number>> = { marlotl: MARLOTL_GLB_TALL, aurlotl: 1.028, arclotl: 0.906, craglotl: 0.641 }
// M202 Cragbear (Dewbear's Earth form, the first of the Dewbear line; her own body: one squat ball-barrel with staves and two
// iron hoops, a moss cap with mushrooms, slate and crystal over the crown and shoulders, stub arms, a frowning brow; docs/looks/
// m202-cragbear-2026-11-26). Her own skeleton (rig_cragbear.py: the M132 quadruped plan, a heavy waddle, sit + lie); sized by
// height like her base: 1.4 x the Dewbear's 0.50 m standing.
export const CRAGBEAR_RIG: RigLook = {
  glbLen: 0.86, pivot: { x: 0, z: 0 }, clipV: { walk: 0.42 / 0.70, run: 1.15 / 0.70 }, runAt: [1.0, 0.85], hull: 0.024,
  neck: 'b_neck', head: 'b_head', lie: true, cadence: 12, avatar: { z: 0, far: 1.6 },
}
/** her glb's height standing (the idle clip's mean, mushroom tips), glb units (rig metrics) */
export const CRAGBEAR_GLB_TALL = 1.10
const cragbear = (): SpiritLook => {
  const L = secondForm('water-bear', 'earth', 'cragbear', '#ffa04a', '#ffd9a8')
  return { ...L, rig: CRAGBEAR_RIG }   // h = her base's x 1.4 (her barrel 1.4 x the Dewbear's; the mushrooms stand over it, as ears do)
}
// M202 the rest of the Dewbear line (docs/looks/m202-dewbear-line-2026-11-26): Lumebear (Mana: an upright rune-vessel egg on four
// peg feet, a lid with ears, flippers, gold runes), Voltbear (Storm: a segmented spined pill under a ridged hood, lightning veins),
// Tidebear (Water: a tall bear-headed column, crystal crown, arms folded, splash feet). Each her own skeleton (rig_bear.py, the M132
// quadruped plan from her own landmarks), sculpted in Cragbear's number space, so all four share her scale (1.4 x the Dewbear's).
const bearRig = (glbLen: number): RigLook => ({ ...CRAGBEAR_RIG, glbLen })
// M215 (Alex 11-26): Voltbear has NO LEGS and hovers like a thundercloud cocoon (every clip, drawn in the glb, 9 cm up standing,
// settling low to sit / lie); Tidebear is a SLUG on one wet sole that slides (a body wave up her column, no steps). Both keep the
// 24-bone skeleton, the leg bones weighted to nothing (docs/looks/m215-2026-11-26/tools/rig_cocoon.py). The game adds nothing for
// it: the rig's ground keep only ever LIFTS (a hoverer is never pulled down) and Tidebear's sole rides the root (never lifts).
export const LUMEBEAR_RIG = bearRig(0.795), VOLTBEAR_RIG = bearRig(0.755), TIDEBEAR_RIG = bearRig(0.819)
const bearForm = (el: SpiritElement, name: string, emissive: string, hull: string, rig: RigLook): SpiritLook =>
  ({ ...secondForm('water-bear', el, name, emissive, hull), rig })
/** each form's glb height standing (the idle clip's mean), glb units (rig metrics); the prod check sizes her by it */
export const BEAR_GLB_TALL: Readonly<Record<string, number>> = { cragbear: CRAGBEAR_GLB_TALL, lumebear: 1.08, voltbear: 1.054, tidebear: 1.211 }   // M215: Voltbear's = her body (legless), her hover over it
// M202 the Noctyx line (docs/looks/m202-noctyx-line-2026-11-26): Noctarc (Storm: pale and fluffy, the biggest ears, a brow crystal,
// small wings low at her hips, lightning veins), Noctara (Mana: a charcoal faceted hood, glowing violet eyes, the widest wings, a violet
// egg belly with a gold flowing pattern, a wisp of a tail), Noctore (Earth: brown and stocky, two small horns + a green gem, a moss
// collar, a glowing amber heart, orange cape wings), Noctix (Water: teal and round, raised bubbles + swirls, a water-drop gem, an open
// smile). Each her own sculpt (tools/noct.py) on the Noctyx base's 32-bone flier plan (tools/rig_noct.py), in the base's number space,
// so each draws the base's glb scale x her dial 1.4 and her own RigLook (the flier numbers; Noctara's tail makes her longer).
const noctRig = (glbLen: number): RigLook => ({ ...NOCTYX_RIG, glbLen })
export const NOCTARC_RIG = noctRig(0.434), NOCTARA_RIG = noctRig(0.53), NOCTORE_RIG = noctRig(0.434), NOCTIX_RIG = noctRig(0.434)
const noctForm = (el: SpiritElement, name: string, emissive: string, hull: string, rig: RigLook): SpiritLook =>
  ({ ...secondForm('bat', el, name, emissive, hull), rig })
/** each form's glb height standing (the idle clip's mean), glb units (three-check); the prod check sizes her by it */
export const NOCT_GLB_TALL: Readonly<Record<string, number>> = { noctarc: 1.051, noctara: 1.042, noctore: 1.0, noctix: 0.978 }
// M202 the Athowl line (docs/looks/m202-athowl-line-2026-11-26): Mystowl (Mana: a tall bottom-heavy egg, huge grey eye discs, ragged
// tufts, a gold third eye, a gold flowing flank pattern), Voltowl (Storm: small and round, pale blue, her wings raised open in a V at
// rest, frowning brows, a brow crystal), Cragowl (Earth: a stocky shaggy barrel, branching antlers, a cheek ruff, moss, an amber gem),
// Tideowl (Water: a sleek forward-leaning teardrop, a long tail, no tufts, a pale heart face, a crown water gem, legs that show). Each
// her own sculpt from her locked art on the base Athowl's 25-bone flier plan (tools/rig_owl.py), in the base's number space, so each
// draws the base's glb scale x her dial 1.4 and reads at true relative size; her own RigLook only for her nose-to-tail.
const owlRig = (glbLen: number): RigLook => ({ ...ATHOWL_RIG, glbLen })
export const MYSTOWL_RIG = owlRig(0.694), VOLTOWL_RIG = owlRig(0.522), CRAGOWL_RIG = owlRig(0.724), TIDEOWL_RIG = owlRig(0.86)
const owlForm = (el: SpiritElement, name: string, emissive: string, hull: string, rig: RigLook): SpiritLook =>
  ({ ...secondForm('owl', el, name, emissive, hull), rig })
/** each form's glb height standing (the idle clip's mean: tufts, raised wings, antlers), glb units (three-check); the prod check sizes her by it */
export const OWL_GLB_TALL: Readonly<Record<string, number>> = { mystowl: 1.02, voltowl: 0.912, cragowl: 1.156, tideowl: 0.916 }
// M202 the Hovari line (docs/looks/m202-hovari-line-2026-11-26, redone in docs/looks/m202-hovari-redo-2026-11-27): Voltari (Storm: slim slate-blue, the longest pale ragged wings, a
// long ragged tail, a crown crystal, lightning veins), Lumari (Mana: the plumpest, the longest beak, broad violet wings, three long tail
// feathers, a gold flowing pattern), Obsidari (Earth: stocky amber stone chips, the biggest head, a green gem collar, flank stones in
// moss, short leaf wings raised high), Tidari (Water: the sleekest, a crown water drop, a short beak, narrow wings swept high, the
// longest narrow tail, ripple rings). Each her own sculpt from her locked art on the base Hovari's 24-bone hover plan (tools/rig_hov.py),
// in the base's number space, so each draws the base's glb scale x her dial, hovers on the base's dial and beats her own shimmer.
// REDO 11-27 (docs/looks/m202-hovari-redo-2026-11-27, Alex: 'still holding onto the hovari baby body ... a bit bigger.. but still
// juvenile'): fledgling proportions (smaller head for the body, longer trunk, wings and tail, thicker legs) and her dial 1.4 -> 1.5.
const hovRig = (glbLen: number): RigLook => ({ ...HOVARI_RIG, glbLen })
export const VOLTARI_RIG = hovRig(1.352), LUMARI_RIG = hovRig(1.344), OBSIDARI_RIG = hovRig(1.126), TIDARI_RIG = hovRig(1.229)     // redo: x her grown beak-to-tail
const hovForm = (el: SpiritElement, name: string, emissive: string, hull: string, shimmer: string, rig: RigLook): SpiritLook => {
  const L = secondForm('hummingbird', el, name, emissive, hull)
  return { ...L, rig, glow: { ...L.glow!, emissive: shimmer } }
}
/** each form's body height hanging in her hover (the idle clip's mean, wing tip to tail tip, the hover not counted; redo tools/idle-tall.mts),
 *  glb units; the prod check sizes her by it once she hangs still, the unit test holds her bind height within 4% of it */
export const HOV_GLB_TALL: Readonly<Record<string, number>> = { voltari: 1.328, lumari: 1.323, obsidari: 1.273, tidari: 1.42 }
// M202 the Croakling line (docs/looks/m202-croakling-line-2026-11-27): Croakrill (Water: taller and upright, gill fronds, long webbed toes,
// dark spots, a cyan orb), Croakara (Mana: wide and squat on splayed legs, huge lilac-ringed eyes, gold flowing infusion markings, a violet
// bud orb), Croakore (Earth: a warty toad, the heaviest, moss on crown and shoulders, slit-pupilled orange eyes, an amber orb; dial 1.5),
// Croakarc (Storm: a SKINK, no lure (grimoire-ledger divergence note), a long curling tail, a pointed crest, dorsal spines, lightning veins,
// a violet brow gem). Each is the BASE Croakling's sculpt + rig modules re-shaped by name (tools/croak_common.py, rig_croak.py), so the
// base (M174, public since M226; its data lives in spirit-base-preview.ts) flows into all four on a rebuild. The line builds off
// BASE_PREVIEW.frog (= SPIRIT_RIGS.frog); the forms are PUBLIC since Alex's OK 11-27 (spirit-public.ts PUBLIC_FORMS). Croakarc
// left the frog's sculpt + rig in pass 2 (CROAKARC_RIG below). CROAK_GLB_TALL = each body's idle mean height (lure not counted).
export const CROAK_GLB_TALL: Readonly<Record<string, number>> = { croakrill: 0.854, croakara: 0.794, croakore: 0.776, croakarc: 0.512 }
// glbLen = her nose to haunch (tail tip) and hRig = the metres per glb unit her clips were timed at (rig metrics height_m), so her clips
// play 1:1 at the base's 0.55 / 2.4 m/s in her own glb units
const croakForm = (el: SpiritElement, name: string, emissive: string, hull: string, glbLen: number, hRig: number): SpiritLook => {
  const b = BASE_PREVIEW.frog!, g = formGrow(name) * formAnchor('frog')
  return { ...b, name, form: el, url: `/open/spirits/${name}-rigged.glb`, h: b.h * g, skin: { emissive, emissiveI: 0.14 }, hull: { color: hull, opacity: 0.38 },
    trot: grownTrot(b.trot, b.h, b.h * g), rig: { ...b.rig!, glbLen, clipV: { walk: 0.55 / hRig, run: 2.4 / hRig } } }
}
// M202 pass 2 (Alex 11-27): Croakarc LOW and lizard-like, walking like one. She leaves the frog's sculpt + rig: her own skink body and
// her own skeleton (docs/looks/m202-croakling-pass2-2026-11-27/tools/rig_croakarc.py: the M132 quadruped plan, 24 bones, a sprawl walk
// + scurry, sit, lie), still in the croak unit space (h = the base's x her dial, so she stands at true size by her sisters). Her
// lightning veins are unlit tubes on her eyes part (they glow), skinned to the body. glbLen = her nose to tail tip, glb units.
export const CROAKARC_RIG: RigLook = {
  glbLen: 2.067, pivot: { x: 0, z: 0 }, clipV: { walk: 0.40 / 0.5606, run: 1.30 / 0.5606 }, runAt: [0.9, 0.75], hull: 0.024,
  neck: 'b_neck', head: 'b_head', lie: true, cadence: 12, avatar: { z: -0.35, far: 1.8 },
}
function croakarc(): SpiritLook { return { ...croakForm('storm', 'croakarc', '#a8d2ff', '#dcecff', CROAKARC_RIG.glbLen, 0.5606), rig: CROAKARC_RIG } }
// M244 sheet 9 (world, 11-28): CROAKARC's four AWAKENED forms (Storm), OWNER PREVIEW (docs/looks/m244-croakarc-2026-11-28): the live
// Croakarc's sculpt re-shaped by name (sculpt_croakaw.py), in the croak unit space (h = the base Croakling's x her dial). Croakarkor,
// Croakarielle and Croakarcun stand UP on a ground biped rig (rig_croakup.py: legs, arms, a four-bone tail, the pelvis carries her height,
// baked tail springs); Arcvik stays a skink on the live Croakarc rig (rig_arcvik.py). 'aura' = her motif: Croakarkor's bulb lure (head) +
// crackle (chest), Croakarielle's ring of orbs (chest), Arcvik's bolt striking the ground ahead of her (root), Croakarcun's free-floating
// lure on one thread ('float', a root child that bobs). CROAK_AW_DIAL = her dial; clipV = the metrics' v_glb (glb units a second).
export const CROAK_AW_DIAL: Readonly<Record<string, number>> = { croakarkor: 4.95, croakarielle: 4.33, arcvik: 4.26, croakarcun: 4.33 }
const croakUpRig = (glbLen: number, walk: number, run: number): RigLook => ({
  glbLen, pivot: { x: 0, z: 0 }, clipV: { walk, run }, runAt: [0.9, 0.75], hull: 0.024, neck: 'b_neck', head: 'b_head', lie: true, cadence: 12, avatar: { z: 0, far: 2.0 },
})
const croakAw = (name: string, aura: string, rig: RigLook): SpiritLook => {
  const b = croakarc(), base = BASE_PREVIEW.frog!, h = base.h * formAnchor('frog') * CROAK_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig, glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const CROAK_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  croakarkor: croakAw('croakarkor', '#dff4ff', croakUpRig(1.467, 0.5319, 1.2082)),
  croakarielle: croakAw('croakarielle', '#fff0b4', croakUpRig(1.309, 0.6799, 1.5918)),
  arcvik: croakAw('arcvik', '#f0faff', { ...CROAKARC_RIG, glbLen: 2.067 }),
  croakarcun: croakAw('croakarcun', '#c8f4ff', croakUpRig(1.219, 0.1395, 0.3055)),
}
// M244 sheet 11 (world, 11-28): CROAKARA's four AWAKENED forms (Mana), OWNER PREVIEW (docs/looks/m244-croakara-2026-11-28): the live
// Croakara's sculpt re-shaped by name (sculpt_croakaraw.py / sculpt_croakalys.py), in the croak unit space (h = the base Croakling's x her
// dial). Croakgulp (the heavy 99-meals form), Croakavis and Araeth stay sitting frogs on the live Croakara rig (the base Croakling's 19
// bones + clips, rig_croakaraw.py: + baked lure springs); Croakalys stands UP on sheet 9's ground biped (rig_croakalys.py). 'aura' = her
// motif: Croakgulp's gold belly swirl, Croakalys's streaks of song (chest), Croakavis's ghost copy behind her (root), Araeth's copper pot +
// potion bottles hanging from her globe (lure tip). glbLen + the clip timing (hRig = rig metrics height_m) are her metrics'.
/** M314 (Alex 11-30 'her own colours, see-through'): her aura = her idle copies, drawn as a GHOST of her: her body's emissive colour (lit a little brighter), no pulse (12-12: up here, Croakavis's below uses it) */
export const COPY_GHOST = 0.7, COPY_GHOST_LIGHT = 0.45   // 0.5 / her own 0.14 read dark mauve over the gallery floor (11-30b pixel check)
const ghosted = (l: SpiritLook): SpiritLook => ({ ...l, glow: { part: 'aura', emissive: l.skin.emissive, lo: COPY_GHOST_LIGHT, hi: COPY_GHOST_LIGHT, hz: 0.35, ghost: COPY_GHOST, front: true } })   // M314 12-12 (Alex): every ghost draws only its front surface (Arcet's s2 depth pass), no far-side shards from behind
/** M314 s2 (Arcet 12-12): ghosted, but her own lamp (in her aura after the copies) keeps the glow she had: solid, pulsing, outlined */
const ghostedLamp = (l: SpiritLook): SpiritLook => { const g = ghosted(l), o = l.glow!; return { ...g, glow: { ...g.glow!, lamp: { emissive: o.emissive, lo: o.lo, hi: o.hi, hz: o.hz } } } }
export const CROAKARA_AW_DIAL: Readonly<Record<string, number>> = { croakgulp: 3.6, croakalys: 3.11, croakavis: 3.29, araeth: 3.38 }
const croakaraAw = (name: string, aura: string, glbLen: number, hRig: number, rig?: RigLook): SpiritLook => {
  const b = croakForm('mana', 'croakara', '#b49cff', '#e8dcff', glbLen, hRig), base = BASE_PREVIEW.frog!, h = base.h * formAnchor('frog') * CROAKARA_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: rig ?? b.rig, glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const CROAKARA_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  croakgulp: croakaraAw('croakgulp', '#ffd060', 0.954, 0.3653),
  croakalys: croakaraAw('croakalys', '#fff0b4', 1.09, 0.3864, croakUpRig(1.09, 0.7813, 1.8294)),
  croakavis: ghosted(croakaraAw('croakavis', '#e8dcff', 0.868, 0.3864)),   // M314 12-12 (Alex 11-30 'then Croakavis/Arcet (own rigs)'): her one see-through copy hops round her in idle_copies, a ghost of her
  araeth: croakaraAw('araeth', '#ffb070', 0.778, 0.3864),
}
// M244 sheet 12 (world, 11-28): CROAKORE's four AWAKENED forms (Earth), OWNER PREVIEW (docs/looks/m244-croakore-2026-11-28): the live
// Croakore's sculpt re-shaped by name (sculpt_croakorew.py), all four sitting toads on the live Croakore rig (the base Croakling's 19 bones +
// clips, rig_croakorew.py: + baked lure springs + a 'ground' bone that undoes the root's lean + hop, so what lies on the ground stays flat on it).
// 'aura' = her motif: Oregrak's glowing cracks in the ground (her stone shoulder plates + cuffs are in her body), Croakorelle's amber crystal
// ball on her throat + ground crystals, Croakoris's burrow + earth spray, Croakormyr's amber crystal crust on her back. glbLen + hRig = her metrics'.
export const CROAKORE_AW_DIAL: Readonly<Record<string, number>> = { oregrak: 3.86, croakorelle: 3.37, croakoris: 3.52, croakormyr: 3.53 }
const croakoreAw = (name: string, aura: string, glbLen: number, hRig: number): SpiritLook => {
  const b = croakForm('earth', 'croakore', '#ffae4a', '#ffe2b4', glbLen, hRig), base = BASE_PREVIEW.frog!, h = base.h * formAnchor('frog') * CROAKORE_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const CROAKORMYR_RIG: RigLook = {
  glbLen: 1.019, pivot: { x: 0, z: 0 }, clipV: { walk: 0.55 / 0.4034, run: 2.4 / 0.4034 }, runAt: [0.9, 0.75], hull: 0.024, neck: 'b_neck', head: 'b_head', lie: true, cadence: 12, avatar: { z: 0, far: 1.7 },
}
export const CROAKORE_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  oregrak: croakoreAw('oregrak', '#ffa838', 0.841, 0.3916),
  // M270 (Alex 11-28, new locked art 038): Croakorelle's lures are HAIR: 12 strands off her crown, each on its own two-bone chain (baked springs
  // + a slow sway), bulbs hanging; the crystal ball is gone (docs/looks/m270-2026-11-28/tools sculpt_croakorelle.py + rig_croakorelle.py)
  croakorelle: croakoreAw('croakorelle', '#ffc050', 0.855, 0.4952),
  // M270 (Alex 11-28, new locked art 039): Croakoris STANDS UP: a bipedal frog on sheet 11's ground biped (rig_croakalys.py's plan) + a whip
  // chain a side off her head (docs/looks/m270-2026-11-28/tools rig_croakoris.py); her lures are whips with burning bulbs; clipV = v_glb
  croakoris: { ...croakoreAw('croakoris', '#ffb040', 1.162, 0.3994), rig: croakUpRig(1.162, 1.0451, 2.4625) },
  // M270 (Alex 11-28, his own doodle, Magii #19480, art 040): Croakormyr is a TANGLE of glowing-tipped lures, a cheeky frog face peeking out,
  // hanging between FOUR long lure legs curled at the tips; the legs walk her (docs/looks/m270-2026-11-28/croakormyr-tools, the new
  // lure-walker plan docs/looks/rig-2026-11-24/tools/plans/lurewalker.py: body hang bone + four 5-bone leg chains). Same dial, same clip timing.
  croakormyr: { ...croakoreAw('croakormyr', '#ffd060', 1.019, 0.4034), rig: CROAKORMYR_RIG },
}
// M244 sheet 12b (sprites, 11-28): CROAKRILL's four AWAKENED forms (Water), OWNER PREVIEW (docs/looks/m244-croakrill-2026-11-28): the live
// Croakrill's sculpt re-shaped by name (sculpt_croakrillaw.py / sculpt_rillesse.py), in the croak unit space (h = the base Croakling's x her
// dial). Croakrillok, Croakrillvex and Croakrilleth stay sitting frogs on the live Croakrill rig (rig_croakrillaw.py = sheet 11's
// rig_croakaraw.py with her sculpt: 19 bones + clips + baked lure springs); Rillesse stands UP on sheet 9's ground biped (rig_rillesse.py =
// Croakalys's rig + clips). 'aura' = her motif: Croakrillok's jet of water from her open toothy mouth, Rillesse's lily pad + lilies (root) +
// drops off her raised hands (chest), Croakrillvex's wake (hips), Croakrilleth's rain cloud (root). glbLen + hRig = her metrics'.
export const CROAKRILL_AW_DIAL: Readonly<Record<string, number>> = { croakrillok: 3.32, rillesse: 2.76, croakrillvex: 3.38, croakrilleth: 3.1 }
const croakrillAw = (name: string, aura: string, glbLen: number, hRig: number, rig?: RigLook): SpiritLook => {
  const b = croakForm('water', 'croakrill', '#3fc4c0', '#b4f0ea', glbLen, hRig), base = BASE_PREVIEW.frog!, h = base.h * formAnchor('frog') * CROAKRILL_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: rig ?? b.rig, glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const CROAKRILL_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  croakrillok: croakrillAw('croakrillok', '#b4f0ff', 0.925, 0.3588),
  rillesse: croakrillAw('rillesse', '#ffc8e0', 0.83, 0.3864, croakUpRig(0.83, 0.7813, 1.8294)),
  croakrillvex: croakrillAw('croakrillvex', '#c8f4ff', 1.011, 0.3866),
  croakrilleth: croakrillAw('croakrilleth', '#dce8ff', 0.959, 0.3722),
}
// M202 the Shellmere line (docs/looks/m202-shellmere-line-2026-11-27): Mesamere (Earth, his natural form: a great stone tortoise, a tall
// dome of heavy plates, moss along the lip, an amber crown crystal, pillar legs; dial 1.5), Aurmere (Mana: a high round violet dome with
// the canon rune-light rings grown over every scute, longer antennae), Voltmere (Storm: a wide low blocky pale-blue shell with lightning
// forks, knobbly legs, long claws), Tidemere (Water: a SEA TURTLE, a long low teardrop shell, flippers, swirl carvings). Each is the BASE
// Shellmere's sculpt + rig modules re-shaped by name (tools/shell_common.py, rig_mere.py), the base's 18 bones and five clips timed at the
// base's 0.464 m per glb unit, so the clips play 1:1 at the base's speeds; h = the base's x her dial. SHELL_GLB_TALL = each body's idle mean
// height (rig metrics body_mean_top: antennae + crystal not counted; what the prod check measures). PUBLIC since Alex's OK 11-27 (spirit-public PUBLIC_FORMS).
// M202 11-28 TIDEMERE CARRIES HER OWN WATER (canon spirits-species.md): her own legless rig (docs/looks/m202-tidemere-glide-2026-11-28,
// flipper + blade bones, the plastron riding 0.03 units over her ground on the sheet spirit-water.ts draws, the flippers stroking over it);
// her 0.51 = that rig's idle body (lower than her sculpt's 0.581: the flippers lift off the ground).
export const SHELL_GLB_TALL: Readonly<Record<string, number>> = { mesamere: 0.869, aurmere: 0.799, voltmere: 0.716, tidemere: 0.51 }
/** M202 11-28: a Shellmere form's glb file (Tidemere's glide rig ships under a new name, so the old page never draws it without her water) */
export const shellGlb = (name: string) => `/open/spirits/${name === 'tidemere' ? 'tidemere-v2' : name}-rigged.glb`
const shellForm = (el: SpiritElement, name: string, emissive: string, hull: string, glbLen: number): SpiritLook => {
  const b = BASE_PREVIEW.turtle!, g = formGrow(name) * formAnchor('turtle')
  return { ...b, name, form: el, url: shellGlb(name), h: b.h * g, skin: { emissive, emissiveI: 0.12 }, hull: { color: hull, opacity: 0.38 },
    trot: grownTrot(b.trot, b.h, b.h * g), rig: { ...b.rig!, glbLen } }
}
// M244 sheet 14 (sprites, 11-28): MESAMERE's four AWAKENED forms (Earth), OWNER PREVIEW (docs/looks/m244-mesamere-2026-11-28): the live
// Mesamere's sculpt re-shaped by name (sculpt_mesaaw.py), all four WALK on the Shellmere line's own legged rig (rig_mesaaw.py = the base
// rig_shellmere.py with the line's swaps: 18 bones, five clips at the base's 0.464 m per glb unit + baked head / tail springs). h = the base
// Shellmere's x his dial. 'aura' = the motif: Mesathar's amber chest + leg cracks, Mesamelle's opal scute panels, Mesamis's golden dust,
// Mesamun's amber crystal spires + flowers. glbLen = his metrics' glb_long.
export const MESAMERE_AW_DIAL: Readonly<Record<string, number>> = { mesathar: 4.16, mesamelle: 4.38, mesamis: 2.94, mesamun: 4.63 }
const mesaAw = (name: string, aura: string, glbLen: number): SpiritLook => {
  const b = shellForm('earth', 'mesamere', '#ffc25a', '#f4e6c4', glbLen), base = BASE_PREVIEW.turtle!, h = base.h * formAnchor('turtle') * MESAMERE_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const MESAMERE_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  mesathar: mesaAw('mesathar', '#ffb040', 1.638),
  mesamelle: mesaAw('mesamelle', '#f0dcff', 1.572),
  mesamis: mesaAw('mesamis', '#ffd070', 1.595),
  mesamun: mesaAw('mesamun', '#ffbc48', 1.534),
}
// M244 sheet 15 (world, 11-28): ARCLOTL's four AWAKENED forms (Storm), OWNER PREVIEW (docs/looks/m244-arclotl-2026-11-28): the live
// Arclotl's sculpt re-shaped by name (sculpt_arcaw.py), in the lotl number space (h = LOTL_UNIT x her dial / Marlotl's, so the line reads at
// true relative size). Arclotar, Arclelle and Arcis STAND UP on sheet 9's ground biped (rig_arcaw.py = rig_croakalys.py with her sculpt:
// legs, arms, a four-bone tail; clipV = the metrics' v_glb); Arclun stays on four legs (rig_arclun.py = the live rig_lotl.py + a 'halo'
// bone for her rings). 'aura' = her motif: Arclotar's bolts (chest), Arclelle's ribbons of current (chest), Arcis's lightning orb (root),
// Arclun's sound rings (halo). glbLen = her rest nose-to-tail, glb units.
export const ARCLOTL_AW_DIAL: Readonly<Record<string, number>> = { arclotar: 4.26, arclelle: 3.24, arcis: 3.42, arclun: 4.71 }
const arcAw = (name: string, aura: string, rig: RigLook): SpiritLook => {
  const b = lotlForm('storm', 'arclotl', '#a8d2ff', '#dcecff', ARCLOTL_RIG), h = LOTL_UNIT * ARCLOTL_AW_DIAL[name] / formGrow('marlotl')
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(b.trot, b.h, h), rig, glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const ARCLOTL_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  arclotar: arcAw('arclotar', '#dff4ff', croakUpRig(1.3343, 0.5488, 1.2465)),
  arclelle: arcAw('arclelle', '#aee6ff', croakUpRig(1.412, 0.9449, 2.2182)),
  arcis: arcAw('arcis', '#c4e2ff', croakUpRig(1.0987, 0.4518, 1.1195)),
  arclun: arcAw('arclun', '#d2ecff', lotlRig(1.7744, -0.2)),
}
// M244 sheet 15b (sprites, 11-28): AURMERE's four AWAKENED forms (Mana), OWNER PREVIEW (docs/looks/m244-aurmere-2026-11-28): the live
// Aurmere's sculpt re-shaped by name (sculpt_aurmaw.py), all four WALK on the Shellmere line's own legged rig (rig_aurmaw.py = sheet 14's
// rig_mesaaw.py with her names: 18 bones, five clips at the base's 0.464 m per glb unit + baked head / tail springs). h = the base
// Shellmere's x her dial. 'aura' = the motif: Aurmerok's gold sun disc, Aurmelys's sound rings + spiral, Aurmevex's gold ring + dots,
// Aurhael's gold crown, halo + dots. glbLen = her metrics' glb_long.
export const AURMERE_AW_DIAL: Readonly<Record<string, number>> = { aurmerok: 5.05, aurmelys: 3.67, aurmevex: 3.19, aurhael: 3.42 }
const aurAw = (name: string, aura: string, glbLen: number): SpiritLook => {
  const b = shellForm('mana', 'aurmere', '#b49cff', '#e8dcff', glbLen), base = BASE_PREVIEW.turtle!, h = base.h * formAnchor('turtle') * AURMERE_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const AURMERE_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  aurmerok: aurAw('aurmerok', '#ffc848', 1.543),
  aurmelys: aurAw('aurmelys', '#ffd870', 1.464),
  aurmevex: aurAw('aurmevex', '#ffc848', 1.595),
  aurhael: aurAw('aurhael', '#ffd060', 1.522),
}
// M244 sheet 16 (world, 11-28): CRAGLOTL's four AWAKENED forms (Earth), OWNER PREVIEW (docs/looks/m244-craglotl-2026-11-28): the live
// Craglotl's sculpt re-shaped by name (sculpt_cragaw.py), in the lotl number space (as Arclotl's). Cragkor STANDS UP on sheet 9's ground
// biped (rig_cragaw.py = rig_arcaw.py); Craglaya, Craglix and Craglomyr stay on four legs (rig_cragq.py = rig_arclun.py: the live rig_lotl.py
// + a 'halo' bone). 'aura' = her motif: Craglomyr's brow crystals (head); Cragkor / Craglaya / Craglix have none (PROP-STRIP 11-29: their
// ground spires / pebble ring / ripple rings were stripped). glbLen = her rest nose-to-tail, glb units.
export const CRAGLOTL_AW_DIAL: Readonly<Record<string, number>> = { cragkor: 4.37, craglaya: 6.98, craglix: 6.06, craglomyr: 4.77 }
const cragAw = (name: string, aura: string, rig: RigLook): SpiritLook => {
  const b = lotlForm('earth', 'craglotl', '#ffae4a', '#ffe2b4', CRAGLOTL_RIG), h = LOTL_UNIT * CRAGLOTL_AW_DIAL[name] / formGrow('marlotl')
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(b.trot, b.h, h), rig, glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const CRAGLOTL_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  cragkor: cragAw('cragkor', '#ffe8c4', croakUpRig(1.083, 0.5488, 1.2465)),
  craglaya: cragAw('craglaya', '#ffc46e', lotlRig(1.5064, -0.2)),
  craglix: cragAw('craglix', '#ffe2aa', lotlRig(1.8815, -0.2)),
  craglomyr: cragAw('craglomyr', '#96f0dc', lotlRig(1.4846, -0.2)),
}
// M244 sheet 28 (world, 11-29): AURLOTL's four AWAKENED forms (Mana), OWNER PREVIEW (docs/looks/m244-aurlotl-2026-11-28): the live
// Aurlotl's sculpt re-shaped by name (sculpt_auraw.py; her dome head, plumes and gold glyph panels kept), in the lotl number space (as
// Arclotl's). Aurlok, Aurlysse and Aureth STAND UP on sheet 9's ground biped (rig_auraw.py = rig_arcaw.py); Aurlis stays on four legs
// (rig_auraq.py = rig_cragq.py: the live rig_lotl.py + a 'halo' bone). 'aura' = her motif as ENERGY (BETA M250): Aurlok has none (PROP-STRIP
// 11-29: her glyph circle on the ground was stripped), Aurlysse's mana wisps (chest), Aurlis's trailing streaks (halo), Aureth's belly glow + motes (chest + head).
export const AURLOTL_AW_DIAL: Readonly<Record<string, number>> = { aurlok: 4.4, aurlysse: 3.7, aurlis: 3.6, aureth: 4.2 }
const aurlAw = (name: string, aura: string, rig: RigLook): SpiritLook => {
  const b = lotlForm('mana', 'aurlotl', '#b49cff', '#e8dcff', AURLOTL_RIG), h = LOTL_UNIT * AURLOTL_AW_DIAL[name] / formGrow('marlotl')
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(b.trot, b.h, h), rig,
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 1.0, hz: 0.5, energy: true } }
}
export const AURLOTL_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  aurlok: aurlAw('aurlok', '#ffd678', croakUpRig(1.1347, 0.515, 1.1698)),
  aurlysse: aurlAw('aurlysse', '#e2c8ff', croakUpRig(1.3637, 0.9004, 2.1138)),
  aurlis: aurlAw('aurlis', '#dcc8ff', lotlRig(1.5, -0.2)),
  aureth: aurlAw('aureth', '#fff0c4', croakUpRig(0.9369, 0.5885, 1.378)),
}
// M244 sheet 18 (sprites, 11-28): MARLOTL's four AWAKENED forms (Water), OWNER PREVIEW (docs/looks/m244-marlotl-2026-11-28): the live
// Marlotl's sculpt (m202-marlotl-v2) re-shaped by name (sculpt_marlaw.py), in the lotl number space (h = LOTL_UNIT x her dial / Marlotl's,
// so the line reads at true relative size). All four stay on four legs (rig_marlq.py = rig_cragq.py: the live rig_lotl.py + a 'halo' bone).
// Marlotl is unsized by Alex (formGrow 1.4 at HEAD), so the dials sit ~1.3x hers as Craglotl's did before her x2.0 follow. 'aura' = her
// motif as ENERGY (BETA M250): Marlivex's light off her frills + Marleth's rain ribbons (head); Marlothar + Marnami have none (PROP-STRIP
// 11-29: their splash + ripple rings on the ground were stripped). glbLen = her rest nose-to-tail, glb units.
export const MARLOTL_AW_DIAL: Readonly<Record<string, number>> = { marlothar: 3.9, marnami: 4.35, marlivex: 3.82, marleth: 3.89 }
const marlAw = (name: string, aura: string, glbLen: number): SpiritLook => {
  const b = marlotl(), h = LOTL_UNIT * MARLOTL_AW_DIAL[name] / formGrow('marlotl')
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(b.trot, b.h, h), rig: lotlRig(glbLen, -0.25),
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 1.0, hz: 0.5, energy: true } }
}
export const MARLOTL_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  marlothar: marlAw('marlothar', '#c4f6ff', 1.9124),
  marnami: marlAw('marnami', '#aaecf6', 1.978),
  marlivex: marlAw('marlivex', '#d2fffa', 2.0278),
  marleth: marlAw('marleth', '#b4ecff', 2.0268),
}
// M244 sheet 17 (assets, 11-28): VOLTMERE's four AWAKENED forms (Storm), OWNER PREVIEW (docs/looks/m244-voltmere-2026-11-28): the live
// Voltmere's sculpt re-shaped by name (sculpt_voltaw.py), all four WALK on the Shellmere line's own legged rig (rig_voltaw.py = sheet 15b's
// rig_aurmaw.py with her names: 18 bones, five clips at the base's 0.464 m per glb unit + baked head / tail springs). h = the base Shellmere's
// x her dial (sheet 15b's dials x 1.95 / 1.4, as M249 grew Voltmere 1.4 -> 1.95). 'aura' = the motif, ENERGY per BETA M250 (see-through,
// additive, crackling): Voltmerkor's ice-crystal crown + flank lightning, Voltmeraya's faint arcs + plate sheen, Voltvis's lightning jet off
// her tail, Voltmeth's storm cloud + its bolts. glbLen = her metrics' glb_long.
export const VOLTMERE_AW_DIAL: Readonly<Record<string, number>> = { voltmerkor: 2.93, voltmeraya: 5.42, voltvis: 3.58, voltmeth: 5.19 }
const voltAw = (name: string, aura: string, glbLen: number): SpiritLook => {
  const b = shellForm('storm', 'voltmere', '#a8d2ff', '#dcecff', glbLen), base = BASE_PREVIEW.turtle!, h = base.h * formAnchor('turtle') * VOLTMERE_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 1.1, hz: 0.6, energy: true } }
}
export const VOLTMERE_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  voltmerkor: voltAw('voltmerkor', '#a8e4ff', 1.542),
  voltmeraya: voltAw('voltmeraya', '#cdeeff', 1.569),
  voltvis: voltAw('voltvis', '#a8e4ff', 1.623),
  voltmeth: voltAw('voltmeth', '#d8ecff', 1.532),
}
// M202 the Lepara line (docs/looks/m202-lepara-line-2026-11-27): Lepaura (Mana, the ledger's MOON-HARE: taller, a plume tail, a gold
// crescent on her brow, a gold necklace + diamond, gold infusion ribbons = pattern only), Leparc (Storm: silver-blue, cheek + ear-tip tufts,
// a violet brow crystal, pale lightning veins, a puff tail), Lepore (Earth, her natural form, the heaviest: barrel belly, leaf-stone
// pauldrons + bracers, amber brow + chest crystals; dial 1.5), Lepnix (Water, the ledger's UNICORN divergence: an aqua foal standing on four
// legs, a horn, a water-mane, a plume tail; the base head kept). Each is the BASE Lepara's sculpt + rig re-shaped by name (tools/lep_common.py,
// rig_lep.py: the base's 20 bones + five clips at the base's 0.48 m per glb unit; Lepnix's joints moved onto her foal body).
// LEP_GLB_TALL = each body's idle mean height (rig metrics body_mean_top, ears counted as the base's LEPARA_GLB_TALL). PUBLIC since
// Alex's YAY 11-28 (spirit-public PUBLIC_FORMS).
export const LEP_GLB_TALL: Readonly<Record<string, number>> = { lepaura: 1.042, leparc: 1.096, lepore: 0.976, lepnix: 0.885 }
const lepForm = (el: SpiritElement, name: string, emissive: string, hull: string, glbLen: number): SpiritLook => {
  const b = BASE_PREVIEW.rabbit!, g = formGrow(name)
  return { ...b, name, form: el, url: `/open/spirits/${name}-rigged.glb`, h: b.h * g, skin: { emissive, emissiveI: 0.12 }, hull: { color: hull, opacity: 0.38 },
    trot: grownTrot(b.trot, b.h, b.h * g), rig: { ...b.rig!, glbLen } }
}
// M202 the Luminara line (docs/looks/m202-luminara-line-2026-11-27): Luminel (Mana: an upright violet GEM of a body drawn to a point and cut
// in diamond facets, a brow crystal, broad aqua wings with gold veins, gold flowing infusion markings on her flanks, a bigger lamp), Luminarc
// (Storm: icy pale blue, an angular crowned head, branched lightning antennae, an ice-crystal collar, white lightning forks, long dangling
// legs, long narrow wings, an open happy mouth), Luminore (Earth: a round brown STONE pear, no waist, a crown of amber crystals packed in
// moss, short brown wing-case paddles, stubby feet, an amber lamp), Luminix (Water: a round teal water drop, a wave fin on the crown, fins
// for wings, pointed fin-feet, water swirls and bubbles, bubbles in her pale lamp). Each is the BASE Luminara's sculpt + rig modules
// re-shaped by name (tools/lum_common.py, rig_lum.py): the base's 19-bone hover plan and five clips, in the base's unit (0.3438 m per glb
// unit), so each draws the base's h x her dial and hangs at the base's hover x her dial. Living light: her crystals / markings / bolts /
// moss / bubbles ride the unlit part (they glow). LUM_GLB_TALL = each body's idle mean height (rig metrics body_mean_top). OWNER PREVIEW
// (not in spirit-public PUBLIC_FORMS) until Alex OKs the line.
export const LUM_GLB_TALL: Readonly<Record<string, number>> = { luminel: 0.98, luminarc: 1.011, luminore: 0.936, luminix: 1.048 }
type Cull = NonNullable<RigLook['cull']>
// glbLen = her nose to tail (rig metrics glb_long); low / top = her idle hover's lowest + highest point and cull = her bounds over every clip (glb units)
const lumForm = (el: SpiritElement, name: string, emissive: string, hull: string, lamp: string, glbLen: number, low: number, top: number, cull: Cull): SpiritLook => {
  const b = BASE_PREVIEW.firefly!, g = formGrow(name)
  return { ...b, name, form: el, url: `/open/spirits/${name}-rigged.glb`, h: b.h * g, skin: { emissive, emissiveI: 0.12 }, hull: { color: hull, opacity: 0.45 },
    trot: grownTrot(b.trot, b.h, b.h * g), rig: { ...b.rig!, glbLen, hover: { ...b.rig!.hover!, low, top }, cull }, glow: { ...b.glow!, emissive: lamp } }
}
// M202 v2 (Alex 11-28: "luminore and luminix both lose their flight in these two evos.. let's get rid of the wings kind of like it turned
// into an egg form before awakening"): Luminore + Luminix are GROUNDED, wingless EGG forms (a rounded plated shell-body on two stubby feet,
// a glowing hatch line round her). The hover contract is OFF for these two: no `hover`, no own culling (she stands where the shared one
// looks), the panel copy is not set down. Her own ground rig (tools/rig_lum_ground.py, 10 bones, feet on y = 0 in every clip): walk = a
// waddle, run = a quick scoot; clipV = each clip's speed at 1:1 in the base unit (metrics plays_1to1_at_mps); a cadence a little over the
// shared cap (short legs patter), past it her feet slide = she glides.
const LUM_EGG_V = { walk: 0.2088, run: 0.3782 }
const lumEgg = (el: SpiritElement, name: string, emissive: string, hull: string, lamp: string, glbLen: number): SpiritLook => {
  const b = BASE_PREVIEW.firefly!, g = formGrow(name), { hover: _h, cull: _c, avatar, ...rig } = b.rig!
  return { ...b, name, form: el, url: `/open/spirits/${name}-rigged.glb`, h: b.h * g, skin: { emissive, emissiveI: 0.12 }, hull: { color: hull, opacity: 0.45 },
    trot: grownTrot(b.trot, b.h, b.h * g),
    rig: { ...rig, glbLen, clipV: { walk: LUM_EGG_V.walk / LUMINARA_UNIT, run: LUM_EGG_V.run / LUMINARA_UNIT }, runAt: [0.9, 0.7], cadence: 6.5, avatar: { z: avatar.z, far: avatar.far } },
    glow: { ...b.glow!, emissive: lamp } }
}
export const SECOND_FORMS: Partial<Record<Species, Partial<Record<SpiritElement, SpiritLook>>>> = {
  rabbit: {
    mana: lepForm('mana', 'lepaura', '#b49cff', '#e8dcff', 0.832),
    storm: lepForm('storm', 'leparc', '#a8d2ff', '#dcecff', 0.759),
    earth: lepForm('earth', 'lepore', '#ffae4a', '#ffe2b4', 0.762),
    water: lepForm('water', 'lepnix', '#3fc4c0', '#b4f0ea', 0.95),   // 11-28 her own four-legged walk / trot / sit / lie (trot_lepnix.py)
  },
  turtle: {
    earth: shellForm('earth', 'mesamere', '#ffc25a', '#f4e6c4', 1.42),
    mana: shellForm('mana', 'aurmere', '#b49cff', '#e8dcff', 1.317),
    storm: shellForm('storm', 'voltmere', '#a8d2ff', '#dcecff', 1.353),
    water: shellForm('water', 'tidemere', '#3fc4c0', '#b4f0ea', 1.612),
  },
  frog: {
    water: croakForm('water', 'croakrill', '#3fc4c0', '#b4f0ea', 0.896, 0.3793),
    mana: croakForm('mana', 'croakara', '#b49cff', '#e8dcff', 0.769, 0.4020),
    earth: croakForm('earth', 'croakore', '#ffae4a', '#ffe2b4', 0.846, 0.4160),
    storm: croakarc(),
  },
  axolotl: {
    water: marlotl(),
    mana: lotlForm('mana', 'aurlotl', '#b49cff', '#e8dcff', AURLOTL_RIG),
    storm: lotlForm('storm', 'arclotl', '#a8d2ff', '#dcecff', ARCLOTL_RIG),
    earth: lotlForm('earth', 'craglotl', '#ffae4a', '#ffe2b4', CRAGLOTL_RIG),
  },
  'water-bear': {
    earth: cragbear(),
    mana: bearForm('mana', 'lumebear', '#b49cff', '#e8dcff', LUMEBEAR_RIG),
    storm: bearForm('storm', 'voltbear', '#a8d2ff', '#dcecff', VOLTBEAR_RIG),
    water: bearForm('water', 'tidebear', '#3fc4c0', '#b4f0ea', TIDEBEAR_RIG),
  },
  bat: {
    storm: noctForm('storm', 'noctarc', '#a8d2ff', '#dcecff', NOCTARC_RIG),
    mana: noctForm('mana', 'noctara', '#b49cff', '#e8dcff', NOCTARA_RIG),
    earth: noctForm('earth', 'noctore', '#ffae4a', '#ffe2b4', NOCTORE_RIG),
    water: noctForm('water', 'noctix', '#3fc4c0', '#b4f0ea', NOCTIX_RIG),
  },
  owl: {
    mana: owlForm('mana', 'mystowl', '#b49cff', '#e8dcff', MYSTOWL_RIG),
    storm: owlForm('storm', 'voltowl', '#a8d2ff', '#dcecff', VOLTOWL_RIG),
    earth: owlForm('earth', 'cragowl', '#ffae4a', '#ffe2b4', CRAGOWL_RIG),
    water: owlForm('water', 'tideowl', '#3fc4c0', '#b4f0ea', TIDEOWL_RIG),
  },
  hummingbird: {
    storm: hovForm('storm', 'voltari', '#a8d2ff', '#dcecff', '#d6ecff', VOLTARI_RIG),
    mana: hovForm('mana', 'lumari', '#b49cff', '#e8dcff', '#e2d0ff', LUMARI_RIG),
    earth: hovForm('earth', 'obsidari', '#ffae4a', '#ffe2b4', '#ffdc9a', OBSIDARI_RIG),
    water: hovForm('water', 'tidari', '#3fc4c0', '#b4f0ea', '#b8f6f2', TIDARI_RIG),
  },
  firefly: {
    mana: lumForm('mana', 'luminel', '#b49cff', '#e8dcff', '#fff4d6', 0.717, 2.444, 3.787, { c: [0, 2.98, 0.04], r: 1.26, min: [-0.74, 2.05, -0.61], max: [0.74, 3.91, 0.68] }),
    storm: lumForm('storm', 'luminarc', '#a8d2ff', '#dcecff', '#e0f4ff', 0.7709, 2.501, 3.907, { c: [0, 3.08, 0.02], r: 1.35, min: [-0.82, 2.13, -0.67], max: [0.82, 4.03, 0.72] }),
    earth: lumEgg('earth', 'luminore', '#ffae4a', '#ffe2b4', '#ffc870', 0.7803),   // 11-28 v2: a grounded egg (no wings, no hover)
    water: lumEgg('water', 'luminix', '#3fc4c0', '#b4f0ea', '#d4fbf6', 0.7608),   // 11-28 v2: a grounded egg (no wings, no hover)
  },
  fox: {
    mana: secondForm('fox', 'mana', 'vulnara', '#b49cff', '#e8dcff'),
    storm: secondForm('fox', 'storm', 'vulnarc', '#a8d2ff', '#dcecff'),
    earth: secondForm('fox', 'earth', 'vulnore', '#ffae4a', '#ffe2b4'),
    water: secondForm('fox', 'water', 'vulnix', '#2fb4c4', '#9fe4ec'),
  },
}
// BETA M244 sheet 1 (sprites, 2026-11-27): the four AWAKENED forms of Vulnara, OWNER PREVIEW ONLY (the /dev gallery; no evolution
// rule, nothing a player draws). Each her own sculpt + skeleton (docs/looks/m244-vulnara-2026-11-27/tools: sculpt_awaken.py,
// rig_awaken.py) in Vulnara's number space, so each draws the Vulnyx's glb scale x her dial; every dial is past Vulnara's 1.4
// (canon: each evolution grows her). Her 'aura' part is the look's glow part: Vulnarok's four gold self-echoes and Vulnavex's
// two gold copies where she just ran (whole copies, not smoke), Vulnalys's violet spirals and Vulnamyr's crown-halo (head-borne).
/** each one's nose to tail standing (rig metrics idle length_m / 0.70), glb units: the rig's glbLen */
// M244 s1b: Vulnarok stands on the FIRST BIPED RIG (rig-2026-11-24/tools/plans/biped.py; same clip names), her four echoes and
// Vulnavex's two copies are rigged copies that play her clip a beat behind (echoes.py; Vex's run only, drifting back + shrinking away).
// M244 s1c (Alex 11-27): Vulnamyr's EIGHT crystal tails, each its own lofted piece on its own three-bone chain (b_tail_<k>_1..3), swaying
// on its own beat, every clip's lift solved off the mesh (clear of the ground; in the sit below her head, behind her rump). Vulnalys keeps
// Vulnara's fox build, heavier like a dire wolf (deeper chest, thick legs, big paws, a broader head): 1.5x her body length, 1.4x her height.
// M244 sheet 2 (sprites, 11-27): VULNARC's four (Storm), owner preview, same tools (sculpt_awaken.py kor / celle / arcvex / ceth;
// Vulnarkor on the biped rig, rig_biped.py), Vulnarc's own look as the base: Vulnarkor a crystal-shard mantle + bolts round her,
// Vulnarcelle a big crackling mane, Arcvex a jagged crest + two copies that run (see-through in her own colours, ice blue: M314), Vulnarceth her storm cloud + two discs.
export const AWAKEN_LEN: Readonly<Record<string, number>> = { vulnarok: 1.463, vulnalys: 1.487, vulnavex: 1.87, vulnamyr: 1.283, vulnarkor: 1.393, vulnarcelle: 1.366, arcvex: 1.817, vulnarceth: 1.377, orethar: 1.239, vulnoraya: 1.726, vulnoris: 1.457, vulnorun: 1.581, vulnitar: 1.509, marelle: 1.42, vulnisk: 1.83, vulnixeth: 1.393, luminok: 0.7608, lumilys: 0.6819, lumivex: 1.2647, elhae: 0.714, luminthar: 0.758, lumicelle: 0.9167, arcet: 0.9748, lumiceth: 0.8779, orebrak: 1.871, lumoraya: 1.033, lumorvex: 1.394, lumorun: 1.8681, lumixok: 0.7538, marisse: 0.7761, lumixis: 1.1673, lumixeth: 0.7659, mystowk: 0.7049, mystowelle: 0.7487, mystowis: 0.9564, mysteth: 0.7899 }
export const AWAKEN_GROW: Readonly<Record<string, number>> = { vulnarok: 2.03, vulnalys: 1.99, vulnavex: 2.1, vulnamyr: 1.52, vulnarkor: 1.98, vulnarcelle: 2, arcvex: 2.84, vulnarceth: 1.75, orethar: 2.43, vulnoraya: 1.75, vulnoris: 2.7, vulnorun: 2.68, vulnitar: 1.66, marelle: 2.18, vulnisk: 2.84, vulnixeth: 2.89, luminok: 2.86, lumilys: 2.86, lumivex: 3.29, elhae: 2.67, luminthar: 2.42, lumicelle: 2.62, arcet: 3.58, lumiceth: 2.86, orebrak: 3.35, lumoraya: 3.15, lumorvex: 3.26, lumorun: 2.84, lumixok: 3.23, marisse: 3.02, lumixis: 3.56, lumixeth: 3.76, mystowk: 2.66, mystowelle: 2.77, mystowis: 2.7, mysteth: 2.76 }
const awakened = (name: string, glbLen: number, aura: string, far: number, el: 'mana' | 'storm' | 'earth' | 'water' = 'mana', energy?: true): SpiritLook => {
  const b = SECOND_FORMS.fox![el]!, h = VRIG_H * formAnchor('fox') * AWAKEN_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(b.trot, b.h, h), rig: { ...b.rig!, glbLen, avatar: { z: b.rig!.avatar.z, far } },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35, ...(energy ? { energy } : {}) } }
}
// M244 sheet 5 (sprites, 11-28): LUMINEL's four (Mana), owner preview, HOVERERS like her parent (docs/looks/m244-luminel-2026-11-28): each the
// live Luminel's sculpt re-shaped by name to a new silhouette (sculpt_lumaw.py) on the base Luminara's hover rig (rig_lumaw.py: 19 bones, the
// base unit, b_hover unkeyed). Her rig hangs at 1.35 m / her dial, so grown she still hangs at Luminel's height; low / top + culling from her
// metrics (glb units, body + eyes + lamp + aura over every clip). Her 'aura' = her lamp + her motif (Luminok's gold sunburst round her belly
// lamp, Lumilys's nimbus ring + two constellations, Lumivex's light trail off her tail, Elhae's roots of light out of her blazing core).
// M244 sheet 6 (sprites, 11-28): LUMINARC's four (Storm), same tools off the live Luminarc (docs/looks/m244-luminarc-2026-11-28): Luminthar's
// lightning forks under her, Lumicelle's ring of orbs, Arcet's two copies streaming behind (on b_hover), Lumiceth's belly + cloak-edge bolts
// (her cloak is body, on the hips). `el` picks the parent look (Luminel / Luminarc).
const lumAwakened = (name: string, aura: string, low: number, top: number, cull: Cull, el: 'mana' | 'storm' = 'mana', energy?: true): SpiritLook => {
  const b = SECOND_FORMS.firefly![el]!, base = BASE_PREVIEW.firefly!, h = base.h * AWAKEN_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: AWAKEN_LEN[name], hover: { ...b.rig!.hover!, low, top }, cull },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35, ...(energy ? { energy } : {}) } }
}
// M244 sheet 7 (sprites, 11-28): LUMINORE's four (Earth). Canon: the egg waits to BREAK OUT at the awakening, so each is what broke out:
// grounded like the egg (no hover, no culling of her own), but up on two legs with two arms (docs/looks/m244-luminore-2026-11-28: the
// live egg's sculpt re-shaped by name, sculpt_lumore.py, on the ground biped rig rig_lumore.py: 21 bones in the base unit, legs + arms, the
// hips carry her height, the root stays on the ground). Her 'aura' = her lamp + the broken shell lying at her feet (root) + her motif
// (Orebrak's shards + prism light, Lumoraya's rays, Lumorvex's mouth beam + flying shards, Lumorun's chest crack). clipV = metrics mps.
// M244 sheet 9 (sprites, 11-28): LUMINIX's four (Water), the same break-out off the live Luminix egg (docs/looks/m244-luminix-2026-11-28,
// sculpt_lumix.py + rig_lumix.py: + a 'ground' bone that folds the shell / wave away while she walks or runs, so it stays where she hatched).
const lumBroke = (name: string, aura: string, walk: number, run: number, el: 'earth' | 'water' = 'earth'): SpiritLook => {
  const b = SECOND_FORMS.firefly![el]!, base = BASE_PREVIEW.firefly!, h = base.h * AWAKEN_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: AWAKEN_LEN[name], clipV: { walk: walk / LUMINARA_UNIT, run: run / LUMINARA_UNIT } },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
// M267 s2a (world, 11-28): OREBRAK + LUMORUN rebuilt to the locked dino art (029 / 032; docs/looks/m267-2026-11-28/s2a): heavy brown
// quadrupeds with gold back plates out of a moss mantle, built fresh (sculpt_dinoq.py) on the M132 QUADRUPED rig (rig_dinoq.py = rig_lotl.py +
// Lumorun's 3-bone swan neck), so they take the quadruped contract (MARLOTL_RIG: b_neck / b_head, lie) and its 1:1 clip speeds (v / 0.69
// glb/s); size = Luminore's unit x her dial as before. 'aura' = the glow as energy: a crack of light on the chest (+ Orebrak's tail flame).
export const LUM_DINO = new Set(['orebrak', 'lumorun'])
const lumDino = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.firefly!.earth!, base = BASE_PREVIEW.firefly!, h = base.h * AWAKEN_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h),
    rig: { ...MARLOTL_RIG, glbLen: AWAKEN_LEN[name], clipV: { walk: 0.34 / 0.69, run: 1.0 / 0.69 }, avatar: { z: -0.3, far: 2.2 } },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
// M267 s2b (assets, 11-28): LUMORAYA + LUMORVEX rebuilt to the locked dino art (030 / 031; docs/looks/m267-2026-11-28/s2b): TAILED BIPEDS
// built fresh (sculpt_dinob.py) on the new tailed-biped plan (rig-2026-11-24/tools/plans/tailbiped.py = Vulnarok's biped + neck2 / frill /
// sail bones; rig_dinob.py), so they take the biped's neck / head contract (VULNYX_RIG: b_neck / b_head, lie) and its clip speeds (v / 0.70
// glb/s, rig metrics clipV_glb); size = Luminore's unit x her dial as before. 'aura' = the glow as energy: a crack of light down the belly.
export const LUM_DINO_B = new Set(['lumoraya', 'lumorvex'])
const LUM_DINO_B_V: Readonly<Record<string, { walk: number, run: number }>> = { lumoraya: { walk: 0.7857, run: 4 }, lumorvex: { walk: 0.8857, run: 4.2857 } }
const lumDinoB = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.firefly!.earth!, base = BASE_PREVIEW.firefly!, h = base.h * AWAKEN_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h),
    rig: { ...VULNYX_RIG, glbLen: AWAKEN_LEN[name], clipV: LUM_DINO_B_V[name], avatar: { z: -0.2, far: 2.0 } },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
// M244 sheet 8 (assets, 11-28): MYSTOWL's four (Mana), owl preview, OWLS like her (docs/looks/m244-mystowl-2026-11-28): the live Mystowl's
// sculpt re-shaped by name (sculpt_mystaw.py) on the live owl rig (rig_owl.py via rig_mystaw.py: 25 bones, six clips, the run is flight), in her
// number space, so each draws the base Athowl's glb scale x her dial. Her 'aura' = her motif: Mystowk's halo of gold rings, Mystowelle's ring of
// blank scrolls, Mystowis's gold mask, Mysteth's wing eyes + third eye + rays.
const owlAwakened = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.owl!.mana!, base = SPIRIT_RIGS.owl!, h = base.h * AWAKEN_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: AWAKEN_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
// M244 sheet 13 (world, 11-28): TIDEOWL's four (Water), owl preview, the sheet-8 route off the live Tideowl (docs/looks/m244-tideowl-2026-11-28):
// her sculpt re-shaped by name (sculpt_tidowaw.py) on the live owl rig (rig_owl.py via rig_tidowaw.py), each keeping her water gem. Her 'aura' =
// her motif: Tidowrok's breaking waves off her wing tips, Tidelle's pool + wing drips + big crown gem, Tidowsk's spear of water, Tidowmyr's mist veils.
export const TIDEOWL_AW_DIAL: Readonly<Record<string, number>> = { tidowrok: 2.89, tidelle: 2.55, tidowsk: 2.38, tidowmyr: 2.83 }
export const TIDEOWL_AW_LEN: Readonly<Record<string, number>> = { tidowrok: 0.9261, tidelle: 0.9193, tidowsk: 0.9487, tidowmyr: 0.9108 }
const tideowlAwakened = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.owl!.water!, base = SPIRIT_RIGS.owl!, h = base.h * TIDEOWL_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: TIDEOWL_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const TIDEOWL_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  tidowrok: tideowlAwakened('tidowrok', '#c8f6ff'),
  tidelle: tideowlAwakened('tidelle', '#a8eef8'),
  tidowsk: tideowlAwakened('tidowsk', '#bff4ff'),
  tidowmyr: tideowlAwakened('tidowmyr', '#e6fbff'),
}
// M244 sheet 20 (world 11-28): NOCTARA's four (Mana), owner preview, the first Noctyx-line awakened sheet (docs/looks/m244-noctara-2026-11-28):
// the live Noctara's tools (m202 noct.py) re-shaped by name (sculpt_noctaw.py), each body her own (canon: "Noctara's four must differ in BODY"):
// Noctarok heavy + muscled with fangs, Noctaralys a round puff with shut eyes HOVERING with her legs tucked (~2 cm up), Noctavex a slim dart
// with long raised wings, Aethun grey in a torn mantle. On the live 32-bone flier rig (rig_noct.py via rig_noctaw.py), her idle with her wings
// OPEN (all four arts). 'aura' = her motif as ENERGY: gold belly rings + brow ring, Noctaralys's halo ring + motes, Noctavex's violet streak,
// Aethun's amber motes. glbLen = her idle nose to tail (metrics glb_long). Dials vs Noctara's 1.78.
export const NOCTARA_AW_DIAL: Readonly<Record<string, number>> = { noctarok: 2.6, noctaralys: 2.3, noctavex: 2.2, aethun: 2.45 }
export const NOCTARA_AW_LEN: Readonly<Record<string, number>> = { noctarok: 0.4773, noctaralys: 0.5632, noctavex: 0.6481, aethun: 0.4751 }
const noctaraAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.bat!.mana!, base = SPIRIT_RIGS.bat!, h = base.h * NOCTARA_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: NOCTARA_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const NOCTARA_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  noctarok: noctaraAw('noctarok', '#ffc848'),
  noctaralys: noctaraAw('noctaralys', '#ffd870'),
  noctavex: noctaraAw('noctavex', '#c8a0ff'),
  aethun: noctaraAw('aethun', '#ffb040'),
}
// M244 sheet 21 (sprites 11-28): NOCTARC's four (Storm), owner preview, sheet 20's route off the live Noctarc (docs/looks/m244-noctarc-2026-11-28):
// her m202 tools re-shaped by name (sculpt_noctcaw.py), each body her own: Noctarkor a muscled brute with forearm spines + a fanged snarl,
// Noctarcelle a round fluffy puff with pale ghost wings, Keravis a slim dart that FLIES (legs hanging, ~7 cm glb up in every resting clip),
// Noctarceth tall and thin with the line's tallest ears + a spike tail. On the live 32-bone flier rig (rig_noct.py via rig_noctcaw.py), wings
// OPEN in the idle. 'aura' = her motif as ENERGY: sound RINGS on all four (canon: 'sound shows as rings, as on the Noctarc lock'), Noctarcelle's
// halo, Keravis's + Noctarceth's lightning. glbLen = her idle nose to tail (metrics glb_long). Dials vs Noctarc's 2.1.
export const NOCTARC_AW_DIAL: Readonly<Record<string, number>> = { noctarkor: 3.0, noctarcelle: 2.6, keravis: 2.55, noctarceth: 2.85 }
export const NOCTARC_AW_LEN: Readonly<Record<string, number>> = { noctarkor: 0.4391, noctarcelle: 0.481, keravis: 0.5824, noctarceth: 0.4495 }
const noctarcAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.bat!.storm!, base = SPIRIT_RIGS.bat!, h = base.h * NOCTARC_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: NOCTARC_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const NOCTARC_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  noctarkor: noctarcAw('noctarkor', '#cdeeff'),
  noctarcelle: noctarcAw('noctarcelle', '#eef6ff'),
  keravis: noctarcAw('keravis', '#d4ecff'),
  noctarceth: noctarcAw('noctarceth', '#e4ecfa'),
}
// M244 sheet 25 (play 11-28): NOCTORE's four (Earth), owner preview, sheet 20's route off the live Noctore (docs/looks/m244-noctore-2026-11-28):
// her m202 tools re-shaped by name (sculpt_noctoaw.py), each body her own: Petrakor the stone gargoyle (muscled red body under grey stone
// plates, canon: 'keeps its stone body'), Noctorelle a round puff with shut eyes + mushrooms on her horns, Noctoris a small dark dart that FLIES
// (legs hanging, 7 cm glb up in every resting clip), Noctormyr broad, low, mossy stone with pale ghost wings. On the live 32-bone flier rig
// (rig_noct.py via rig_noctoaw.py), wings OPEN in the idle. 'aura' = her motif as ENERGY: Petrakor's green crystal shards, Noctorelle's
// heart ring + motes, Noctoris's amber trail, Noctormyr's amber glints. glbLen = her idle nose to tail (metrics glb_long). Dials vs Noctore's 1.89.
export const NOCTORE_AW_DIAL: Readonly<Record<string, number>> = { petrakor: 2.8, noctorelle: 2.45, noctoris: 2.2, noctormyr: 2.7 }
export const NOCTORE_AW_LEN: Readonly<Record<string, number>> = { petrakor: 0.4586, noctorelle: 0.4254, noctoris: 0.5734, noctormyr: 0.4169 }
const noctoreAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.bat!.earth!, base = SPIRIT_RIGS.bat!, h = base.h * NOCTORE_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: NOCTORE_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const NOCTORE_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  petrakor: noctoreAw('petrakor', '#8cf09a'),
  noctorelle: noctoreAw('noctorelle', '#ffc860'),
  noctoris: noctoreAw('noctoris', '#ffb040'),
  noctormyr: noctoreAw('noctormyr', '#ffc870'),
}
// M244 sheet 26 (sprites 11-28): NOCTIX's four (Water), owner preview, sheet 20's route off the live Noctix (docs/looks/m244-noctix-2026-11-28):
// her m202 tools re-shaped by name (sculpt_noctxaw.py), each body + POSE her own (Alex 11-28: pose over prop): Noctithar a shaggy muscled
// brute HOVERING low, legs hanging; Undelle a slim pale dancer with a curled tail; Noctivex a lean runner on broad fin feet; Noctixeth round as a pebble, fanged,
// a glowing lure drop on a stalk off her brow. On the live 32-bone flier rig (rig_noct.py via rig_noctxaw.py), wings OPEN in the idle.
// 'aura' = the water as ENERGY: only Noctixeth's lure (PROP-STRIP 11-29: Noctithar's wake + spray, Undelle's ripple rings and Noctivex's
// spray on the ground were stripped; those three ship no aura part). glbLen = her idle nose to tail (metrics glb_long). Dials vs Noctix's 1.9.
export const NOCTIX_AW_DIAL: Readonly<Record<string, number>> = { noctithar: 3.0, undelle: 2.6, noctivex: 2.55, noctixeth: 2.85 }
export const NOCTIX_AW_LEN: Readonly<Record<string, number>> = { noctithar: 0.4369, undelle: 0.5611, noctivex: 0.5078, noctixeth: 0.427 }
const noctixAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.bat!.water!, base = SPIRIT_RIGS.bat!, h = base.h * NOCTIX_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: NOCTIX_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const NOCTIX_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  noctithar: noctixAw('noctithar', '#bff2ff'),
  undelle: noctixAw('undelle', '#c8f0ff'),
  noctivex: noctixAw('noctivex', '#c4f4ff'),
  noctixeth: noctixAw('noctixeth', '#c4faff'),
}
// M244 sheet 27 (play 11-28): LUMEBEAR's four (Mana), owner preview, the first Dewbear-line sheet (docs/looks/m244-lumebear-2026-11-28): the
// cocoon's BREAK-OUT (canon): the rune vessel opens and a bear steps out, each body read from her locked art in Lumebear's number space
// (sculpt_lumaw.py on m202's pipeline): Lumebrak the brute (huge belly, a snarl, crystal shards bursting from her back), Lumebaya slender
// with a raised head, a long tail and the staves worn as a skirt of plates, Lumebis the round smiling runner, Lumun the vessel kept as a
// rune-plated hood + cape. On the Dewbear line's 24-bone quadruped plan (rig_bear.py via rig_lumaw.py). 'aura' = her motif as ENERGY:
// Lumebrak's gold cracks, Lumebaya's skirt runes, Lumebis's streaks + streaming trail, Lumun's cloak runes + halo. glbLen = metrics glb_long.
export const LUMEBEAR_AW_DIAL: Readonly<Record<string, number>> = { lumebrak: 3.4, lumebaya: 2.9, lumebis: 2.8, lumun: 3.1 }
export const LUMEBEAR_AW_LEN: Readonly<Record<string, number>> = { lumebrak: 1.0368, lumebaya: 0.8131, lumebis: 1.0371, lumun: 0.9081 }
const lumebearAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS['water-bear']!.mana!, base = SPIRIT_RIGS['water-bear']!, h = base.h * LUMEBEAR_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: LUMEBEAR_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const LUMEBEAR_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  lumebrak: lumebearAw('lumebrak', '#ffc850'),
  lumebaya: lumebearAw('lumebaya', '#ffd060'),
  lumebis: lumebearAw('lumebis', '#ffd460'),
  lumun: lumebearAw('lumun', '#ffe08a'),
}
// M244 sheet 31 (sprites 11-30): TIDEBEAR's four (Water), the second Dewbear-line sheet (docs/looks/m244-tidebear-2026-11-30): the slug
// cocoon's BREAK-OUT, an ice bear per locked art (athernyx #093-096) in the same number space and on the same 24-bone quadruped plan as
// Lumebear's four (sculpt_tidebaw.py imports sculpt_lumaw.py; rig_tidebaw.py = rig_lumaw.py): Tidebrok the frost bruiser (crystal
// pauldrons, ice shards up her back + crown, leg cuffs), HIBERNYX the pure ice-titan (canon: colossal; the biggest dial, faceted, a belly
// swirl), Tidebvex the sprinter (head low, eyes shut in a grin, a frost mane swept back), Tidebmyr calm on four legs under a tall ice crest.
// 'aura' = her motif as ENERGY: cold light where the ice breaks out / the swirl + snowflakes / the mane spikes + streaks / the crest + motes.
// Body tris <= 12.7k each (the 19k awakened budget). glbLen = metrics glb_long.
// M311 s2 (Alex 11-30): Tidebrok, Hibernyx and Tidebvex STAND UP on the 26-bone biped plan (docs/looks/biped-bear-2026-11-30: the first two
// baked up off their own quad rig, Hibernyx re-sculpted upright); Tidebmyr stays on four legs. Their dials keep each one's standing top in
// game where it stood on four legs (dial x old glb_tall / biped glb_tall); glbLen = the biped metrics' glb_long.
// M311 s3 (Alex 11-30: the baked top + bottom sets read malformed): Tidebrok + Tidebvex RE-SCULPTED upright too (docs/looks/biped-bear-2026-12-01).
export const TIDEBEAR_AW_DIAL: Readonly<Record<string, number>> = { tidebrok: 3.072, hibernyx: 3.569, tidebvex: 2.306, tidebmyr: 3.4 }
export const TIDEBEAR_AW_LEN: Readonly<Record<string, number>> = { tidebrok: 0.8418, hibernyx: 0.6935, tidebvex: 1.0608, tidebmyr: 1.1621 }
/** M311 s2: the forms on the biped plan (their metrics live in docs/looks/biped-bear-2026-11-30) */
export const TIDEBEAR_BIPED: ReadonlySet<string> = new Set(['tidebrok', 'hibernyx', 'tidebvex'])
const tidebearAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS['water-bear']!.water!, base = SPIRIT_RIGS['water-bear']!, h = base.h * TIDEBEAR_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: TIDEBEAR_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const TIDEBEAR_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  tidebrok: tidebearAw('tidebrok', '#8ee8ff'),
  hibernyx: tidebearAw('hibernyx', '#c8f6ff'),
  tidebvex: tidebearAw('tidebvex', '#9aeeff'),
  tidebmyr: tidebearAw('tidebmyr', '#b0f2ff'),
}
// M244 sheet 34 (play 11-30): CRAGBEAR's four (Earth), PUBLIC, the Dewbear-line sheet after Tidebear (docs/looks/m244-cragbear-2026-11-30): the
// moss-barrel cocoon's BREAK-OUT, an earth bear per locked art (athernyx #105-108) on Tidebear's pipeline (sculpt_cragbaw.py imports sculpt_lumaw.py
// + sculpt_tidebaw.py) and the same 24-bone quadruped plan (rig_cragbaw.py): CRAGMOK the pure Champion colossus (boulder shoulders + forearms,
// claws, a rock mountain peak with an amber crystal on her back), Cragbelle the plain round bear under a moss mantle with wildflowers, Cragbris
// the rolling boulder (one stone ball, a ring of amber crystal studs, stub feet), Cragbeth the geode tortoise-bear (a domed shell, a tall amber
// geode crest, a little waterfall out of a hollow in the shell). 'aura' = her motif as ENERGY: amber cracks / flower hearts / the studs' inner
// light / the waterfall + the geode light. Palette = display hex off the art stored linear (disp()). glbLen = metrics glb_long.
export const CRAGBEAR_AW_DIAL: Readonly<Record<string, number>> = { cragmok: 4.0, cragbelle: 3.3, cragbris: 2.9, cragbeth: 3.6 }
export const CRAGBEAR_AW_LEN: Readonly<Record<string, number>> = { cragmok: 1.1639, cragbelle: 1.226, cragbris: 0.7489, cragbeth: 1.362 }
const cragbearAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS['water-bear']!.earth!, base = SPIRIT_RIGS['water-bear']!, h = base.h * CRAGBEAR_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: CRAGBEAR_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const CRAGBEAR_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  cragmok: cragbearAw('cragmok', '#ffa838'),
  cragbelle: cragbearAw('cragbelle', '#ffe070'),
  cragbris: cragbearAw('cragbris', '#ffc060'),
  cragbeth: cragbearAw('cragbeth', '#ffd890'),
}
// M244 sheet 33 (sprites 11-30): VOLTBEAR's four (Storm), the third Dewbear-line sheet (docs/looks/m244-voltbear-2026-11-30): the slug cocoon's
// BREAK-OUT, a sky-blue crystal storm bear per locked art (athernyx #101-104) on Tidebear's pipeline (sculpt_voltbaw.py imports sculpt_tidebaw.py)
// and the same 24-bone quadruped plan: Voltbrok the crystal-hide bruiser (spiked crown, pauldrons, grooved chest plates, raised lightning
// veins), Voltbelle the plump performer (static-fur ruff, spiked tail, open smile), VOLTIK the pure Ace (long heavy strider, tardigrade bands,
// dorsal spikes, a forked vein shoulder to hind leg), Voltbeth the hushed one (half-closed lids, one lightning thread). 'aura' = her motif as
// ENERGY: light along the veins + spike roots / static on the ruff + sparks in the air / the fork / the thread. glbLen = metrics glb_long.
export const VOLTBEAR_AW_DIAL: Readonly<Record<string, number>> = { voltbrok: 3.6, voltbelle: 3.4, voltik: 3.8, voltbeth: 3.3 }
export const VOLTBEAR_AW_LEN: Readonly<Record<string, number>> = { voltbrok: 1.0371, voltbelle: 1.0115, voltik: 1.2669, voltbeth: 1.1422 }
const voltbearAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS['water-bear']!.storm!, base = SPIRIT_RIGS['water-bear']!, h = base.h * VOLTBEAR_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: VOLTBEAR_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const VOLTBEAR_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  voltbrok: voltbearAw('voltbrok', '#fff0a0'),
  voltbelle: voltbearAw('voltbelle', '#fff6c0'),
  voltik: voltbearAw('voltik', '#ffee90'),
  voltbeth: voltbearAw('voltbeth', '#fffae0'),
}
// M244 sheet 32 (assets 11-30): CRAGOWL's four (Earth), PUBLIC (docs/looks/m244-cragowl-2026-11-30): sheet 10's route off the live Cragowl,
// her sculpt re-shaped by name (sculpt_cragaw.py imports m202 sculpt_cragowl.py) on the live owl rig (rig_owl.py via rig_cragaw.py: 25 bones,
// six clips, the run is flight). Cragrend the heavy pure Champion (canon: the earthy griffin build; the art's four legs need their own rig,
// flagged), wings spread; Cragowenne amber, wings down like a skirt dressed in flowers; Cragowvex lean, the biggest antlers, wings swept up;
// Cragowun brown (hub note), antlers swept back. 'aura' = her motif as ENERGY: amber chevron cracks + wing-root seams / glowing flowers,
// breast scales + drifting petals / a dust-and-leaf trail / a ring of granite feather-stones with amber hearts + a halo. glbLen = metrics glb_long.
export const CRAGOWL_AW_DIAL: Readonly<Record<string, number>> = { cragrend: 2.69, cragowenne: 2.42, cragowvex: 2.48, cragowun: 2.48 }
export const CRAGOWL_AW_LEN: Readonly<Record<string, number>> = { cragrend: 0.7445, cragowenne: 0.7323, cragowvex: 0.9814, cragowun: 0.7388 }
const cragowlAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.owl!.earth!, base = SPIRIT_RIGS.owl!, h = base.h * CRAGOWL_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: CRAGOWL_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const CRAGOWL_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  cragrend: cragowlAw('cragrend', '#ffb040'),
  cragowenne: cragowlAw('cragowenne', '#ffd0a0'),
  cragowvex: cragowlAw('cragowvex', '#f0c880'),
  cragowun: cragowlAw('cragowun', '#ffd27a'),
}
// M244 sheet 29 (assets 11-29): LEPNIX's four (Water), owner preview, the first Lepara-line sheet (docs/looks/m244-lepnix-2026-11-28): a
// RE-SHAPE (canon names no break-out for Lepnix): the live Lepnix's unicorn foal re-shaped by name to each locked art (sculpt_lepnixaw.py),
// on her own four-legged rig + clips (m202 rig_lep.py FOAL + trot_lepnix.py via rig_lepnixaw.py, 20 bones). Lepnithar the heavy one (thick
// legs, broad chest, a bushy mane), Maraya slender and REARS in her idle (art #122: the pose, not a prop), Lepnivex lean with mane + tail
// swept back and a forward horn, Lepnixeth grown and still (tall ears + horn, long hanging mane, wave stripes, pale eyes). 'aura' = her
// water as ENERGY: Lepnithar's crown of drops + shoulder ring, Maraya's looping ribbon + drops, Lepnivex's flank streaks + tail spray,
// Lepnixeth's hanging teardrops + head ring. glbLen = metrics nose_to_tail (as the live Lepnix). 11-29 FIX: a grown horse head on a tall neck + a pair of feathered
// wings folded into the body on the chest bone (Magii's winged + horned re-lock of #121-124; tools/head_grown.py). Slice 2: GROWN bodies on
// long legs (tools/body_grown.py), per-form idles (Lepnithar rears + sits back, Maraya rears on one hoof eyes shut, Lepnivex a low poised
// racer, Lepnixeth stands tall), wings v2 (a spread feathered pair facing forward); Lepnixeth's glass wings ride the aura (energy).
export const LEPNIX_AW_DIAL: Readonly<Record<string, number>> = { lepnithar: 3.0, maraya: 2.8, lepnivex: 2.8, lepnixeth: 3.1 }
export const LEPNIX_AW_LEN: Readonly<Record<string, number>> = { lepnithar: 0.995, maraya: 1.02, lepnivex: 1.234, lepnixeth: 0.926 }
const lepnixAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.rabbit!.water!, base = BASE_PREVIEW.rabbit!, h = base.h * LEPNIX_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: LEPNIX_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const LEPNIX_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  lepnithar: lepnixAw('lepnithar', '#78ecff'),
  maraya: lepnixAw('maraya', '#a0f4ff'),
  lepnivex: lepnixAw('lepnivex', '#8cf0ff'),
  lepnixeth: lepnixAw('lepnixeth', '#c4faff'),
}
// M244 sheet 30 (world 11-29): LEPARC's four (Storm), owner preview, the second Lepara-line sheet (docs/looks/m244-leparc-2026-11-28): a
// RE-SHAPE (canon names no break-out for Leparc): the live storm hare re-shaped by name to each locked art (sculpt_leparcaw.py), on the live
// Leparc's rig (m202 rig_lep.py via rig_leparcaw.py: the base Lepara's 20 bones + a 'glow' bone for the aura) with HER OWN IDLE = the art's
// pose (M250): Leparkor stands up in a fighter's guard (jab + snap kick), Leparaya stands with her arms spread and sways, Brontis stands
// leaning into a sprint, Leparceth sits up, eyes shut, paws together, HOVERING. 'aura' = her storm as ENERGY: Leparkor's burst of bolts,
// Leparaya's arm + tail ribbons, Brontis's ring + speed streaks, Leparceth's halo + motes. glbLen = metrics nose_to_tail (as Lepnix's four).
export const LEPARC_AW_DIAL: Readonly<Record<string, number>> = { leparkor: 2.9, leparaya: 2.6, brontis: 2.6, leparceth: 2.7 }
export const LEPARC_AW_LEN: Readonly<Record<string, number>> = { leparkor: 0.705, leparaya: 0.664, brontis: 0.896, leparceth: 0.685 }
const leparcAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.rabbit!.storm!, base = BASE_PREVIEW.rabbit!, h = base.h * LEPARC_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: LEPARC_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.8, hz: 0.5, energy: true } }
}
export const LEPARC_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  leparkor: leparcAw('leparkor', '#d6f0ff'),
  leparaya: leparcAw('leparaya', '#c8ecff'),
  brontis: leparcAw('brontis', '#e4f6ff'),
  leparceth: leparcAw('leparceth', '#bcd8ff'),
}
// M244 sheet 35 (assets 11-30): LEPAURA's four (Mana), public (art LOCKED athernyx #097-100, Alex 'yes x 24' ad52199), the third Lepara-line
// sheet (docs/looks/m244-lepaura-2026-11-30): a RE-SHAPE of the live moon hare by name (sculpt_lepauraw.py), each its own body: Lepaurok a
// heavy brawler with raised gold diamond plates + a gold orb in each fist, Lepaurelle a slender dancer with a big plume tail under a gold sun
// + ribbons, Lepauris a dark indigo racer with a gold yoke caught mid-LEAP (airborne in her idle), Aurun (pure) round + grey-lavender, sat in
// a floating violet crystal crescent moon. Rig = sheet 30's (rig_lepauraw.py: the base Lepara's 20 bones + the glow bone). glbLen = nose_to_tail.
// v2 (11-30): Lepaurok + Lepaurelle STAND on long two-bone hind legs (+ shin bones, their own walk / run / sit / lie: gait_lepauraw.py).
export const LEPAURA_AW_DIAL: Readonly<Record<string, number>> = { lepaurok: 2.9, lepaurelle: 2.7, lepauris: 2.6, aurun: 2.6 }
export const LEPAURA_AW_LEN: Readonly<Record<string, number>> = { lepaurok: 0.679, lepaurelle: 0.872, lepauris: 0.84, aurun: 0.75 }
const lepauraAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.rabbit!.mana!, base = BASE_PREVIEW.rabbit!, h = base.h * LEPAURA_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: LEPAURA_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const LEPAURA_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  lepaurok: lepauraAw('lepaurok', '#ffd65c'),
  lepaurelle: lepauraAw('lepaurelle', '#ffe08a'),
  lepauris: lepauraAw('lepauris', '#ffd65c'),
  aurun: lepauraAw('aurun', '#c8a8ff'),
}
// M244 sheet 36 (play 11-30): LEPORE's four (Earth), public (art LOCKED athernyx #109-112, Alex 'yes x 24' ad52199), the fourth Lepara-line
// sheet (docs/looks/m244-lepore-2026-11-30): a RE-SHAPE of the live Lepore by name (sculpt_loreaw.py), each its own body: TERROK the pure
// Champion, a stood-up bruiser in grey stone armour with moss (shoulders, forearms, thighs, shins), a gold chest, amber cut prisms floating
// round her feet; Leporelle a slender dancer in a solid leaf skirt + leaf collar, gold ribbons + floating cut stones; Leporis a racer caught
// mid-LEAP (airborne idle), raised moss patches, a big cotton tail, soil clods thrown behind; Lepormyr the elder sat with her eyes shut under a
// leaf-stone mantle, a big brow diamond, growth sprigs rising round her. Rig = sheet 35's (rig_loreaw.py). glbLen = nose_to_tail.
export const LEPORE_AW_DIAL: Readonly<Record<string, number>> = { terrok: 3.2, leporelle: 2.85, leporis: 2.8, lepormyr: 2.9 }
export const LEPORE_AW_LEN: Readonly<Record<string, number>> = { terrok: 0.487, leporelle: 0.631, leporis: 1.005, lepormyr: 0.761 }
const leporeAw = (name: string, aura: string): SpiritLook => {
  const b = SECOND_FORMS.rabbit!.earth!, base = BASE_PREVIEW.rabbit!, h = base.h * LEPORE_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: LEPORE_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const LEPORE_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  terrok: leporeAw('terrok', '#ffb040'),
  leporelle: leporeAw('leporelle', '#ffd65c'),
  leporis: leporeAw('leporis', '#e8cfa0'),
  lepormyr: leporeAw('lepormyr', '#a8e070'),
}
// M244 sheet 10 (landed by world 11-28): VOLTOWL's four (Storm), owl preview, the sheet-8 route off the live Voltowl (docs/looks/m244-voltowl-2026-11-28):
// her sculpt re-shaped by name (sculpt_voltaw.py) on the live owl rig (rig_owl.py via rig_voltaw.py). Her 'aura' = her motif: Voltowrak's crest of
// bolts + shoulder shards + lightning under her, Voltowaya's figure-eight ribbon + bright wing edges, Voltwis's spear of lightning, Voltoweth's
// cyclone. Dials = the sheet's (1.85 / 1.75 / 1.8 / 1.85) x 1.88 / 1.4, as M249 grew Voltowl 1.4 -> 1.88 (not in Alex's size pass).
export const VOLTOWL_AW_DIAL: Readonly<Record<string, number>> = { voltowrak: 2.48, voltowaya: 2.35, voltwis: 3.07, voltoweth: 3.22 }
export const VOLTOWL_AW_LEN: Readonly<Record<string, number>> = { voltowrak: 0.5677, voltowaya: 0.5369, voltwis: 0.9532, voltoweth: 0.5492 }
const voltowlAwakened = (name: string, aura: string, energy?: true): SpiritLook => {
  const b = SECOND_FORMS.owl!.storm!, base = SPIRIT_RIGS.owl!, h = base.h * VOLTOWL_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen: VOLTOWL_AW_LEN[name] },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35, ...(energy ? { energy } : {}) } }
}
export const VOLTOWL_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  voltowrak: voltowlAwakened('voltowrak', '#d6f4ff', true),   // M314 s2: her ground lightning (idle_bolts, merged into her aura) crackles as energy (M250)
  voltowaya: voltowlAwakened('voltowaya', '#dcf6ff'),
  voltwis: voltowlAwakened('voltwis', '#e8faff'),
  voltoweth: voltowlAwakened('voltoweth', '#cfe4ff'),
}
// M244 sheet 11 (landed by world 11-28): TIDEMERE's four (Water), owner preview (docs/looks/m244-tidemere-2026-11-28). Canon: the Tidemere line
// CARRIES ITS OWN WATER, so each is the live Tidemere's sculpt re-shaped by name (sculpt_tideaw.py) on HER legless glide rig (rig_tidemere.py via
// rig_tideaw.py: 14 bones, flippers, the plastron riding 0.03 glb over her ground) and draws her water sheet + wet trail (spirit-water.ts
// WATER_FORMS). Her clips at Tidemere's speeds; h = the base Shellmere's x her dial. 'aura' = her motif: Tidemok's crystal spikes, Tidessa's
// coral crown + pearls, Tidemerk's peeling spray, Tidemyr's reef + waterfall. glbLen = her idle nose to tail (rig metrics glb_long).
// Dials = the sheet's (1.9 / 1.75 / 1.8 / 1.85) x 2.1 / 1.4, as M249 grew Tidemere 1.4 -> 2.1 (not in Alex's size pass).
export const TIDE_AW_DIAL: Readonly<Record<string, number>> = { tidemok: 3.93, tidessa: 4.26, tidemerk: 5.91, tidemyr: 4.81 }
const tideAw = (name: string, aura: string, glbLen: number): SpiritLook => {
  const b = SECOND_FORMS.turtle!.water!, base = BASE_PREVIEW.turtle!, h = base.h * formAnchor('turtle') * TIDE_AW_DIAL[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen },
    glow: { part: 'aura', emissive: aura, lo: 0.35, hi: 0.7, hz: 0.35 } }
}
export const TIDE_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  tidemok: tideAw('tidemok', '#c4fbf6', 1.668),
  tidessa: tideAw('tidessa', '#fff4e0', 1.523),
  tidemerk: tideAw('tidemerk', '#dcf8fc', 1.814),
  tidemyr: tideAw('tidemyr', '#d4f2fa', 1.624),
}
// M244 sheet 19 (assets 11-28): LUMARI's four (Mana), owner preview, HOVERERS like her (docs/looks/m244-lumari-2026-11-28): the live Lumari's
// sculpt re-shaped by name (sculpt_lumaw.py) on the Hovari line's own 24-bone hover rig (rig_hov.py via rig_lumaw.py), hanging at Lumari's height
// (HOVER x 3.75 / her grow). Her 'aura' = her motif as ENERGY (M250): Lumarkor's gold mantle + chest ring, Lumarelle's song ribbons + light orbs,
// Lumaris's energy trail, Sylun's ghost wings (she hangs upside down: the rig turns her body over). low / top / cull = her metrics (glb units).
export const LUMARI_AW_GROW: Readonly<Record<string, number>> = { lumarkor: 4.9, lumarelle: 4.6, lumaris: 4.4, sylun: 4.7 }
const lumariAw = (name: string, aura: string, glbLen: number, low: number, top: number, cull: Cull): SpiritLook => {
  const b = SECOND_FORMS.hummingbird!.mana!, base = SPIRIT_RIGS.hummingbird!, h = base.h * formAnchor('hummingbird') * LUMARI_AW_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen, hover: { ...b.rig!.hover!, low, top }, cull },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const LUMARI_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  lumarkor: lumariAw('lumarkor', '#ffd468', 0.805, 2.874, 4.256, { c: [0.03, 3.31, 0.17], r: 1.72, min: [-0.95, 2.25, -0.93], max: [1.0, 4.38, 1.26] }),
  lumarelle: lumariAw('lumarelle', '#ffe08c', 1.1973, 2.759, 4.597, { c: [-0.08, 3.51, -0.08], r: 2.26, min: [-1.32, 2.03, -1.42], max: [1.16, 4.98, 1.26] }),
  lumaris: lumariAw('lumaris', '#f6b8ee', 0.9857, 3.321, 4.76, { c: [0.05, 3.74, -0.06], r: 2.13, min: [-1.12, 2.6, -1.55], max: [1.22, 4.88, 1.44] }),
  sylun: lumariAw('sylun', '#dcc4ff', 0.7319, 3.271, 4.951, { c: [0, 4.0, -0.03], r: 1.77, min: [-1.08, 2.92, -1.07], max: [1.08, 5.09, 1.02] }),
}
// M244 sheet 22 (assets 11-28): VOLTARI's four (Storm), owner preview, HOVERERS like her (docs/looks/m244-voltari-2026-11-28): sheet 19's route on the
// live Voltari's sculpt re-shaped by name (sculpt_voltaw.py) on the Hovari 24-bone hover rig (rig_hov.py via rig_voltaw.py), hanging at Voltari's height
// (HOVER x 3.75 / her grow). 'aura' = her motif as ENERGY (M250): Voltarok's forked lightning feelers + shoulder shards, Voltarelle's hoop (she dives
// nose-down through it: the rig pitches her body), Fulvex's two ghost after-images, Voltareth's drifting sparks. low / top / cull = her metrics (glb).
export const VOLTARI_AW_GROW: Readonly<Record<string, number>> = { voltarok: 4.9, voltarelle: 4.6, fulvex: 4.4, voltareth: 4.5 }
const voltariAw = (name: string, aura: string, glbLen: number, low: number, top: number, cull: Cull): SpiritLook => {
  const b = SECOND_FORMS.hummingbird!.storm!, base = SPIRIT_RIGS.hummingbird!, h = base.h * formAnchor('hummingbird') * VOLTARI_AW_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen, hover: { ...b.rig!.hover!, low, top }, cull },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const VOLTARI_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  voltarok: voltariAw('voltarok', '#d6ecff', 0.8333, 2.856, 4.499, { c: [0, 3.41, 0.07], r: 1.76, min: [-0.96, 2.19, -0.94], max: [0.96, 4.62, 1.08] }),
  voltarelle: voltariAw('voltarelle', '#e4f4ff', 1.2242, 3.101, 4.6, { c: [-0.02, 3.87, -0.32], r: 1.99, min: [-1.14, 2.58, -1.51], max: [1.09, 5.16, 0.87] }),
  fulvex: voltariAw('fulvex', '#cfe8ff', 0.9844, 3.291, 4.752, { c: [0.03, 3.71, 0.17], r: 1.94, min: [-1.09, 2.55, -1.06], max: [1.16, 4.87, 1.4] }),
  voltareth: voltariAw('voltareth', '#eef6ff', 0.6775, 3.375, 4.593, { c: [0, 3.73, -0.01], r: 1.51, min: [-0.9, 2.74, -0.89], max: [0.9, 4.71, 0.86] }),
}
// M244 sheet 23 (play 11-28): OBSIDARI's four (Earth), owner preview, HOVERERS like her (docs/looks/m244-obsidari-2026-11-28): sheet 22's route on the
// live Obsidari's sculpt re-shaped by name (sculpt_obsaw.py) on the Hovari 24-bone hover rig (rig_hov.py via rig_obsaw.py), hanging at the line's height
// (HOVER x 3.75 / her grow). 'aura' = her motif as ENERGY (M250): Geothar's obsidian armour shards + green gems, Obsidaya's back crystals (PROP-STRIP
// 11-29: her cradle of rings under her was stripped), Obsidis's prism wings (on the wing bones), Obsidmyr's floating gem crown. Geothar / Obsidaya / Obsidmyr's art stands or sits: they hover here.
export const OBSIDARI_AW_GROW: Readonly<Record<string, number>> = { geothar: 4.9, obsidaya: 4.6, obsidis: 4.4, obsidmyr: 4.5 }
const obsidariAw = (name: string, aura: string, glbLen: number, low: number, top: number, cull: Cull): SpiritLook => {
  const b = SECOND_FORMS.hummingbird!.earth!, base = SPIRIT_RIGS.hummingbird!, h = base.h * formAnchor('hummingbird') * OBSIDARI_AW_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen, hover: { ...b.rig!.hover!, low, top }, cull },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const OBSIDARI_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  geothar: obsidariAw('geothar', '#7dffa8', 0.8207, 2.914, 4.258, { c: [0.05, 3.32, 0.18], r: 1.64, min: [-0.86, 2.27, -0.84], max: [0.95, 4.38, 1.2] }),
  obsidaya: obsidariAw('obsidaya', '#b4f090', 1.2887, 2.757, 4.545, { c: [-0, 3.34, -0.05], r: 1.97, min: [-0.95, 1.99, -1.29], max: [0.95, 4.69, 1.18] }),
  obsidis: obsidariAw('obsidis', '#f2e6ff', 0.9104, 3.394, 4.715, { c: [0.03, 3.76, 0.17], r: 1.77, min: [-0.98, 2.68, -0.96], max: [1.05, 4.83, 1.29] }),
  obsidmyr: obsidariAw('obsidmyr', '#d8ffb0', 0.7417, 3.409, 4.954, { c: [0.03, 3.93, 0.17], r: 1.61, min: [-0.8, 2.79, -0.78], max: [0.85, 5.07, 1.12] }),
}
// M244 sheet 24 (world 11-28): TIDARI's four (Water), owner preview, HOVERERS like her (docs/looks/m244-tidari-2026-11-28; REDO 11-29 docs/looks/m244-tidari-redo-2026-11-28: each holds her art's pose in idle): sheet 22's route on the
// live Tidari's sculpt re-shaped by name (sculpt_tidaw.py) on the Hovari 24-bone hover rig (rig_hov.py via rig_tidaw.py), hanging at the line's height
// (HOVER x 3.75 / her grow). 'aura' = her motif as ENERGY (M250): Tidarok has none (PROP-STRIP 11-29: her splash crown under her was stripped),
// Nimbelle's droplets in the air (her mist below her stripped), Tidarvex's wake of droplets + swirl trails, Tidareth's drips on her chest (the falling
// drop + ripple rings under her stripped). Tidarok / Tidareth's art stands: they hover here.
export const TIDARI_AW_GROW: Readonly<Record<string, number>> = { tidarok: 4.9, nimbelle: 4.6, tidarvex: 4.4, tidareth: 4.5 }
const tidariAw = (name: string, aura: string, glbLen: number, low: number, top: number, cull: Cull): SpiritLook => {
  const b = SECOND_FORMS.hummingbird!.water!, base = SPIRIT_RIGS.hummingbird!, h = base.h * formAnchor('hummingbird') * TIDARI_AW_GROW[name]
  return { ...b, name, url: `/open/spirits/${name}-rigged.glb`, h, trot: grownTrot(base.trot, base.h, h), rig: { ...b.rig!, glbLen, hover: { ...b.rig!.hover!, low, top }, cull },
    glow: { part: 'aura', emissive: aura, lo: 0.45, hi: 0.9, hz: 0.4, energy: true } }
}
export const TIDARI_AWAKENED: Readonly<Record<string, SpiritLook>> = {
  tidarok: tidariAw('tidarok', '#c8f4ff', 0.7266, 2.95, 4.304, { c: [0.0, 3.4, 0.16], r: 1.64, min: [-0.97, 2.35, -0.81], max: [0.97, 4.45, 1.13] }),
  nimbelle: tidariAw('nimbelle', '#e0fbff', 1.307, 2.539, 4.54, { c: [-0.0, 3.4, -0.13], r: 2.06, min: [-1.06, 2.0, -1.36], max: [1.06, 4.8, 1.11] }),
  tidarvex: tidariAw('tidarvex', '#b8f0ff', 0.9071, 3.531, 4.761, { c: [0.05, 3.81, 0.05], r: 1.74, min: [-0.89, 2.75, -1.09], max: [0.99, 4.88, 1.19] }),
  tidareth: tidariAw('tidareth', '#d4f6f8', 1.1771, 2.934, 4.597, { c: [-0.0, 3.48, -0.12], r: 1.83, min: [-0.89, 2.2, -1.22], max: [0.89, 4.76, 0.99] }),
}
/** by look name (spirit.ts AWAKENED_NAMES, lower-cased) */
export const AWAKENED_FORMS: Readonly<Record<string, SpiritLook>> = {
  ...LUMARI_AWAKENED,   // M244 sheet 19: Lumari's four (above)
  ...VOLTARI_AWAKENED,   // M244 sheet 22: Voltari's four (above)
  ...OBSIDARI_AWAKENED,   // M244 sheet 23: Obsidari's four (above)
  ...TIDARI_AWAKENED,   // M244 sheet 24: Tidari's four (above)
  ...CROAK_AWAKENED,   // M244 sheet 9: Croakarc's four (above, by croakarc())
  ...CROAKARA_AWAKENED,   // M244 sheet 11: Croakara's four (above)
  ...CROAKORE_AWAKENED,   // M244 sheet 12: Croakore's four (above)
  ...CROAKRILL_AWAKENED,   // M244 sheet 12b: Croakrill's four (above)
  ...TIDEOWL_AWAKENED,   // M244 sheet 13: Tideowl's four (above)
  ...MESAMERE_AWAKENED,   // M244 sheet 14: Mesamere's four (above)
  ...ARCLOTL_AWAKENED,   // M244 sheet 15: Arclotl's four (above)
  ...AURMERE_AWAKENED,   // M244 sheet 15b: Aurmere's four (above)
  ...CRAGLOTL_AWAKENED,   // M244 sheet 16: Craglotl's four (above)
  ...AURLOTL_AWAKENED,   // M244 sheet 28: Aurlotl's four (above)
  ...MARLOTL_AWAKENED,   // M244 sheet 18: Marlotl's four (above)
  ...VOLTMERE_AWAKENED,   // M244 sheet 17: Voltmere's four (above)
  ...VOLTOWL_AWAKENED,   // M244 sheet 10: Voltowl's four (above)
  ...NOCTARA_AWAKENED,   // M244 sheet 20: Noctara's four (above)
  ...NOCTARC_AWAKENED,   // M244 sheet 21: Noctarc's four (above)
  ...NOCTORE_AWAKENED,   // M244 sheet 25: Noctore's four (above)
  ...NOCTIX_AWAKENED,   // M244 sheet 26: Noctix's four (above)
  ...LUMEBEAR_AWAKENED,   // M244 sheet 27: Lumebear's four (above)
  ...TIDEBEAR_AWAKENED,   // M244 sheet 31: Tidebear's four (above)
  ...CRAGBEAR_AWAKENED,   // M244 sheet 34: Cragbear's four (above)
  ...VOLTBEAR_AWAKENED,   // M244 sheet 33: Voltbear's four (above)
  ...CRAGOWL_AWAKENED,   // M244 sheet 32: Cragowl's four (above)
  ...LEPNIX_AWAKENED,   // M244 sheet 29: Lepnix's four (above)
  ...LEPARC_AWAKENED,   // M244 sheet 30: Leparc's four (above)
  ...LEPAURA_AWAKENED,   // M244 sheet 35: Lepaura's four (above)
  ...LEPORE_AWAKENED,   // M244 sheet 36: Lepore's four (above)
  ...TIDE_AWAKENED,   // M244 sheet 11: Tidemere's four (above, on her glide rig)
  vulnarok: awakened('vulnarok', AWAKEN_LEN.vulnarok, '#ffcf5a', 2.4),
  vulnalys: awakened('vulnalys', AWAKEN_LEN.vulnalys, '#b48cff', 1.7),
  vulnavex: ghosted(awakened('vulnavex', AWAKEN_LEN.vulnavex, '#ffcf5a', 2.6, 'mana')),   // M314 11-30b: her copies = her own colours, see-through (Alex; the gold additive tries read taupe);   // M314 (Alex 11-30 'copies run beside, fade'): her two copies come back in idle_copies only (merged into a new aura), see-through as energy (M250)
  vulnamyr: awakened('vulnamyr', AWAKEN_LEN.vulnamyr, '#ffcf5a', 1.9),
  vulnarkor: awakened('vulnarkor', AWAKEN_LEN.vulnarkor, '#9fe6ff', 2.0, 'storm'),
  vulnarcelle: awakened('vulnarcelle', AWAKEN_LEN.vulnarcelle, '#9fe6ff', 1.8, 'storm'),
  arcvex: ghosted(awakened('arcvex', AWAKEN_LEN.arcvex, '#cdeeff', 2.6, 'storm')),   // M314 (Alex 11-30 'one per agent'): her two running copies in idle_copies, a ghost of her
  vulnarceth: awakened('vulnarceth', AWAKEN_LEN.vulnarceth, '#a8e4ff', 1.9, 'storm'),
  // M244 sheet 3 (assets, 11-28): VULNORE's four (Earth), owner preview, same tools + the 11-28 quality standard (art palette, Orethar's
  // projected gold blaze, baked ear / tail springs; docs/looks/m244-vulnore-2026-11-28). Orethar on the biped rig with her gold heart-gem
  // (aura), Vulnoraya's crystal-flower crown (aura, head), Vulnoris's two pale-gold copies that run, Vulnorun's tree crown (aura, back).
  orethar: awakened('orethar', AWAKEN_LEN.orethar, '#ffd24a', 2.0, 'earth'),
  vulnoraya: awakened('vulnoraya', AWAKEN_LEN.vulnoraya, '#c8f0b0', 1.8, 'earth'),
  vulnoris: ghosted(awakened('vulnoris', AWAKEN_LEN.vulnoris, '#f6dc8c', 2.6, 'earth')),   // M314 (Alex 11-30 'one per agent'): her two running copies in idle_copies, a ghost of her
  vulnorun: awakened('vulnorun', AWAKEN_LEN.vulnorun, '#7fcf5a', 1.9, 'earth'),
  // M244 sheet 4 (sprites, 11-28): VULNIX's four (Water), owner preview, the 11-28 quality standard (art palette, baked ear / tail springs;
  // docs/looks/m244-vulnix-2026-11-28): Vulnitar's splash ring + Vulnixeth's still pool on the ground ('cloud' bone), Marelle's hanging jester
  // ears + mist-trail tail, Vulnisk's two water copies that run (as Arcvex / Vulnoris)
  vulnitar: awakened('vulnitar', AWAKEN_LEN.vulnitar, '#9fe8ec', 2.0, 'water'),
  marelle: awakened('marelle', AWAKEN_LEN.marelle, '#c8f2f2', 1.8, 'water'),
  vulnisk: ghosted(awakened('vulnisk', AWAKEN_LEN.vulnisk, '#bdf0f2', 2.6, 'water')),   // M314 (Alex 11-30 'one per agent'): her two running copies in idle_copies, a ghost of her
  vulnixeth: awakened('vulnixeth', AWAKEN_LEN.vulnixeth, '#bff0f4', 1.9, 'water'),
  luminok: lumAwakened('luminok', '#ffc848', 1.791, 3.133, { c: [0, 2.27, -0.03], r: 1.35, min: [-0.77, 1.3, -0.75], max: [0.77, 3.25, 0.68] }),
  lumilys: lumAwakened('lumilys', '#ffd870', 1.781, 3.546, { c: [0, 2.53, 0.06], r: 1.51, min: [-0.84, 1.39, -0.67], max: [0.85, 3.67, 0.78] }),
  lumivex: lumAwakened('lumivex', '#ffd060', 2.096, 3.351, { c: [0, 2.69, -0.79], r: 1.76, min: [-0.76, 1.9, -2.26], max: [0.76, 3.48, 0.68] }),
  elhae: lumAwakened('elhae', '#fff0b0', 1.613, 3.139, { c: [-0.01, 2.15, 0.05], r: 1.5, min: [-0.89, 1.04, -0.66], max: [0.87, 3.26, 0.76] }),
  luminthar: lumAwakened('luminthar', '#cdeeff', 1.792, 3.286, { c: [0, 2.35, -0.01], r: 1.61, min: [-1.1, 1.3, -0.74], max: [1.1, 3.41, 0.72] }, 'storm', true),   // echo-strip 11-29: her forks below are gone from her body (her low is her body); M314: they come back in idle_forks (merged into her aura), crackling as energy (M250)
  lumicelle: lumAwakened('lumicelle', '#d4f0ff', 1.588, 3.356, { c: [0, 2.27, -0.04], r: 1.63, min: [-0.95, 1.06, -0.81], max: [0.95, 3.48, 0.72] }, 'storm'),
  arcet: ghostedLamp(lumAwakened('arcet', '#dcf2ff', 2.067, 3.471, { c: [0, 2.64, -0.04], r: 2.3, min: [-0.79, 1.68, -2.32], max: [0.79, 3.59, 0.78] }, 'storm')),   // echo-strip 11-29: her copies were stripped (culling = her alone: r 1.37, -0.79..0.79 x, -0.8..0.72 z); M314 12-12: they come back in idle_copies (two same-sized copies fly round her, a ghost of her); s2: culling widened to the copies' reach (+0.03 glb; spirit-idle-copies.test), her lamp drawn solid on its own (ghostedLamp); s3 12-12: the copies are an afterimage TRAIL behind her (canon form.arcet.seen 'strung out behind it'), culling = her own x/y + the trail's reach back (-2.29 glb) + her dart forward
  lumiceth: lumAwakened('lumiceth', '#c8ecff', 1.626, 3.253, { c: [0, 2.23, -0.11], r: 1.46, min: [-0.63, 1.09, -0.94], max: [0.63, 3.37, 0.72] }, 'storm'),
  orebrak: lumDino('orebrak', '#ffb040'),
  lumoraya: lumDinoB('lumoraya', '#ffd070'),
  lumorvex: lumDinoB('lumorvex', '#ffd860'),
  lumorun: lumDino('lumorun', '#ffb848'),
  lumixok: lumBroke('lumixok', '#9ef0f4', 0.3225, 0.7709, 'water'),
  marisse: lumBroke('marisse', '#d8fbff', 0.2795, 0.6681, 'water'),
  lumixis: lumBroke('lumixis', '#a8eef4', 0.3942, 0.9422, 'water'),
  lumixeth: lumBroke('lumixeth', '#c4c8f4', 0.2938, 0.7023, 'water'),
  mystowk: owlAwakened('mystowk', '#ffd870'),
  mystowelle: owlAwakened('mystowelle', '#f6e2a8'),
  mystowis: owlAwakened('mystowis', '#ffcc50'),
  mysteth: owlAwakened('mysteth', '#ffe08a'),
}
/** M202: her second form's look when she has evolved (`element` set) and her species has its forms modelled, else null */
export const formLook = (s: Species | null | undefined, el: SpiritElement | null | undefined): SpiritLook | null =>
  (s && el ? SECOND_FORMS[s]?.[el] ?? null : null)

/** The species' model, or null = the gold orb. */
export const spiritModelFor = (s: Species | null | undefined): SpiritLook | null => (s ? SPIRIT_MODELS[s] ?? null : null)

// ── GROUND KEEP (the grown-size slice): the trot tips her (pitch to sit / sniff, roll into a turn) round a pivot at her
// feet, so a far-out paw, tail or chin dips below the ground. At 0.15 m that dip was millimetres; grown it is centimetres
// (the Manalotl's turn-lean put a leg 7.6 cm into the ground). lowPoints() keeps the model's low vertices once (glb units,
// centred like the drawn group), and groundLift() returns how far to raise her this frame so the lowest stays on the
// ground. Pure maths (Euler YXZ, yaw does not move y): y' = (x sx sin r + y sy cos r) cos p - z sx sin p.
/** The vertices that can touch the ground under a tip (y below `below` glb units), centred on cx / cz, flat [x,y,z,...],

 *  thinned to at most `max` points (default: none; thinning drops the extreme tips the guard needs, a few thousand
 *  points a frame is cheap). */
export function lowPoints(pos: ArrayLike<number>, cx: number, cz: number, below = 0.5, max = Infinity): Float32Array {
  const keep: number[] = []
  for (let i = 0; i + 2 < pos.length; i += 3) if (pos[i + 1] < below) keep.push(pos[i] - cx, pos[i + 1], pos[i + 2] - cz)
  const n = keep.length / 3, step = Math.max(1, Math.ceil(n / max)), out: number[] = []
  for (let i = 0; i < n; i += step) out.push(keep[i * 3], keep[i * 3 + 1], keep[i * 3 + 2])
  return new Float32Array(out)
}
/** Metres to raise a model of height h (glb 1 unit tall) tipped by pitch / roll and scaled sx / sy, so no low point sinks. */
export function groundLift(pts: ArrayLike<number>, h: number, pitch: number, roll: number, sx = 1, sy = 1): number {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll)
  let lo = 0
  for (let i = 0; i + 2 < pts.length; i += 3) {
    const y = (pts[i] * sx * sr + pts[i + 1] * sy * cr) * cp - pts[i + 2] * sx * sp
    if (y < lo) lo = y
  }
  return -lo * h
}
