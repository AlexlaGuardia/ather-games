// ── Which file a stage-3 ledger row ships as its grimoire portrait ─────────────────────────────
// Shared by scripts/spirit-art.mts (the generator) and spirit-art.test.ts (which proves the choice),
// so the test asserts the rule the generator actually runs rather than a copy of it.
//
// Precedence, highest first:
//   1. `grimoire_portrait` — a painted portrait Magii locked FOR THE GRIMOIRE (M415: the storm-fox
//      forms locked as 3D models had only a grey render icon to show). Relative to assets/stage3.
//   2. a form LOCKED AS A 3D MODEL (M244 on): its `file` reads
//      `ather-games public/open/spirits/<x>-rigged.glb (+ <x>-icon.png)`; the icon is the flat art.
//   3. the painted `file` itself, relative to assets/stage3.
// The concept-root refusal stays in the generator and applies to whatever this returns.

import { dirname, join } from 'node:path'

export type Stage3Row = { file: string; grimoire_portrait?: string }

export function stage3Source(row: Stage3Row, athernyx: string, repoRoot: string): string {
  if (typeof row.grimoire_portrait === 'string' && row.grimoire_portrait.trim()) {
    return join(athernyx, 'assets/stage3', row.grimoire_portrait.trim())
  }
  const model = /^ather-games (public\/\S+?)-rigged\.glb \(\+ (\S+-icon\.png)\)$/.exec(row.file)
  return model ? join(repoRoot, dirname(model[1]), model[2]) : join(athernyx, 'assets/stage3', row.file)
}
