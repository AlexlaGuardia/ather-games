// M396 s4: the fold map + minimap draw the network's paths (tile-picture.ts): the hand-over bumps the maps' recompose key
import { setMapPaths, getMapPaths, mapSettlementsRev, mapPathPx } from './tile-picture'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const r0 = mapSettlementsRev(), paths = [{ pts: [[0, 0], [100, 0]] as [number, number][] }]
setMapPaths(paths)
ok(getMapPaths() === paths, 'the paths handed over are the ones the maps draw')
ok(mapSettlementsRev() === r0 + 1, `a new network bumps the maps' recompose key (${r0} -> ${mapSettlementsRev()})`)
setMapPaths(paths)
ok(mapSettlementsRev() === r0 + 1, 'the same network again: no recompose')
ok(mapPathPx(1.6, 500 / 1000) === 1.6 && mapPathPx(1.6, 4) === 12.8, 'a path is at least 1.6 px wide, else its width in metres')
console.log(`tile-picture: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log(`  FAIL ${f}`)
if (fails.length) process.exit(1)
