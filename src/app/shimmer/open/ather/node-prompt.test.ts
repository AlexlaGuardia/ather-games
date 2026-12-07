// M446: the node prompt offers a verb only with that verb's tool. Run: npx tsx src/app/shimmer/open/ather/node-prompt.test.ts
import { nodePrompt, type NodePromptIn } from './node-prompt'
let fail = 0
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.log('FAIL', m) } else console.log('ok  ', m) }
const base: NodePromptIn = { name: 'Small Mana Seep', verb: 'prospect', hasTool: true, stowed: true, working: false, started: false, check: { ok: true } }
const at = (o: Partial<NodePromptIn>) => nodePrompt({ ...base, ...o })
// the bug: a newborn with no spike at a seep
ok(at({ hasTool: false }).text === 'Small Mana Seep', 'no spike, stowed: just the name')
ok(!/prospect|Click/.test(at({ hasTool: false }).text), 'no spike: no verb, no click')
ok(at({ hasTool: false, stowed: false }).text === 'Small Mana Seep', 'no spike, drawn: just the name (no stow-then-prospect)')
ok(at({ hasTool: false, started: true }).text === 'Small Mana Seep', 'no spike, part done: just the name')
ok(at({ hasTool: false }).named, 'the name line is the node line (M352 colour)')
ok(at({ hasTool: false, check: { ok: false, why: 'x' } }).text === 'Small Mana Seep', 'no spike beats a refusal line')
// with the spike: unchanged
ok(at({}).text === 'Click or E · prospect the Small Mana Seep', 'spike: prospect verb shown')
ok(at({ started: true }).text === 'Click or E · keep working the Small Mana Seep', 'spike, part done: keep working')
ok(at({ stowed: false }).text === 'Small Mana Seep · hold R to stow, then click to prospect', 'spike, drawn: stow hint')
ok(at({ working: true }).text === 'Working the Small Mana Seep · E to let go', 'working line')
ok(at({ check: { ok: false, why: 'It is resting.' } }).text === 'It is resting.' && !at({ check: { ok: false, why: 'a' } }).named, 'refusal line passes through, not a node line')
// generalised: the pruner gates prune the same way
const tree = (o: Partial<NodePromptIn>) => nodePrompt({ ...base, name: 'Pearlwood', verb: 'prune', ...o })
ok(tree({ hasTool: false }).text === 'Pearlwood', 'no pruner: just the tree name')
ok(tree({}).text === 'Click or E · prune the Pearlwood', 'pruner: prune verb shown')
console.log(fail ? `${fail} FAIL` : 'all pass'); if (fail) process.exit(1)
