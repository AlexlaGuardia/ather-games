// BETA M161 oracle — run: npx tsx src/app/shimmer/open/ather/cluster-ledger.test.ts
// Alex 11-28: JOIN = UNION (every zone either keeper cleared, the higher clue count); LEAVE = EVERYTHING (her own + all the cluster
// earned while she was in). The pure half (cluster-ledger.ts) and the record (clusters.ts clusterLedger) against a real sqlite file.
import { unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { contribution, emptyLedger, infectOf, intoInfection, intoSpread, mergeInfect, parseLedger, unionLedger, LEDGER_CLUES, LEDGER_MAX_IDS, type ClusterLedger, type LedgerInfect } from './cluster-ledger'
import { CLUES, freshInfection, step, INFECT_WEEK_MS, type Infection } from './infection'
import { freshSpread, type SpreadState } from './spread'
import { freshMap, type SpreadMap } from './spread-map'
import { _openAt, accountsDb, upsertGoogleAccount, claimUsername, addFriend, acceptFriend } from '@/lib/accounts/db'
import * as C from '@/lib/accounts/clusters'

let failures = 0
const ok = (c: boolean, m: string) => { if (!c) { failures++; console.log(`  FAIL  ${m}`) } }

ok(LEDGER_CLUES === CLUES, 'the ledger caps the clue count at infection.ts CLUES')

// a keeper's save: clear zones (seen = when tend() stamped the clear), a clue count
const save = (clean: Record<string, number>, told = 0): { s: SpreadState; m: SpreadMap; told: number } => {
  const s = { ...freshSpread(1000), at: 1000, clean: Object.keys(clean).sort() }
  return { s, m: { ...freshMap(), seen: { ...clean } }, told }
}
const A = save({ 'z1,1': 100, 'z1,2': 200 }, 2), B = save({ 'z1,2': 150, 'z5,5': 300 }, 4)
const la = contribution(A.s, A.m, A.told), lb = contribution(B.s, B.m, B.told)
ok(JSON.stringify(la.clean) === '{"z1,1":100,"z1,2":200}' && la.told === 2, 'a contribution: her clear zones, stamped when cleared, and her clue count')

// ── JOIN = UNION ──
const u = unionLedger(la, lb)
ok(Object.keys(u.clean).join() === 'z1,1,z1,2,z5,5', `★ union: every zone either keeper cleared (${Object.keys(u.clean)})`)
ok(u.told === 4, '★ the clue count is the higher of the two')
ok(u.clean['z1,2'] === 200, 'a zone both cleared carries the later clear')
ok(JSON.stringify(unionLedger(lb, la)) === JSON.stringify(u), 'order does not matter')
ok(JSON.stringify(unionLedger(u, u)) === JSON.stringify(u) && JSON.stringify(unionLedger(u, emptyLedger())) === JSON.stringify(u), 'merging again changes nothing (idempotent), nothing adds nothing')

// ── back into each member's own save ──
{ const r = intoSpread(A.s, A.m, u)
  ok(r.added.join() === 'z5,5' && r.s.clean.join() === 'z1,1,z1,2,z5,5', `★ A's own save takes B's clear (${r.added})`)
  ok(r.m.seen['z5,5'] === 300 && r.s.at === 1000, 'stamped at the clear\'s own time (as tend() would)')
  const again = intoSpread(r.s, r.m, u); ok(again.s === r.s && again.m === r.m && !again.added.length, 'nothing new: the same objects back (no re-render, no write)') }
{ const r = intoSpread(B.s, B.m, u); ok(r.added.join() === 'z1,1' && r.s.clean.length === 3, '★ and B\'s takes A\'s') }
{ const m: SpreadMap = { ...A.m, grey: { 'z5,5': 400 } }, r = intoSpread(A.s, m, u)
  ok(!r.added.includes('z5,5'), 'a zone the grey took back on her ground AFTER that clear stays grey (spread-map\'s rule)')
  const r2 = intoSpread(A.s, m, unionLedger(u, { v: 1, clean: { 'z5,5': 500 }, told: 0 }))
  ok(r2.added.includes('z5,5') && r2.m.grey['z5,5'] === undefined, 'a LATER clear by anyone clears it again (grey dropped)') }
{ const m: SpreadMap = { ...A.m, lost: { 'z5,5': { at: 1, season: 1 } } }
  ok(!intoSpread(A.s, m, u).added.length, 'a zone lost here (neglect) stays lost')
  ok(!('z5,5' in contribution({ ...A.s, clean: [...A.s.clean, 'z5,5'] }, m, 0).clean), 'and a lost zone is never sent') }
{ const i0 = { ...freshInfection(1), told: 2, assigned: 2 }, i1 = intoInfection(i0, u)
  ok(i1.told === 4 && i1.assigned === 4, '★ her clue count rises to the cluster\'s')
  const hi = { ...freshInfection(1), told: 5, assigned: 6 }; ok(intoInfection(hi, u) === hi, 'a higher count of her own is never lowered (same object)') }


// ══ s2 (Alex 11-28 "share both"): GREY RETAKES + SETTLEMENT INFECTION ══
{ // retakes travel: A's grey takes z1,2 back at 700 (after every clear of it) -> lost for the whole cluster
  const aM: SpreadMap = { ...A.m, grey: { 'z1,2': 700 } }, aS = { ...A.s, clean: ['z1,1'] }
  const la2 = contribution(aS, aM, 2)
  ok(la2.grey?.['z1,2'] === 700 && !('z1,2' in la2.clean), 's2: a contribution carries her retakes, when they happened')
  const u2 = unionLedger(u, la2)
  ok(u2.grey?.['z1,2'] === 700 && u2.clean['z1,2'] === 200, 's2: the record keeps the later retake beside the earlier clear')
  const rb = intoSpread(B.s, B.m, u2)
  ok(rb.retaken.join() === 'z1,2' && !rb.s.clean.includes('z1,2') && rb.m.grey['z1,2'] === 700, `★ s2: a zone retaken for A is retaken in B's save (${rb.retaken})`)
  ok(!rb.added.includes('z1,2'), 's2: and it is not handed back as a clear')
  const again = intoSpread(rb.s, rb.m, u2); ok(again.s === rb.s && again.m === rb.m, 's2: applied once (same objects back)')
  const u3 = unionLedger(u2, { v: 1, clean: { 'z1,2': 900 }, told: 0 })
  const rb2 = intoSpread(rb.s, rb.m, u3)
  ok(rb2.added.includes('z1,2') && rb2.m.grey['z1,2'] === undefined, 's2: a LATER clear by anyone wins it back for all')
  const early = intoSpread(B.s, B.m, unionLedger(u, { v: 1, clean: {}, told: 0, grey: { 'z1,2': 120 } }))
  ok(!early.retaken.length, 's2: a retake OLDER than her own clear does not undo it (latest wins)')
  // lost zones (neglect.ts): lost for the whole cluster, this season
  const lostL = unionLedger(u, { v: 1, clean: {}, told: 0, lost: { 'z5,5': { at: 800, season: 3 } } })
  const rl = intoSpread(B.s, B.m, lostL, 3)
  ok(rl.fell.join() === 'z5,5' && rl.m.lost?.['z5,5']?.season === 3 && !rl.s.clean.includes('z5,5'), '★ s2: a zone lost for A is lost in B\'s save')
  ok(!intoSpread(B.s, B.m, lostL, 4).fell.length, 's2: a lost zone of another season is not (the Core breathed it back)')
  ok(!unionLedger(lostL, { v: 1, clean: {}, told: 0, lost: { 'z7,7': { at: 1, season: 4 } } }).lost?.['z5,5'], 's2: the record keeps only the newest season\'s lost zones') }

// settlement infection: two different states
const inf = (o: Partial<Infection>): Infection => ({ ...freshInfection(2), next: 5000, ...o })
const act = (id: string, at: number, online = 0, clue = 1) => ({ id, at, online, clue, sent: ['start' as const] })
{ const a = infectOf(inf({ saved: ['s1-1'], lost: ['s2-2'], active: act('s3-3', 100, 50, 3), next: 9000 }))
  const b = infectOf(inf({ saved: ['s2-2'], lost: ['s1-1', 's3-3'], next: 7000 }))
  const j = mergeInfect(a, b, true)!
  ok(j.saved.join() === 's1-1,s2-2', `★ s2 JOIN: saved beats held beats lost per place: saved (${j.saved})`)
  ok(j.active?.id === 's3-3' && !j.lost.includes('s3-3'), '★ s2 JOIN: a place held by one and lost by the other is held')
  ok(j.active?.online === 50 && j.active.at === 100 && j.next === 9000, 's2 JOIN: the clock comes from the keeper whose state won; next = the later')
  ok(!j.lost.length, 's2 JOIN: nothing stays lost that one of them saved or holds')
  ok(JSON.stringify(mergeInfect(b, a, true)) === JSON.stringify(j), 's2: order does not matter')
  // in the cluster a place only moves forward: held -> lost by one = lost for all
  const s = mergeInfect(a, b, false)!
  ok(!s.active && s.lost.join() === 's3-3', '★ s2 IN THE CLUSTER: a place one keeper lost is lost for all (it was held)')
  // two different held places
  const h1 = infectOf(inf({ active: act('s4-4', 100, 900, 2) })), h2 = infectOf(inf({ active: act('s5-5', 300, 10, 2) }))
  ok(mergeInfect(h1, h2, true)!.active?.id === 's5-5', 's2 JOIN: two held places keep the one with the more time left')
  ok(mergeInfect(h1, h2, false)!.active?.id === 's4-4', 's2 IN THE CLUSTER: two held places keep the one held first')
  ok(mergeInfect(infectOf(inf({ active: act('s4-4', 100, 900) })), infectOf(inf({ active: act('s4-4', 120, 400) })), false)!.active?.online === 900, 's2: the same place held on both: the clock that ran furthest')
  ok(mergeInfect(infectOf(freshInfection(3)), h1, true)!.season === 3, 's2: a newer season wins whole') }
{ // into her own save
  const rec: LedgerInfect = { season: 2, next: 9000, active: { id: 's3-3', at: 100, online: 50, clue: 3 }, saved: ['s1-1', 's2-2'], lost: [] }
  const l: ClusterLedger = { ...emptyLedger(), told: 2, infect: rec }
  const mine = inf({ saved: ['s2-2'], lost: ['s3-3'], told: 2, assigned: 2 })
  const got = intoInfection(mine, l, infectOf(mine))
  ok(got.active?.id === 's3-3' && got.saved.join() === 's1-1,s2-2' && !got.lost.length && got.next === 9000, '★ s2: B adopts the cluster\'s one state (unchanged since she sent = the JOIN result lands)')
  ok(JSON.stringify(got.active?.sent) === '[]' && got.assigned === 3, 's2: a place newly held here pings for her (own sent), its clue assigned')
  ok(intoInfection(got, l, infectOf(got)) === got, 's2: nothing new: the same object back')
  // her own clock moved while the request was out (step set `next` on its first tick): still the JOIN result, next = the later
  const ticked = { ...mine, next: 12000 }
  const gt = intoInfection(ticked, l, infectOf(mine))
  ok(gt.active?.id === 's3-3' && !gt.lost.length && gt.next === 12000, `★ s2: a clock that moved during the request is not a step: the JOIN result still lands (prod 11-28) (${JSON.stringify(infectOf(gt))})`)
  // her save moved while the request was out (she lost s3-3 just now): her newer step is kept, never undone
  const moved = { ...got, active: null, lost: ['s3-3'] }
  const kept = intoInfection(moved, l, infectOf(got))
  ok(!kept.active && kept.lost.includes('s3-3'), '★ s2: a step she made while the request was out is not undone by the reply')
  // the clock keeps running on both: max
  const run = { ...got, active: { ...got.active!, online: 70 } }
  ok(intoInfection(run, l, infectOf(got)).active?.online === 70, 's2: her clock never runs back')
  const other = freshInfection(1); ok(intoInfection(other, { ...l, told: 0 }, null) === other, 's2: a record of another season changes nothing')
  // the infection rules still run on the shared state (step reads it as her own)
  const st = step(got, { season: 2, now: 100 + INFECT_WEEK_MS + 1, played: 1000, known: [], rng: () => 0, mayStart: true, mayLose: true } as Parameters<typeof step>[1])
  ok(st.s.active?.id === 's3-3' && st.events.some(e => e.kind === 'start'), 's2: her own infection rules run on the shared place (no new rules)') }

// ── parse: someone else's bytes ──
ok(parseLedger(null) === null && parseLedger({ v: 2, clean: {} }) === null && parseLedger({ v: 1, clean: [] }) === null, 'not a ledger: null')
{ const p = parseLedger({ v: 1, clean: { 'z1,1': 5.7, 'bad id!': 1, 'z2,2': -1, 'z3,3': 'x', ['a'.repeat(60)]: 1 }, told: 99 })!
  ok(JSON.stringify(p) === '{"v":1,"clean":{"z1,1":5},"told":7}', `bad entries dropped, told capped (${JSON.stringify(p)})`) }
{ const big: Record<string, number> = {}; for (let k = 0; k < LEDGER_MAX_IDS + 50; k++) big[`z${k},0`] = 1
  ok(Object.keys(parseLedger({ v: 1, clean: big, told: 0 })!.clean).length === LEDGER_MAX_IDS, 'capped at LEDGER_MAX_IDS') }

// ── the record (clusters.ts) ──
const path = join(tmpdir(), `cluster-ledger-${process.pid}.db`)
_openAt(path)
const mk = (n: string) => { const a = upsertGoogleAccount(`g-${n}`, null, null); claimUsername(a.user_id, n); return a.user_id }
const [ash, birch, ed] = ['ash_', 'birch', 'eddy'].map(mk)
addFriend(ash, 'birch'); acceptFriend(birch, ash)
ok(!C.clusterLedger(ash, la).ok, 'outside a cluster: no ledger (nothing written)')
const f = C.foldCluster(ash, 'ne', true, 1, 0); const cid = f.ok ? f.value.cluster_id : ''
const r0 = C.clusterLedger(ash, la); ok(r0.ok && JSON.stringify(r0.value) === JSON.stringify(la), 'one keeper: the record is hers')
C.offerQuarter(ash, 'birch', 'nw'); C.answerOffer(birch, cid, 'nw', true, 2, 0)
const rb = C.clusterLedger(birch, lb)
ok(rb.ok && JSON.stringify(rb.value) === JSON.stringify(u), `★ JOIN = UNION on the record (${rb.ok ? JSON.stringify(rb.value) : ''})`)
const ra = C.clusterLedger(ash, null); ok(ra.ok && JSON.stringify(ra.value) === JSON.stringify(u), '★ and A reads the same one record')
// A clears z9,9 -> B's next sync hears it
{ const a2 = intoSpread(A.s, A.m, u), s = { ...a2.s, clean: [...a2.s.clean, 'z9,9'].sort() }, m = { ...a2.m, seen: { ...a2.m.seen, 'z9,9': 900 } }
  C.clusterLedger(ash, contribution(s, m, 4)) }
let bSave = intoSpread(B.s, B.m, u)
{ const r = C.clusterLedger(birch, contribution(bSave.s, bSave.m, 4)); ok(r.ok && r.value.clean['z9,9'] === 900, '★ A clears a zone: B\'s next sync has it')
  if (r.ok) bSave = intoSpread(bSave.s, bSave.m, r.value)
  ok(bSave.s.clean.includes('z9,9'), 'and it is written into B\'s own save') }
ok(!C.clusterLedger(ed, la).ok, '★★ a stranger reads and writes nothing')
// ── LEAVE = EVERYTHING ──
ok(C.takeBackCorner(birch).ok, 'B takes back her corner')
ok(bSave.s.clean.join() === 'z1,1,z1,2,z5,5,z9,9', `★ B keeps her own + the union + A's new clear (${bSave.s.clean})`)
ok(!C.clusterLedger(birch, null).ok, 'B, out: no cluster ledger to read')
{ const r = C.clusterLedger(ash, null); ok(r.ok && Object.keys(r.value.clean).length === 4 && r.value.told === 4, 'A keeps all (the record stands for who stays)') }
C.takeBackCorner(ash)
{ ok(!(accountsDb().prepare('SELECT 1 FROM cluster_ledgers WHERE cluster_id = ?').get(cid)), 'nobody left: the record goes with the cluster') }


// ── s2 on the record: JOIN = the better state per place, then a change by one shows for the other, LEAVE keeps it ──
{ const [cedar, dove] = ['cedar', 'dovey'].map(mk)
  addFriend(cedar, 'dovey'); acceptFriend(dove, cedar)
  const f2 = C.foldCluster(cedar, 'ne', true, 1, 1000); const cid2 = f2.ok ? f2.value.cluster_id : ''
  const sv = save({ 'z2,2': 100 })
  let cInf = inf({ saved: ['s1-1'], lost: ['s2-2'], active: act('s3-3', 100, 50, 3), told: 2, assigned: 3 })
  let dInf = inf({ saved: ['s2-2'], lost: ['s1-1', 's3-3'], told: 1, assigned: 1 })
  const post = (u: string, i: Infection, now: number) => { const sent = infectOf(i), r = C.clusterLedger(u, contribution(sv.s, sv.m, i.told, i), now); return r.ok ? intoInfection(i, r.value, sent) : i }
  C.clusterLedger(cedar, contribution(sv.s, sv.m, 0), 1500)   // a send before her season loaded (no infection) does not spend her join
  cInf = post(cedar, cInf, 2000)
  C.offerQuarter(cedar, 'dovey', 'nw'); C.answerOffer(dove, cid2, 'nw', true, 2, 3000)
  C.clusterLedger(dove, contribution(sv.s, sv.m, 0), 3500)
  dInf = post(dove, dInf, 4000)
  ok(dInf.saved.join() === 's1-1,s2-2' && dInf.active?.id === 's3-3' && !dInf.lost.length, `★ s2 record JOIN: two different settlement states merge per place, saved > held > lost (${JSON.stringify(infectOf(dInf))})`)
  cInf = post(cedar, cInf, 5000)
  ok(JSON.stringify(infectOf(cInf)) === JSON.stringify(infectOf(dInf)), '★ s2 record: both see one state')
  // a change by one: cedar's clock runs out on s3-3 (step's own rule) -> lost; dove's next sync has it
  const r = step(cInf, { season: 2, now: 100 + 2 * INFECT_WEEK_MS, played: 15000, known: [], rng: () => 0, mayStart: false, mayLose: true } as Parameters<typeof step>[1])
  cInf = { ...r.s, active: r.s.active ? { ...r.s.active, online: INFECT_WEEK_MS } : null }
  const r2 = step(cInf, { season: 2, now: 100 + 2 * INFECT_WEEK_MS + 1, played: 1, known: [], rng: () => 0, mayStart: false, mayLose: true } as Parameters<typeof step>[1])
  cInf = r2.s
  ok(!cInf.active && cInf.lost.includes('s3-3'), '(cedar lost s3-3 by her own clock)')
  cInf = post(cedar, cInf, 6000)
  dInf = post(dove, dInf, 7000)
  ok(!dInf.active && dInf.lost.includes('s3-3'), '★ s2 record: a change by one (a held place lost) shows for the other, not reverted by her stale held')
  // dove leaves and keeps it
  ok(C.takeBackCorner(dove).ok, 'dove takes back her corner')
  ok(!C.clusterLedger(dove, null).ok && dInf.saved.join() === 's1-1,s2-2' && dInf.lost.join() === 's3-3', '★ s2 LEAVE: she keeps the cluster\'s state as of the leave')
  const back = C.clusterLedger(cedar, null, 8000)
  ok(back.ok && back.value.infect?.lost.join() === 's3-3' && !('by' in back.value), 's2: cedar keeps it on the record; the join stamps never leave the server')
  C.takeBackCorner(cedar) }

// ── s2b (prod 11-28): the JOINER sends first, then the asker's join lands; the joiner's next send still carries her old loss of the
// place the asker holds. She had not seen the asker's join yet, so it merges by the JOIN rule: the held place stays held for both. ──
{ const [elm, fern] = ['elmmy', 'fernn'].map(mk), T = Date.now() + 60_000   // the join stamps run on the server's clock (joined_at): sends after it
  addFriend(elm, 'fernn'); acceptFriend(fern, elm)
  const f3 = C.foldCluster(elm, 'ne', true, 1, 10000); const cid3 = f3.ok ? f3.value.cluster_id : ''
  const sv = save({ 'z3,3': 100 })
  let eInf = inf({ saved: ['s1-1'], lost: ['s2-2'], active: act('s3-3', 100, 50, 3), told: 2, assigned: 3 })
  let fInf = inf({ saved: ['s2-2'], lost: ['s1-1', 's3-3'], told: 1, assigned: 1 })
  const post = (u: string, i: Infection, now: number) => { const sent = infectOf(i), r = C.clusterLedger(u, contribution(sv.s, sv.m, i.told, i), now); return r.ok ? intoInfection(i, r.value, sent) : i }
  C.offerQuarter(elm, 'fernn', 'nw'); C.answerOffer(fern, cid3, 'nw', true, 2, 11000)
  fInf = post(fern, fInf, T + 12000)   // the joiner first: the record is hers (s3-3 lost)
  eInf = post(elm, eInf, T + 13000)    // the asker's join: s3-3 held beats lost
  ok(eInf.active?.id === 's3-3', `(the asker's join keeps s3-3 held: ${JSON.stringify(infectOf(eInf))})`)
  fInf = post(fern, fInf, T + 14000)   // her save still says s3-3 lost (she had not seen the asker's join)
  ok(fInf.active?.id === 's3-3' && !fInf.lost.length && fInf.saved.join() === 's1-1,s2-2', `★ s2b her stale loss does not undo the other's join: s3-3 held for her (${JSON.stringify(infectOf(fInf))})`)
  eInf = post(elm, eInf, T + 15000)
  ok(JSON.stringify(infectOf(eInf)) === JSON.stringify(infectOf(fInf)), `★ s2b both see one state (${JSON.stringify(infectOf(eInf))})`)
  // and then a real loss by one still travels (the catch-up never re-stamps, so later sends merge as in the cluster)
  eInf = { ...eInf, active: null, lost: [...eInf.lost, 's3-3'] }
  eInf = post(elm, eInf, T + 16000); fInf = post(fern, fInf, T + 17000)
  ok(!fInf.active && fInf.lost.includes('s3-3') && !eInf.active, `★ s2b after the catch-up a loss by one shows for the other, not reverted by her stale held (${JSON.stringify(infectOf(fInf))})`)
  C.takeBackCorner(fern); C.takeBackCorner(elm) }

// ── wiring (the page and the hook) ──
const pg = readFileSync(join(process.cwd(), 'src/app/shimmer/open/ather/page.tsx'), 'utf8'), hk = readFileSync(join(process.cwd(), 'src/app/shimmer/open/ather/use-cluster-ledger.tsx'), 'utf8')
ok(/useClusterLedger\(\{ on: !!cl0\.view\?\.members\.some\(m => m\.user_id === cl0\.me\)/.test(pg), 'the page syncs only while she stands in a cluster')
ok(/if \(m\.added\.length \|\| m\.retaken\.length \|\| m\.fell\.length\) live\.current\.apply\(m\.s, m\.m\)/.test(hk) && /if \(i1 !== i0\) saveInfection\(i1\)/.test(hk), 'every reply (clears, s2 retakes + lost zones, the infection) is written into her own save (so leaving keeps it)')
ok(/contribution\(s, smap\(\), inf\?\.told \?\? 0, inf\)/.test(hk) && /intoSpread\(s1, live\.current\.smap\(\), l, sn1\)/.test(hk), 's2: the hook sends her infection and reads lost zones for her season')
ok(!/loadInfection|saveInfection/.test(pg), 'the page still never reads the infection save itself')

try { unlinkSync(path) } catch { /* tmp */ }
void (null as unknown as ClusterLedger)
console.log(failures ? `${failures} FAILED` : 'cluster-ledger: all pass')
process.exit(failures ? 1 : 0)
