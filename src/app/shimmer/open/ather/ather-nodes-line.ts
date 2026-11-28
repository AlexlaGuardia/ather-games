// ── THE ATHER-NODES JOURNAL LINE (SIGNED by Alex 2026-11-28: athernyx CANON/game/shimmer-lines-batch-2026-11-28a.md § 2, MAIN, word
// for word; ather-nodes-line.test.ts reads the file). Replaces the dev text "Grey has welled up at a node...". {biome} = the lowercase
// biome word (wilds.ts BIOME_NAME), {n} = the count of Hollow-ground spots; 1 reads "stretch", otherwise "stretches".
// Held off the journal while the tutorial's script runs (shared/tut-guide.ts); it posts from beat 24 on. ★ PURE.
export const atherNodesTitle = (biome: string) => `Clear the Hollow ground in the ${biome}`
export const atherNodesNote = (biome: string, n: number) =>
  `Hollow ground is spreading in the ${biome}. The big one holds it, and the ground comes clear when it falls. ${n} ${n === 1 ? 'stretch' : 'stretches'} of Hollow ground in the Wilds.`
