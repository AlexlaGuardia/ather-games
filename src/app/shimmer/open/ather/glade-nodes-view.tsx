'use client'
// BETA M153 s1b: the Glade's tutorial nodes, drawn by the Wilds' own meshes (a spent tree thins, a spent crystal is chips, till it is back)
import { Crystals } from './crystal-nodes'
import { Trees } from './wilds-scene'
import type { GladeNodes } from './glade-nodes'
import { useEffect } from 'react'

const OFF = { x: 0, z: 0 }
export function GladeNodesView({ nodes, focus }: { nodes: GladeNodes; focus: React.MutableRefObject<{ x: number; z: number }> }) {
  useEffect(() => {   // M272 s1 probe (m272-garden-clear-check): the gathering nodes this view draws
    const g = window as unknown as { __gatherNodes?: unknown }, p = { trees: nodes.trees.length, crystals: nodes.crystals.length, kinds: nodes.crystals.map(c => c.kind) }   // M355: kinds
    g.__gatherNodes = p
    return () => { if (g.__gatherNodes === p) delete g.__gatherNodes }
  }, [nodes])
  return <group name="glade-nodes"><Trees W={nodes} focus={focus} off={OFF} /><Crystals W={nodes} focus={focus} off={OFF} /></group>
}
