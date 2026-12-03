// Run: npx tsx src/app/shimmer/open/shared/mailbox.test.ts
// BETA M405 s1: the mailbox store (pure half, shared/mailbox.ts) + the wiring that makes it a world feature.
import { readFileSync } from 'fs'
import { emptyMail, deliver, listMail, takeMail, takeAll, parseMail, loadMail, saveMail, deliverTo, MAIL_KEY, MAIL_DEBUG } from './mailbox'
import { newInv, countOf, SLOTS, type Inv } from './inventory'
import { KEEPER_KEY_SPECS } from '../../../../lib/keeper-key-specs'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const T = 1_700_000_000_000
const L = { key: 'a:letter', title: 'T1', body: 'B1', attach: [{ id: 'bait', n: 3 }] }
const P = { key: 'a:parcel', title: 'T2', attach: [{ id: 'sigil_blank', n: 1 }] }

// deliver + list
let m = deliver(emptyMail(), L, T)
ok(listMail(m).length === 1 && listMail(m)[0].title === 'T1' && listMail(m)[0].attach[0].n === 3, 'deliver: one entry, as given')
m = deliver(m, P, T + 1)
ok(listMail(m).map(x => x.mid).join() === 'a:letter,a:parcel', 'list: oldest first')
ok(deliver(m, L, T + 2) === m, '★ deliver is idempotent per key (an act beat that re-runs cannot double it)')
ok(deliver(m, { ...L, key: '' }, T) === m, 'no key = nothing delivered')

// take one
const inv0 = newInv(0)
const b0 = countOf(inv0, 'bait')
const r = takeMail(m, inv0, 'a:letter')
ok(!!r && countOf(r.inv, 'bait') === b0 + 3, 'take: the attachment lands in the bag')
ok(!!r && listMail(r.mail).length === 1 && listMail(r.mail)[0].mid === 'a:parcel', 'take: that entry leaves the box, the other stays')
ok(!!r && r.mail.kept.some(x => x.mid === 'a:letter'), 'take: the letter is kept (the keeper\'s letters)')
ok(!!r && takeMail(r.mail, r.inv, 'a:letter') === null, '★ no double-take: a taken entry is gone')
ok(!!r && deliver(r.mail, L, T) === r.mail, '★ a taken delivery is not delivered again')
ok(takeMail(m, inv0, 'nope') === null, 'an unknown entry = null')

// take all
const a = takeAll(m, inv0)
ok(listMail(a.mail).length === 0, 'take all: the box empties')
ok(countOf(a.inv, 'bait') === b0 + 3 && countOf(a.inv, 'sigil_blank') === countOf(inv0, 'sigil_blank') + 1, 'take all: both land in the bag')
ok(a.took.length === 2 && !a.full, 'take all: reports both, bag not full')
const a2 = takeAll(a.mail, a.inv)
ok(countOf(a2.inv, 'bait') === countOf(a.inv, 'bait') && a2.took.length === 0, '★ no double-take: take all twice adds nothing')

// a full bag: what does not fit stays in the box (never lost)
const full: Inv = { v: 1, slots: Array.from({ length: SLOTS }, () => ({ id: 'rock_x', n: 1 })) }
const f = takeMail(m, full, 'a:letter')
ok(!!f && f.full && listMail(f.mail).find(x => x.mid === 'a:letter')?.attach[0].n === 3, 'full bag: the attachment stays in the box')
ok(!!f && !f.mail.kept.some(x => x.mid === 'a:letter'), 'full bag: not kept yet')

// per-keeper isolation (the save, keyed by keeper)
const mem = new Map<string, string>()
const S = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) } }
deliverTo('kA', L, S, T)
ok(listMail(loadMail('kA', S)).length === 1, 'keeper A: delivered')
ok(listMail(loadMail('kB', S)).length === 0, '★ keeper B: nothing (per keeper)')
ok(listMail(loadMail(null, S)).length === 0, 'the anonymous keeper: nothing')
const tA = takeAll(loadMail('kA', S), inv0); saveMail('kA', tA.mail, S)
ok(listMail(loadMail('kA', S)).length === 0, 'A took it: A empty after a reload')
deliverTo('kB', L, S, T)
ok(listMail(loadMail('kB', S)).length === 1, '★ the same key still reaches B (sent is per keeper)')
ok([...mem.keys()].every(k => k.endsWith(MAIL_KEY)) && mem.size === 2, 'one saved key per keeper')

// survives a reload; junk = empty
ok(listMail(parseMail(JSON.parse(JSON.stringify(m)))).length === 2, 'round-trips through JSON')
ok(listMail(parseMail(null)).length === 0 && listMail(parseMail({ v: 1, box: [{ mid: 1 }] })).length === 0, 'junk save = empty box')
ok(KEEPER_KEY_SPECS.some(s => s.base === MAIL_KEY), 'MAIL_KEY is in KEEPER_KEY_SPECS (per keeper, cloud-saved)')

// the debug deliveries are placeholders only (no canon contents yet: the rifle, the keys, Kael's note wait on @lark + the act slice)
ok(MAIL_DEBUG.length === 2 && MAIL_DEBUG.every(d => d.lark && d.key.startsWith('debug:') && d.title.includes('@lark')), 'debug mail = 2 placeholders marked for @lark')

// wiring: the continent mounts the mailbox at Kael's yard, debug delivery is owner-gated
const page = readFileSync(new URL('../continent/page.tsx', import.meta.url), 'utf8')
ok(page.includes('<Mailbox ') && page.includes('MAIL_DEED'), 'the continent mounts the mailbox')
const prop = readFileSync(new URL('../continent/mailbox.tsx', import.meta.url), 'utf8')
ok(/isOwner && [^\n]*maildebug/.test(prop), 'debug delivery is owner-only (?maildebug=1)')

console.log(`mailbox: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
