// folk-lines.ts is a COPY of the locked Beat 0½ script. This re-parses the canon file the way
// `scripts/folk-lines-gen.py` does and fails on one changed character — so a re-ruled line is a
// red test, not a stale copy. Same discipline creature-size.ts's sizes copy learned (canon-drift).
//
// ⚠ It reads /root/athernyx directly, like passage.test.ts reads calendar.md: on this box the
// canon repo is always beside the game repo. A missing file FAILS rather than skips — an instrument
// that goes quiet when its subject is absent reports green for the wrong reason.
import { readFileSync } from 'node:fs'
import { SCRIPT, type Beat } from './folk-lines'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, l: string) => { c ? pass++ : fails.push(l) }

// The script moved to the archive in the 11-21 revamp (the live file is a stub): this copy is the FROZEN record of what the
// voxel3d glade speaks. Yarrow's re-ruled lines live in yarrow-lines.ts and override the four core keys.
const CANON = '/root/athernyx/CANON/game/archive/pre-revamp-2026-11/shimmer-quests-mainmap.md'

// The same two blocks the generator copies — see BLOCKS in scripts/folk-lines-gen.py.
const BLOCKS: [string, string][] = [
  ['### Beat 0½', '[trigger: resume-Beat-1'],
  ['### The return beat — Yarrow', '**LOCKED 2026-09-22'],
]
function parse(src: string): Record<string, Beat[]> {
  const out: Record<string, Beat[]> = {}
  for (const [a, b] of BLOCKS) {
    const start = src.indexOf(a), end = src.indexOf(b, start)
    ok(start >= 0 && end > start, `the canon file has the block starting '${a}'`)
    Object.assign(out, parseBlock(src.slice(start, end)))
  }
  return out
}
function parseBlock(block: string): Record<string, Beat[]> {
  const out: Record<string, Beat[]> = {}
  let trig: string | null = null
  for (const line of block.split('\n')) {
    let m = /^\[trigger: ([^\s\]|]+)/.exec(line)
    if (m) { trig = m[1]; out[trig] = []; continue }
    if (!trig) continue
    if ((m = /^\[SCENE: (.*)\]$/.exec(line))) { out[trig].push({ scene: m[1] }); continue }
    if ((m = /^([A-Z]+): (.*)$/.exec(line))) { out[trig].push({ who: m[1] as never, text: m[2] }); continue }
    if ((m = /^> (.*)$/.exec(line))) { out[trig].push({ option: m[1] }); continue }
  }
  return out
}

// M234 s1: canon RENAMED the potions 11-27 (game/alchemy.md › THE RECIPES SIT-DOWN, "Renamed ... Lines below that record
// older names as history keep them"). The archived script is such a record, so the glade speaks it with canon's renames
// applied, read from the ruling itself (the generator does the same), never from a list typed here.
const ALCHEMY = '/root/athernyx/CANON/game/alchemy.md'
export function canonRenames(src: string): [string, string][] {
  const line = src.split('\n').findIndex(l => l.startsWith('- **Renamed'))
  const para = line < 0 ? '' : src.split('\n').slice(line, line + 4).join(' ').split('Lines below')[0]
  return [...para.matchAll(/([A-Z][a-z]+ [A-Z][a-z]+) → \*\*([^*]+)\*\*/g)].map(m => [m[1], m[2]])
}
const RENAMES = canonRenames(readFileSync(ALCHEMY, 'utf8'))
ok(RENAMES.length === 5, `canon's rename package reads as 5 pairs (got ${JSON.stringify(RENAMES)})`)
// Magii ruling #22438 (12-04): one more rename the archive predates. Canon made the forestry tool the PRUNER
// (glossary.md:349, "the old blade tiers are pruner tiers", 43fef80, M69), so Hazel's lent 'blade' reads as 'pruner'.
// Scoped to HAZEL's lines: Thistle's 'every blade of it' is grass, not the tool.
export const pruned = (src: string) => src.replace(/^(HAZEL:.*)$/gm, l => l.replace(/\bblade\b/g, 'pruner'))
const renamed = (src: string) => pruned(RENAMES.reduce((t, [a, b]) => t.split(a).join(b), src))
const canon = parse(renamed(readFileSync(CANON, 'utf8')))
const ours = SCRIPT as Record<string, readonly Beat[]>

ok(Object.keys(canon).length === Object.keys(ours).length,
   `same trigger count as canon (canon ${Object.keys(canon).length}, ours ${Object.keys(ours).length})`)
for (const k of Object.keys(canon)) {
  ok(k in ours, `trigger '${k}' is transcribed`)
  if (!(k in ours)) continue
  ok(JSON.stringify(canon[k]) === JSON.stringify(ours[k]), `'${k}' matches canon verbatim`)
}
for (const k of Object.keys(ours)) ok(k in canon, `'${k}' exists in canon (not a line written here)`)

// The script's own rule: cozy register, no em dashes in a spoken line.
for (const [k, bs] of Object.entries(ours))
  for (const b of bs) if ('text' in b) ok(!b.text.includes('—'), `'${k}' has no em dash: ${b.text.slice(0, 40)}`)

// The choice carries exactly the two answers the machine routes on.
const opts = ours.choice.filter(b => 'option' in b).map(b => (b as { option: string }).option)
ok(opts.length === 2 && opts.some(o => /not yet/i.test(o)) && opts.some(o => /staying/i.test(o)),
   `choice offers 'staying' and 'not yet' (${opts.join(' / ')})`)

console.log(`folk-lines: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length === 0 ? 0 : 1)
