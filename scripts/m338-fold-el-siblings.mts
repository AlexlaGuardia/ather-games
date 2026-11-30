// M338 one-shot (idempotent): fold every `<id>-el` sibling row of sounds.json into its parent as takes (see open/shared/takes.ts).
//   npx tsx scripts/m338-fold-el-siblings.mts
import fs from 'node:fs'
import { foldSiblings } from '../src/app/shimmer/open/shared/takes'
const P = 'src/app/shimmer/open/shared/sounds.json'
const text = fs.readFileSync(P, 'utf8')
const { rows, folded } = foldSiblings(JSON.parse(text))
fs.writeFileSync(P, JSON.stringify(rows, null, 1) + '\n')
console.log(`folded ${folded.length}: ${folded.join(', ') || 'none'}`)
