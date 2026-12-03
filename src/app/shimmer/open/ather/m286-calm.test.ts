// M286 s4a: CALM GROUND (?ground2=calm). The flag parses only 'calm'; the noise texture is small, wraps, and is LOW frequency
// (its steepest texel step is bounded from above by the lattice maths and from below so it is not flat); the shader wiring
// only takes effect behind the flag (default + ?ground2=1|A|B|C untouched).
//   npx tsx src/app/shimmer/open/ather/m286-calm.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { calmNoise, CALM_CELLS, CALM_RES, groundCalm, grass2Url } from './ground2-weights'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }

// flag
ok(groundCalm('calm') && groundCalm('CALM') && groundCalm('Calm'), 'calm parses, case-free')
for (const v of [null, undefined, '', '1', 'A', 'B', 'C', 'calm2', '0']) ok(!groundCalm(v as string), `not calm: ${v}`)
ok(grass2Url('calm') === null, 'calm loads no grass2 strip')

// the texture
const n = calmNoise()
ok(n.length === CALM_RES * CALM_RES * 4, 'res x res RGBA')
ok(n.length <= 16384, `<= 16 KB (${n.length} B), vs the s3 strips' 16 MB on the GPU`)
ok(calmNoise().every((v, i) => v === n[i]), 'deterministic')
const R = CALM_RES, at = (i: number, j: number, k: number) => n[(((j + R) % R) * R + ((i + R) % R)) * 4 + k]
for (let k = 0; k < 4; k++) {
  let step = 0, seam = 0, sum = 0, sq = 0
  for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) {
    const v = at(i, j, k); sum += v; sq += v * v
    const s = Math.max(Math.abs(v - at(i + 1, j, k)), Math.abs(v - at(i, j + 1, k)))
    if (i === R - 1 || j === R - 1) seam = Math.max(seam, s); else step = Math.max(step, s)
  }
  const mean = sum / (R * R), sd = Math.sqrt(sq / (R * R) - mean * mean), c = CALM_CELLS[k]
  // smoothstepped value noise: slope <= 1.5 per cell; one octave at c cells (0.8) + one at 2c (0.2), over R texels, x255
  const bound = Math.ceil((0.8 * 1.5 * c + 0.2 * 1.5 * 2 * c) / R * 255) + 1
  ok(step <= bound, `ch${k}: steepest step ${step} <= ${bound} (low frequency, ${c} cells)`)
  ok(step >= bound / 6, `ch${k}: steepest step ${step} >= ${(bound / 6).toFixed(1)} (not flat)`)
  ok(seam <= bound, `ch${k}: wraps, seam step ${seam} <= ${bound}`)
  ok(sd > 12 && mean > 80 && mean < 175, `ch${k}: spread sd ${sd.toFixed(1)} mean ${mean.toFixed(0)}`)
}

// the wiring (source read): calm only behind the flag, its own program, grass takes no tile detail
const src = readFileSync(join(__dirname, 'ground-look.tsx'), 'utf8')
ok(/const calm = GROUND_CALM && l === 'tiles'/.test(src), 'calm only on the tiles look behind GROUND_CALM')
ok(/'-calm'/.test(src), 'calm compiles its own program (cache key)')
ok(/calm \? F_TILE\.replace\(G2_MIX, CALM_MIX \+ '\\n' \+ G2_MIX \+ '\\n  }'\) : (comic \? F_TILE\.replace\(G2_MIX, COMIC_MIX \+ '\\n' \+ G2_MIX \+ '\\n  }'\) : )?F_TILE/.test(src), 'calm swaps only the mix line; default path is F_TILE unchanged')
ok(/if \(L >= 2 && L <= 4\)/.test(src), 'only path / stone / sand keep (blurred) tile detail')
ok(!/`/.test(src.slice(src.indexOf('const CALM_MIX'), src.indexOf("].join('\\n')", src.indexOf('const CALM_MIX')))), 'no backticks in the calm GLSL')

console.log(`m286-calm.test: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
