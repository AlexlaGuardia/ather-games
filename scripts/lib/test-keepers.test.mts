// npx tsx scripts/lib/test-keepers.test.mts — teardownKeepers/countKeepers on a scratch db: every row of the tag's keepers goes from
// every table (any TEXT column), the accounts go, a REAL keeper and another tag's keepers stay, '_' in a tag is refused (LIKE wildcard).
import { DatabaseSync } from 'node:sqlite'
import { keeperIds, countKeepers, teardownKeepers, subOf } from './test-keepers.mts'

let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const db = new DatabaseSync(':memory:')
db.exec(`CREATE TABLE accounts (user_id TEXT PRIMARY KEY, google_sub TEXT UNIQUE NOT NULL, username TEXT);
  CREATE TABLE fair_dash (season INTEGER, user_id TEXT, ms INTEGER);
  CREATE TABLE friends (a_id TEXT, b_id TEXT, status TEXT);
  CREATE TABLE saves (user_id TEXT, game TEXT, blob TEXT);`)
const acct = (id: string, sub: string) => db.prepare('INSERT INTO accounts VALUES (?, ?, ?)').run(id, sub, id)
acct('u-a', subOf('m247', 'dummy_m247_a')); acct('u-b', subOf('m247', 'dummy_m247_b'))
acct('u-real', '1093847561029384756'); acct('u-other', subOf('m233', 'dummy_m233_a'))
// a sub that only matches 'dummy-m247-%' if '_' were a wildcard in the tag
acct('u-wild', 'dummy-m2470-x')
for (const id of ['u-a', 'u-b', 'u-real', 'u-other']) { db.prepare('INSERT INTO fair_dash VALUES (1, ?, 1)').run(id); db.prepare('INSERT INTO saves VALUES (?, ?, ?)').run(id, 'open', '{}') }
db.prepare('INSERT INTO friends VALUES (?, ?, ?)').run('u-real', 'u-a', 'accepted')   // a real keeper's edge TO a test keeper
db.prepare('INSERT INTO friends VALUES (?, ?, ?)').run('u-real', 'u-other', 'accepted')

ok(keeperIds(db, 'm247').sort().join() === 'u-a,u-b', `keeperIds(m247) = the two dummy-m247-* accounts only (${keeperIds(db, 'm247')})`)
const before = countKeepers(db, 'm247')
ok(before.accounts === 2 && before.rows === 5, `count before: 2 accounts, 5 rows (2 dash + 2 saves + 1 friend edge): ${JSON.stringify(before)}`)
const gone = teardownKeepers(db, 'm247')
ok(gone.accounts === 2 && gone.rows === 5 && gone.ids.length === 2, `teardown removed 2 accounts, 5 rows: ${JSON.stringify(gone)}`)
const after = countKeepers(db, 'm247', gone.ids)
ok(after.accounts === 0 && after.rows === 0, `count after (by the torn-down ids, so orphan rows count): 0/0 ${JSON.stringify(after)}`)
const left = (sql: string) => (db.prepare(sql).get() as { n: number }).n
ok(left(`SELECT COUNT(*) AS n FROM accounts WHERE user_id IN ('u-real','u-other','u-wild')`) === 3, 'the real keeper, another tag and a look-alike sub keep their accounts')
ok(left(`SELECT COUNT(*) AS n FROM fair_dash WHERE user_id IN ('u-real','u-other')`) === 2 && left(`SELECT COUNT(*) AS n FROM saves WHERE user_id IN ('u-real','u-other')`) === 2, 'their dash rows + saves stay')
ok(left(`SELECT COUNT(*) AS n FROM friends`) === 1, 'only the edge to the test keeper went')
const again = teardownKeepers(db, 'm247')
ok(again.accounts === 0 && again.rows === 0, 'a second teardown is a no-op')
let threw = false; try { keeperIds(db, 'm2_7') } catch { threw = true }
ok(threw, "a tag with '_' (LIKE wildcard) is refused")
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
