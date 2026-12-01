// BETA M349: a name claimed after the page loaded reaches the chord without a leave + rejoin.
// Run: npx tsx src/lib/accounts/account-refresh.test.ts
//   · sameSession: a re-read that changed nothing keeps the old object (no socket churn); a new username is a change
//   · announceAccountChange: tells this page (ACCOUNT_EVENT) AND the site's other tabs (BroadcastChannel) to read it again
//   · peerName (play3d/multiplayer.ts): a known peer who rejoins under the same id with a new name is drawn by the NEW name;
//     a move (no name) keeps the one we had
import { sameSession, announceAccountChange, ACCOUNT_EVENT, type AccountSession } from './use-account'
import { peerName } from '../../app/shimmer/play3d/multiplayer'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

const s = (username: string | null): AccountSession => ({ user_id: 'u_1', username, character_id: null, avatar: null })
ok(sameSession(s('ash'), s('ash')), 'same account, same name = same (the object is kept)')
ok(!sameSession(s(null), s('ash')), 'a name claimed after sign-up = a change')
ok(!sameSession(s('ash'), s('birch')), 'a renamed account = a change')
ok(!sameSession(null, s(null)), 'signing in (null -> an account with no name yet) = a change')
ok(!sameSession(s('ash'), null), 'signing out = a change')
ok(sameSession(null, null), 'still signed out = same')
ok(!sameSession(s('ash'), { ...s('ash'), user_id: 'u_2' }), 'another account with the same name = a change')

ok(peerName('Traveler-ab12', 'dummy_ash') === 'dummy_ash', 'a join naming a known peer anew renames them')
ok(peerName('dummy_ash', undefined) === 'dummy_ash', 'a move (no name) keeps the name')
ok(peerName('dummy_ash', '') === 'dummy_ash' && peerName('dummy_ash', '  ') === 'dummy_ash', 'a blank name never blanks a known peer')
ok(peerName('dummy_ash', 42) === 'dummy_ash', 'a non-string name is ignored')

// the announce reaches this page and the site's other tabs
const g = globalThis as unknown as { window?: EventTarget }
g.window = new EventTarget()
let here = 0
g.window.addEventListener(ACCOUNT_EVENT, () => { here++ })
const other = new BroadcastChannel('ather-account')
const heard = new Promise<boolean>(res => { other.onmessage = () => res(true); setTimeout(() => res(false), 1500) })
announceAccountChange()
ok(here === 1, 'this page hears ACCOUNT_EVENT once')
void heard.then(h => {
  ok(h, "another tab's channel hears it")
  other.close()
  console.log(fails ? `\n${fails} FAIL` : '\nall pass')
  process.exit(fails ? 1 : 0)
})
