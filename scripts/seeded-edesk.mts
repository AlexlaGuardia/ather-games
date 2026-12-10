// M446 s34 (12-10): run a check that signs in TEST KEEPERS on the EliteDesk, against prod. BOX ONLY (it opens the live accounts db).
//   npx tsx scripts/seeded-edesk.mts <check> [check args...]      e.g.  npx tsx scripts/seeded-edesk.mts m247-race
//   npx tsx scripts/seeded-edesk.mts --teardown <check>            clears that check's keepers only (after a crash of THIS process)
// Steps: count the check's keepers (before) -> teardown leftovers -> seed (accounts + the check's own rows, cookies live 2 h) -> seed
// file (0600, scratch dir) -> tools/edesk-check.sh scripts/<check>-check.mts with EDESK_SEED_FILE (copied over ssh stdin, deleted
// on the EliteDesk after the run) -> FINALLY (and on SIGINT/SIGTERM/SIGHUP): teardown, delete the seed file, count again (after).
// Prints 'SEEDED before=... after=...' and exits with the check's code (or 97 when the keepers did not all go).
// The secret never leaves the box; never print a cookie. See scripts/lib/test-keepers.mts.
import { spawn } from 'child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { seedKeepers, teardownKeepers, countKeepers, type SeedFile, type SeedKeeper } from './lib/test-keepers.mts'

type Db = Parameters<typeof teardownKeepers>[0]
interface Spec { tag: string; names: string[]; seed?: (db: Db, ks: SeedKeeper[]) => Promise<void> | void }
// the checks this runner seeds: tag = the google_sub family 'dummy-<tag>-*' (teardown clears the whole family)
const SPECS: Record<string, Spec> = {
  // M247 s2: A races; B/C/D are the ghost pool (their fair_dash entries at base stats of their species)
  'm247-race': { tag: 'm247', names: ['dummy_m247_a', 'dummy_m247_b', 'dummy_m247_c', 'dummy_m247_d'], seed: async (db, [, B, C, D]) => {
    const { SPECIES_BASE } = await import('../src/app/shimmer/open/ather/spirit-growth')
    const ghost = (k: SeedKeeper, sp: 'owl' | 'turtle' | 'axolotl', name: string, ms: number) => { const b = SPECIES_BASE[sp]
      db.prepare('INSERT INTO fair_dash (season, user_id, ms, spirit, species, element, stats, at) VALUES (1, ?, ?, ?, ?, ?, ?, ?)').run(k.id, ms, name, sp, 'base', JSON.stringify({ pwr: b.pwr, grd: b.grd, agi: b.agi, vig: b.vig }), Date.now()) }
    ghost(B, 'owl', 'Athowl', 300000); ghost(C, 'turtle', 'Turtle', 300001); ghost(D, 'axolotl', 'Manalotl', 300002)
  } },
  // the Smash bell (world/lobby part) + the Clash lobby: two keepers; the Clash lessons + the bonded Clash half: one each
  'm246-smash': { tag: 'm233', names: ['dummy_m233_a', 'dummy_m233_b'] },
  'm233-lobby': { tag: 'm233', names: ['dummy_m233_a', 'dummy_m233_b'] },
  'm233-lessons': { tag: 'm233', names: ['dummy_m233_v2c'] },
  'm238-bonded': { tag: 'm238', names: ['dummy_m238_a'] },
  // M193 repro (12-10): one keeper with a 15x15 plot (the plot itself is laid in by the check's localStorage, as m193-seam-check)
  'm193-burst': { tag: 'm193', names: ['dummy_m193_r'] },
  // M529 + M530 (12-10): the planning keys + Esc on the Cancel ask, one keeper with the M526 tester's tag (its bag rides in localStorage)
  'm529-plan-keys': { tag: 'm526', names: ['dummy_m526_a'] },
  'm532-plan-polish': { tag: 'm526', names: ['dummy_m526_a'] },   // M532: the M526 planning polish (same keeper family)
  'm531-plan-pads': { tag: 'm526', names: ['dummy_m526_a'] },   // M531: Pads plan-first, paid on Build (same keeper family)
}

const argv = process.argv.slice(2)
const TEARDOWN = argv[0] === '--teardown'
const check = TEARDOWN ? argv[1] : argv[0], rest = argv.slice(TEARDOWN ? 2 : 1)
const spec = SPECS[check]
if (!spec) { console.error(`seeded-edesk: no seed spec for '${check}' (have: ${Object.keys(SPECS).join(', ')})`); process.exit(2) }
const { accountsDb } = await import('../src/lib/accounts/db')
const db = accountsDb() as unknown as Db
const fmt = (c: { accounts: number; rows: number }) => `${c.accounts} accounts/${c.rows} rows`

if (TEARDOWN) { const g = teardownKeepers(db, spec.tag); console.log(`teardown ${check}: removed ${fmt(g)}; now ${fmt(countKeepers(db, spec.tag, g.ids))}`); process.exit(0) }

const before = countKeepers(db, spec.tag)
const dir = mkdtempSync(join(tmpdir(), `seed-${spec.tag}-`)), file = join(dir, 'seed.json')
let seededIds: string[] = [], done = false, child: ReturnType<typeof spawn> | null = null
const finish = (code: number) => {
  if (done) return; done = true
  try { rmSync(dir, { recursive: true, force: true }) } catch { /* gone */ }
  const gone = teardownKeepers(db, spec.tag), after = countKeepers(db, spec.tag, [...seededIds, ...gone.ids])
  const clean = after.accounts === 0 && after.rows === 0
  console.log(`SEEDED ${check}: before=${fmt(before)} · teardown removed ${fmt(gone)} · after=${fmt(after)}${clean ? '' : '  ✗ KEEPERS LEFT BEHIND'}`)
  process.exit(clean ? code : 97)
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sig, () => { try { child?.kill(sig) } catch { /* */ } finish(130) })
process.on('uncaughtException', e => { console.error('seeded-edesk:', e); finish(1) })

try {
  teardownKeepers(db, spec.tag)   // a leftover from an older run must not ride into this one
  const keepers = await seedKeepers(spec.tag, spec.names)
  seededIds = keepers.map(k => k.id)
  await spec.seed?.(db, keepers)
  const s: SeedFile = { check, tag: spec.tag, keepers, at: Date.now() }
  writeFileSync(file, JSON.stringify(s), { mode: 0o600 })
  console.log(`seeded ${check}: ${keepers.map(k => k.name).join(', ')} (cookies live 2 h, seed file 0600; before=${fmt(before)})`)
  child = spawn('tools/edesk-check.sh', [`scripts/${check}-check.mts`, ...rest], { stdio: 'inherit', env: { ...process.env, ATHER_SESSION_SECRET: '', EDESK_SEED_FILE: file } })   // the secret stays in THIS process
  child.on('exit', (c, sig) => finish(c ?? (sig ? 130 : 1)))
  child.on('error', e => { console.error('seeded-edesk: spawn', e); finish(1) })
} catch (e) { console.error('seeded-edesk:', e); finish(1) }
