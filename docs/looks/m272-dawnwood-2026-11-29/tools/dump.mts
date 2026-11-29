// M272 dawnwood look sheet: dump the model (full + pruned) and the goldwood beside it (scale check). Dawnwood has no far LOD (few per tile).
import { writeFileSync } from 'fs'
import { nodeTreeBuild } from '/root/ather-games/src/app/shimmer/open/ather/node-trees.ts'
const arr = (k: string, a: string) => Array.from(nodeTreeBuild(k).getAttribute(a).array)
writeFileSync(process.argv[2], JSON.stringify({ P: arr('dawnwood', 'position'), C: arr('dawnwood', 'aCut'), K: arr('dawnwood', 'color'), GP: arr('goldwood', 'position'), GK: arr('goldwood', 'color') }))
console.log('model tris', arr('dawnwood', 'position').length / 9)
