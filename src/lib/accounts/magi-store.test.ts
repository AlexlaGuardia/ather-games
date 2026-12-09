// The Magi store, Marks half (BETA M491 s1) — run: npx tsx src/lib/accounts/magi-store.test.ts
import { readFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount } from './db'
import * as P from './purse'
import * as C from './magi-collection'
import * as S from './magi-store'
import { STORE_PRICES, SLEEVES, dayKey, dailySingles } from '../../app/magii/lib/store'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const path = join(tmpdir(), `magi-store-${process.pid}.db`)
_openAt(path)
const A = upsertGoogleAccount('g-store-a', null, null).user_id
const B = upsertGoogleAccount('g-store-b', null, null).user_id
const NOW = Date.UTC(2026, 11, 6, 18, 0)
const DAY = dayKey(NOW)

const v = S.getStore(A, NOW)
ok(v.day === DAY && v.singles.length === 10 && v.singles.every(s => !s.bought), 'a fresh store: 10 singles, none bought')
ok(JSON.stringify(v.singles.map(s => s.id)) === JSON.stringify(S.getStore(B, NOW).singles.map(s => s.id)), '★ A and B see the same singles')
ok(v.equipped === 'classic' && v.sleeves.find(s => s.id === 'classic')?.owned === true, 'everyone owns + wears classic')

const cheap = dailySingles(DAY).slice().sort((x, y) => x.price - y.price)[0]
// short purse: refused, nothing changes
P.migrate(A, 'magi:local', cheap.price - 1)
const short = S.buySingle(A, DAY, cheap.slot, NOW)
ok(!short.ok && P.getPurse(A).marks === cheap.price - 1 && C.getCollection(A).total === 0, '★ short purse: refused, purse + collection unchanged')

P.move(A, 1000)
const m0 = P.getPurse(A).marks
const r = S.buySingle(A, DAY, cheap.slot, NOW)
ok(r.ok && r.value.marks === m0 - cheap.price && P.getPurse(A).marks === m0 - cheap.price, '★ a single debits exactly its price from the one purse')
ok(r.ok && C.getCollection(A).cards.some(c => c.id === cheap.id && c.finish === cheap.finish && c.n === 1), '★ the single lands in the collection with its finish')
ok(S.getStore(A, NOW).singles[cheap.slot].bought && !S.getStore(B, NOW).singles[cheap.slot].bought, 'bought is per account')
const again = S.buySingle(A, DAY, cheap.slot, NOW)
ok(!again.ok && P.getPurse(A).marks === m0 - cheap.price, '★ one of each slot per day: the second buy is refused, no debit')
const stale = S.buySingle(A, '2026-12-05', 0, NOW)
ok(!stale.ok && P.getPurse(A).marks === m0 - cheap.price, '★ a stale day is refused (never sells a different card)')
ok(!S.buySingle(A, DAY, 10, NOW).ok && !S.buySingle(A, DAY, '0', NOW).ok, 'a bad slot is refused')
const tomorrow = NOW + 86_400_000
ok(!S.getStore(A, tomorrow).singles.some(s => s.bought), 'the next day the store is fresh')

// sleeves
const m1 = P.getPurse(A).marks
ok(!S.equipSleeve(A, 'crimson', NOW).ok, '★ cannot equip an unowned sleeve')
ok(!S.buySleeve(A, 'classic', NOW).ok && !S.buySleeve(A, 'nope', NOW).ok, 'classic / unknown are not for sale')
const sb = S.buySleeve(A, 'crimson', NOW)
ok(sb.ok && P.getPurse(A).marks === m1 - STORE_PRICES.sleeve, `★ a sleeve debits ${STORE_PRICES.sleeve}`)
ok(!S.buySleeve(A, 'crimson', NOW).ok && P.getPurse(A).marks === m1 - STORE_PRICES.sleeve, 'a sleeve is bought once')
ok(S.equipSleeve(A, 'crimson', NOW).ok && S.equippedSleeve(A) === 'crimson' && S.equippedSleeve(B) === 'classic', '★ equip an owned sleeve (per account)')
ok(S.equipSleeve(A, 'classic', NOW).ok && S.equippedSleeve(A) === 'classic', 'back to classic any time')
P.migrate(B, 'magi:local', 5)
ok(!S.buySleeve(B, 'tide', NOW).ok && P.getPurse(B).marks === 5 && !S.getStore(B, NOW).sleeves.find(s => s.id === 'tide')?.owned, '★ short purse sleeve: refused, not owned')

// M491 s1b: the 6 lark 12-06b MAIN rewrites (signed by Alex 12-06) ship word for word: read the canon row, find it in the code
{
  const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-06b.md', 'utf8')
  const main = (key: string) => (canon.split('\n').find(l => l.startsWith(`| ${key} |`))?.split('|').map(c => c.trim())[4] ?? '<missing>').replace(/^`|`$/g, '')
  const server = readFileSync('src/lib/accounts/magi-store.ts', 'utf8')
  const panel = readFileSync('src/app/magii/store-panel.tsx', 'utf8')
  const rows: [string, string, string][] = [
    ['rotation line', panel, 'New cards at midnight, New York time. One of each.'],
    ['`buySingle` no card', server, 'That card is not here today.'],
    ['`buySingle` already bought', server, 'You bought that one today.'],
    ['`buySleeve` no sleeve', server, 'There is no such sleeve.'],
    ['`buySleeve` already owned', server, 'That sleeve is already yours.'],
    ['client fallback', panel, 'That did not go through. Try again.'],
  ]
  for (const [key, src, line] of rows) {
    ok(main(key) === line, `canon 12-06b MAIN for ${key} is "${line}" (got "${main(key)}")`)
    ok(src.includes(`'${main(key)}'`) || src.includes(`>${main(key)}<`), `★ signed line wired verbatim: ${key}`)
  }
  // sleeve names: canon 12-06b section 3b MAIN (Classic / Crimson / Tide / Moss / Ivory), read from the signed file
  const names = ['classic', 'crimson', 'tide', 'moss', 'ivory'].map(id => (canon.split('\n').find(l => l.startsWith(`| \`${id}\` |`))?.split('|').map(c => c.trim())[3] ?? '<missing>').replace(/^`|`$/g, '').replace(/ \(keep\)$/, '').replace(/`/g, ''))
  const labels = SLEEVES.map(x => x.label)
  ok(JSON.stringify(names) === JSON.stringify(labels), `★ sleeve names = canon 12-06b MAIN (canon ${names.join('/')}, code ${labels.join('/')})`)
  ok(!/No such card today|Already bought today|'No such sleeve\.'|'Already yours\.'|Could not do that|every day at midnight/.test(server + panel), 'no 12-06b placeholder left behind')
}

try { unlinkSync(path) } catch { /* scratch */ }
console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
process.exit(failures ? 1 : 0)
