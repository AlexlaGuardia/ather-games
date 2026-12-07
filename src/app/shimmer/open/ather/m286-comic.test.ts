// M286 s5: COMIC GROUND (?ground2=comic|comicA|comicB). The flag parses only those three; ?gmarks clamps; the mark tables are
// sparse (most cells flat colour) and the shader reads the SAME tables; the wiring only takes effect behind the flag (default +
// ?ground2=1|A|B|C|calm untouched).
//   npx tsx src/app/shimmer/open/ather/m286-comic.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { COMIC_CELL_M, COMIC_DENS, comicDensity, GROUND_OFF, groundCalm, groundComic, grass2Url } from './ground2-weights'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }

// flag
ok(groundComic('comic') === 0 && groundComic('COMIC') === 0, 'comic = the mix, case-free')
ok(groundComic('comicA') === 1 && groundComic('comica') === 1, 'comicA = hatch ticks')
ok(groundComic('comicB') === 2 && groundComic('COMICB') === 2, 'comicB = tufts + dots')
// M445 (Alex 12-07): no param = the comic mix, the default for everyone; ?ground2=0|off|tiles = the old tile ground
for (const v of [null, undefined, '']) ok(groundComic(v as string) === 0, `default (no param ${JSON.stringify(v)}) = comic mix`)
for (const v of GROUND_OFF) ok(groundComic(v) === -1 && groundComic(v.toUpperCase()) === -1, `opt-out ?ground2=${v} = tile ground`)
for (const v of ['1', 'A', 'B', 'C', 'calm', 'comicC', 'comic1', '0']) ok(groundComic(v as string) === -1, `not comic: ${v}`)
for (const v of GROUND_OFF) ok(grass2Url(v) === null && !groundCalm(v), `opt-out ${v} loads no grass2 strip and is not calm`)
for (const v of ['comic', 'comicA', 'comicB']) ok(grass2Url(v) === null && !groundCalm(v), `${v} loads no grass2 strip and is not calm`)
// density
ok(comicDensity(null) === 1 && comicDensity('') === 1 && comicDensity('x') === 1, 'gmarks default 1')
ok(comicDensity('0.5') === 0.5 && comicDensity('2') === 2 && comicDensity('9') === 3 && comicDensity('-1') === 0, 'gmarks clamps 0..3')
// sparse: at density 1 every layer leaves >= 75% of cells flat; even at x3 at most ~60%
ok(COMIC_DENS.length === 6 && COMIC_CELL_M.length === 6, 'one entry per ground layer')
for (let k = 0; k < 6; k++) {
  ok(COMIC_DENS[k] > 0 && COMIC_DENS[k] <= 0.25, `layer ${k}: ${COMIC_DENS[k]} of cells marked (0 < d <= 0.25)`)
  ok(COMIC_CELL_M[k] >= 1 && COMIC_CELL_M[k] <= 2.5, `layer ${k}: cell ${COMIC_CELL_M[k]} m`)
  // marks per m2 at density 1 (the "very minimal" bound): <= 0.15
  ok(COMIC_DENS[k] / COMIC_CELL_M[k] ** 2 <= 0.15, `layer ${k}: ${(COMIC_DENS[k] / COMIC_CELL_M[k] ** 2).toFixed(3)} marks/m2 <= 0.15`)
}

// the wiring (source read)
const src = readFileSync(join(__dirname, 'ground-look.tsx'), 'utf8')
ok(/const comic = GROUND_COMIC && l === 'tiles'/.test(src), 'comic only on the tiles look behind GROUND_COMIC')
ok(/'-comic'/.test(src), 'comic compiles its own program (cache key)')
ok(/comic \? F_TILE\.replace\(G2_MIX, COMIC_MIX \+ '\\n' \+ G2_MIX \+ '\\n  }'\) : F_TILE\)/.test(src), 'comic swaps only the mix line; default path is F_TILE unchanged')
ok(/calm \? F_DECL \+ CALM_DECL : comic \? F_DECL \+ COMIC_DECL : F_DECL\)/.test(src), 'default decl is F_DECL unchanged')
ok(/KDENS\[6\] = float\[6\]\(' \+ COMIC_DENS/.test(src) && /KCELL\[6\] = float\[6\]\(' \+ COMIC_CELL_M/.test(src), 'the shader reads the same tables')
const body = src.slice(src.indexOf('const COMIC_MIX'), src.indexOf("].join('\\n')", src.indexOf('const COMIC_MIX')))
ok(body.length > 500 && !/`/.test(body), 'no backticks in the comic GLSL')
ok(!/textureGrad\(uTiles|texture\(uTiles/.test(body), 'flat fill: comic samples no tile pixels')
ok(/h1 < KDENS\[gpL\] \* uComicDens/.test(body), 'a mark only on a hashed share of cells')   // M367 s1: L -> gpL (the painted layer, = L where unpainted)
ok(/smoothstep\(0\.03, 0\.06, pxM\)/.test(body), 'marks fade out far off (no shimmer)')

console.log(`m286-comic.test: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
