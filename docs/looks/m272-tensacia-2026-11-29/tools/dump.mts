// M272 tensacia look sheet: dump the model (full + pruned) and the goldwood beside it (scale check). Tensacia: placed by hand only, one model.
import { writeFileSync } from 'fs'
import { nodeTreeBuild } from '/root/ather-games/src/app/shimmer/open/ather/node-trees.ts'
const arr = (k: string, a: string) => Array.from(nodeTreeBuild(k).getAttribute(a).array)
writeFileSync(process.argv[2], JSON.stringify({ P: arr('tensacia', 'position'), C: arr('tensacia', 'aCut'), K: arr('tensacia', 'color'), GP: arr('goldwood', 'position'), GK: arr('goldwood', 'color') }))
console.log('model tris', arr('tensacia', 'position').length / 9)
