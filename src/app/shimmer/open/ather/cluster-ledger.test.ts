// BETA M161 oracle — run: npx tsx src/app/shimmer/open/ather/cluster-ledger.test.ts
// Alex 11-28: JOIN = UNION (every zone either keeper cleared, the higher clue count); LEAVE = EVERYTHING (her own + all the cluster
// earned while she was in). The pure half (cluster-ledger.ts) and the record (clusters.ts clusterLedger) against a real sqlite file.
import { unlinkSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { contribution, emptyLedger, intoInfection, intoSpread, parseLedger, unionLedger, LEDGER_CLUES, LEDGER_MAX_IDS, type ClusterLedger } from './cluster-ledger'
import { CLUES, freshInfection } from './infection'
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

// ── wiring (the page and the hook) ──
const pg = readFileSync(join(process.cwd(), 'src/app/shimmer/open/ather/page.tsx'), 'utf8'), hk = readFileSync(join(process.cwd(), 'src/app/shimmer/open/ather/use-cluster-ledger.tsx'), 'utf8')
ok(/useClusterLedger\(\{ on: !!cl0\.view\?\.members\.some\(m => m\.user_id === cl0\.me\)/.test(pg), 'the page syncs only while she stands in a cluster')
ok(/if \(m\.added\.length\) live\.current\.apply\(m\.s, m\.m\)/.test(hk) && /if \(i1 !== i0\) saveInfection\(i1\)/.test(hk), 'every reply is written into her own save (so leaving keeps it)')
ok(!/loadInfection|saveInfection/.test(pg), 'the page still never reads the infection save itself')

try { unlinkSync(path) } catch { /* tmp */ }
void (null as unknown as ClusterLedger)
console.log(failures ? `${failures} FAILED` : 'cluster-ledger: all pass')
process.exit(failures ? 1 : 0)
