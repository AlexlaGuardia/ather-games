// BETA M397 (Alex 12-03): the minimap's compass rim (N / E / S / W; the map is north-up) and the distance to the nearest
// waymark (Wilds) or the gate (plot), with a pip on the rim pointing at it. Drawn over the crop each frame it changes.
// The readout's words are placeholders for @lark (the row lists them).

export type Near = { d: number; dx: number; dz: number }

/** The nearest of `marks` to `p` (world metres), with its offset; null when there are none. */
export function nearestMark(p: { x: number; z: number }, marks: readonly { x: number; z: number }[]): Near | null {
  let best: Near | null = null
  for (const m of marks) { const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (!best || d < best.d) best = { d, dx, dz } }
  return best
}

/** Distance as the readout shows it: metres under a kilometre, then km to one decimal. */
export const fmtDistance = (d: number) => (d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`)

/** A point on the square rim (inset `r` from the edge) in the direction (dx, dz): where the pip sits. */
export function rimPoint(S: number, inset: number, dx: number, dz: number): [number, number] {
  const h = S / 2 - inset, m = Math.max(Math.abs(dx), Math.abs(dz), 1e-9)
  return [S / 2 + (dx / m) * h, S / 2 + (dz / m) * h]
}

export function drawRim(ctx: CanvasRenderingContext2D, S: number, near: Near | null, zone: 'plot' | 'wilds') {
  const u = S / 240   // canvas is drawn at 2x a ~120 px box
  ctx.save()
  // the rim: a soft inner ring so the letters sit on something
  ctx.strokeStyle = 'rgba(255,248,232,0.28)'; ctx.lineWidth = 2 * u
  ctx.strokeRect(9 * u, 9 * u, S - 18 * u, S - 18 * u)
  ctx.font = `800 ${13 * u}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'; ctx.lineWidth = 3.5 * u; ctx.strokeStyle = 'rgba(16,12,8,0.9)'
  const at = 11 * u
  for (const [t, x, y] of [['N', S / 2, at], ['E', S - at, S / 2], ['S', S / 2, S - at], ['W', at, S / 2]] as const) {
    ctx.strokeText(t, x, y); ctx.fillStyle = t === 'N' ? '#ff8a6a' : '#fff4dc'; ctx.fillText(t, x, y)
  }
  if (near) {
    const col = zone === 'wilds' ? '#6fd3c4' : '#e7c766'
    // the pip on the rim toward it (off the crop), or on it (in view)
    const kpx = S / 240, inView = Math.abs(near.dx) * kpx < S / 2 - 20 * u && Math.abs(near.dz) * kpx < S / 2 - 20 * u
    if (!inView && zone === 'wilds') {
      const [x, y] = rimPoint(S, 22 * u, near.dx, near.dz), a = Math.atan2(near.dz, near.dx)
      ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(16,12,8,0.9)'; ctx.lineWidth = 2 * u
      ctx.beginPath(); ctx.moveTo(7 * u, 0); ctx.lineTo(-5 * u, -5.5 * u); ctx.lineTo(-5 * u, 5.5 * u); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }
    // the readout: bottom-left, a dot in the mark's colour + the distance
    const txt = fmtDistance(near.d), x0 = 16 * u, y0 = S - 26 * u
    ctx.font = `800 ${11 * u}px system-ui, sans-serif`; ctx.textAlign = 'left'
    const w = ctx.measureText(txt).width + 20 * u
    ctx.fillStyle = 'rgba(16,12,8,0.72)'; ctx.beginPath(); ctx.roundRect(x0 - 4 * u, y0 - 8 * u, w, 16 * u, 8 * u); ctx.fill()
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x0 + 4 * u, y0, 4 * u, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#fff4dc'; ctx.fillText(txt, x0 + 11 * u, y0 + 0.5 * u)
  }
  ctx.restore()
}
