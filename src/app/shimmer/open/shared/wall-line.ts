// BETA M428 s2 (play lane 12-05, Alex: "Firewall is a LINE"): the geometry of a LINE wall, one pure place for the combat sim
// (combat-casts.ts: who is inside, which shots stop), the view (move-fx-view.ts: where the look plays) and the Workbench preview.
//
// A line wall is the serialisable record { ang, len, w } beside the wall's centre: `ang` = the line's own axis on the ground
// (radians, atan2(z, x)), `len` = its length end to end (m), `w` = its width (m). It is laid ACROSS the caster's aim: the axis is
// the aim's ground direction turned a quarter (the same rule as Shimmer3D's line zones: u = (-fwd.z, fwd.x)), so a keeper facing
// north (-z) lays an east-west wall. PURE (no three, no react): lasting-wall.test reads it.
export interface WallLine { ang: number; len: number; w: number }

/** the axis angle of a line laid across a ground aim (dx, dz); a vertical aim falls back to east-west */
export function lineAngleAcross(dx: number, dz: number): number {
  const l = Math.hypot(dx, dz)
  return l < 1e-6 ? 0 : Math.atan2(dx / l, -dz / l)   // u = (-dz, dx) / l  ->  ang = atan2(u.z, u.x)
}

/** is (x, z) on the line wall centred (cx, cz)? `pad` widens it on every side (a body's own girth, as inField's +0.5 for a disc) */
export function inWallLine(cx: number, cz: number, L: WallLine, x: number, z: number, pad = 0): boolean {
  const ux = Math.cos(L.ang), uz = Math.sin(L.ang), dx = x - cx, dz = z - cz
  const along = dx * ux + dz * uz, across = dx * uz - dz * ux
  return Math.abs(along) <= L.len / 2 + pad && Math.abs(across) <= L.w / 2 + pad
}

/** where a look lays out along the line: evenly spaced spots from end to end, about one width apart (at least 2, at most 24) */
export function wallLineSpots(cx: number, cz: number, L: WallLine): { x: number; z: number }[] {
  const n = Math.min(24, Math.max(2, Math.round(L.len / Math.max(0.5, L.w)) + 1))
  const ux = Math.cos(L.ang), uz = Math.sin(L.ang), out: { x: number; z: number }[] = []
  for (let i = 0; i < n; i++) { const s = -L.len / 2 + (L.len * i) / (n - 1); out.push({ x: cx + ux * s, z: cz + uz * s }) }
  return out
}

/** the burst scale that fits one look across the line's width: the preset's widest radius (spread / floor, in scale units) at half
 *  the width, never larger than the saved scale. The particles keep the saved size (sizeScale = scale * 0.08, fx-pool's default). */
export function wallLineScale(spreadMax: number, floor: number, scale: number, w: number): number {
  const reach = Math.max(spreadMax, floor, 0.1)
  return Math.min(scale, (w / 2) / reach)
}
