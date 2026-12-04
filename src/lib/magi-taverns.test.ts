// Magi TAVERNS (BETA M392 s1) — run: npx tsx src/lib/magi-taverns.test.ts
// The unlock rule, the routing (tavern -> table id -> tavern), and the server purse refusing a hidden tavern.
import { readFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { TAVERNS, getTavern, tavernsFor, tavernSeat, tavernOfTable, tavernLabel, lockedLine, tavernRoom, tavernOfRoom, sharedTavernTableId, TAVERN_LINES, tavernLine, tavernMid } from './magi-taverns'
import { STAKES } from './purse-rules'
import { _openAt, upsertGoogleAccount } from './accounts/db'
import * as P from './accounts/purse'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

// ── data ──
const cap = getTavern('fallen-cap')!
ok(!!cap && cap.name === 'The Fallen Cap' && cap.town === 'Ashfeld' && !cap.placeholder, 'Ashfeld\'s tavern = The Fallen Cap (canon)')
ok(cap.unlockGames === 0, '★ the Fallen Cap is open from the first game')
ok(new Set(TAVERNS.map(t => t.id)).size === TAVERNS.length, 'tavern ids are unique')
ok(TAVERNS.every(t => t.stakes.length > 0 && t.stakes.every(s => (STAKES as readonly number[]).includes(s))), 'every tavern stake is a stake the purse offers')
ok(TAVERNS.every(t => t.name !== null || t.placeholder), '★ a tavern without a canon name is marked placeholder')
ok(TAVERNS.filter(t => t.placeholder).every(t => tavernLabel(t) === `${t.town} tavern`), 'a placeholder shows only "<town> tavern" (no invented name)')
// the canon names + towns are read from the canon files, word for word
{
  let canon = ''
  try { canon = readFileSync('/root/athernyx/CANON/CANON_GAPS.md', 'utf8') + readFileSync('/root/athernyx/CANON/world/locations.md', 'utf8') + readFileSync('/root/athernyx/CANON/glossary.md', 'utf8') } catch { /* canon repo absent: skip */ }
  if (canon) {
    ok(/Ashfeld's Magi tavern = the FALLEN CAP/.test(canon), 'canon rules the Fallen Cap as Ashfeld\'s Magi tavern')
    ok(/Gale Haven's Magi tavern = the Slack Sail/.test(canon) && getTavern('gale-haven')?.name === 'The Slack Sail', '★ canon: Gale Haven = the Slack Sail, word for word')
    ok(/Michivile's = the Mooring Post/.test(canon) && getTavern('michivile')?.name === 'The Mooring Post', '★ canon: Michivile = the Mooring Post, word for word')
    ok(/\| \*\*Slack Sail, the\*\* \| Gale Haven's Magi tavern/.test(canon) && /\| \*\*Mooring Post, the\*\* \| Michivile's Magi tavern/.test(canon), 'glossary carries both')
    ok(TAVERNS.every(t => canon.includes(t.town)), 'every tavern town is a canon town, canon spelling')
    ok(TAVERNS.filter(t => t.name).every(t => canon.toLowerCase().includes(t.name!.toLowerCase().replace(/^the /, ''))), 'every named tavern is a canon name')
  }
}
// unlock order rises with stakes
ok(TAVERNS.every((t, i) => i === 0 || t.unlockGames > TAVERNS[i - 1].unlockGames), 'taverns unlock in list order')

// ── unlock rule ──
{
  const v0 = tavernsFor(0)
  ok(v0[0].open && !v0[1].open && !v0[2].open, '★ a new player: only the Fallen Cap is found')
  ok(v0[1].gamesLeft === TAVERNS[1].unlockGames, 'games left counts from 0')
  const g = TAVERNS[1].unlockGames
  ok(!tavernsFor(g - 1)[1].open && tavernsFor(g)[1].open, '★ the second tavern opens at exactly its games')
  ok(tavernsFor(1e9).every(t => t.open), 'everything open for a veteran')
  ok(tavernsFor(-5)[1].gamesLeft === g && tavernsFor(NaN)[0].open, 'junk game counts read as 0')
}

// ── routing ──
{
  const s = tavernSeat('fallen-cap', 0, 0, 'abc-123')
  ok(s.ok && s.tableId === 'tav-fallen-cap-abc123', 'Fallen Cap seat -> tav-fallen-cap-<nonce>')
  ok(s.ok && tavernOfTable(s.tableId)?.id === 'fallen-cap', '★ the table id routes back to its tavern')
  ok(tavernOfTable('solo-123') === null && tavernOfTable('party-x') === null && tavernOfTable(5) === null, 'non-tavern tables are no tavern')
  ok(tavernOfTable('tav-nowhere-1') === null, 'an unknown tavern id is no tavern')
  const m = tavernSeat('michivile', 1e6, 100, 'n')
  ok(m.ok && tavernOfTable(m.tableId)?.id === 'michivile', 'michivile routes')
  ok(!tavernSeat('fallen-cap', 0, 100, 'n').ok, '★ a stake the tavern does not take is refused')
  ok(!tavernSeat('gale-haven', TAVERNS[1].unlockGames - 1, 10, 'n').ok && tavernSeat('gale-haven', TAVERNS[1].unlockGames, 10, 'n').ok, '★ seating opens at exactly the unlock count')
  ok(!tavernSeat('nowhere', 99, 0, 'n').ok, 'no such tavern refused')
  const locked = tavernSeat('gale-haven', 2, 10, 'n')
  ok(!locked.ok && locked.error === lockedLine(TAVERNS[1], 2), '★ a locked tavern refuses with the hidden line')
  ok(!locked.ok && /still hidden/.test(locked.error) && locked.error.includes(`Play ${TAVERNS[1].unlockGames - 2} more games`), 'the refusal says how many games are left')
  ok(lockedLine(TAVERNS[1], TAVERNS[1].unlockGames - 1).includes('1 more game of'), 'singular: 1 more game')
}

// ── the server purse: a hidden tavern's buy-in is refused, a found one seats ──
{
  const path = join(tmpdir(), `taverns-${process.pid}.db`)
  _openAt(path)
  const A = upsertGoogleAccount('g-tavern-a', null, null).user_id
  P.migrate(A, 'magi:local', 1000)
  ok(P.gamesFinished(A) === 0, 'a new account has finished 0 games')
  const r0 = P.buyIn(A, 'tav-gale-haven-t1', 10)
  ok(!r0.ok && /still hidden/.test(r0.error) && P.getPurse(A).marks === 1000, '★ server: a hidden tavern refuses the buy-in and takes nothing')
  ok(!P.buyIn(A, 'tav-nowhere-t1', 0).ok, 'server: an unknown tavern table is refused')
  ok(!P.buyIn(A, 'tav-fallen-cap-t0', 100).ok, 'server: a stake the Fallen Cap does not take is refused')
  const c = P.buyIn(A, 'tav-fallen-cap-t1', 10)
  ok(c.ok && P.getPurse(A).marks === 990, '★ server: the Fallen Cap seats from game one')
  ok(P.gamesFinished(A) === 0, 'an unsettled table is not a finished game')
  P.settle(A, 'tav-fallen-cap-t1', false, 0)
  ok(P.gamesFinished(A) === 1, 'a settled table counts as one finished game')
  for (let i = 0; i < TAVERNS[1].unlockGames - 1; i++) { P.buyIn(A, `solo-g${i}`, 0); P.settle(A, `solo-g${i}`, false, 0) }
  ok(P.gamesFinished(A) === TAVERNS[1].unlockGames, 'games counted across every Magi table')
  const r1 = P.buyIn(A, 'tav-gale-haven-t2', 10)
  ok(r1.ok, '★ server: Gale Haven seats once its games are played')
  ok(P.buyIn(A, 'solo-any-stake', 100).ok, 'the main table is never gated')
  try { unlinkSync(path) } catch { /* fine */ }
}

// ── s2: the shared room gate (the quick-match route's check) ──
{
  const fc = tavernRoom('fallen-cap', 0, 10)
  ok(fc.ok && fc.room === 'tav:fallen-cap:10', '★ the Fallen Cap room opens at 0 games, keyed by tier')
  const fc0 = tavernRoom('fallen-cap', 0, 0)
  ok(fc0.ok && fc.ok && fc0.room !== fc.room, 'two tiers = two rooms')
  const hid = tavernRoom('michivile', 14, 50)
  ok(!hid.ok && hid.status === 403 && /still hidden/.test(hid.error), '★ unlock still enforced at the room: a hidden tavern is 403')
  const hid2 = tavernRoom('michivile', 14, 999)
  ok(!hid2.ok && hid2.status === 403, 'hidden beats a bad stake (never leaks which buy-ins it takes)')
  const open = tavernRoom('michivile', 15, 50)
  ok(open.ok, 'Michivile room opens at 15 games')
  const bad = tavernRoom('fallen-cap', 99, 100)
  ok(!bad.ok && bad.status === 400 && /does not take that buy-in/.test(bad.error), 'a buy-in the tavern does not take = 400')
  ok(!tavernRoom('nowhere', 99, 0).ok, 'unknown tavern refused')
  const back = tavernOfRoom('tav:gale-haven:50')
  ok(back?.tavern.id === 'gale-haven' && back.stake === 50 && tavernOfRoom('quick') === null, 'room key reads back')
  const id = sharedTavernTableId(getTavern('gale-haven')!, 'QMAB12CD34', 3)
  ok(id === 'tav-gale-haven-QMAB12CD34g3' && tavernOfTable(id)?.id === 'gale-haven', '★ shared table id = tavern + code + deal, read back by the purse gate')
  ok(sharedTavernTableId(getTavern('fallen-cap')!, 'X', 0) !== sharedTavernTableId(getTavern('fallen-cap')!, 'X', 1), 'one buy-in per deal')
}


// the SIGNED batch's MAIN column, by line id (lark 12-03m, Alex 12-03: MAIN as is)
function batchMain(): Record<string, string> | null {
  let md = ''
  try { md = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03m.md', 'utf8') } catch { return null }
  const out: Record<string, string> = {}
  for (const line of md.split('\n')) {
    const m = /^\| `([a-z]+\.[a-z]+)` \|([^|]*)\|([^|]*)\|([^|]*)\|/.exec(line)
    if (m) out[m[1]] = m[4].trim()
  }
  return /SIGNED by Alex/.test(md) ? out : null
}

// ── the signed words (lark 12-03m MAIN), word for word, + the build notes (singular at 1, 'The' starts a sentence) ──
{
  const main = batchMain()
  if (main) {
    const keys = Object.keys(TAVERN_LINES) as (keyof typeof TAVERN_LINES)[]
    ok(keys.length === 7 && keys.every(k => main[k] === TAVERN_LINES[k]), '★ every tavern line = the signed MAIN, word for word')
    ok(main['tavern.hidden'] === '{tavern} is still hidden. Play {n} more games of Magi to find it.', 'tavern.hidden is the Play line')
  } else console.log('  (canon batch absent: word-for-word check skipped)')
  const ss = getTavern('gale-haven')!, mp = getTavern('michivile')!
  ok(lockedLine(ss, 4) === 'The Slack Sail is still hidden. Play 1 more game of Magi to find it.', '★ hidden line: capital The + singular at 1')
  ok(lockedLine(mp, 0) === 'The Mooring Post is still hidden. Play 15 more games of Magi to find it.', 'hidden line plural')
  ok(tavernLine('tavern.sit', { tavern: tavernMid(ss) }) === 'Sit down at the Slack Sail', '★ sit: lower-case the mid-line')
  ok(tavernLine('tavern.locked', { n: 1 }) === 'Locked · 1 more game' && tavernLine('tavern.locked', { n: 3 }) === 'Locked · 3 more games', 'locked badge singular/plural')
  ok(tavernLine('tavern.played', { n: 1 }) === '1 game played' && tavernLine('tavern.played', { n: 0 }) === '0 games played', 'played line singular/plural')
  const r = tavernSeat('fallen-cap', 0, 100, 'x')
  ok(!r.ok && r.error === 'The Fallen Cap does not take that buy-in.', 'buy-in refusal = tavern.buyin')
  ok(tavernLabel(ss) === 'The Slack Sail' && tavernLabel(mp) === 'The Mooring Post', 'tile names = canon')
}
console.log(`\nmagi-taverns: ${passes} passed, ${failures} failed`)
if (failures) process.exit(1)
