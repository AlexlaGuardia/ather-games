// BETA M303 s2: npx tsx src/app/shimmer/open/shared/folk-figure.test.ts
// The folk are on the NPC builder: 3 skinned draws (not ~2 a part), the one NPC ink line (the bench's Outline dial), the old
// crown + eye line held, one body for every folk (variety = colour + garb), a warm palette (never grey), and Greg still shorter.
import * as THREE from 'three'
import { readFileSync } from 'fs'
import { folkFigure, FOLK_TORSO } from './folk-figure'
import { folkLook, FOLK_HEIGHT, FOLK_EYE_Y, folkInk, figureMats, type FolkLook } from './folk-model'
import { figureMats as friendMats } from './friend-model'
import { figureSkinned, FIGURE_SKINNED_CALLS } from './figure-skin'
import { gregFigure } from './greg-figure'
import { NPC_INK, npcInkT, DEFAULT_MOGLIN_DIALS } from './moglin-dials'
let n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { console.error('✗ ' + m); process.exitCode = 1 } }
const IDS = Array.from({ length: 40 }, (_, k) => [`keeper:p${k}`, `clerk${k}`, `smith:${k * 7}`]).flat()
const looks = IDS.map(folkLook)
// draws: three skinned meshes (toon / ink / flat) for any folk
const f = folkFigure(looks[0]), g = figureSkinned(f)
ok(FIGURE_SKINNED_CALLS === 3 && !!g.toon && !!g.ink && !!g.flat, 'three skinned draws a folk')
ok(folkFigure(looks[0]) === f, 'built once a look')
const tris = (x: THREE.BufferGeometry) => x.index!.count / 3
ok(tris(g.toon) >= 6000 && tris(g.toon) <= 15000, `toon ${tris(g.toon)} triangles: inside the ~10-15k a figure budget`)
for (const x of [g.toon, g.ink, g.flat]) ok([...x.attributes.position.array].every(Number.isFinite), 'finite')
// one body: every folk's torso + legs are the same shape whatever the look (variety is colour + garb)
const bare = (L: FolkLook) => ({ ...L, apron: null, vest: undefined, hat: 'none' as const, beard: false })
const span = (x: THREE.BufferGeometry) => { x.computeBoundingBox(); const b = x.boundingBox!; return [b.min.x, b.min.y, b.max.x, b.max.y].map(v => v.toFixed(4)).join() }
ok(new Set(looks.map(L => span(folkFigure(bare(L)).joints.legL.toon))).size === 1, 'one leg for every folk')
ok(new Set(looks.map(L => tris(folkFigure(bare(L)).joints.body.toon))).size === 1, 'one torso for every folk')
ok(new Set(looks.map(L => tris(folkFigure(L).joints.body.toon))).size > 1, 'garb varies (apron / vest)')
// proportions: the old rig's crown + eye line, so talk cameras and tags hold; Greg still the short one
ok(Math.abs(f.crown - FOLK_HEIGHT) < 0.05, `crown ${f.crown.toFixed(3)} by FOLK_HEIGHT ${FOLK_HEIGHT.toFixed(3)}`)
ok(Math.abs(1.47 + f.eyesAt[1] - FOLK_EYE_Y) < 0.02, 'the eye line where the talk camera looks')
ok(gregFigure().crown < f.crown * 0.92, 'Greg shorter than the folk')
ok(Math.max(...FOLK_TORSO.map(([r]) => r)) < 0.25, 'the folk torso is not Greg\'s round belly')
// ink: the one NPC colour, and the one line = 7.5 mm x the bench's Outline dial (measured: the hull stands that far proud)
ok(NPC_INK === '#1c1712' && folkInk().color.getHexString() === '1c1712' && folkInk().side === THREE.BackSide, 'the one NPC ink')
ok(Math.abs(npcInkT(DEFAULT_MOGLIN_DIALS) - 0.0075) < 1e-9 && Math.abs(npcInkT({ ...DEFAULT_MOGLIN_DIALS, ink: 2 }) - 0.015) < 1e-9, 'Outline dial x 7.5 mm')
const neck = f.joints.body; neck.toon.computeBoundingBox(); neck.ink.computeBoundingBox()
const proud = neck.ink.boundingBox!.max.x - neck.toon.boundingBox!.max.x
ok(Math.abs(proud - npcInkT()) < 0.002, `the hull stands ${(proud * 1000).toFixed(1)} mm proud`)
ok(figureMats() === friendMats(), 'one set of figure materials for every NPC')
ok(figureMats().toon instanceof THREE.MeshToonMaterial && figureMats().toon.vertexColors && figureMats().flat instanceof THREE.MeshBasicMaterial, 'toon on vertex colours + an unlit face pass')
// palette: warm earth, never grey (every colour a look draws has some warmth: red over blue, or clearly saturated)
const grey = (hex: string) => {   // sRGB HSL straight from the hex (no colour management in the way)
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2
  const sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); return sat < 0.12 || b > r + 0.02 }
const bad = new Set<string>()
for (const L of looks) for (const k of ['skin', 'hair', 'shirt', 'trouser', 'boot', 'apron', 'hatColor'] as const) { const v = L[k]; if (typeof v === 'string' && grey(v)) bad.add(`${k} ${v}`) }
ok(bad.size === 0, `warm, never grey: ${[...bad].join(', ')}`)
// the renderer: no per-part meshes left, the skinned figure drawn
const src = readFileSync(new URL('./folk-model.tsx', import.meta.url), 'utf8')
ok(!/function Part\(/.test(src) && /folkFigure\(look\)/.test(src) && /jointSkinned\(geo\.ink, folkInk\(\)/.test(src), 'FolkModel draws the skinned figure')
console.log(`${n} asserts${process.exitCode ? ' (FAILED)' : ''}`)
