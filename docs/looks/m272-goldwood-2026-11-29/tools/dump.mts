import { writeFileSync } from 'fs'
import { nodeTreeBuild } from '/root/ather-games/src/app/shimmer/open/ather/node-trees.ts'
const g = nodeTreeBuild('goldwood')
const P = Array.from(g.getAttribute('position').array), C = Array.from(g.getAttribute('aCut').array), K = Array.from(g.getAttribute('color').array)
writeFileSync(process.argv[2], JSON.stringify({ P, C, K }))
g.computeBoundingBox(); console.log('tris', P.length / 9, 'bbox', g.boundingBox)
