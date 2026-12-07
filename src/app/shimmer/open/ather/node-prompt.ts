/** M446 (12-07 sweep): the HUD line at an aimed gather node (a tree to prune, a crystal / seep to prospect).
 *  The verb is offered ONLY when the keeper holds the tool that verb needs (the pruner for prune, the spike for prospect):
 *  a newborn before Otto's spike (M68 s3a) aimed at a seep saw 'Click or E · prospect the Small Mana Seep' and the click
 *  did nothing. Without the tool the line is just the node's name (as M352 shows a node without a cost). No new words. */
export type NodeVerb = 'prune' | 'prospect'
export type NodePromptIn = {
  name: string
  verb: NodeVerb
  /** the keeper holds this verb's tool (toolsRef.current.forestry / .prospecting) */
  hasTool: boolean
  stowed: boolean
  /** this node is the one being worked right now */
  working: boolean
  /** the node is part done (a saved work entry) */
  started: boolean
  check: { ok: boolean; why?: string }
}
/** text = what the HUD shows; named = it is the node's own line (coloured by mana, M352), false = a refusal line */
export function nodePrompt(p: NodePromptIn): { text: string; named: boolean } {
  if (p.working) return { text: `Working the ${p.name} · E to let go`, named: true }
  if (!p.hasTool) return { text: p.name, named: true }
  if (!p.stowed) return { text: `${p.name} · hold R to stow, then click to ${p.verb}`, named: true }
  if (!p.check.ok) return { text: p.check.why ?? p.name, named: false }
  return { text: p.started ? `Click or E · keep working the ${p.name}` : `Click or E · ${p.verb} the ${p.name}`, named: true }
}
