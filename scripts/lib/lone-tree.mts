// A WILDS TREE A CHECK CAN WALK UP TO FROM THE EAST, from the GAME'S parse (roads, path clearing, cloud voids), not a bare one.
// M133 (11-24): channel-check + forestry-check stood 6 m east of first-wilds:266 on a bare parse; the cloud voids (v2, 31ff95f6)
// had opened a pit 3 m east of it, so the keeper fell and was set down elsewhere, and the aim read null. Here the walk east of
// the tree (out to `east` m) is solid, near level ground, no void, no trunk in the line.
import { readFileSync, existsSync } from 'fs'
import { parseWilds, walkableIn, type WildsMeta, type Tree } from '../../src/app/shimmer/open/ather/wilds'
import { clearing, roadField, withGlade, type Network } from '../../src/app/shimmer/open/ather/network'
import { makeVoids } from '../../src/app/shimmer/open/ather/wilds-voids'
import type { Zone } from '../../src/app/shimmer/open/ather/forestry'
import { WILDS_DIR } from './wilds-data.mts'   // M446: the live (v2) Wilds data root
const D = WILDS_DIR
const idx = JSON.parse(readFileSync(D + 'tiles.json', 'utf8')), net = withGlade(JSON.parse(readFileSync(D + 'network-s1.json', 'utf8')) as Network), V = makeVoids(idx, net)
const zm = new Map<string, Zone>(idx.tiles.find((t: { name: string }) => t.name === 'first-wilds').nodes.map((n: { i: number; j: number; zone: Zone }) => [`${n.i},${n.j}`, n.zone]))
const b = readFileSync(D + 'first-wilds.bin'), bio = readFileSync(D + 'first-wilds.biome')
export const W = parseWilds(JSON.parse(readFileSync(D + 'first-wilds.json', 'utf8')) as WildsMeta, new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), new Uint8Array(bio), (i, j) => zm.get(`${i},${j}`) ?? 'meadows', clearing(net), true, roadField(net), V)
// no trunk within 3 m of it, none within 15 m east and 3 m either side (so the crosshair from the east meets it first)
const alone = (t: Tree) => !W.trees.some(o => o !== t && (Math.hypot(o.x - t.x, o.z - t.z) < 3 || (o.x > t.x && o.x < t.x + 15 && Math.abs(o.z - t.z) < 3)))
const solid = (t: Tree, east: number) => { for (let d = -2; d <= east; d++) for (const s of [-2, 0, 2]) { if (V.weight(t.x + d, t.z + s) > 0) return false; const h = W.heightAt(t.x + d, t.z + s); if ((Math.abs(d) >= 4 && !walkableIn(W, t.x + d, t.z + s)) || Math.abs(h - W.heightAt(t.x, t.z)) > 0.3 + Math.abs(d) * 0.15) return false } return true }
export const loneTree = (kind: Tree['kind'], east = 24, skip: string[] = []): Tree => W.trees.find(t => t.kind === kind && !skip.includes(t.id) && Math.abs(t.x) < 400 && Math.abs(t.z) < 400 && alone(t) && solid(t, east))!
/** The same for a crystal: M185 s2 (a2a2ef31) turned every raw node into a mana seep (small/medium/large, spike-worked, 60/30/10), so the lone 'raw' is now a SMALL SEEP (dial 6, any spike). Level, no void, no trunk within 8 m. */
export const loneRaw = () => W.crystals.find(c => c.kind === 'seep_s' && Math.abs(c.x) < 450 && Math.abs(c.z) < 450 && !W.trees.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 8) && !W.crystals.some(o => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 8) && [0, 1, 2, 3, 4, 5, 6].every(d => V.weight(c.x + d, c.z) <= 0 && Math.abs(W.heightAt(c.x + d, c.z) - c.y) < 1))!
export { V }

// ── M446 s12: v2 first-wilds holds Goldwood only and no small seep 8 m clear of a trunk, so a check that wants a Shimmeroak, a
// Starwillow or a lone seep searches OUTWARD: the nearest tile (to the anchor) whose parse holds one, by the SAME rules as above
// (never a smaller clearance). Each tile is parsed with the args the game streams it with (wilds-world.ts › stream: zones, path
// clearing, road field, voids; relief per wildsRelief: OFF on v2). Coords come back in the WORLD frame (tile (tx,ty) centred at
// tx·1000, ty·1000) plus the tile's name and offset, so a waymark can name the tile and a tp the world point. The game's own parse
// still applies edits / keep-out this one does not: pair a pick with lib/game-node.mts › heldPick to aim at what the GAME holds.
import { wildsRelief } from '../../src/app/shimmer/open/ather/wilds-base'
import { WILDS_URL } from './wilds-data.mts'
import type { Crystal } from '../../src/app/shimmer/open/ather/wilds'
export type TilePick<T> = T & { tile: string; ox: number; oz: number; lx: number; lz: number; TW: ReturnType<typeof parseWilds> }
const tileCache = new Map<string, ReturnType<typeof parseWilds>>()
export function tileWilds(name: string) {
  const hit = tileCache.get(name); if (hit) return hit
  const t = idx.tiles.find((x: { name: string }) => x.name === name), zt = new Map<string, Zone>(t.nodes.map((n: { i: number; j: number; zone: Zone }) => [`${n.i},${n.j}`, n.zone]))
  const bb = readFileSync(D + name + '.bin'), bb2 = readFileSync(D + name + '.biome')
  const TW = parseWilds(JSON.parse(readFileSync(D + name + '.json', 'utf8')) as WildsMeta, new Int16Array(bb.buffer.slice(bb.byteOffset, bb.byteOffset + bb.byteLength)), new Uint8Array(bb2), (i, j) => zt.get(`${i},${j}`) ?? 'meadows', clearing(net), wildsRelief(WILDS_URL), roadField(net), V)
  tileCache.set(name, TW); return TW
}
const tilesByReach = () => [...idx.tiles].filter((t: { name: string }) => existsSync(D + t.name + '.bin')).sort((a: { tx: number; ty: number }, b: { tx: number; ty: number }) => Math.hypot(a.tx, a.ty) - Math.hypot(b.tx, b.ty)) as { name: string; tx: number; ty: number }[]
const world = <T extends { x: number; z: number }>(o: T, t: { name: string; tx: number; ty: number }, TW: ReturnType<typeof parseWilds>): TilePick<T> => ({ ...o, x: o.x + t.tx * 1000, z: o.z + t.ty * 1000, lx: o.x, lz: o.z, tile: t.name, ox: t.tx * 1000, oz: t.ty * 1000, TW })
/** loneTree's rule (alone: no trunk within 3 m, none 15 m east ±3 m; solid, level ground `east` m out), nearest tile first. `skip` = ids to pass over. */
export function loneTreeNear(kind: Tree['kind'], east = 24, skip: string[] = [], maxTiles = 12): TilePick<Tree> | null {
  for (const t of tilesByReach().slice(0, maxTiles)) {
    const TW = tileWilds(t.name), ox = t.tx * 1000, oz = t.ty * 1000
    const al = (tr: Tree) => !TW.trees.some(o => o !== tr && (Math.hypot(o.x - tr.x, o.z - tr.z) < 3 || (o.x > tr.x && o.x < tr.x + 15 && Math.abs(o.z - tr.z) < 3)))
    const so = (tr: Tree) => { for (let d = -2; d <= east; d++) for (const s of [-2, 0, 2]) { if (V.weight(tr.x + d + ox, tr.z + s + oz) > 0) return false; const h = TW.heightAt(tr.x + d, tr.z + s); if ((Math.abs(d) >= 4 && !walkableIn(TW, tr.x + d, tr.z + s)) || Math.abs(h - TW.heightAt(tr.x, tr.z)) > 0.3 + Math.abs(d) * 0.15) return false } return true }
    const hit = TW.trees.find(tr => tr.kind === kind && !skip.includes(tr.id) && Math.abs(tr.x) < 400 && Math.abs(tr.z) < 400 && al(tr) && so(tr))
    if (hit) return world(hit, t, TW)
  }
  return null
}
/** loneRaw's rule (a SMALL seep, no trunk and no other node within 8 m, level and void-free 6 m east), nearest tile first. */
export function loneSeepNear(maxTiles = 12): TilePick<Crystal> | null {
  for (const t of tilesByReach().slice(0, maxTiles)) {
    const TW = tileWilds(t.name), ox = t.tx * 1000, oz = t.ty * 1000
    const hit = TW.crystals.find(c => c.kind === 'seep_s' && Math.abs(c.x) < 450 && Math.abs(c.z) < 450 && !TW.trees.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 8) && !TW.crystals.some(o => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 8) && [0, 1, 2, 3, 4, 5, 6].every(d => V.weight(c.x + d + ox, c.z + oz) <= 0 && Math.abs(TW.heightAt(c.x + d, c.z) - c.y) < 1))
    if (hit) return world(hit, t, TW)
  }
  return null
}
/** the solid-ground half of loneTree's rule, for a node the GAME holds in a picked tile (world coords in): heldPick's `ground` */
export const solidEast = (pk: { TW: ReturnType<typeof parseWilds>; ox: number; oz: number }, east: number) => (n: { x: number; z: number }) => {
  const lx = n.x - pk.ox, lz = n.z - pk.oz, h0 = pk.TW.heightAt(lx, lz)
  for (let d = -2; d <= east; d++) for (const s of [-2, 0, 2]) { if (V.weight(n.x + d, n.z + s) > 0) return false; const h = pk.TW.heightAt(lx + d, lz + s); if ((Math.abs(d) >= 4 && !walkableIn(pk.TW, lx + d, lz + s)) || Math.abs(h - h0) > 0.3 + Math.abs(d) * 0.15) return false }
  return true
}
/** the level half of loneRaw's rule (no void, within 1 m of the node's height 6 m east) */
export const levelEast = (pk: { TW: ReturnType<typeof parseWilds>; ox: number; oz: number }) => (n: { x: number; z: number }) => {
  const lx = n.x - pk.ox, lz = n.z - pk.oz, h0 = pk.TW.heightAt(lx, lz)
  return [0, 1, 2, 3, 4, 5, 6].every(d => V.weight(n.x + d, n.z) <= 0 && Math.abs(pk.TW.heightAt(lx + d, lz) - h0) < 1)
}
