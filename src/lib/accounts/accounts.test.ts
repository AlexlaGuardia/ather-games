// Accounts oracle — run: npx tsx src/lib/accounts/accounts.test.ts
//
// Two things here are worth guarding, and they are not the CRUD.
//
// 1. The session token is the ONLY thing standing between "signed in as Alex" and "claims to
//    be Alex" — and the WS server will trust it across a process boundary. So the asserts
//    lean on the ways a hand-rolled JWT classically breaks: a tampered payload, a swapped
//    signature, an expired token, and alg-confusion (a token that declares alg:none and
//    dares the verifier to believe it).
// 2. Username uniqueness is case-insensitive, which is a claim about the DB collation, not
//    about our code — so it gets asserted against a real sqlite file, not a mock.

import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { signJwt, verifyJwt, SESSION_TTL_SEC } from './session'
import {
  _openAt, upsertGoogleAccount, claimUsername, checkUsername, getAccountByUsername, getAccount, newUserId,
  getSave, putSave, deleteAccount, LAZY_PLAYER_TABLES, ERASED_PARTY,
  listFriends, addFriend, acceptFriend, removeFriend, areFriends,
} from './db'
import { safeReturnPath, DEFAULT_RETURN } from './oauth'
import { purseReady, getPurse } from './purse'
import { getCollection } from './magi-collection'
import { getMyDeck } from './magi-decks'
import { getStore } from './magi-store'
import { getDaily } from './magi-daily'

let failures = 0
function check(label: string, ok: boolean, detail = '') {
  if (ok) return
  failures++
  console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
}

const SECRET = 'test-secret-not-the-real-one'
const now = () => Math.floor(Date.now() / 1000)

// ── session tokens ────────────────────────────────────────────────────────────
console.log('session tokens')
{
  const token = signJwt({ user_id: 'u_abc', username: 'kael', iat: now(), exp: now() + SESSION_TTL_SEC }, SECRET)
  const claims = verifyJwt(token, SECRET)
  check('roundtrip returns the payload', claims?.user_id === 'u_abc' && claims?.username === 'kael')

  check('wrong secret is rejected', verifyJwt(token, 'other-secret') === null)
  check('garbage is rejected', verifyJwt('not.a.jwt', SECRET) === null)
  check('empty is rejected', verifyJwt('', SECRET) === null)
  check('missing secret is rejected', verifyJwt(token, '') === null)

  // Tamper: re-encode the payload as a different user, keep the original signature.
  const [head, , sig] = token.split('.')
  const forgedBody = Buffer.from(JSON.stringify({ user_id: 'u_victim', username: 'alex', exp: now() + 999 })).toString('base64url')
  check('tampered payload is rejected', verifyJwt(`${head}.${forgedBody}.${sig}`, SECRET) === null)

  // alg-confusion: an unsigned token that declares alg:none. The classic hand-rolled-JWT hole.
  const noneHead = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')
  check('alg:none is rejected', verifyJwt(`${noneHead}.${forgedBody}.`, SECRET) === null)

  // A token signed correctly but claiming HS512 in its header — we only ever accept HS256.
  const hs512 = signJwt({ user_id: 'u_x', exp: now() + 100 }, SECRET)
  const [, b512, s512] = hs512.split('.')
  const badAlgHead = Buffer.from(JSON.stringify({ alg: 'HS512', typ: 'JWT' })).toString('base64url')
  check('mismatched alg header is rejected', verifyJwt(`${badAlgHead}.${b512}.${s512}`, SECRET) === null)

  const expired = signJwt({ user_id: 'u_abc', exp: now() - 1 }, SECRET)
  check('expired token is rejected', verifyJwt(expired, SECRET) === null)
  const noExp = signJwt({ user_id: 'u_abc' }, SECRET)
  check('token without exp is rejected', verifyJwt(noExp, SECRET) === null)
}

// ── open-redirect guard ───────────────────────────────────────────────────────
console.log('return-path guard')
{
  check('keeps a site-relative path', safeReturnPath('/arcade') === '/arcade')
  // Asserted against DEFAULT_RETURN, not a literal: the landing route moved play3d → voxel3d on
  // 2026-08-07 and three hardcoded copies had to move with it. What this test is actually about is
  // that a hostile `next` is REFUSED, not which page we fall back to.
  check('rejects absolute url', safeReturnPath('https://evil.example/x') === DEFAULT_RETURN)
  check('rejects protocol-relative', safeReturnPath('//evil.example') === DEFAULT_RETURN)
  check('rejects empty/null', safeReturnPath(null) === DEFAULT_RETURN && safeReturnPath('') === DEFAULT_RETURN)
}

// ── accounts + usernames (real sqlite) ────────────────────────────────────────
console.log('accounts store')
{
  const path = join(tmpdir(), `ather-accounts-oracle-${process.pid}.db`)
  try { unlinkSync(path) } catch { /* first run */ }
  _openAt(path)

  const a = upsertGoogleAccount('google-sub-1', 'a@example.com', null)
  check('new login creates an account', a.user_id.startsWith('u_') && a.username === null)

  const again = upsertGoogleAccount('google-sub-1', 'a@example.com', 'pic.png')
  check('same google sub returns the SAME user_id', again.user_id === a.user_id, `${a.user_id} vs ${again.user_id}`)
  check('re-login refreshes the avatar', getAccount(a.user_id)?.avatar === 'pic.png')

  const b = upsertGoogleAccount('google-sub-2', 'b@example.com', null)
  check('a different google sub is a different account', b.user_id !== a.user_id)
  check('ids are unique', newUserId() !== newUserId())

  check('too short is invalid', !checkUsername('ab').available)
  check('too long is invalid', !checkUsername('a'.repeat(17)).available)
  check('punctuation is invalid', !checkUsername('kael!').available)
  check('reserved is refused', !checkUsername('player').available)
  check('reserved is case-insensitive', !checkUsername('Admin').available)
  check('a good name is available', checkUsername('kael_v').available)

  const claim = claimUsername(a.user_id, 'Kael_V', 'alkin')
  check('claim succeeds', claim.ok === true)
  check('claim stores the name as typed', getAccount(a.user_id)?.username === 'Kael_V')
  check('claim stores the character', getAccount(a.user_id)?.character_id === 'alkin')

  check('lookup by name is case-insensitive', getAccountByUsername('kael_v')?.user_id === a.user_id)
  check('a taken name is unavailable to others', !checkUsername('kael_v').available)
  check('a taken name is available to its OWNER', checkUsername('kael_v', a.user_id).available)

  const stolen = claimUsername(b.user_id, 'KAEL_V')
  check('another account cannot claim it in a different case', stolen.ok === false)
  check('the loser keeps no username', getAccount(b.user_id)?.username === null)

  const renamed = claimUsername(a.user_id, 'veyra')
  check('a rename succeeds', renamed.ok === true && getAccount(a.user_id)?.username === 'veyra')
  check('the freed name is claimable', claimUsername(b.user_id, 'kael_v').ok === true)

  check('claiming a reserved name fails', claimUsername(b.user_id, 'system').ok === false)
  check('a failed claim leaves the old name intact', getAccount(b.user_id)?.username === 'kael_v')

  try { unlinkSync(path) } catch { /* leave it */ }
}

// ── friends ───────────────────────────────────────────────────────────────────
// The asserts that matter are the SYMMETRY ones: a friendship is stored as one directed
// row but read as an undirected relationship, so every read has to give both sides the
// same answer. A bug there means A sees a friend that B does not, and the invite gate
// downstream would then admit someone B never agreed to play with.
console.log('friends')
{
  const path = join(tmpdir(), `ather-friends-oracle-${process.pid}.db`)
  try { unlinkSync(path) } catch { /* first run */ }
  _openAt(path)

  const mk = (sub: string, name: string) => {
    const a = upsertGoogleAccount(sub, `${name}@example.com`, null)
    claimUsername(a.user_id, name)
    return a.user_id
  }
  const alex = mk('s-alex', 'serberus')
  const jin = mk('s-jin', 'jin')
  const mag = mk('s-mag', 'magii')

  check('nobody starts with friends', listFriends(alex).length === 0)
  check('unknown username is refused', !addFriend(alex, 'nobody_here').ok)
  check('adding yourself is refused', !addFriend(alex, 'serberus').ok)

  check('request sends', addFriend(alex, 'jin').ok)
  check('duplicate request is refused', !addFriend(alex, 'jin').ok)
  check('sender sees it as OUTGOING', listFriends(alex)[0]?.incoming === false)
  check('target sees it as INCOMING', listFriends(jin)[0]?.incoming === true)
  check('pending is not friendship', !areFriends(alex, jin))
  check('the target cannot be accepted BY the sender', !acceptFriend(alex, jin))

  check('target accepts', acceptFriend(jin, alex))
  check('friendship reads true both ways', areFriends(alex, jin) && areFriends(jin, alex))
  check('both lists show accepted', listFriends(alex)[0]?.status === 'accepted' && listFriends(jin)[0]?.status === 'accepted')
  check('accepted has no direction', listFriends(alex)[0]?.incoming === false && listFriends(jin)[0]?.incoming === false)
  check('already-friends is refused', !addFriend(alex, 'jin').ok)

  // Both people adding each other at once must converge on friendship, not two edges.
  check('mutual add: first direction opens', addFriend(alex, 'magii').ok)
  const crossed = addFriend(mag, 'serberus')
  check('mutual add: second direction ACCEPTS instead of duplicating', crossed.ok && crossed.accepted === true)
  check('mutual add makes them friends', areFriends(alex, mag))
  check('mutual add left exactly one row', listFriends(mag).filter(f => f.user_id === alex).length === 1)

  check('remove works', removeFriend(alex, jin))
  check('remove is symmetric', !areFriends(alex, jin) && !areFriends(jin, alex))
  check('removed friend is gone from BOTH lists', !listFriends(alex).some(f => f.user_id === jin) && !listFriends(jin).some(f => f.user_id === alex))
  check('removing a non-friend is a harmless no-op', removeFriend(alex, jin) === false)
  check('you can re-add after removing', addFriend(alex, 'jin').ok)

  // A nameless account is invisible: it cannot be found by name, and it must not surface as
  // a blank row in anyone's list.
  const ghost = upsertGoogleAccount('s-ghost', 'ghost@example.com', null)
  check('a nameless account cannot be added', !addFriend(alex, '').ok)
  check('a nameless account never appears in a list', !listFriends(ghost.user_id).length)

  try { unlinkSync(path) } catch { /* leave it */ }
}

console.log('\ncloud saves')
{
  const path = join(tmpdir(), `ather-saves-oracle-${process.pid}.db`)
  _openAt(path)
  const keeper = upsertGoogleAccount('s-keeper', 'keeper@example.com', null).user_id
  const other = upsertGoogleAccount('s-other', 'other@example.com', null).user_id

  check('no save reads null', getSave(keeper, 'shimmer') === null)
  putSave(keeper, 'shimmer', '{"v":1}')
  check('a save round-trips', getSave(keeper, 'shimmer')?.data === '{"v":1}')
  check('updated_at is stamped', (getSave(keeper, 'shimmer')?.updated_at ?? 0) > 0)
  putSave(keeper, 'shimmer', '{"v":2}')
  check('a push OVERWRITES (upsert, not insert)', getSave(keeper, 'shimmer')?.data === '{"v":2}')
  putSave(keeper, 'wallet', '{"marks":5}')
  check('games are separate slots', getSave(keeper, 'wallet')?.data === '{"marks":5}' && getSave(keeper, 'shimmer')?.data === '{"v":2}')
  check("another account's slot is empty", getSave(other, 'shimmer') === null)

  // Account deletion must take the garden with it — an orphaned save under a dead user_id
  // is both a privacy leak and a landmine for a future id collision.
  deleteAccount(keeper)
  check('deleting the account deletes its saves', getSave(keeper, 'shimmer') === null && getSave(keeper, 'wallet') === null)
  check("deletion left the other account's data alone", getAccount(other) !== null)

  try { unlinkSync(path) } catch { /* leave it */ }
}

// ── M496: erasure takes EVERY table's rows (lark 12-07a G4: the Magi + purse tables were all missed) ───────
// Seeds a row for two accounts in EVERY table of the DB (generic: from PRAGMA table_info, so a table added later is seeded
// too), deletes one, then sweeps every TEXT column of every table for the deleted id. Any row left = a table deleteAccount
// does not know. The other account's rows must all still be there, byte for byte.
console.log('\nerasure (M496)')
{
  const path = join(tmpdir(), `ather-erase-oracle-${process.pid}.db`)
  const d = _openAt(path)
  purseReady(); getCollection('__ready__'); getMyDeck('__ready__'); getStore('__ready__'); getDaily('__ready__')   // the lazily made tables
  const A = upsertGoogleAccount('e-a', 'a@example.com', null).user_id
  const B = upsertGoogleAccount('e-b', 'b@example.com', null).user_id
  const tables = (d.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as Array<{ name: string }>).map(r => r.name)
  type Col = { name: string; type: string; notnull: number; dflt_value: unknown; pk: number }
  const cols = (t: string) => d.prepare(`PRAGMA table_info(${t})`).all() as unknown as Col[]
  const USER_COLS = /^(user_id|a_id|b_id|host_id|invitee_id|proposed_by|member_id|buyer|seller|folded_by)$/
  const isUserTable = (t: string) => cols(t).some(c => USER_COLS.test(c.name))
  for (const t of ['magi_cards', 'magi_packets', 'magi_decks', 'magi_deck_current', 'magi_deck_list', 'magi_store_buys', 'magi_sleeves', 'magi_profile', 'magi_daily',
    'purses', 'purse_tables', 'purse_moves', 'purse_migrations', 'purse_anomalies']) check(`table ${t} exists in the oracle DB`, tables.includes(t))
  const seed = (t: string, u: string, other: string) => {
    const cs = cols(t).filter(c => !(c.pk && /INT/i.test(c.type) && cols(t).filter(x => x.pk).length === 1 && t !== 'purses'))
    const val = (c: Col): string | number => {
      if (c.name === 'quarter') return 'ne'
      if (c.name === 'b_id' || c.name === 'seller') return other   // the cross-party rows: A->B and B->A
      if (USER_COLS.test(c.name)) return u
      if (/INT/i.test(c.type)) return 1
      return `${c.name}:${u === A ? 'A' : 'B'}`   // never the id itself: the sweep below looks for the id
    }
    d.prepare(`INSERT OR IGNORE INTO ${t} (${cs.map(c => c.name).join(',')}) VALUES (${cs.map(() => '?').join(',')})`).run(...cs.map(val))
  }
  for (const t of tables) if (t !== 'accounts' && isUserTable(t)) { seed(t, A, B); seed(t, B, A) }
  // A second cluster B stands in alone but A folded: it must stand, with folded_by anonymised.
  d.prepare("INSERT INTO clusters (cluster_id, folded_by, created_at) VALUES ('c-shared', ?, 1)").run(A)
  d.prepare('DELETE FROM cluster_members WHERE cluster_id = ? AND user_id = ?').run('cluster_id:B', B)   // B: one cluster only (UNIQUE)
  d.prepare('DELETE FROM clusters WHERE cluster_id = ?').run('cluster_id:B')
  d.prepare("INSERT INTO cluster_members (cluster_id, quarter, user_id, joined_at) VALUES ('c-shared', 'nw', ?, 1)").run(B)
  const textCols = (t: string) => cols(t).filter(c => !/INT/i.test(c.type)).map(c => c.name)
  const rowsWith = (t: string, id: string) => {
    const tc = textCols(t)
    if (!tc.length) return [] as string[]
    return (d.prepare(`SELECT * FROM ${t} WHERE ${tc.map(c => `instr(${c}, ?) > 0`).join(' OR ')}`).all(...tc.map(() => id)) as unknown[]).map(r => JSON.stringify(r))
  }
  const seededA = tables.filter(t => rowsWith(t, A).length > 0)
  check('A was seeded into every Magi + purse table', ['magi_cards', 'magi_decks', 'purses', 'purse_anomalies', 'magi_profile'].every(t => seededA.includes(t)), seededA.join(','))
  const bBefore = new Map(tables.map(t => [t, rowsWith(t, B).filter(r => !r.includes(A))]))
  check('deleteAccount reports the account gone', deleteAccount(A) === true)
  for (const t of tables) {
    const left = rowsWith(t, A)
    check(`no row of the deleted account left in ${t}`, left.length === 0, left.slice(0, 2).join(' | '))
    const now = new Set(rowsWith(t, B))
    const lost = (bBefore.get(t) ?? []).filter(r => !now.has(r))
    check(`the other account's rows in ${t} are untouched`, lost.length === 0, lost.slice(0, 2).join(' | '))
  }
  const fills = d.prepare('SELECT buyer, seller FROM exchange_fills').all() as Array<{ buyer: string; seller: string }>
  check('a two-party fill keeps the other side and anonymises the deleted side',
    fills.some(f => f.buyer === ERASED_PARTY && f.seller === B) && fills.some(f => f.buyer === B && f.seller === ERASED_PARTY), JSON.stringify(fills))
  check('a cluster others still stand in stands, folder anonymised',
    (d.prepare("SELECT folded_by FROM clusters WHERE cluster_id = 'c-shared'").get() as { folded_by: string } | undefined)?.folded_by === ERASED_PARTY)
  check("A's own emptied cluster went with them (record + ledger)",
    !d.prepare('SELECT 1 FROM clusters WHERE cluster_id = ?').get('cluster_id:A') && !d.prepare('SELECT 1 FROM cluster_ledgers WHERE cluster_id = ?').get('cluster_id:A'))
  check('B can still read their Magi + purse', getPurse(B).marks === 1 && getCollection(B).total >= 1)
  check('the LAZY list names every Magi + purse table', LAZY_PLAYER_TABLES.length === 14)   // M511: + magi_deck_list; M503 s8: + magi_daily
  try { unlinkSync(path) } catch { /* leave it */ }
}

console.log(failures === 0 ? '\nPASS — accounts oracle clean' : `\nFAIL — ${failures} assertion(s)`)
process.exit(failures === 0 ? 0 : 1)
