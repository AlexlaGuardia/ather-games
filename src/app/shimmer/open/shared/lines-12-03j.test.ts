// npx tsx src/app/shimmer/open/shared/lines-12-03j.test.ts
// lark 12-03j SIGNED by Alex (athernyx 2900a91, all MAIN): the wired lines match the canon file word for word.
import { readFileSync } from 'node:fs'
import { MOVE_CARD } from './move-cards'
import { KEEPER_MOVES } from '../../play3d/keeper-moves'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03j.md', 'utf8')
// birth-kit.tsx pulls next/font through hearth.tsx, so its KIT_TEXT is read from the source (a block of `key: '...'` lines)
const kitSrc = readFileSync(new URL('../birth-kit.tsx', import.meta.url), 'utf8').split('export const KIT_TEXT = {')[1].split('}')[0]
const KIT_TEXT = Object.fromEntries([...kitSrc.matchAll(/(\w+): '([^']*)'/g)].map(m => [m[1], m[2]])) as Record<string, string>
const quoted = (s: string) => canon.includes(`'${s}'`)

for (const id of ['cordon', 'vein-puppet', 'cyclone-cage', 'monsoon-veil', 'living-fortress', 'grey-arena']) {
  const line = MOVE_CARD[id]
  ok(!!line && quoted(line), `card ${id}: '${line}' is not the signed MAIN line`)
}
for (const k of ['title', 'tactical', 'signature', 'ready'] as const) ok(quoted(KIT_TEXT[k]), `KIT_TEXT.${k}: '${KIT_TEXT[k]}' is not the signed MAIN line`)
ok(quoted(KEEPER_MOVES.find(m => m.id === 'grey-arena')!.effect), 'grey-arena registry effect is not the signed line')

console.log(`lines-12-03j: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
