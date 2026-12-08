// BETA M509 s2: the lens pre-warm's queue key. s1 queued one object per MATERIAL (~460 in the Wilds) and the queue had not drained
// (148 left) when the first ADS came ~6 game s after the draw. What the driver builds on the first draw into the lens target is a
// PIPELINE: shader program x vertex layout x blend / depth / cull state x target format. Objects that share all of that share the
// pipeline, so one representative per key warms the rest (three shares a program across materials with one cache key).
import type * as THREE from 'three'

type Props = { get: (m: object) => { currentProgram?: { cacheKey?: string } } | undefined }

/** the program a material last drew with on screen (three's cache key), or null when it has not drawn yet */
const progKey = (m: THREE.Material, props: Props | null): string | null => props?.get(m)?.currentProgram?.cacheKey ?? null

/** the vertex layout: attribute names + item size + type + normalized (sorted), indexed or not; the pipeline's input layout */
export const layoutKey = (g: THREE.BufferGeometry | undefined): string => {
  if (!g?.attributes) return '-'
  const a = Object.keys(g.attributes).sort().map(n => {
    const x = g.attributes[n] as THREE.BufferAttribute
    return `${n}${x.itemSize}${x.normalized ? 'n' : ''}${(x.array as unknown as { constructor: { name: string } })?.constructor?.name ?? ''}`
  })
  return `${a.join('.')}|${g.index ? 'i' : '-'}`
}

/** fixed-function state a material sets (part of the pipeline on D3D / Vulkan-style drivers) */
const stateKey = (m: THREE.Material): string =>
  `${m.blending}${m.transparent ? 't' : ''}${m.side}${m.depthTest ? 'd' : ''}${m.depthWrite ? 'w' : ''}${m.colorWrite ? 'c' : ''}${m.premultipliedAlpha ? 'p' : ''}`

/**
 * The warm queue's dedupe key for one drawable. Objects with the same key need ONE warm draw between them.
 * A material that has not drawn on screen yet (no program) keys by its own uuid, so it is never merged on a guess.
 */
export function lensWarmKey(o: THREE.Object3D, props: Props | null): string {
  const x = o as THREE.Mesh
  const mats = (Array.isArray(x.material) ? x.material : [x.material]) as THREE.Material[]
  const flags = `${(o as THREE.InstancedMesh).isInstancedMesh ? 1 : 0}${(o as THREE.SkinnedMesh).isSkinnedMesh ? 1 : 0}${x.morphTargetInfluences ? 1 : 0}${(o as THREE.Points).isPoints ? 'P' : (o as THREE.Line).isLine ? 'L' : (o as THREE.Sprite).isSprite ? 'S' : 'M'}`
  const m = mats.map(t => `${progKey(t, props) ?? `u:${t.uuid}`}#${stateKey(t)}`).join(',')
  return `${m}:${flags}:${layoutKey(x.geometry)}`
}
