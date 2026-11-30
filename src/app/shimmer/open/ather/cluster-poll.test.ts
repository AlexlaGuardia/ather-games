// P1 11-30: a failed cluster poll must not read as a merge. Run: npx tsx src/app/shimmer/open/ather/cluster-poll.test.ts
import { clusterGained, pollUsable } from './cluster-poll'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

ok(pollUsable({ cluster: null }, { session: null }), 'a good read of "no cluster, signed out" is usable (objects, not null)')
ok(!pollUsable(null, { session: { user_id: 'a' } }) && !pollUsable({ cluster: null }, null), 'a failed cluster or session read is not')

ok(!clusterGained(null, 'a|b'), 'the first read is never a merge')
ok(clusterGained('a', 'a|b') && clusterGained('a|b', 'a|b|c') && clusterGained('', 'a|b'), 'a real gain is a merge')
ok(!clusterGained('a|b', 'a|b') && !clusterGained('a|b|c', 'a|b') && !clusterGained('a|b', ''), 'same / fewer / none: no merge')

// the hook + the page together, over a poll sequence: the members key the page sees after each poll, and whether it walked home
function run(polls: (string | null)[], guard = true) {
  let view = '', last: string | null = null, merges = 0
  for (const p of polls) {
    const cluster = p === null ? null : { members: p }
    if (!guard || pollUsable(cluster, {})) view = p ?? ''   // unguarded = the pre-fix hook: a failed read set view null ('' members)
    if (clusterGained(last, view)) merges++
    last = view
  }
  return merges
}
ok(run(['a|b', null, 'a|b', 'a|b']) === 0, 'a|b, FAILED (deploy 502), a|b: no merge = nobody is walked home')
ok(run(['a|b', null, null, 'a|b'], false) === 1, 'control: the pre-fix hook turns that same sequence into a false merge')
ok(run(['a', null, 'a|b']) === 1, 'a real join that lands after a failed read still merges')
console.log(fails ? `\n${fails} FAILED` : '\nall pass'); process.exit(fails ? 1 : 0)
