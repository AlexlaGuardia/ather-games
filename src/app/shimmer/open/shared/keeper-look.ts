// THE KEEPER'S LOOK (BETA M29, Alex 11-18/19, mock signed off: docs/looks/keeper-creator.html, ref
// docs/looks/refs/keeper-doodle-alex-2026-11-18.jpg). Pure: the options, the defaults, the save and the ONE PvP choice.
// Every keeper has FLOATING LIMBS (Alex 11-19: no body option, no legs colour); no age, no clothes types. Look-only except
// FRAME: Small = a smaller hitbox and +5% move speed, Medium = the baseline, Large = a bigger hitbox and +10% defence.
// Saved per keeper (open.look.v1, KEEPER_KEY_SPECS) so it swaps with the roster and rides the cloud save.

export const SKIN = ['#f6d7bd', '#e8b98f', '#c98e62', '#9c6644', '#6e4630', '#4a2f22'] as const
export const HAIR = ['#1f1914', '#4a3020', '#7a4a26', '#b07a3c', '#d9b770', '#9a9a96', '#e9e6df', '#7a2f1e'] as const
export const CLOTH = ['#4f7c8a', '#7a8a4f', '#8a4f4f', '#5a4f8a', '#c9a06a', '#3f3a33', '#d8d0c0', '#2f4a5e'] as const
export const SCARF = ['#b3473a', '#d9a441', '#4f7c8a', '#5a8a4f', '#7a4f8a', '#e9e6df', '#2f2a26'] as const

export const OPT = {
  frame: ['Small', 'Medium', 'Large'],
  // M216 s2b (Alex 11-26 'it's more about the variety', locked sheet athernyx keeper-body-cartoon/bodies-LOCKED.png): the six
  // torso shapes A-C x male / female (keeper-bodies.ts). EVEN = a male shape = the Broad models' dials, ODD = female = Curved
  // (modelId), so an old save's Broad (0) / Curved (1) lands on A male / A female. Shape only; sizes stay the model's dials.
  torso: ['A male', 'A female', 'B male', 'B female', 'C male', 'C female'],
  // M300 s2 (Alex 11-29 'scarves universal', names SIGNED): ONE list of six shapes, every one offered to every keeper whatever
  // the Gender (no male / female split anywhere: the creator row is static, a Gender pick never touches scarfStyle). A saved
  // index is the shape worn, so nobody's scarf moves. Index 2 is a NEW shape since s2 (the neckerchief, keeper-bodies.ts);
  // its label is 'Front Point' (SIGNED by Alex 11-29, replaces 'Left Flap': CANON/game/shimmer-lines-character-creator-m300.md).
  scarfStyle: ['Right Flap', 'Long Tail', 'Front Point', 'Round Knot', 'Half Tail', 'Twin Tails'],
  // M216 s2b: the sheet's five belts; every belt carries a seed pouch (her / his right hip) + a tool loop (left hip)
  belt: ['Level buckle', 'Ring buckle', 'Tied end', 'Sagging', 'Sagging two-strap'],
  skin: SKIN,
  hairStyle: ['Short', 'Tousled', 'Spiky', 'Swept', 'Bob', 'Long', 'Bun', 'Tail'],
  hair: HAIR,
  // M548 (Alex 12-11 "change the current eyes and mouths ... those faces had the eyes and mouths that we needed"): the Eyes
  // row = the M116 options sheet's four adult eye + brow sets (docs/looks/keeper-heads-2026-11-23/keeper-heads-options.png
  // rows A-D, keeper-faces.ts FACE_SETS), drawn on the Classic head; the brows come with the eyes. Labels = the sheet's (@lark).
  eyes: ['Soft almond', 'Keen', 'Calm', 'Strong'],
  brows: ['Soft', 'Bold', 'None'],
  // M548: the Mouth row = the sheet's five mouths (mouths-and-torso.png rows 1-5, keeper-faces.ts drawKeeperMouth); the lip
  // tint is the skin pulled toward a muted rose. Labels = the sheet's (@lark).
  mouth: ['Neutral line', 'Slight smile', 'Soft full lips', 'Smirk', 'Closed calm'],
  // Magii RULED-AFK 11-19 (athernyx 0bd797a, keepers.md › The player keeper): Alkin have SMALL POINTED ears, often half hidden
  // by hair (helga.md); offer Round / Pointed, default Pointed. Builds now; Alex nods in the morning.
  ears: ['Round', 'Pointed'],
  // M116 (Alex 11-23): face sets = the options sheet's adult eyes + brows on one universal head (keeper-faces.ts). Classic =
  // today's head, drawn from the Eyes / Brows rows, so an old keeper keeps its face until it is changed.
  face: ['Classic', 'Soft', 'Keen', 'Calm', 'Strong'],
  // M216 s2a (Alex 11-26, locked sheet athernyx 7a49931 keeper-head-cartoon/heads-LOCKED.png): the four cartoon heads A-D,
  // each male + female (keeper-heads.ts). 0 = Classic (no cartoon head: the Face / Eyes / Brows / Mouth / Hair rows draw it).
  // A head brings its eyes, brows, mouth and hair SHAPE; every proportion stays the model's dials. Labels: placeholders (@lark).
  head: ['Classic', 'A male', 'A female', 'B male', 'B female', 'C male', 'C female', 'D male', 'D female'],
  topColor: CLOTH,
  accent: CLOTH,
  scarf: SCARF,
} as const
export type LookKey = keyof typeof OPT
/** the creator's rows, in order, with their labels (the mock's) */
export const ROWS: readonly { key: LookKey; label: string; swatch: boolean }[] = [
  { key: 'frame', label: 'Frame', swatch: false }, { key: 'torso', label: 'Torso', swatch: false },
  { key: 'scarfStyle', label: 'Scarf shape', swatch: false }, { key: 'belt', label: 'Belt', swatch: false }, { key: 'skin', label: 'Skin', swatch: true },
  { key: 'hairStyle', label: 'Hair', swatch: false }, { key: 'hair', label: 'Hair colour', swatch: true }, { key: 'head', label: 'Head', swatch: false }, { key: 'face', label: 'Face', swatch: false }, { key: 'eyes', label: 'Eyes', swatch: false },
  { key: 'brows', label: 'Brows', swatch: false }, { key: 'mouth', label: 'Mouth', swatch: false }, { key: 'ears', label: 'Ears', swatch: false }, { key: 'topColor', label: 'Body colour', swatch: true },
  { key: 'accent', label: 'Hands and feet', swatch: true }, { key: 'scarf', label: 'Scarf', swatch: true },
]
// ── THE CREATOR'S OPTION LIST (BETA M300, Alex 11-29 "our char creation has gotten a bit messy and id like to nail it down") ──
// ★ THE ONE SOURCE for what a keeper picks: the in-game creator (keeper-creator.tsx) AND the keeper body bench
//   (dev/keeper-body) both render exactly this list, in this order. Size, Gender, then Hair, Eyes, Mouth, Scarf, Belt; a row
//   with a colour carries its swatch row, and the colours with no row of their own (skin, body, hands and feet) follow.
//   The head is one default head (Classic, no head / face / brows / ears / torso-shape choice). Those rows stay IN the Look (a
//   saved keeper keeps its look and the pack order is frozen); a new keeper takes their defaults.
export type CreatorId = 'size' | 'gender' | 'hair' | 'eyes' | 'mouth' | 'scarf' | 'belt'
export interface CreatorRow { id: CreatorId; label: string; opts: readonly string[]; colour?: { key: LookKey; label: string } }
/** Gender = the torso's male / female half (isFemaleTorso: odd = female, which also picks the Curved models' dials) */
export const GENDERS = ['Male', 'Female'] as const
export const CREATOR_ROWS: readonly CreatorRow[] = [
  { id: 'size', label: 'Size', opts: OPT.frame },
  { id: 'gender', label: 'Gender', opts: GENDERS },
  { id: 'hair', label: 'Hair', opts: OPT.hairStyle, colour: { key: 'hair', label: 'Hair colour' } },
  { id: 'eyes', label: 'Eyes', opts: OPT.eyes },
  { id: 'mouth', label: 'Mouth', opts: OPT.mouth },
  { id: 'scarf', label: 'Scarf', opts: OPT.scarfStyle, colour: { key: 'scarf', label: 'Scarf colour' } },
  { id: 'belt', label: 'Belt', opts: OPT.belt },
]
/** the colours with no row of their own, after the rows (labels as before M300) */
export const CREATOR_COLOURS: readonly { key: LookKey; label: string }[] = [
  { key: 'skin', label: 'Skin' }, { key: 'topColor', label: 'Body colour' }, { key: 'accent', label: 'Hands and feet' },
]
/** which Look field each row writes (gender writes the torso's parity, keeping its letter) */
const CREATOR_KEY: Record<Exclude<CreatorId, 'gender'>, LookKey> = { size: 'frame', hair: 'hairStyle', eyes: 'eyes', mouth: 'mouth', scarf: 'scarfStyle', belt: 'belt' }
export const creatorValue = (l: Look, id: CreatorId): number => id === 'gender' ? (isFemaleTorso(l.torso) ? 1 : 0) : l[CREATOR_KEY[id]]
/** A creator pick. Gender flips the torso's male / female half (A male <-> A female; an old B / C keeper keeps its letter).
 *  Hair, Eyes and Mouth are the Classic head's rows: an OLD keeper on a cartoon head (head > 0, which draws its own) or an
 *  old face set (face > 0, which draws its own eyes) drops to the Classic head the moment one of them is picked, so the pick
 *  shows. Nothing changes until a pick: an old keeper loads looking exactly as saved. */
export function pickCreator(l: Look, id: CreatorId, i: number): Look {
  const row = CREATOR_ROWS.find(r => r.id === id)
  if (!row || !Number.isInteger(i) || i < 0 || i >= row.opts.length) return l
  if (id === 'gender') return setLook(l, 'torso', l.torso - (l.torso % 2) + i)
  const out = setLook(l, CREATOR_KEY[id], i)
  if (id === 'hair' || id === 'eyes' || id === 'mouth') return { ...out, head: 0, face: 0 }
  return out
}
/** every Look field the creator can write (the rows + their colours + the lone colours) */
export const CREATOR_KEYS: readonly LookKey[] = [
  ...CREATOR_ROWS.flatMap(r => [r.id === 'gender' ? 'torso' as LookKey : CREATOR_KEY[r.id], ...(r.colour ? [r.colour.key] : [])]),
  ...CREATOR_COLOURS.map(c => c.key),
]

export const FRAME_NOTE = ['A smaller hitbox and +5% move speed.', 'The baseline: no bonus.', 'A bigger hitbox and +10% defence.'] as const

export type Look = { v: 1 } & Record<LookKey, number>
/** the mock's starting keeper */
export const DEFAULT_LOOK: Look = { v: 1, frame: 1, torso: 0, skin: 1, hairStyle: 1, hair: 2, eyes: 0, brows: 0, mouth: 0, ears: 1, topColor: 0, accent: 5, scarf: 0, face: 0, head: 0, scarfStyle: 0, belt: 0 }
/** the rows a cartoon head draws itself (M216 s2a): the creator hides them while a head is picked; the builder ignores them */
export const HEAD_OWNS: readonly LookKey[] = ['face', 'hairStyle', 'eyes', 'brows', 'mouth']
/** M216 s2a: an OLD save with an M116 face set (1-4 = Soft, Keen, Calm, Strong) and no head row lands on the same-letter
 *  head (A-D), female on the Curved torso: the face sets' look side was replaced by the heads (hub call 11-27) */
export const headForOldFace = (face: number, torso: number) => face >= 1 && face <= 4 ? (face - 1) * 2 + 1 + (isFemaleTorso(torso) ? 1 : 0) : 0
/** M216 s2b: odd torso shapes are the sheet's female ones (and build on the Curved models' dials) */
export const isFemaleTorso = (torso: number) => torso % 2 === 1
/** M216 s2b: the belt each torso wore on the locked sheet (A-M level, A-F sagging, B-M level, B-F two-strap, C-M ring, C-F
 *  tied); an OLD save with no belt row lands on its torso's own belt, and on its torso's own scarf */
export const BELT_FOR_TORSO = [0, 3, 0, 4, 1, 2] as const

// ── the ONE PvP choice ──
/** what FRAME does in play: `hit` scales the keeper's hitbox (radius + reach tests), `speed` the walk/run, `damage` what a hit
 *  takes. Small: hit 0.88, speed 1.05. Large: hit 1.16, damage 0.9 (+10% defence). Read by combat and the walker. */
export const FRAME_STATS = [
  { hit: 0.88, speed: 1.05, damage: 1 },
  { hit: 1, speed: 1, damage: 1 },
  { hit: 1.16, speed: 1, damage: 0.9 },
] as const
export const frameStats = (l: Look) => FRAME_STATS[l.frame] ?? FRAME_STATS[1]

/** M548: a save from before the redo (8 eyes, 6 mouths) lands on a valid new option, never a blank face. An index the new
 *  rows still have is kept as is (a save carries no version to tell old from new); the retired tail maps to its nearest:
 *  Wide -> Soft almond, Happy -> Calm, Sleepy -> Calm, Wink -> Soft almond; Cat -> Slight smile. */
export const LEGACY_EYES: Readonly<Record<number, number>> = { 4: 0, 5: 2, 6: 2, 7: 0 }
export const LEGACY_MOUTH: Readonly<Record<number, number>> = { 5: 1 }
/** A saved look, clamped field by field (an unknown or out-of-range field takes the default; never throws). */
export function parseLook(raw: unknown): Look | null {
  const o = raw as Partial<Look> | null
  if (!o || typeof o !== 'object' || o.v !== 1) return null
  const out = { ...DEFAULT_LOOK }
  const o2 = { ...o } as Record<string, unknown>
  for (const [k, map] of [['eyes', LEGACY_EYES], ['mouth', LEGACY_MOUTH]] as const) { const n = o2[k]; if (Number.isInteger(n)) o2[k] = map[n as number] ?? n }
  for (const k of Object.keys(OPT) as LookKey[]) {
    const n = o2[k]
    if (Number.isInteger(n) && (n as number) >= 0 && (n as number) < OPT[k].length) out[k] = n as number
  }
  if (o.head === undefined) out.head = headForOldFace(out.face, out.torso)
  if (o.scarfStyle === undefined) out.scarfStyle = out.torso
  if (o.belt === undefined) out.belt = BELT_FOR_TORSO[out.torso] ?? 0
  return out
}
export const setLook = (l: Look, k: LookKey, i: number): Look => (i >= 0 && i < OPT[k].length ? { ...l, [k]: i } : l)
/** A random keeper: every CREATOR row and colour drawn fairly (M300: only what the creator offers; a removed row is never
 *  rolled). Size (frame) is left as it was: it's the one PvP choice, so it is never rolled for you. */
export function randomLook(l: Look, rnd: () => number = Math.random): Look {
  let out = l
  for (const r of CREATOR_ROWS) {
    if (r.id !== 'size') out = pickCreator(out, r.id, Math.floor(rnd() * r.opts.length))
    if (r.colour) out = setLook(out, r.colour.key, Math.floor(rnd() * OPT[r.colour.key].length))
  }
  for (const c of CREATOR_COLOURS) out = setLook(out, c.key, Math.floor(rnd() * OPT[c.key].length))
  return out
}

/** Packed for presence (M27: a remote keeper draws your look): one short string, one digit/letter per row in ROWS order. */
/** ★ the pack order is FROZEN (a remote reads it): the rows as they were, then each new row appended (M116 'face'), so a
 *  pack from a client one row behind still reads (the missing tail takes its default). */
export const PACK_KEYS: readonly LookKey[] = ['frame', 'torso', 'skin', 'hairStyle', 'hair', 'eyes', 'brows', 'mouth', 'ears', 'topColor', 'accent', 'scarf', 'face', 'head', 'scarfStyle', 'belt']
export const packLook = (l: Look) => PACK_KEYS.map(k => l[k].toString(36)).join('')
export function unpackLook(s: unknown): Look | null {
  // tolerant of a client up to three rows behind (pre-M216 s2b = no scarfStyle / belt; pre-s2a = no head either)
  if (typeof s !== 'string' || s.length < PACK_KEYS.length - 3 || s.length > PACK_KEYS.length) return null
  const o: Record<string, number> = { v: 1 }
  PACK_KEYS.forEach((k, i) => { if (i < s.length) o[k] = parseInt(s[i], 36) })
  return parseLook(o)
}
export const LOOK_KEY = 'open.look.v1'
