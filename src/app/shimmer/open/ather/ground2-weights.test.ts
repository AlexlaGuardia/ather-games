// ground2-weights.ts: the grass mix's default weight map (M286 s2): sums to 255, every variant shows, clumps lead, stones
// rare, deterministic, and it WRAPS (the shader repeats it over any zone, so an edge mismatch would be a straight seam).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultGrass2Weights, dominantShare, grass2Tint, grass2Url, periodicNoise, WMAP_RES } from './ground2-weights'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }

const w = defaultGrass2Weights()
ok(w.length === WMAP_RES * WMAP_RES * 4, 'map is res x res RGBA')
let badSum = 0
for (let t = 0; t < w.length; t += 4) if (Math.abs(w[t] + w[t + 1] + w[t + 2] + w[t + 3] - 255) > 0) badSum++
ok(badSum === 0, `every texel sums to 255 (${badSum} off)`)
const d = dominantShare(w); console.log("  shares", d.map(x => x.toFixed(2)).join(" "))
ok(d.every(x => x > 0.01), `all four variants lead somewhere ${d.map(x => x.toFixed(2))}`)
ok(d[0] === Math.max(...d), 'clumps (Alex pick B) lead the mix')
ok(d[0] < 0.8, `clumps not everywhere (${d[0].toFixed(2)}): the mix must show`)
ok(d[3] < 0.12, `stones rare (${d[3].toFixed(2)})`)
ok(defaultGrass2Weights().every((v, i) => v === w[i]), 'deterministic')
// wraps: the noise at u=1 equals u=0, and the map's last column steps into its first as gently as any inner step
let edge = 0, inner = 0
for (let v = 0; v < 1; v += 0.01) edge = Math.max(edge, Math.abs(periodicNoise(0, v, 8, 3) - periodicNoise(1, v, 8, 3)))
ok(edge < 1e-9, `noise wraps (${edge})`)
const R = WMAP_RES, at = (i: number, j: number, k: number) => w[((j % R) * R + (i % R)) * 4 + k]
let seam = 0
for (let j = 0; j < R; j++) for (let k = 0; k < 4; k++) {
  seam = Math.max(seam, Math.abs(at(R - 1, j, k) - at(0, j, k)), Math.abs(at(j, R - 1, k) - at(j, 0, k)))
  for (let i = 0; i < R - 1; i++) inner = Math.max(inner, Math.abs(at(i, j, k) - at(i + 1, j, k)))
}
ok(seam <= inner, `wrap step ${seam} <= largest inner step ${inner}`)
ok(inner < 80, `transitions soft: largest 1 m step ${inner}/255`)

// the shader hook: ground2's body is spliced in after a line of F_TILE found by exact text; if F_TILE's sample line
// changes and G2_AT does not, the splice silently does nothing (the flag would show today's grass)
{
  const src = readFileSync(join(__dirname, 'ground-look.tsx'), 'utf8')
  const at = /const G2_AT = '([^']+)'/.exec(src)?.[1]
  ok(!!at && src.split(at).length - 1 === 2, 'G2_AT is one F_TILE line, verbatim')
  ok(/GROUND2 && l === 'tiles' \? '-g2'/.test(src), 'flag on compiles its own program (cache key)')
  const mix = /const G2_MIX = '([^']+)'/.exec(src)?.[1]
  ok(!!mix && src.split(mix).length - 1 === 2, 'G2_MIX is one F_TILE line, verbatim (else the grass2 tint swap does nothing)')
  ok(/g2Tint = uG2Tint/.test(src) && /uG2Tint: \{ value: GRASS2_TINT \}/.test(src), 'grass2 texels take uG2Tint')
}
// M286 s3: the flag value picks the strip; the default (no param / anything else) stays OFF, '1' stays s2's strip
{
  ok(grass2Url(null) === null && grass2Url('') === null && grass2Url('0') === null && grass2Url('D') === null, 'no / unknown flag = off')
  ok(grass2Url('1') === '/open/ground2/grass2.webp', "'1' = the s2 strip")
  ok(grass2Url('A') === '/open/ground2/grass2-a.webp' && grass2Url('b') === '/open/ground2/grass2-b.webp' && grass2Url('C') === '/open/ground2/grass2-c.webp', 'A/B/C = their concept strips')
  ok(grass2Tint('1') === 0.7 && grass2Tint(null) === 0.7, 's2 keeps the 0.7 vertex tint (s3b changes A/B/C only)')
  ok(grass2Tint('A') < 0.5 && grass2Tint('b') < 0.5 && grass2Tint('C') < 0.5, 'A/B/C take less tint (bold contrast survives)')
  const pub = join(__dirname, '../../../../../public')
  for (const f of ['grass2', 'grass2-a', 'grass2-b', 'grass2-c']) {
    let sz = 0; try { sz = readFileSync(join(pub, `open/ground2/${f}.webp`)).length } catch { /* missing */ }
    ok(sz > 50_000 && sz <= 280_000, `${f}.webp shipped within s2's budget (${sz} B)`)
  }
}
console.log(`ground2-weights: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
