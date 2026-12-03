// M131 s2b FIX (12-03): WHERE A ROOTWALKER CHECK MAY STAND. ring 1's edge is the land's own rim, and the Wilds' void field (the cloud
// voids + the LOST zones, M235: infected ground that went void as the spread ran on) can lie over a stretch of it. A keeper set down
// there falls into the fog and the game returns her to her last waymark (page.tsx voidFall): 786 m off, the strays' cull (combat.ts
// populate, 130 m) then drops the whole horde. The 12-03 red: the spot 40 m in from the rim by Greg's waymark passed at 10:32 and was
// lost ground by 11:04. So a check walks the rim from its first pick until the WHOLE stretch the horde and the legs use is clear.
export interface RimP { x: number; z: number }
export interface RimStandIn {
  s0: number; len: number
  rimAt: (s: number) => RimP
  inward: (x: number, z: number) => RimP
  /** the void weight at (x, z) (the page's __ather.voidAt(x, z).w) */
  voidW: (x: number, z: number) => number
  lip: number
}
/** the stretch round a stand at rim s: `span` m either way along the rim (the horde wakes `ahead` 55 m along, drifts, legs tp 14 m off
 *  a body), inset from 0 (on the rim) to `deep` m in (the keeper stands 40 m in; a raid walks 70 m in) */
export const STAND = { span: 90, step: 15, deep: [0, 10, 25, 40, 55, 70] as const, tryEvery: 120, tries: 60, inset: 40 }
export function stretchClear(I: RimStandIn, s: number): boolean {
  for (let d = -STAND.span; d <= STAND.span; d += STAND.step) {
    const P = I.rimAt(s + d), N = I.inward(P.x, P.z)
    for (const k of STAND.deep) if (I.voidW(P.x + N.x * k, P.z + N.z * k) >= I.lip / 2) return false
  }
  return true
}
/** the first clear stand going out from s0 both ways (s0, s0 + 120, s0 - 120, s0 + 240, ...), or null */
export function pickRimStand(I: RimStandIn): { s: number; at: RimP; stand: RimP; tried: number } | null {
  for (let k = 0; k < STAND.tries; k++) {
    const s = ((I.s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * STAND.tryEvery) % I.len + I.len) % I.len
    if (!stretchClear(I, s)) continue
    const at = I.rimAt(s), N = I.inward(at.x, at.z)
    return { s, at, stand: { x: at.x + N.x * STAND.inset, z: at.z + N.z * STAND.inset }, tried: k + 1 }
  }
  return null
}
/** the page-side pick (a string for page.evaluate: the helpers' own source, run on the page's rim + __ather.voidAt): the rim point
 *  nearest (gx, gz), walked on to a clear stretch. Returns { e, pick, I, noProbe? } (I = inward at the stand) */
export const pickSrc = (gx: number, gz: number) => `(() => { const STAND = ${JSON.stringify(STAND)}; const stretchClear = ${stretchClear.toString()}; const pickRimStand = ${pickRimStand.toString()}
  const A = window.__ather, r = A.roots(), e = r.edgeNear(${gx}, ${gz}), va = A.voidAt
  if (!va) return { e, I: r.inward(e.x, e.z), pick: null, noProbe: true }
  const pick = pickRimStand({ s0: e.s, len: r.ring.rimLen, rimAt: s => r.rimAt(s), inward: (x, z) => r.inward(x, z), voidW: (x, z) => va(x, z).w, lip: va(0, 0).lip })
  return { e, pick, I: pick ? r.inward(pick.at.x, pick.at.z) : r.inward(e.x, e.z) } })()`
/** page-side: is the stretch at rim s still clear (run once the stand's tiles are in: the lost zones are read off the tiles held) */
export const recheckSrc = (s: number) => `(() => { const STAND = ${JSON.stringify(STAND)}; const stretchClear = ${stretchClear.toString()}
  const A = window.__ather, r = A.roots(), va = A.voidAt; if (!va) return null
  return stretchClear({ rimAt: s => r.rimAt(s), inward: (x, z) => r.inward(x, z), voidW: (x, z) => va(x, z).w, lip: va(0, 0).lip }, ${s}) })()`
