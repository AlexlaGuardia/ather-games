// M446 s6: aim at a Wilds node the GAME holds, not the offline v2 parse's. The offline parse (parseWilds over public/open/ather2)
// still gets a check INTO the right tile, but the game's own parse applies roads / keep-out / node zones the offline one does not, so
// on prod an offline node id is often not there at all (m353 1430b42d, m159 2c26c8b0, m186 c8e958bf: the crosshair read null).
// Call after the keeper is in the Wilds near (ox, oz) (world metres): it reads window.__wildsNodes around that point, stands 4-5 m
// off each of the nearest `max` nodes of `kind`, aims (lib/aim.mts) and returns the node the crosshair is on, or null.
//   import { aimGameNode } from './lib/game-node.mts'   ...   const hit = await aimGameNode(p, ox, oz, 'water')
import { aimAt } from './aim.mts'

export type GameNode = { id: string; x: number; z: number; kind: string }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

export async function gameNodesNear(p: any, ox: number, oz: number, r = 400, tries = 30): Promise<GameNode[]> {
  for (let i = 0; i < tries; i++) {
    const near = await p.evaluate((x: number, z: number, rr: number) => (window as any).__wildsNodes?.(x, z, rr) ?? null, ox, oz, r) as { crystals: GameNode[] } | null
    if (near?.crystals.length) return near.crystals
    await sleep(1000)
  }
  return []
}

// opts.only = aim at that one node id (a node worked before, re-found after a reload).
export async function aimGameNode(p: any, ox: number, oz: number, kind: string, opts: { max?: number; r?: number; ty?: number; skip?: Set<string>; only?: string; log?: boolean } = {}): Promise<GameNode | null> {
  const all = await gameNodesNear(p, ox, oz, opts.r ?? 400)
  const cands = all.filter(o => o.kind === kind && !opts.skip?.has(o.id) && (!opts.only || o.id === opts.only)).sort((a, b) => Math.hypot(a.x - ox, a.z - oz) - Math.hypot(b.x - ox, b.z - oz)).slice(0, opts.max ?? 4)
  if (opts.log !== false) console.log(`   the game holds ${cands.length} '${kind}' node(s) near (${ox.toFixed(0)}, ${oz.toFixed(0)})${cands.length ? ` (${cands.map(o => o.id).join(', ')})` : ''}`)
  for (const o of cands) for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4], [5, 5], [-5, -5]]) {
    await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), o.x + dx, o.z + dz); await sleep(1500)
    for (let i = 0; i < 4; i++) {
      await aimAt(p, o.x, o.z, opts.ty ?? 0.5)
      const hit = await p.evaluate(() => (window as any).__ather.crystal()) as { id: string } | null
      if (hit?.id === o.id) return o
      await sleep(500)
    }
  }
  return null
}

// M446 s12: the node the GAME holds for an offline pick (lib/lone-tree.mts › loneTreeNear / loneSeepNear). Call with the keeper in
// the pick's tile. The same id when the game holds it; else the nearest node of that kind within `r` m that passes the SAME rule on
// the game's own lists (`rule`: alone for a tree, clear for a seep; never a smaller clearance) and the caller's `ground` test (the
// offline parse's level ground). Returns null when the game holds none: the check says so and fails loud.
export type Held = GameNode & { swapped: boolean }
export async function gameListsNear(p: any, ox: number, oz: number, r = 120, tries = 30): Promise<{ trees: GameNode[]; crystals: GameNode[] }> {
  for (let i = 0; i < tries; i++) {
    const near = await p.evaluate((x: number, z: number, rr: number) => (window as any).__wildsNodes?.(x, z, rr) ?? null, ox, oz, r) as { trees: GameNode[]; crystals: GameNode[] } | null
    if (near && near.trees.length + near.crystals.length) return near
    await sleep(1000)
  }
  return { trees: [], crystals: [] }
}
/** alone (lone-tree.mts › alone): no trunk within 3 m, none within 15 m east and 3 m either side */
export const treeAlone = (t: GameNode, trees: GameNode[]) => !trees.some(o => o.id !== t.id && (Math.hypot(o.x - t.x, o.z - t.z) < 3 || (o.x > t.x && o.x < t.x + 15 && Math.abs(o.z - t.z) < 3)))
/** clear (lone-tree.mts › loneRaw): no trunk and no other node within `m` m */
export const seepClear = (c: GameNode, l: { trees: GameNode[]; crystals: GameNode[] }, m = 8) => !l.trees.some(o => Math.hypot(o.x - c.x, o.z - c.z) < m) && !l.crystals.some(o => o.id !== c.id && Math.hypot(o.x - c.x, o.z - c.z) < m)
export async function heldPick(p: any, pick: { id: string; x: number; z: number; kind: string }, node: 'tree' | 'crystal', ground: (n: GameNode) => boolean = () => true, r = 150): Promise<Held | null> {
  const l = await gameListsNear(p, pick.x, pick.z, r + 20)
  const list = node === 'tree' ? l.trees : l.crystals
  const ruleOk = (n: GameNode) => (node === 'tree' ? treeAlone(n, l.trees) : seepClear(n, l)) && ground(n)
  const same = list.find(n => n.id === pick.id)
  if (same && ruleOk(same)) return { ...same, swapped: false }
  const alt = list.filter(n => n.kind === pick.kind && Math.hypot(n.x - pick.x, n.z - pick.z) <= r && ruleOk(n)).sort((a, b) => Math.hypot(a.x - pick.x, a.z - pick.z) - Math.hypot(b.x - pick.x, b.z - pick.z))[0]
  console.log(`   heldPick ${pick.kind} ${pick.id}: the game ${same ? 'holds it but not alone/clear' : 'does not hold it'}${alt ? `; nearest it holds that passes: ${alt.id}` : '; none it holds passes'} (${list.length} ${node}s listed)`)
  return alt ? { ...alt, swapped: true } : null
}
