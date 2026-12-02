// npx tsx src/app/shimmer/open/shared/party-flags.test.ts
// world-flagsync 12-01: a party fights under the HOST's flags (?champ2=1 / ?hollows2=1 / ?bubbles=1); solo, a page's own url.
import { localFlags, encodeFlags, decodeFlags, partyFlags, flagsDue, sameFlags, newFlagBox, tickFlags, RESEND_MS, type FightFlags } from './party-flags'
import { BUBBLES_DEFAULT } from './zone-owner'
import { CHAMP2_DEFAULT } from '../ather/champ2'
import { HOLLOWS2_DEFAULT } from '../ather/hollows2'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const ALL: FightFlags = { champ2: true, hollows2: true, bubbles: true }
const NONE: FightFlags = { champ2: false, hollows2: false, bubbles: false }

// (1) a url's flags
{
  ok(sameFlags(localFlags('?champ2=1&hollows2=1&bubbles=1'), ALL), 'all three on')
  ok(BUBBLES_DEFAULT === true && CHAMP2_DEFAULT === true && HOLLOWS2_DEFAULT === true && sameFlags(localFlags(''), ALL), 'bare url = all three ON (M348 + M357 + M358 shipped defaults, 12-02)')
  ok(sameFlags(localFlags('?champ2=0'), { ...ALL, champ2: false }), 'one flag off alone (the others at their default, on)')
  ok(sameFlags(localFlags('?bubbles=0'), { ...ALL, bubbles: false }), '?bubbles=0 turns only bubbles off')
  ok(sameFlags(localFlags('?champ2=0&hollows2=0&bubbles=0'), NONE), '=0 on all three = the old fight (the flag-off control legs)')
  ok(sameFlags(localFlags('?champ2=2&hollows2=x&bubbles=yes'), ALL), 'junk values fall back to the default (on)')
}
// (2) the wire: each combination round-trips; junk is no word
{
  for (let v = 0; v < 8; v++) { const f = { champ2: !!(v & 1), hollows2: !!(v & 2), bubbles: !!(v & 4) }; const d = decodeFlags(encodeFlags(f)); ok(!!d && sameFlags(d, f), `round trip ${v}`) }
  ok(encodeFlags(NONE).f === 0 && encodeFlags(ALL).f === 7, 'bits')
  for (const j of [null, undefined, 5, {}, { f: 'x' }, { f: 8 }, { f: -1 }, { f: 1.5 }]) ok(decodeFlags(j) === null, `junk ${JSON.stringify(j)}`)
}
// (3) whose flags run
{
  const heard = new Map<string, FightFlags>([['H', ALL]])
  // host on / guest off -> the guest runs on
  ok(sameFlags(partyFlags(NONE, true, 'G', 'H', heard), ALL), 'host on, guest bare: guest runs on')
  // host off / guest on -> the guest runs off in the party, on solo
  const off = new Map<string, FightFlags>([['H', NONE]])
  ok(sameFlags(partyFlags(ALL, true, 'G', 'H', off), NONE), 'host off, guest on: guest runs off in party')
  ok(sameFlags(partyFlags(ALL, false, 'G', '', off), ALL), 'guest on solo: on')
  ok(sameFlags(partyFlags(ALL, false, 'G', 'H', off), ALL), 'not sharing (mate left): own flags even with a stale host id')
  // the host runs its own, whatever it heard
  ok(sameFlags(partyFlags(NONE, true, 'H', 'H', new Map([['G', ALL]])), NONE), 'host runs its own url')
  ok(sameFlags(partyFlags(NONE, true, 'H', 'H', new Map([['H', ALL]])), NONE), 'host runs its own url even if its own word came back (an echo)')
  // not heard yet (or an older build that never says) = own
  ok(sameFlags(partyFlags(ALL, true, 'G', 'H', new Map()), ALL), 'host unheard: own flags')
  ok(sameFlags(partyFlags(NONE, true, 'G', 'H', new Map([['X', ALL]])), NONE), 'a non-host mate\'s flags never run')
  // mixed: each flag follows the host, not an OR of the party
  const mix = new Map<string, FightFlags>([['H', { champ2: true, hollows2: false, bubbles: true }]])
  ok(sameFlags(partyFlags({ champ2: false, hollows2: true, bubbles: false }, true, 'G', 'H', mix), { champ2: true, hollows2: false, bubbles: true }), 'per flag: the host\'s')
  // nobody sets a flag: everyone runs all-off (flag-off parties unchanged)
  ok(sameFlags(partyFlags(NONE, true, 'G', 'H', off), NONE), 'all bare: off')
}
// (4) when to say them
{
  ok(!flagsDue([], new Set(), 0, 1e9), 'nobody here: silent')
  ok(flagsDue(['A'], new Set(), 1000, 1000), 'a new mate: say now')
  ok(!flagsDue(['A'], new Set(['A']), 1000, 1000 + RESEND_MS - 1), 'told, inside the resend: silent')
  ok(flagsDue(['A'], new Set(['A']), 1000, 1000 + RESEND_MS), 'resend due')
  ok(flagsDue(['A', 'B'], new Set(['A']), 1000, 1001), 'a second mate joins: say now')
}
// (5) the layer's frame (tickFlags): two pages, words carried by hand as the relay would
{
  const H = newFlagBox(ALL), G = newFlagBox(NONE)   // host ?champ2=1&hollows2=1&bubbles=1, guest bare
  let t = tickFlags(G, false, 'G', '', [], 0)
  ok(!t.say && !t.changed && sameFlags(G.eff, NONE), 'guest alone: its own (off), nothing said')
  const th = tickFlags(H, true, 'H', 'H', ['G'], 100)
  ok(!!th.say && th.say.f === 7 && !th.changed && sameFlags(H.eff, ALL), 'host sees the guest: says 7 at once, runs its own')
  t = tickFlags(G, true, 'G', 'H', ['H'], 100)
  ok(!!t.say && t.say.f === 0 && !t.changed, 'guest says its bare word too; host not heard yet: still its own')
  G.heard.set('H', decodeFlags(th.say)!)
  t = tickFlags(G, true, 'G', 'H', ['H'], 116)
  ok(t.changed && sameFlags(G.eff, ALL) && !t.say, 'host heard: the bare guest runs all on (changed once, no word inside the resend)')
  t = tickFlags(G, true, 'G', 'H', ['H'], 132)
  ok(!t.changed && sameFlags(G.eff, ALL), 'steady: no change again')
  H.heard.set('G', NONE); const t2 = tickFlags(H, true, 'H', 'H', ['G'], 200)
  ok(!t2.changed && sameFlags(H.eff, ALL), 'the host never follows a guest\'s word')
  ok(!!tickFlags(H, true, 'H', 'H', ['G'], 100 + RESEND_MS).say, 'host says it again after RESEND_MS')
  t = tickFlags(G, false, 'G', '', [], 9000)
  ok(t.changed && sameFlags(G.eff, NONE) && G.told.size === 0, 'party gone: back to its own url, told forgotten')
  ok(!!tickFlags(G, true, 'G', 'H', ['H'], 9001).say && sameFlags(G.eff, ALL), 'back in: says at once, the host\'s heard word runs again')
  // host off, guest on: off in the party, on alone
  const H2 = newFlagBox(NONE), G2 = newFlagBox(ALL)
  G2.heard.set('H', decodeFlags(tickFlags(H2, true, 'H', 'H', ['G'], 0).say)!)
  ok(tickFlags(G2, true, 'G', 'H', ['H'], 0).changed && sameFlags(G2.eff, NONE), 'flagged guest under a bare host: runs off')
  ok(tickFlags(G2, false, 'G', '', [], 50).changed && sameFlags(G2.eff, ALL), 'same guest alone: on')
  // nobody flags: nothing ever changes
  const A = newFlagBox(NONE), B = newFlagBox(NONE); B.heard.set('A', decodeFlags(tickFlags(A, true, 'A', 'A', ['B'], 0).say)!)
  ok(!tickFlags(B, true, 'B', 'A', ['A'], 0).changed && !tickFlags(A, true, 'A', 'A', ['B'], 10).changed, 'bare party: no flag ever changes')
}
console.log(`party-flags: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
