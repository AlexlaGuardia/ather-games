// M44: waterMask went allocation-free (it runs inside the WaterPlane's mount commit, 63k cells a tile). Same output as the
// original per-cell-array form on random tiles with pits, including cells only partly lowered and NaN heights.
import { waterMask } from './wilds-scene'
import type { Wilds } from './wilds'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++ }
function ref(W: Wilds): Uint8Array | null {   // the pre-12-01 form, kept verbatim as the oracle
  const dr = W.voidDrop; if (!dr) return null
  const { nx, nz, waterY } = W.meta, cx = nx - 1, cz = nz - 1, m = new Uint8Array(cx * cz * 4).fill(255)
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const k = j * nx + i, ks = [k, k + 1, k + nx, k + nx + 1]
    if (ks.some(q => dr[q] > 0) && ks.every(q => W.h[q] + dr[q] > waterY)) { const o = ((cz - 1 - j) * cx + i) * 4; m[o] = m[o + 1] = m[o + 2] = m[o + 3] = 0 }
  }
  return m
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (let t = 0; t < 6; t++) {
  const nx = 20 + t * 7, nz = 15 + t * 5, h = new Float32Array(nx * nz), dr = new Float32Array(nx * nz)
  for (let k = 0; k < h.length; k++) { h[k] = rnd() * 8 - 4; dr[k] = rnd() < 0.3 ? rnd() * 6 : 0; if (rnd() < 0.02) h[k] = NaN }
  const W = { h, voidDrop: dr, meta: { nx, nz, waterY: -0.5 } } as unknown as Wilds
  const a = waterMask(W)!, b = ref(W)!
  const zeros = b.reduce((s, v) => s + (v === 0 ? 1 : 0), 0)
  ok(a.length === b.length && a.every((v, i) => v === b[i]) && zeros > 0, `tile ${t} (${nx}x${nz}): same mask as the oracle (${zeros / 4} masked cells)`)
}
ok(waterMask({ h: new Float32Array(4), meta: { nx: 2, nz: 2, waterY: 0 } } as unknown as Wilds) === null, 'no pit = null')
console.log(fails ? `FAIL ${fails}` : 'all ok'); process.exit(fails ? 1 : 0)
