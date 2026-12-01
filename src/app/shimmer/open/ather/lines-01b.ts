// LARK BATCH 2026-12-01b (athernyx CANON/game/shimmer-lines-batch-2026-12-01b.md, MAIN; UNSIGNED at wiring, Magii: build on MAIN).
// M352 s1b: the confirm a keeper sees on pressing E at a node whose nametag is RED (node-eff.ts: it takes more mana than the bar
// holds). lines-batch-01b.test.ts diffs every string against the canon file. Pure data.

/** the line; `{node}` = the node as the prompt names it ("the Starwillow") */
export const NODE_ASK_LINE = 'You will run out of mana before {node} is done. Your progress stays.'
export const nodeAskLine = (node: string) => NODE_ASK_LINE.replace('{node}', node)
/** go-ahead / back-out */
export const NODE_ASK_GO = 'Start anyway'
export const NODE_ASK_BACK = 'Not yet'
