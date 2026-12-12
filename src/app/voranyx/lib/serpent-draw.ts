// VORANYX serpent drawing: the ONE crested skeleton (serpent.ts) on a canvas, for any skin. Used for the player
// and every rival. Input = the waved, screen-space spine from page.tsx slitherPoints ([x, y, r] head-first).
import type { Element } from './voranyx'
import {
  SKELETON, HOT, ELEM_COLOR, elementColor, markingFor, beadColor, accentColor, hasSideFin, hasSpeckle,
  lighten, darken, headStops, eyeColor, SKINS, type Skin, type Marking,
} from './serpent'
import { PAIR_LAYERS, lookOfStage, type LifeLook, type StageLook } from './stage-looks'
import type { SizeTier } from './size-tiers'

const SKIN_DEFAULT = SKINS.default

export interface SerpentDraw {
  pts: number[] // [x, y, r, ...] screen space, head-first
  angle: number // heading (rad)
  element: Element | null
  skin: Skin
  isPlayer: boolean
  hot: boolean // surging
  t: number // seconds (for the surge pulse)
  cw: number
  ch: number
  look?: LifeLook | null // M544 s4c: the life's shed stage + second colour (undefined/null = the arcade look, unchanged)
  // M544 Ancient (caverns rim): the SAME body drawn huge and recoloured. All optional; unset = unchanged.
  tint?: SerpentTint
  bi0?: number // bead index of pts' 2nd point in the whole body (a window of a longer body keeps its pattern)
  nAll?: number // beads in the whole body (side fins stop at 80% of it)
  head?: boolean // false = this window has no head (default true)
  tail?: boolean // false = this window has no tail (default true)
  // M556 s1: the size tier by length (1k/2k/3k+: glow, sheen, crest, aura, trail, core, stacked crest). unset/null = unchanged
  size?: SizeTier | null
  feats?: string[] // out: the tier features this call drew (the probe reads it)
  softHalo?: boolean // M556 s5: a long body's halo fades out (nested strokes) instead of one hard-edged band (the life game)
}
// colours that replace the element's on the body (an Ancient's worn bands), the head, the crest; eye openness per side
export interface SerpentTint {
  bead: (bi: number) => string // a bead's base colour (the stage's banding is still laid over it)
  glow: string // the light it gives off (spine glow, core, tail)
  head: [string, string] // head gradient stops
  crest: string // the crest fins (its first colour)
  mark?: (bi: number) => string // a bead's mark colour (ridge, motif, collar; HEX), default = bead
  eyes?: [number, number] // openness 0 (shut) .. 1 per side [-y, +y]; unset = open as always
  brow?: [number, number] // M544 smalls: alpha of the marking's dot over each eye [-y, +y] (a sleeper dims them: lit, they read as open eyes); unset = 1
}

const LONG_BODY = 120 // beads: past this the glows are plain strokes, not blurs
const AURA_BEADS = 36 // M556 s1: the beads behind the head a big worm's aura lights; s3: 90 -> 60, plain strokes (the s2 disks every 13th read scalloped); s4: 48, soft stamps; s5b (edesk fps): 36
const AURA_STEP = 4 // s4 (edesk fps): an aura stamp every 4th bead (~1.1 bw apart at run spacing, under the 1.2-1.45 bw reach: no ripple)
// s4: the aura's falloff (offset from the spine as a share of auraR -> the colour's alpha): bright at the spine, ~0.6 at
// the body's edge, 0 at auraR; and the head stamp's alpha (stamps overlap ~3 deep, each fainter tailward)
const AURA_STOPS: readonly (readonly [number, number])[] = [[0, 1], [0.3, 0.8], [0.55, 0.42], [0.78, 0.14], [1, 0]]
const AURA_A = 0.2
// M556 s5 (review s4: the long-body halo, one 1.7 bw stroke, read as a flat band with a hard edge round the coils):
// HALO_W nested round strokes, widest first, each HALO_K of the old alpha. Overlapped they ramp the light from the old
// alpha at the body's edge down to 0 at 2 bw, a step a fifth of the old edge; same light in all (the band's total) and
// no blur (a long body's blur is the frame's main cost)
// s5b (edesk fps 25.8% with 5 strokes): 4 strokes, each a little brighter (same light at the edge, one less full-body pass)
export const HALO_W = [1.95, 1.65, 1.35, 1.08] as const
export const HALO_K = 0.3
// s6 (edesk fps 30.2%): the halo's knobs, set live by the probe (__vxHalo) so one edesk run reads each option:
// n = strokes (4 = HALO_W; 3/2 = fewer, a little brighter each), step = spine vertices per halo vertex (the halo is a faint
// 2 bw blur-free band: every 2nd bead is invisible), join = the halo strokes' line join (a round join tessellates an arc per vertex)
export const HALO_SETS: Record<number, { w: readonly number[]; k: number }> = { 4: { w: HALO_W, k: HALO_K }, 3: { w: [1.9, 1.5, 1.1], k: 0.32 }, 2: { w: [1.85, 1.25], k: 0.48 } }
export const HALO_OPT = { n: 4, step: 2, join: 'bevel' as CanvasLineJoin }
const GLOW_R = 0.62, GLOW_A = 0.2 // s4: the short-body soft glow reaches 0.62 x the old stroke width from the spine (about where its hard edge sat + a fade)
function spinePath(ctx: CanvasRenderingContext2D, pts: number[], step = 1) {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1])
  for (let i = 3 * step; i < pts.length; i += 3 * step) ctx.lineTo(pts[i], pts[i + 1])
  if (step > 1 && (pts.length / 3 - 1) % step) ctx.lineTo(pts[pts.length - 3], pts[pts.length - 2]) // always to the tail
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fill()
}

// draws one serpent; returns the marking it drew on the head (the probe reads it)
export function drawSerpent(ctx: CanvasRenderingContext2D, d: SerpentDraw): Marking {
  const { pts, skin, cw, ch } = d
  const n = pts.length / 3
  const elemCol = elementColor(d.element)
  const T = d.tint
  const acc = T ? T.glow : accentColor(skin, elemCol)
  const bi0 = (d.bi0 ?? 0) - 1, nAll = d.nAll ?? n
  const r0 = pts[2] // neck radius in px (the bead at the head)
  const bw = r0 * 2
  // M544 s4c: the stage look (null at stage 0 = today's look) + the second colour layers shown through sheds
  const L = lookOfStage(d.look)
  const pl = d.look?.second ? d.look.pairLevel : 0
  const sec = pl > 0 ? ELEM_COLOR[d.look!.second!] : null
  const pairPat = pl >= 4 && d.look?.pair ? PAIR_LAYERS[d.look.pair].pattern : null
  const S = d.size ?? null, F = d.feats
  if (S) F?.push(`tier${S.tier}`)
  // tail first (under the body): the fan of fin rays
  if (n >= 4 && d.tail !== false) {
    const tx = pts[(n - 1) * 3], ty = pts[(n - 1) * 3 + 1]
    if (tx > -bw * 3 && tx < cw + bw * 3 && ty > -bw * 3 && ty < ch + bw * 3) {
      const qx = pts[(n - 4) * 3], qy = pts[(n - 4) * 3 + 1]
      const rays = S && S.tailRays ? (L?.tailRays ?? SKELETON.tailRays) + S.tailRays : L?.tailRays
      drawTail(ctx, tx, ty, Math.atan2(ty - qy, tx - qx), Math.max(1.2, r0 * 0.3 * 1.6), sec ?? acc, d.isPlayer, rays)
    }
  }
  // M556 s1: a big worm's tier light, all plain strokes (no blur: many rivals can be big). Under the body: the aura
  // (2k+, a wide soft light round the whole body), the glow (1k+), the trail of motes off the tail (2k+)
  // Fill rate is the cost (a big worm's strokes are hundreds of px wide and its coils fill the screen): the aura lights
  // the FRONT of the body only (AURA_BEADS, s4: soft gradient stamps: a bounded fill per serpent however long it is), on every
  // 3rd bead (at that width the skipped bends never show), bevel joins; in a run the glow brightens the long body's own
  // halo stroke (no extra fill).
  const long0 = n > LONG_BODY || !!T
  if (S) {
    const join = ctx.lineJoin
    ctx.lineJoin = 'bevel'
    if (S.aura > 0) {
      // M556 s4: a SOFT falloff (review s3: three nested strokes read as hard-edged stacked slabs): one radial gradient,
      // the serpent's own colour at the spine fading smoothly to 0 at auraR body widths, stamped (a square fill, the
      // gradient is clear at its corners) on every AURA_STEP-th bead of the front AURA_BEADS. Stamps overlap ~2-3 deep, so the edge
      // is the gradient's own, never a contour; each stamp is fainter tailward, so the light fades along the body with
      // no step. Off-screen stamps are skipped.
      const m = Math.min(n - 1, AURA_BEADS)
      softStamps(ctx, pts, m, AURA_STEP, bw * S.auraR, lighten(acc, 0.2), cw, ch, (i) => { const f = 1 - i / (m + AURA_STEP); return Math.min(1, AURA_A * S.aura * f * f) })
      F?.push('aura')
    }
    // M556 s2: round ends (a butt cap left a hard rectangle past the head and the tail)
    // s4: on a short body (the sheet, a small big worm: <= LONG_BODY beads, so <= 41 stamps) the glow is the same soft
    // falloff along the whole body, not a hard-edged wide stroke (it read as a slab on the sheet); a long body's glow
    // brightens its own halo stroke below (no extra fill)
    if (!long0) softStamps(ctx, pts, n - 1, 3, bw * S.glow * GLOW_R, lighten(acc, 0.25), cw, ch, () => GLOW_A)
    ctx.lineJoin = join
    F?.push('glow')
    if (S.trail > 0 && n >= 8 && d.tail !== false) { drawTrail(ctx, pts, n, S.trail, lighten(acc, 0.45), d.t, cw, ch); F?.push('trail') }
  }
  // the glow through the waved spine. A canvas shadow blurs the path's whole bounding box, so on a long body
  // (a giant coils across the screen) it is the frame's main cost: past LONG_BODY beads the halo is two
  // plain strokes (a wide faint one under the glow) instead of a blur.
  const long = long0 // a tinted (huge) body never blurs: its spine spans the screen
  ctx.strokeStyle = acc
  spinePath(ctx, pts)
  if (long) { // M556: a tier's glow brightens it; s2: a tiered halo gets round ends (the butt cap was a square at head + tail)
    const ha = S ? 0.12 * S.glow : 0.14
    if (d.softHalo) { // s5: a soft edge (see HALO_W); s6: on a decimated path with its own join (see HALO_OPT)
      const hs = HALO_SETS[HALO_OPT.n] ?? HALO_SETS[4]
      const c0 = ctx.lineCap, j0 = ctx.lineJoin; ctx.lineCap = 'round'; ctx.lineJoin = HALO_OPT.join; ctx.globalAlpha = ha * hs.k
      if (HALO_OPT.step > 1) spinePath(ctx, pts, HALO_OPT.step)
      for (const w of hs.w) { ctx.lineWidth = Math.max(4, bw * w); ctx.stroke() }
      ctx.lineCap = c0; ctx.lineJoin = j0
      if (HALO_OPT.step > 1) spinePath(ctx, pts)
    } else {
      ctx.globalAlpha = ha; ctx.lineWidth = Math.max(4, bw * 1.7)
      if (S) { const c0 = ctx.lineCap; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = c0 } else ctx.stroke()
    }
  }
  ctx.globalAlpha = d.isPlayer ? 0.55 : 0.4
  ctx.lineWidth = Math.max(2, bw)
  if (!long) { ctx.shadowBlur = (d.isPlayer ? 14 : 9) * (L ? L.glow : 1); ctx.shadowColor = acc }
  ctx.stroke()
  ctx.shadowBlur = 0
  // the segments: overlapping beads tail->head so each scale sits on the one behind it, lit from the upper-left;
  // side fins every 4th bead (the skeleton's), skin colour/bands/speckles per bead
  const alpha = d.isPlayer ? 0.95 : 0.8
  const finCol = sec ? lighten(sec, 0.1) : lighten(acc, 0.35)
  for (let i = n - 1; i >= 1; i--) {
    const x = pts[i * 3], y = pts[i * 3 + 1], r = pts[i * 3 + 2]
    if (x < -bw * 2 || x > cw + bw * 2 || y < -bw * 2 || y > ch + bw * 2) continue
    const bi = i + bi0 // bead index behind the head
    const base = T ? T.bead(bi) : elemCol
    if (hasSideFin(bi, nAll, r)) {
      const qx = pts[(i - 1) * 3], qy = pts[(i - 1) * 3 + 1]
      const a = Math.atan2(qy - y, qx - x) // toward the head
      const ca = Math.cos(a), sa = Math.sin(a)
      ctx.globalAlpha = (sec ? 0.95 : 0.55) * alpha; ctx.fillStyle = T ? lighten(base, 0.35) : finCol
      const fk = sec ? 1.25 : 1 // M544 s4e: a second colour's fins come out bigger, so the colour reads at run size
      for (let sd = -1; sd <= 1; sd += 2) {
        const nx = -sa * sd, ny = ca * sd
        ctx.beginPath()
        ctx.moveTo(x + nx * r * 0.8, y + ny * r * 0.8)
        ctx.lineTo(x + nx * r * 1.75 * fk - ca * r * 1.1 * fk, y + ny * r * 1.75 * fk - sa * r * 1.1 * fk)
        ctx.lineTo(x + nx * r * 0.7 - ca * r * 0.9, y + ny * r * 0.7 - sa * r * 0.9)
        ctx.closePath(); ctx.fill()
        if (sec) { ctx.strokeStyle = 'rgba(4,4,10,0.55)'; ctx.lineWidth = Math.max(0.6, r * 0.1); ctx.stroke() }
      }
    }
    ctx.globalAlpha = alpha
    ctx.fillStyle = L ? stageBead(L, base, sec, pl, bi) : T ? base : beadColor(skin, elemCol, bi); dot(ctx, x, y, r)
    // a dark rim is what separates one scale from the one it overlaps
    ctx.strokeStyle = 'rgba(4,4,10,0.4)'; ctx.lineWidth = Math.max(0.8, r * 0.14); ctx.stroke()
    ctx.fillStyle = d.hot ? HOT : 'rgba(255,255,255,0.3)'; dot(ctx, x - r * 0.3, y - r * 0.3, r * 0.38)
    if (hasSpeckle(skin, bi)) {
      ctx.fillStyle = skin.speckle!.color
      dot(ctx, x + Math.sin(bi * 3.1) * r * 0.5, y + Math.cos(bi * 2.3) * r * 0.5, Math.max(0.6, r * skin.speckle!.size))
    }
  }
  // M556 s1: the body upgrade, a pale line of light down the spine (1k+), under the stage marks
  // s2 (fps): at 3k+ the core stroke carries the sheen too (one full-length spine stroke, not two; the core covered it)
  const sheenInCore = !!S && S.core > 0 && !d.hot
  if (S && S.sheen > 0 && sheenInCore) F?.push('sheen')
  if (S && S.sheen > 0 && !sheenInCore) {
    ctx.strokeStyle = lighten(acc, 0.7); ctx.globalAlpha = S.sheen; ctx.lineWidth = Math.max(1, bw * 0.16); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    spinePath(ctx, pts); ctx.stroke(); F?.push('sheen')
  }
  // M544 s4e: the stage marks go on in a second pass over the finished body, tail -> head, so the overlapping beads
  // of a run (0.55 r apart) never bury them: at run size they are the read
  if (L) for (let i = n - 1; i >= 1; i--) {
    const x = pts[i * 3], y = pts[i * 3 + 1], r = pts[i * 3 + 2]
    if (r <= 2 || x < -bw * 2 || x > cw + bw * 2 || y < -bw * 2 || y > ch + bw * 2) continue
    const qx = pts[(i - 1) * 3], qy = pts[(i - 1) * 3 + 1]
    stageBeadMarks(ctx, L, x, y, r, Math.atan2(qy - y, qx - x), i + bi0, d.element, sec, pairPat, T ? (T.mark ?? T.bead)(i + bi0) : null)
  }
  // glowing+: the light inside, a soft core down the spine in the element tint (the surge core stays brighter)
  if (L && L.core > 0 && !d.hot) {
    ctx.strokeStyle = lighten(T ? T.glow : elemCol, 0.6); ctx.globalAlpha = L.core * (0.85 + 0.15 * Math.sin(d.t * 2.2)); ctx.lineWidth = Math.max(1, bw * 0.22)
    if (!long) { ctx.shadowBlur = 10; ctx.shadowColor = elemCol }
    spinePath(ctx, pts); ctx.stroke(); ctx.shadowBlur = 0
  }
  // M556 s1: 3k+ a steady light inside (no pulse: the travelling pulse is the Ancient's own)
  if (S && S.core > 0 && !d.hot) {
    ctx.strokeStyle = lighten(acc, 0.8); ctx.globalAlpha = 1 - (1 - S.core) * (1 - S.sheen); ctx.lineWidth = Math.max(1, bw * (0.14 + 0.2 * S.core)); // s4: widens as it grows past 3k (0.26 bw at 3k)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    spinePath(ctx, pts); ctx.stroke(); F?.push('core')
  }
  // surging: a hot core down the spine (the light is INSIDE the worm) with a brighter glow
  if (d.hot) {
    ctx.strokeStyle = HOT; ctx.globalAlpha = 0.5 + 0.12 * Math.sin(d.t * 14); ctx.lineWidth = Math.max(1, bw * 0.3)
    if (!long) { ctx.shadowBlur = 16; ctx.shadowColor = HOT }
    spinePath(ctx, pts)
    ctx.stroke()
    ctx.shadowBlur = 0
  }
  ctx.globalAlpha = 1
  const hx = pts[0], hy = pts[1]
  const m = markingFor(d.element)
  if (d.head === false || hx < -bw * 4 || hx > cw + bw * 4 || hy < -bw * 4 || hy > ch + bw * 4) return m
  drawHead(ctx, hx, hy, d.angle, Math.max(2.2, r0), d.element, skin, acc, d.isPlayer, L, sec, pl >= 3 ? d.look!.second : null, d.t, T, S)
  if (S) { F?.push(`crest+${S.crestAdd}`); if (S.stack > 0) F?.push(`stack${S.stack}`) }
  return m
}

function drawTail(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, R: number, col: string, isPlayer: boolean, rays: number = SKELETON.tailRays) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a)
  ctx.fillStyle = lighten(col, 0.3); ctx.globalAlpha = isPlayer ? 0.6 : 0.5
  const k0 = (rays - 1) / 2, sp = SKELETON.tailSpread * (SKELETON.tailRays - 1) / Math.max(1, rays - 1)
  ctx.beginPath(); ctx.moveTo(-R * 0.2, 0)
  for (let k = -k0; k <= k0; k++) { const aa = k * sp; ctx.lineTo(Math.cos(aa) * R * 2.3, Math.sin(aa) * R * 2.3); ctx.lineTo(Math.cos(aa + sp / 2) * R * 1.7, Math.sin(aa + sp / 2) * R * 1.7) }
  ctx.closePath(); ctx.fill()
  if (R > 2) {
    ctx.strokeStyle = HOT; ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(0.5, R * 0.06)
    ctx.beginPath()
    for (let k = -k0; k <= k0; k++) { const aa = k * sp; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(aa) * R * 2.2, Math.sin(aa) * R * 2.2) }
    ctx.stroke()
  }
  ctx.restore()
}

// head outline (local units, x forward, r = head radius): long jaw, rounded snout, brow wider than the jaw
function headPath(ctx: CanvasRenderingContext2D, r: number) {
  const sn = SKELETON.snout
  ctx.beginPath()
  ctx.moveTo(sn * r, 0)
  ctx.bezierCurveTo(sn * r, 0.55 * r, 1.4 * r, 0.7 * r, 0.9 * r, 0.98 * r)
  ctx.quadraticCurveTo(0.2 * r, 1.25 * r, -0.5 * r, 0.82 * r)
  ctx.lineTo(-0.5 * r, -0.82 * r)
  ctx.quadraticCurveTo(0.2 * r, -1.25 * r, 0.9 * r, -0.98 * r)
  ctx.bezierCurveTo(1.4 * r, -0.7 * r, sn * r, -0.55 * r, sn * r, 0)
  ctx.closePath()
}

function drawHead(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, r0: number, element: Element | null, skin: Skin, acc: string, isPlayer: boolean,
  L: StageLook | null = null, sec: string | null = null, secMark: Element | null = null, t = 0, T: SerpentTint | null = null, S: SizeTier | null = null) {
  const r = r0 * SKELETON.headScale
  const e = SKELETON.eye
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  // radiant: a crown halo behind the head
  if (L && L.halo > 0) {
    const hc = element ? lighten(ELEM_COLOR[element], 0.55) : HOT
    ctx.strokeStyle = hc; ctx.globalAlpha = L.halo * (0.8 + 0.2 * Math.sin(t * 3)); ctx.lineWidth = Math.max(0.8, r * 0.16)
    ctx.shadowBlur = Math.max(4, r * 1.4); ctx.shadowColor = hc
    ctx.beginPath(); ctx.arc(0.1 * r, 0, r * 1.75, 0, Math.PI * 2); ctx.stroke()
    ctx.globalAlpha = L.halo * 0.5; ctx.lineWidth = Math.max(0.5, r * 0.07)
    ctx.beginPath(); ctx.arc(0.1 * r, 0, r * 2.15, 0, Math.PI * 2); ctx.stroke()
    ctx.shadowBlur = 0
  }
  // crest fins swept back from the brow (under the head); a stage grows more + longer ones, a pair's 1st layer colours them
  const fins = (L ? L.crestFins : SKELETON.crestFins) + (S ? S.crestAdd : 0), fl = (L ? L.crestLen : 1) * (S ? S.crestLen : 1)
  const crestCol = T ? T.crest : sec ? lighten(sec, 0.1) : lighten(acc, 0.35)
  if (S && S.stack > 0) drawTierStack(ctx, r, fins, fl, S.stack, crestCol)
  ctx.fillStyle = crestCol; ctx.globalAlpha = sec || T ? 0.97 : 0.7
  crestFinPath(ctx, r, fins, fl)
  ctx.fill()
  if (L || sec) { ctx.strokeStyle = 'rgba(4,4,10,0.5)'; ctx.lineWidth = Math.max(0.5, r * 0.07); ctx.stroke() } // M544 s4e: an edge so the crest reads
  ctx.globalAlpha = 1
  // the head: a solid, lit wedge
  const [g0, g1] = T ? T.head : headStops(skin, element)
  headPath(ctx, r)
  ctx.shadowBlur = isPlayer ? Math.max(6, r * 1.1) : Math.max(4, r * 0.7)
  ctx.shadowColor = T ? T.glow : skin.head === 'element' ? elementColor(element) : lighten(skin.head, 0.5)
  const g = ctx.createLinearGradient(-r, -r, r, r)
  g.addColorStop(0, g0); g.addColorStop(1, g1)
  ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(4,4,10,0.55)'; ctx.lineWidth = Math.max(0.7, r * 0.1); ctx.stroke()
  if (r >= 4) {
    // jaw seam + nostrils, brow ridges + the crest ridge (detail that is noise below ~4 px)
    const sn = SKELETON.snout
    ctx.strokeStyle = 'rgba(4,4,10,0.45)'; ctx.lineWidth = Math.max(0.5, r * 0.06)
    ctx.beginPath()
    for (let sd = -1; sd <= 1; sd += 2) { ctx.moveTo(sn * r * 0.92, 0); ctx.quadraticCurveTo(sn * r * 0.55, sd * 0.75 * r, sn * r * 0.05, sd * 0.98 * r) }
    ctx.stroke()
    ctx.fillStyle = 'rgba(4,4,10,0.6)'; dot(ctx, sn * r * 0.78, 0.16 * r, Math.max(0.4, r * 0.06)); dot(ctx, sn * r * 0.78, -0.16 * r, Math.max(0.4, r * 0.06))
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(0.5, r * 0.08)
    ctx.beginPath(); ctx.arc(e.x * r, e.y * r, e.r * r * 1.55, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke()
    ctx.beginPath(); ctx.arc(e.x * r, -e.y * r, e.r * r * 1.55, Math.PI * 0.25, Math.PI * 0.95); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(1.3 * r, 0); ctx.lineTo(-0.45 * r, 0); ctx.stroke()
  }
  // a pair's 3rd layer: the second element's marking added to the head, set back on the crown, smaller
  if (secMark && r >= 3) { ctx.save(); ctx.translate(-0.35 * r, 0); ctx.scale(0.62, 0.62); drawMarking(ctx, r, secMark); ctx.restore() }
  if (L && L.markScale !== 1) {
    const mx = SKELETON.markMidX * r
    ctx.save(); ctx.translate(mx, 0); ctx.scale(L.markScale, L.markScale); ctx.translate(-mx, 0); drawMarking(ctx, r, element, T?.brow); ctx.restore()
  } else drawMarking(ctx, r, element, T?.brow)
  // eyes: to the sides, a slit pupil looking forward; the eye takes the element colour
  const eyeCol = eyeColor(element)
  for (let sd = -1; sd <= 1; sd += 2) {
    if (T?.eyes) { drawLidEye(ctx, e.x * r, sd * e.y * r, e.r * r, sd, T.eyes[sd < 0 ? 0 : 1], element ? ELEM_COLOR[element] : HOT); continue }
    ctx.fillStyle = 'rgba(4,4,10,0.85)'; dot(ctx, e.x * r, sd * e.y * r, e.r * r * 1.15)
    ctx.fillStyle = eyeCol; dot(ctx, e.x * r, sd * e.y * r, e.r * r)
    if (r >= 4) {
      ctx.fillStyle = '#05060c'
      ctx.beginPath(); ctx.ellipse(e.x * r + e.r * r * 0.15, sd * e.y * r, e.r * r * 0.55, e.r * r * 0.2, 0, 0, Math.PI * 2); ctx.fill()
    }
  }
  ctx.restore()
}

// M556 s4: soft light along the spine: one radial gradient (col at the spine -> alpha 0 at R, AURA_STOPS) filled as a
// square on every step-th bead 0..m (the gradient is clear at the corners), alpha(i) per stamp; off-screen stamps skipped
function softStamps(ctx: CanvasRenderingContext2D, pts: number[], m: number, step: number, R: number, col: string, cw: number, ch: number, alpha: (i: number) => number) {
  const c = col.replace('rgb(', 'rgba(')
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R)
  for (const [o, k] of AURA_STOPS) gr.addColorStop(o, c.replace(')', `,${k})`))
  ctx.fillStyle = gr
  let ox = 0, oy = 0
  for (let i = 0; i <= m; i += step) {
    const x = pts[i * 3], y = pts[i * 3 + 1]
    if (x < -R || x > cw + R || y < -R || y > ch + R) continue
    ctx.translate(x - ox, y - oy); ox = x; oy = y
    ctx.globalAlpha = alpha(i); ctx.fillRect(-R, -R, 2 * R, 2 * R)
  }
  ctx.translate(-ox, -oy)
}

// M556 s1 (3k+): the crest stacking like the Ancient's: the crest laid again behind itself, each older rim set further
// back down the neck and a size larger, in the crest's own colour. Static: no breath (the Ancient's sleep pulse).
const STACK_BACK = 0.24, STACK_GROW = 0.09
function drawTierStack(ctx: CanvasRenderingContext2D, r: number, fins: number, fl: number, stack: number, col: string) {
  const brow = 0.75 * r
  ctx.lineJoin = 'round'
  for (let k = stack; k >= 1; k--) {
    const s = 1 + STACK_GROW * k, age = k / stack
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.translate(brow - STACK_BACK * k * r, 0); ctx.scale(s, s); ctx.translate(-brow, 0)
      crestFinPath(ctx, r, fins, fl, [sd])
      // s2: the crest's own colour only, soft (the dark outline + white edge read as grey rays at play zoom): a fill and
      // a wider faint stroke of the same colour that fattens the thin fin tips at small sizes
      ctx.fillStyle = col; ctx.globalAlpha = 0.8 - 0.4 * age; ctx.fill()
      ctx.strokeStyle = col; ctx.globalAlpha = 0.35 * (1 - 0.5 * age); ctx.lineWidth = Math.max(1, r * 0.12) / s; ctx.stroke()
      ctx.restore()
    }
  }
  ctx.globalAlpha = 1
}

// M556 s1 (2k+): motes shed off the back third of the body and the tail, drifting back and fading (no blur)
function drawTrail(ctx: CanvasRenderingContext2D, pts: number[], n: number, motes: number, col: string, t: number, cw: number, ch: number) {
  const i0 = Math.floor(n * 0.62)
  ctx.fillStyle = col
  for (let k = 0; k < motes; k++) {
    const u = ((k * 0.618 + t * 0.12) % 1) // where along the back third (drifts tailward over time)
    const i = Math.min(n - 2, i0 + Math.floor(u * (n - 1 - i0)))
    const x = pts[i * 3], y = pts[i * 3 + 1], r = pts[i * 3 + 2]
    if (x < -40 || x > cw + 40 || y < -40 || y > ch + 40) continue
    const ax = pts[(i + 1) * 3] - x, ay = pts[(i + 1) * 3 + 1] - y, al = Math.hypot(ax, ay) || 1
    const side = Math.sin(k * 2.39 + t * 1.3), off = r * (1.4 + 0.9 * Math.abs(side))
    const px = x - (ay / al) * off * Math.sign(side || 1), py = y + (ax / al) * off * Math.sign(side || 1)
    ctx.globalAlpha = 0.75 * (1 - u * 0.7)
    dot(ctx, px, py, Math.max(0.8, r * (0.22 - 0.1 * u)))
  }
  // a short wake off the tail tip
  const tx = pts[(n - 1) * 3], ty = pts[(n - 1) * 3 + 1], qx = pts[(n - 5) * 3], qy = pts[(n - 5) * 3 + 1]
  const a = Math.atan2(ty - qy, tx - qx), rt = Math.max(1.5, pts[2] * 0.5)
  if (tx > -80 && tx < cw + 80 && ty > -80 && ty < ch + 80) for (let k = 1; k <= 5; k++) {
    const dd = rt * (1.2 + k * 1.1 + 0.6 * ((t * 1.5 + k * 0.37) % 1))
    ctx.globalAlpha = 0.6 * (1 - k / 6)
    dot(ctx, tx + Math.cos(a) * dd, ty + Math.sin(a) * dd, rt * 0.32 * (1 - k / 7))
  }
  ctx.globalAlpha = 1
}

// the crest fins swept back from the brow, per side (the one crest every serpent wears; a stage grows more + longer)
export function crestFinPath(ctx: CanvasRenderingContext2D, r: number, fins: number, fl: number, sides: readonly number[] = [-1, 1]) {
  ctx.beginPath()
  for (const sd of sides) for (let k = 0; k < fins; k++) {
    const bx = (0.75 - k * 0.45 * (SKELETON.crestFins / Math.max(SKELETON.crestFins, fins))) * r, by = sd * (0.9 - k * 0.05) * r
    ctx.moveTo(bx, by); ctx.lineTo(bx - 0.75 * fl * r, by + sd * 0.55 * fl * r); ctx.lineTo(bx - 0.4 * r, by - sd * 0.05 * r); ctx.closePath()
  }
}
// an eye with a lid (the Ancient asleep): shut = a dark almond with its lid down (a pale lash line); opening = the lid
// lifts, the eye (its element colour, `col` HEX) glows through the slit and spills light over the brow
function drawLidEye(ctx: CanvasRenderingContext2D, x: number, y: number, er: number, sd: number, open: number, col: string) {
  const w = er * 1.7, o = Math.min(1, open)
  if (o > 0.04) {
    const gl = ctx.createRadialGradient(x, y, 0, x, y, er * 8)
    gl.addColorStop(0, col); gl.addColorStop(0.35, lighten(col, 0.2)); gl.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = 0.95 * o; ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, er * 7, 0, Math.PI * 2); ctx.fill()
  }
  // the socket: a dark almond
  const almond = (h: number) => { ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - 2 * h, x + w, y); ctx.quadraticCurveTo(x, y + 2 * h, x - w, y) }
  ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(4,4,10,0.8)'; almond(er * 0.5); ctx.fill()
  if (o > 0.04) {
    ctx.save(); ctx.shadowBlur = er * 5 * o; ctx.shadowColor = col
    ctx.fillStyle = lighten(col, 0.6); almond(er * 0.48 * o); ctx.fill(); ctx.restore()
    ctx.fillStyle = '#05060c'; ctx.beginPath(); ctx.ellipse(x + er * 0.2, y, er * 0.16, Math.max(0.4, er * 0.4 * o), 0, 0, Math.PI * 2); ctx.fill()
  }
  // the lid's edge: a pale lash line that bows toward the cheek while shut and lifts as it opens
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(240,232,255,0.9)'; ctx.lineWidth = Math.max(0.8, er * 0.18)
  ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + sd * er * (1 - 2 * o), x + w, y); ctx.stroke()
}

// the first-node marking on the crown: dark under-stroke first, then the element colour (so it reads on a pale head)
function drawMarking(ctx: CanvasRenderingContext2D, r: number, element: Element | null, brow?: [number, number]) {
  if (!element) return
  const m = markingFor(element)
  const e = SKELETON.eye
  const midX = SKELETON.markMidX
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (let pass = 0; pass < 2; pass++) {
    const c = pass ? ELEM_COLOR[element] : darken(ELEM_COLOR[element], 0.7)
    ctx.fillStyle = c; ctx.strokeStyle = c
    const lw = Math.max(0.7, r * 0.13) * (pass ? 1 : 1.9)
    ctx.beginPath()
    if (m === 'diamond') {
      const s = r * 0.32
      ctx.moveTo((midX + 0.42) * r, 0); ctx.lineTo(midX * r, s); ctx.lineTo((midX - 0.42) * r, 0); ctx.lineTo(midX * r, -s); ctx.closePath()
      if (!pass) { ctx.lineWidth = lw * 0.6; ctx.stroke() }
      ctx.fill()
      const a0 = ctx.globalAlpha
      for (let sd = -1; sd <= 1; sd += 2) { if (brow) ctx.globalAlpha = a0 * brow[sd < 0 ? 0 : 1]; dot(ctx, (e.x - 0.42) * r, sd * (e.y + 0.08) * r, r * 0.1 * (pass ? 1 : 1.5)) }
      ctx.globalAlpha = a0
    } else if (m === 'bolts') {
      ctx.lineWidth = lw
      for (let sd = -1; sd <= 1; sd += 2) {
        ctx.moveTo((e.x - 0.2) * r, sd * (e.y - 0.25) * r)
        ctx.lineTo((e.x - 0.55) * r, sd * (e.y - 0.48) * r); ctx.lineTo((e.x - 0.72) * r, sd * (e.y - 0.25) * r); ctx.lineTo((e.x - 1.1) * r, sd * (e.y - 0.5) * r)
      }
      ctx.stroke()
    } else if (m === 'chevrons') {
      ctx.lineWidth = lw * 1.3
      for (let k = 0; k < 3; k++) {
        const x0 = (midX + 0.45 - k * 0.42) * r
        ctx.moveTo(x0 - 0.28 * r, 0.42 * r); ctx.lineTo(x0, 0); ctx.lineTo(x0 - 0.28 * r, -0.42 * r)
      }
      ctx.stroke()
    } else if (m === 'crescents') {
      ctx.lineWidth = lw
      for (let sd = -1; sd <= 1; sd += 2) {
        ctx.moveTo((e.x - 0.15) * r, sd * (e.y - 0.3) * r)
        ctx.quadraticCurveTo((e.x - 0.65) * r, sd * (e.y - 0.75) * r, (e.x - 1.2) * r, sd * (e.y - 0.2) * r)
        ctx.moveTo((e.x - 0.55) * r, sd * (e.y - 0.12) * r)
        ctx.quadraticCurveTo((e.x - 0.85) * r, sd * (e.y - 0.4) * r, (e.x - 1.25) * r, sd * (e.y + 0.05) * r)
      }
      ctx.stroke()
    }
  }
}

// ── M544 s4c stage looks ───────────────────────────────────────────────────────────────────────────────────────
// a bead's colour under a stage look: the element colour with alternate darker bands (bolder each stage); a pair's
// 2nd layer turns those bands to the second colour
function stageBead(L: StageLook, elemCol: string, sec: string | null, pl: number, bi: number): string {
  if (L.band <= 0 || Math.floor(bi / L.bandLen) % 2 === 0) return elemCol
  return sec && pl >= 2 ? sec : darken(elemCol, L.band)
}

const COLLAR_BEAD = 3 // beads behind the head: clear of the head (r x 1.2) at the run's 0.55 r spacing
// per-bead stage marks on top of the bead: the dorsal ridge (ridged+), the element's mark down the body (marked+),
// light flecks (radiant). `a` = the heading toward the head at this bead.
function stageBeadMarks(ctx: CanvasRenderingContext2D, L: StageLook, x: number, y: number, r: number, a: number, bi: number,
  element: Element | null, sec: string | null, pairPat: readonly (0 | 1)[] | null, base: string | null = null) {
  const ec = base ?? (element ? ELEM_COLOR[element] : HOT)
  const ca = Math.cos(a), sa = Math.sin(a)
  // hatchling+: the first body mark, a pale collar band across the neck (dark-edged so it reads on any colour); a
  // second, thinner band behind it takes the second colour once a pair shows
  if (L.collar > 0 && (bi === COLLAR_BEAD || bi === COLLAR_BEAD + 2)) {
    const w = bi === COLLAR_BEAD ? 1 : 0.7
    ctx.globalAlpha = 0.97 * L.collar; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x - sa * r * 1.02, y + ca * r * 1.02); ctx.lineTo(x + sa * r * 1.02, y - ca * r * 1.02)
    ctx.strokeStyle = 'rgba(4,4,10,0.65)'; ctx.lineWidth = Math.max(2, r * 0.62 * w); ctx.stroke()
    ctx.strokeStyle = bi === COLLAR_BEAD ? lighten(ec, 0.78) : (sec ?? lighten(ec, 0.5)); ctx.lineWidth = Math.max(1, r * 0.34 * w); ctx.stroke()
  }
  if (L.ridge > 0 && bi % L.ridgeEvery === 0 && bi > COLLAR_BEAD + 2) {
    // a spike on the spine swept back toward the tail: bright (or the second colour, a pair's 1st layer), dark-edged
    const s = r * L.ridge
    ctx.fillStyle = sec ?? lighten(ec, 0.72); ctx.globalAlpha = 0.97
    ctx.beginPath()
    // an arrowhead fin: a wide base across the spine, the point swept back
    ctx.moveTo(x + ca * s * 0.35, y + sa * s * 0.35)
    ctx.lineTo(x - sa * s * 0.62 - ca * s * 0.05, y + ca * s * 0.62 - sa * s * 0.05)
    ctx.lineTo(x - ca * s * 1.4, y - sa * s * 1.4)
    ctx.lineTo(x + sa * s * 0.62 - ca * s * 0.05, y - ca * s * 0.62 - sa * s * 0.05)
    ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(4,4,10,0.6)'; ctx.lineWidth = Math.max(0.6, r * 0.09); ctx.stroke()
  }
  if (L.motif !== 'none' && bi % L.motifEvery === 1 && bi > COLLAR_BEAD + 2 && r > 2.5) {
    const k = Math.floor(bi / L.motifEvery)
    const two = pairPat && sec ? pairPat[k % pairPat.length] === 1 : false
    // contrast, not shade: a dark mark with a pale rim (marked), a light mark with a dark rim once it glows
    const lit = two || L.core > 0
    const col = two ? sec! : lit ? lighten(ec, 0.8) : darken(ec, 0.78)
    const rim = lit ? 'rgba(4,4,10,0.7)' : lighten(ec, 0.7)
    const s = r * L.motifSize
    ctx.save(); ctx.translate(x, y); ctx.rotate(a)
    ctx.globalAlpha = 0.97; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    const line = L.motif !== 'diamond'
    // the rim first (wider), then the mark
    for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass ? col : rim; ctx.strokeStyle = pass ? col : rim
    ctx.lineWidth = Math.max(0.7, r * 0.2) * (pass ? 1 : 2.1)
    ctx.beginPath()
    if (L.motif === 'diamond') {
      ctx.moveTo(s, 0); ctx.lineTo(0, s * 0.6); ctx.lineTo(-s, 0); ctx.lineTo(0, -s * 0.6); ctx.closePath(); ctx.fill()
    } else if (L.motif === 'bolts') {
      ctx.moveTo(-s * 0.2, -s); ctx.lineTo(s * 0.35, -s * 0.2); ctx.lineTo(-s * 0.35, s * 0.2); ctx.lineTo(s * 0.2, s); ctx.stroke()
    } else if (L.motif === 'chevrons') {
      ctx.moveTo(-s * 0.55, s * 0.85); ctx.lineTo(s * 0.35, 0); ctx.lineTo(-s * 0.55, -s * 0.85); ctx.stroke()
    } else if (L.motif === 'crescents') {
      ctx.arc(s * 0.35, 0, s * 0.8, Math.PI * 0.62, Math.PI * 1.38); ctx.stroke()
    }
    if (!line && !pass) { ctx.lineWidth = Math.max(0.7, r * 0.2); ctx.stroke() }
    }
    ctx.restore()
  }
  if (L.flecks > 0 && bi % L.flecks === 2) {
    ctx.fillStyle = HOT; ctx.globalAlpha = 0.9
    dot(ctx, x + sa * r * 0.55, y - ca * r * 0.55, Math.max(0.6, r * 0.14))
    dot(ctx, x - sa * r * 0.55, y + ca * r * 0.55, Math.max(0.6, r * 0.14))
  }
  ctx.globalAlpha = 1
}

// a resting serpent drawn off the game (the hall / memorial / the look sheet): a gentle S-curve of n beads, head at
// (hx, hy) facing `angle`, neck radius r px. Same skeleton + look as in a run. For the world lane's hall + memorial.
export function drawSerpentPose(ctx: CanvasRenderingContext2D, o: {
  hx: number; hy: number; angle: number; r: number; beads: number; element: Element | null; look?: LifeLook | null
  skin?: Skin; t?: number; wave?: number; cw?: number; ch?: number; step?: number // step: bead spacing in r (a run lays 0.55)
  size?: SizeTier | null; feats?: string[] // M556 s1: a size tier (the tier sheet)
  softHalo?: boolean // M556 s5: the life game's soft-edged long-body halo
}) {
  const n = Math.max(4, Math.floor(o.beads))
  const step = o.r * (o.step ?? 0.95), wave = o.wave ?? 0.5
  const pts: number[] = []
  let x = o.hx, y = o.hy, a = o.angle + Math.PI // walk back from the head
  for (let i = 0; i < n; i++) {
    const taper = 1 - 0.55 * (i / (n - 1)) ** 1.5
    pts.push(x, y, o.r * taper)
    a += Math.sin(i * 0.22) * 0.075 * wave * 2
    x += Math.cos(a) * step * taper; y += Math.sin(a) * step * taper
  }
  const save = ctx.globalAlpha
  const m = drawSerpent(ctx, {
    pts, angle: o.angle, element: o.element, skin: o.skin ?? (SKIN_DEFAULT as Skin), isPlayer: true, hot: false, t: o.t ?? 0,
    cw: o.cw ?? ctx.canvas.width, ch: o.ch ?? ctx.canvas.height, look: o.look ?? null,
    ...(o.size ? { size: o.size, feats: o.feats } : {}), ...(o.softHalo ? { softHalo: true } : {}),
  })
  ctx.globalAlpha = save
  return m
}
