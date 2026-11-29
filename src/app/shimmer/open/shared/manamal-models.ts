// BETA M274 s1: THE MANA'MAL MODELS (pure data + the clip pick; manamal-model.tsx draws them). One row per built species.
// Numbers from the rig's metrics (docs/looks/m274-drifthorn-2026-11-29/drifthorn-metrics.json): the glb is 1 unit tall at the
// antler tips; walk plays 1:1 at 0.5 m/s, run at 2.4 m/s at h 0.60 m.
// ★ PURE. Run: npx tsx src/app/shimmer/open/shared/manamal-models.test.ts
import type { CompanionId } from './companion'
import type { DevLegendaryId } from './dev-legendaries'
import { savedManamalH } from './manamal-sizes'

export type ManamalClip = 'idle' | 'walk' | 'run' | 'sit' | 'lie'
export const MANAMAL_CLIPS: readonly ManamalClip[] = ['idle', 'walk', 'run', 'sit', 'lie']
export type ManamalModelSpec = { url: string; icon: string; /** world height, m (the glb is 1 unit tall) */ h: number
  /** m/s at which the walk / run clip plays 1:1 */ walkV: number; runV: number; emissive: string; emissiveI: number }

/** false = OWNER PREVIEW (only the owner's companion draws the model; everyone else keeps the glow) */
export const MANAMAL_PUBLIC = false

/** a built Mana'mal: a companion, or a dev Legendary (dev-legendaries.ts: owner-only, in no roster) */
export type ManamalModelId = CompanionId | DevLegendaryId
export const MANAMAL_MODELS: Partial<Record<ManamalModelId, ManamalModelSpec>> = {
  // a young fawn, small: 0.60 m to the antler tips (about a third of a keeper), 0.42 m nose to tail
  drifthorn: { url: '/open/manamals/drifthorn-rigged.glb', icon: '/open/manamals/drifthorn-icon.png', h: 0.6, walkV: 0.5, runV: 2.4, emissive: '#ffb45a', emissiveI: 0.1 },
  // a young cub, chunky: 0.62 m to the tall mushroom (head top ~0.50 m), 0.51 m nose to tail; walk 1:1 at 0.42 m/s, run 1.9 (rootback-metrics.json)
  rootback: { url: '/open/manamals/rootback-rigged.glb', icon: '/open/manamals/rootback-icon.png', h: 0.62, walkV: 0.42, runV: 1.9, emissive: '#ffb45a', emissiveI: 0.1 },
  // M280: the STILLWYRM, Alex's dev Legendary (owner-only: dev-legendaries.ts; in no roster). Big enough to carry its keeper: 1.6 m to the
  // crest with the neck raised, a 3.5 m spine; walk = its glide (1:1 at ~1.0 m/s), run = its swim (~2.2) (stillwyrm-metrics.json)
  // the Rinning @15 swimmer that TOWS a keeper (canon: sleek slate-blue, webbed forepaws, rudder tail, teal flank spots): otter-shaped,
  // 0.40 m to the ear tops, 1.16 m nose to tail tip (a keeper is 1.74 m: a long, low, strong swimmer, its own size slot). walk 1:1 at
  // 0.5 m/s, run (a bound) 2.0. The glb carries a SIXTH clip `swim` (outside MANAMAL_CLIPS) for the M273 tow (wakepup-metrics.json)
  wakepup: { url: '/open/manamals/wakepup-rigged.glb', icon: '/open/manamals/wakepup-icon.png', h: 0.4, walkV: 0.5, runV: 2.0, emissive: '#b4f2da', emissiveI: 0.06 },
  // the Rinning @100 Mana'mal a keeper RIDES through water (canon: broad flat-backed glider, wide wing-like flippers, deep teal with pale
  // edges, a living raft): ~1.0 m to the dorsal fin tip, a flat deck at 0.68 m, 2.9 m nose to fluke, 2.6 m across the fore flippers (room
  // for a 1.74 m keeper astride, the fin behind as a backrest). walk = a flipper crawl 1:1 at 0.45 m/s, run = both fore flippers crutching,
  // 1.3. The glb carries a SIXTH clip `swim` (outside MANAMAL_CLIPS) for the M273 ride (deepsail-metrics.json)
  deepsail: { url: '/open/manamals/deepsail-rigged.glb', icon: '/open/manamals/deepsail-icon.png', h: 1.0, walkV: 0.45, runV: 1.3, emissive: '#cfeee0', emissiveI: 0.06 },
  // the Alchemy @15 Mana'mal that settles by the alchemy table (canon: tiny, mushroom-bodied): 0.30 m to the cap crown, a 0.28 m cap
  // over a face block, a stalk body on two round feet. walk = a waddle 1:1 at 0.35 m/s, run = little hops, 1.1. The glb carries a
  // SIXTH clip `dance` (outside MANAMAL_CLIPS, played by name) for the workroom idler on each potion craft (sporeling-metrics.json)
  sporeling: { url: '/open/manamals/sporeling-rigged.glb', icon: '/open/manamals/sporeling-icon.png', h: 0.3, walkV: 0.35, runV: 1.1, emissive: '#ffd08a', emissiveI: 0.06 },
  // the Alchemy @100 Mana'mal that ROAMS round the alchemy table (canon: a scavenger hound; locked art: lean, long-legged, cream with tan
  // patches, tall pink-lined ears, a thin tail hanging low, a crust of puffballs and blue-grey caps down its back): 0.72 m to the ear
  // tips, ~0.5 m at the withers. walk 1:1 at 0.9 m/s (the workroom idler's stroll), run (a gallop) 3.0. The glb carries a SIXTH clip
  // `dance` (outside MANAMAL_CLIPS, played by name: a play-bow, a bounce, a hopping spin) for each potion craft (sporehound-metrics.json)
  sporehound: { url: '/open/manamals/sporehound-rigged.glb', icon: '/open/manamals/sporehound-icon.png', h: 0.72, walkV: 0.9, runV: 3.0, emissive: '#ffd08a', emissiveI: 0.06 },
  // the Farming @15 Mana'mal that settles in the Farm room's back corner (canon: a small rabbit, ears twitch toward mana, faint
  // iridescent fur; locked art: upright, fluffy cream, white front, long lop ears with a rainbow sheen, short tufted ears up top):
  // 0.42 m to the ear tips. walk = little hops 1:1 at 0.6 m/s (the Farm idler's), run = long bounds, 2.2 (dustwhisker-metrics.json)
  dustwhisker: { url: '/open/manamals/dustwhisker-rigged.glb', icon: '/open/manamals/dustwhisker-icon.png', h: 0.42, walkV: 0.6, runV: 2.2, emissive: '#ffe2b0', emissiveI: 0.06 },
  // the Farming @100 Mana'mal that settles in the Farm room's back-right corner (canon: a boar, tusks aglow with earthy amber; locked
  // art: chunky upright boar, grey-brown, cream belly, pink snout, shaggy grass-green mane, big curved amber tusks): 0.72 m to the mane
  // top. walk = a heavy waddle 1:1 at 0.5 m/s (the Farm idler's), run = a leaning trot, 1.8 (tuskroot-metrics.json)
  tuskroot: { url: '/open/manamals/tuskroot-rigged.glb', icon: '/open/manamals/tuskroot-icon.png', h: 0.72, walkV: 0.5, runV: 1.8, emissive: '#ffcf80', emissiveI: 0.06 },
  // the Prospecting @100 Mana'mal (Gemsense; now and then a gem) (canon: a small mole whose fur radiates warmth; locked art: round, hunched,
  // spiky charcoal fur flecked with glowing ember spots, tan chin and chest, pointed pink nose, big black eyes, pink claws, long thin tail):
  // 0.34 m to the ear tips. walk = a scurrying 4-beat waddle 1:1 at 0.4 m/s, run = a bounding scamper, 1.4 (embermole-metrics.json)
  embermole: { url: '/open/manamals/embermole-rigged.glb', icon: '/open/manamals/embermole-icon.png', h: 0.34, walkV: 0.4, runV: 1.4, emissive: '#ff9a50', emissiveI: 0.05 },
  // the Prospecting @15 Mana'mal, a SWARM (canon: a firefly, tiny, swarm, bioluminescent, its light patterned like language; locked art: round
  // teal beetle-mites, big black eyes, pale wings, gold-flecked abdomens): SEVEN mites in one glb, each a rigid mite on its own bone (+2
  // wing bones), so the swarm is still 2 draw calls and plays MANAMAL_CLIPS: idle = a loose hovering cloud, walk = drawn in tighter,
  // run = streamed into a ribbon, sit = settled in a ring on the ground wings folded, lie = a tight resting clump. 0.54 m to the cloud's
  // top; walk / run only pace the wing beat (glowmite-metrics.json). The gold specks ride the unlit eyes part: they glow
  glowmite: { url: '/open/manamals/glowmite-rigged.glb', icon: '/open/manamals/glowmite-icon.png', h: 0.54, walkV: 0.8, runV: 2.4, emissive: '#7fe8d8', emissiveI: 0.08 },
  stillwyrm: { url: '/open/manamals/stillwyrm-rigged.glb', icon: '/open/manamals/stillwyrm-icon.png', h: 1.6, walkV: 1.0, runV: 2.2, emissive: '#bfe8e0', emissiveI: 0.08 },
}
/** M277 s2: the spec the GAME draws: the table's, at Alex's saved height when he saved one (manamal-sizes.json); the gallery reads the raw table */
export const manamalModel = (id: ManamalModelId): ManamalModelSpec | null => { const m = MANAMAL_MODELS[id]; if (!m) return null; const h = savedManamalH(id); return h == null ? m : { ...m, h } }

/** what the companion plays: lying down when the skit naps it, still = idle, a walk under 1.4 m/s, else the run */
export function manamalClip(speed: number, nap: number): ManamalClip {
  if (nap > 0.5) return 'lie'
  if (speed < 0.15) return 'idle'
  return speed < 1.4 ? 'walk' : 'run'
}
