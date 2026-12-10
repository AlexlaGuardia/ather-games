// M446 s34 (12-10): BOX-SIDE test keepers for the contest checks that must sign in AND walk the Wilds.
// The accounts db + ATHER_SESSION_SECRET live only on this box; the Wilds render only on the EliteDesk (never the box browser).
// So a seeded check is split in two:
//   1. scripts/seeded-edesk.mts (THIS box): seedKeepers() puts dummy accounts (+ the check's own rows) in the LIVE accounts db and
//      mints each a SHORT-LIVED session cookie into a 0600 seed file; tools/edesk-check.sh (EDESK_SEED_FILE) copies that file over
//      ssh stdin to the run's folder on the EliteDesk, hands the check SEED_FILE, and deletes it after the run.
//   2. the check (EliteDesk) reads its keepers from SEED_FILE (loadSeed below): ids, names, cookies; it never opens the db.
//   teardownKeepers() runs in the runner's finally AND on SIGINT/SIGTERM: every row in EVERY table holding one of the seeded ids
//   (any TEXT column, the ids are random user ids) goes, then the accounts themselves. countKeepers() is the before/after proof.
// Never commit a seed file or print a cookie; the secret itself never leaves this box (only signed cookies do, ~2 h to live).
import { readFileSync } from 'fs'

export interface SeedKeeper { name: string; id: string; cookie: string }
export interface SeedFile { check: string; tag: string; keepers: SeedKeeper[]; at: number }
type Db = { prepare(sql: string): { run(...a: unknown[]): { changes: number | bigint }; all(...a: unknown[]): unknown[]; get(...a: unknown[]): unknown } }

/** google_sub of a seeded keeper: the SAME 'dummy-<tag>-<name>' shape the checks used, so teardown also clears older leftovers */
export const subOf = (tag: string, name: string) => `dummy-${tag}-${name}`
export const COOKIE_LIFE_SEC = 2 * 60 * 60

/** the ids of every account whose google_sub starts 'dummy-<tag>-' (tag is a fixed check tag, never user input) */
export function keeperIds(db: Db, tag: string): string[] {
  if (!/^[a-z0-9]+$/.test(tag)) throw new Error(`bad tag ${tag}`)   // no '_' or '%': LIKE wildcards
  return (db.prepare(`SELECT user_id FROM accounts WHERE google_sub LIKE ?`).all(`dummy-${tag}-%`) as { user_id: string }[]).map(r => r.user_id)
}

/** every (table, TEXT column) pair in the db: where a keeper's id may sit */
function textCols(db: Db): [string, string][] {
  const out: [string, string][] = []
  for (const { name: t } of db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`).all() as { name: string }[])
    for (const c of db.prepare(`PRAGMA table_info("${t}")`).all() as { name: string; type: string }[])
      if (/TEXT/i.test(c.type) || c.type === '') out.push([t, c.name])
  return out
}

/** rows (outside accounts) holding any of these ids: by ID, so an orphan row left after its account went still counts */
export function countRows(db: Db, ids: string[]): number {
  if (!ids.length) return 0
  const q = ids.map(() => '?').join(','); let rows = 0
  for (const [t, c] of textCols(db)) if (t !== 'accounts') rows += Number((db.prepare(`SELECT COUNT(*) AS n FROM "${t}" WHERE "${c}" IN (${q})`).get(...ids) as { n: number }).n)
  return rows
}
/** how many accounts the tag has + rows those accounts (and any `alsoIds`, e.g. the ids just torn down) hold */
export function countKeepers(db: Db, tag: string, alsoIds: string[] = []): { accounts: number; rows: number } {
  const ids = keeperIds(db, tag)
  return { accounts: ids.length, rows: countRows(db, [...new Set([...ids, ...alsoIds])]) }
}

/** delete every row any table holds for the tag's keepers, then the accounts. Idempotent; safe to call twice. */
export function teardownKeepers(db: Db, tag: string): { accounts: number; rows: number; ids: string[] } {
  const ids = keeperIds(db, tag); if (!ids.length) return { accounts: 0, rows: 0, ids }
  const q = ids.map(() => '?').join(','); let rows = 0
  for (const [t, c] of textCols(db)) if (t !== 'accounts') rows += Number(db.prepare(`DELETE FROM "${t}" WHERE "${c}" IN (${q})`).run(...ids).changes)
  const accounts = Number(db.prepare(`DELETE FROM accounts WHERE user_id IN (${q})`).run(...ids).changes)
  return { accounts, rows, ids }
}

/** box only: make (or reuse) the named dummy accounts and mint each a cookie that dies in COOKIE_LIFE_SEC */
export async function seedKeepers(tag: string, names: string[]): Promise<SeedKeeper[]> {
  if (!process.env.ATHER_SESSION_SECRET) {
    const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
    if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
  }
  const { upsertGoogleAccount, claimUsername } = await import('../../src/lib/accounts/db')
  const { mintSession, SESSION_TTL_SEC } = await import('../../src/lib/accounts/session')
  const now = Math.floor(Date.now() / 1000)
  return names.map(n => {
    const a = upsertGoogleAccount(subOf(tag, n), null, null)
    if (!a.username) { const c = claimUsername(a.user_id, n); if (!c.ok) throw new Error(`claim ${n}: ${JSON.stringify(c)}`) }
    // exp = now + COOKIE_LIFE_SEC (mintSession stamps exp = nowSec + 30 d, so back-date nowSec)
    return { name: n, id: a.user_id, cookie: mintSession(a.user_id, n, now - SESSION_TTL_SEC + COOKIE_LIFE_SEC) }
  })
}

/** check side (EliteDesk): the keepers the box seeded; throws a clear error when run without the box runner */
export function loadSeed(check: string): SeedFile {
  const f = process.env.SEED_FILE
  if (!f) throw new Error(`${check} signs in test keepers seeded on the box: run it as  npx tsx scripts/seeded-edesk.mts ${check}  (not bare, not tools/edesk-check.sh alone)`)
  const s = JSON.parse(readFileSync(f, 'utf8')) as SeedFile
  if (s.check !== check) throw new Error(`seed file is for ${s.check}, not ${check}`)
  return s
}

/** check side: one seeded keeper by name ({ id, name, cookie }) */
export function seededKeeper(s: SeedFile, name: string): SeedKeeper {
  const k = s.keepers.find(x => x.name === name)
  if (!k) throw new Error(`seed file for ${s.check} has no keeper ${name}`)
  return k
}
