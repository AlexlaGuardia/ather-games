// M272 gems look sheet: dump the four gem models (full + depleted: position / aCut / colour / aGlow)
import { writeFileSync } from 'fs'
import { nodeGemBuild, GEM_KINDS } from '/root/ather-games/src/app/shimmer/open/ather/node-gems.ts'
const out: Record<string, unknown> = {}
for (const k of GEM_KINDS) { const g = nodeGemBuild(k); out[k] = { P: Array.from(g.getAttribute('position').array), C: Array.from(g.getAttribute('aCut').array), K: Array.from(g.getAttribute('color').array), L: Array.from(g.getAttribute('aGlow').array) }; console.log(k, 'tris', g.getAttribute('position').count / 3) }
writeFileSync(process.argv[2], JSON.stringify(out))
