// Cluster record oracle — run: npx tsx src/lib/accounts/clusters.test.ts
// The guards canon wrote against the landlord, asserted against a real sqlite file.
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, accountsDb, upsertGoogleAccount, claimUsername, addFriend, acceptFriend, deleteAccount } from './db'
import * as C from './clusters'

let failures = 0
const check = (label: string, ok: boolean, detail = '') => { if (!ok) { failures++; console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`) } }

const path = join(tmpdir(), `clusters-${process.pid}.db`)
_openAt(path)
const mk = (name: string) => { const a = upsertGoogleAccount(`g-${name}`, null, null); claimUsername(a.user_id, name); return a.user_id }
const friends = (a: string, b: string, bName: string) => { addFriend(a, bName); acceptFriend(b, a) }
const [alex, bo, cy, di, ed] = ['alex', 'bo_', 'cyn', 'dia', 'eddy'].map(mk)
friends(alex, bo, 'bo_'); friends(alex, cy, 'cyn'); friends(bo, cy, 'cyn'); friends(alex, di, 'dia')

// §1 folding takes Enchant; one cluster per keeper.
check('no Enchant, no fold', !C.foldCluster(alex, 'ne', false, 1, 0).ok)
const f = C.foldCluster(alex, 'ne', true, 1337, 2)
check('Enchant folds', f.ok && f.value.members.length === 1 && f.value.members[0].quarter === 'ne')
check('one cluster per keeper', !C.foldCluster(alex, 'sw', true, 1, 0).ok)
const cid = f.ok ? f.value.cluster_id : ''

// §2 offers: friends only, open quarter only.
check('a stranger cannot be offered', !C.offerQuarter(alex, 'eddy', 'sw').ok)
check('a taken quarter cannot be offered', !C.offerQuarter(alex, 'bo_', 'ne').ok)
check('a friend can', C.offerQuarter(alex, 'bo_', 'sw').ok)
check('one offer per quarter', !C.offerQuarter(alex, 'cyn', 'sw').ok)

// §3 ★ bo accepts: alex (the only member) offered, so the yes is complete.
const a1 = C.answerOffer(bo, cid, 'sw', true, 42, 1)
check('★ two keepers: the offer fills', a1.ok && a1.value?.members.length === 2)

// §4 ★★ EVERYONE'S YES: alex offers cyn; bo has not said yes, so cyn cannot fill it yet.
check('alex offers cyn', C.offerQuarter(alex, 'cyn', 'nw').ok)
{
  const inv = C.invitesFor(cy)
  check('★ the invitee sees who is in and how many yes are left', inv.length === 1 && inv[0].keepers.join() === 'alex,bo_' && inv[0].waiting === 1, JSON.stringify(inv))
  check('⛔ and nothing role-shaped', !/leader|owner|founder|head|admin|host|folded/i.test(JSON.stringify(Object.keys(inv[0]))))
  check('a keeper with no offer sees none', C.invitesFor(ed).length === 0)
}
const early = C.answerOffer(cy, cid, 'nw', true, 7, 0)
check('★★ you cannot give away someone else\'s corner — bo has not said yes', !early.ok && /Waiting on 1/.test(early.ok ? '' : early.error))
check('bo says yes', C.consentOffer(bo, 'nw').ok)
check('★ now cyn fills it', (() => { const r = C.answerOffer(cy, cid, 'nw', true, 7, 0); return r.ok && r.value?.members.length === 3 })())

// §5 a decline drops the offer; nobody else is touched.
C.offerQuarter(alex, 'dia', 'se')
check('dia declines', C.answerOffer(di, cid, 'se', false, 0, 0).ok)
check('the offer is gone, the members stand', (() => { const v = C.getCluster(alex)!; return v.offers.length === 0 && v.members.length === 3 })())

// §6 ⛔ GUARD 1: nobody can remove anyone. The module exports no such verb, and taking back your own
// corner touches only you.
const verbs = Object.keys(C).filter(k => typeof (C as Record<string, unknown>)[k] === 'function')
check('⛔ no export can remove another keeper', !verbs.some(v => /remove|kick|evict|expel|ban|transfer/i.test(v)), verbs.join(','))
// the open world's gardens (2026-11-15): same rules as the voxel snapshots
check('a member stores their Ather garden', C.putGarden(bo, '{"v":1,"owned":["4,4"]}').ok)
check('a mate reads it, by quarter and name', Object.values(C.mateGardens(alex)).some(g => g!.data.includes('4,4')))
check('nobody gets their own garden back as a mate', Object.keys(C.mateGardens(bo)).every(q => C.mateGardens(bo)[q as 'ne']!.data !== '{"v":1,"owned":["4,4"]}' || false))
check('★★ a stranger reads no gardens', Object.keys(C.mateGardens(ed)).length === 0)
check('a stranger cannot store one', !C.putGarden(ed, '{"v":1,"owned":[]}').ok)
check('bo takes back their corner', C.takeBackCorner(bo).ok)
check('★ only bo left — alex and cyn still stand', (() => { const v = C.getCluster(alex)!; return v.members.length === 2 && !v.members.some(m => m.user_id === bo) })())
check('the reopened quarter is simply open', C.getCluster(alex)!.members.every(m => m.quarter !== 'sw'))

// §7 ⛔ GUARDS 2+3: the view carries a record of who folded it and nothing role-shaped.
{
  const v = C.getCluster(cy)!
  const keys = JSON.stringify(Object.keys(v)) + JSON.stringify(Object.keys(v.members[0]))
  check('⛔ no title anywhere in the shape', !/leader|owner|founder|head|admin|host/i.test(keys), keys)
  check('folded_by is only a record', v.folded_by === alex)
}

// §8 reportFold updates only the reporter; erasure takes the corner back like the keeper could.
check('reportFold', C.reportFold(cy, 99, 2) && C.getCluster(alex)!.members.find(m => m.user_id === cy)?.tier === 2)
deleteAccount(cy)
check('★ erasure takes back the corner', C.getCluster(alex)!.members.length === 1)
C.takeBackCorner(alex)
check('a cluster with nobody in it is nothing', C.getCluster(alex) === null)
check('and a fresh fold is possible again', C.foldCluster(alex, 'se', true, 1, 0).ok)

// §9 ★ PLOT SNAPSHOTS: members only in, cluster-mates only out, and they leave with the corner.
{
  const sid = C.getCluster(alex)!.cluster_id
  check('★ a keeper outside a cluster uploads nothing', !C.putPlotSnapshot(ed, '{"v":1}').ok)
  check('alex (in) can', C.putPlotSnapshot(alex, '{"a":1}').ok)
  check('your own picture is not handed back to you as a mate', Object.keys(C.matePlotSnapshots(alex)).length === 0)
  check('bo is offered nw', C.offerQuarter(alex, 'bo_', 'nw').ok)
  check('bo joins', C.answerOffer(bo, sid, 'nw', true, 42, 1).ok)
  check('myQuarter', C.myQuarter(bo) === 'nw' && C.myQuarter(ed) === null)
  C.putPlotSnapshot(bo, '{"b":1}')
  check('★ alex sees bo\'s garden, in bo\'s quarter', C.matePlotSnapshots(alex).nw?.data === '{"b":1}')
  check('★ bo sees alex\'s', C.matePlotSnapshots(bo).se?.data === '{"a":1}')
  check('an overwrite replaces', C.putPlotSnapshot(bo, '{"b":2}').ok && C.matePlotSnapshots(alex).nw?.data === '{"b":2}')
  check('★★ a stranger reads nothing', Object.keys(C.matePlotSnapshots(ed)).length === 0)
  C.takeBackCorner(bo)
  check('★★ taking back your corner takes your garden with you', !C.matePlotSnapshots(alex).nw)
  check('and a former member reads nothing', Object.keys(C.matePlotSnapshots(bo)).length === 0)
check('★ the garden left with the corner', !Object.values(C.mateGardens(alex)).some(g => g!.data.includes('4,4')))
  const rows = () => (accountsDb().prepare('SELECT COUNT(*) AS n FROM cluster_plots').get() as { n: number }).n
  check('bo\'s row is gone from the store', rows() === 1)
  deleteAccount(alex)
  check('★ erasure takes the picture too', rows() === 0)
}

// §AWAKE — the once-a-minute ping (2026-09-24). A lamp's business only; it never touches the record's ground.
{
  const [fay, gus, hal] = ['fay', 'gus', 'hal'].map(mk)
  friends(fay, gus, 'gus'); friends(fay, hal, 'hal')
  const fc = C.foldCluster(fay, 'ne', true, 5, 0)
  C.offerQuarter(fay, 'gus', 'sw'); C.answerOffer(gus, fc.ok ? fc.value.cluster_id : '', 'sw', true, 6, 0)
  const T = 1_000_000_000
  check('outside a cluster the ping answers null', C.markHere(hal, T) === null)
  const first = C.markHere(fay, T)
  check('a mate who never pinged is AWAY', first?.sw === false, JSON.stringify(first))
  check('the reply never names me', first !== null && !('ne' in first!))
  C.markHere(gus, T + 10_000)
  check('a mate who just pinged is awake', C.markHere(fay, T + 20_000)?.sw === true)
  check('still awake at the edge of the window', C.markHere(fay, T + 10_000 + C.AWAKE_MS)?.sw === true)
  check('★ away one tick past it', C.markHere(fay, T + 10_001 + C.AWAKE_MS)?.sw === false)
  const before = JSON.stringify(C.getCluster(fay))
  C.markHere(gus, T + 99_000_000)
  check('★ pinging changes nothing in the cluster record (folded once, holds)', JSON.stringify(C.getCluster(fay)) === before)
  C.takeBackCorner(gus)
  check('the seen row leaves with the corner', !accountsDb().prepare('SELECT 1 FROM cluster_seen WHERE user_id = ?').get(gus))
  C.markHere(fay, T); deleteAccount(fay)
  check('and with the account', !accountsDb().prepare('SELECT 1 FROM cluster_seen WHERE user_id = ?').get(fay))
}

// §M188 s3 the Chordstone's cluster card: made WITH a friend in one step, named by any member, four seats.
{
  const [ka, kb, kc, kd, ke, kz] = ['kay_a', 'kay_b', 'kay_c', 'kay_d', 'kay_e', 'kay_z'].map(mk)
  for (const [x, y, yn] of [[ka, kb, 'kay_b'], [ka, kc, 'kay_c'], [ka, kd, 'kay_d'], [ka, ke, 'kay_e'], [kb, kc, 'kay_c'], [kb, kd, 'kay_d'], [kc, kd, 'kay_d']] as const) friends(x, y, yn)
  check('★ no cluster without a friend: a stranger', !C.startCluster(ka, 'kay_z', true, 1, 0).ok && C.getCluster(ka) === null)
  check('★ no cluster with yourself', !C.startCluster(ka, 'kay_a', true, 1, 0).ok && C.getCluster(ka) === null)
  check('a bad name makes nothing', !C.startCluster(ka, 'kay_b', true, 1, 0, '<b>x</b>').ok && C.getCluster(ka) === null)
  const s0 = C.startCluster(ka, 'kay_b', true, 1, 0, '  Low   Meadow ')
  // ★ M262 (Alex 11-28): asking merges NOTHING. The asker stands in no cluster until the friend says yes.
  check('★ M262 asked, not merged: nobody stands in yet, the friend is asked', s0.ok && s0.value.members.length === 0 && s0.value.offers.length === 1 && s0.value.offers[0].invitee_id === kb, JSON.stringify(s0))
  check('★ M262 the asker is in NO cluster while the ask waits', C.getCluster(ka) === null && C.myQuarter(ka) === null)
  check('the asker sees their own ask', C.pendingAsks(ka).length === 1 && C.pendingAsks(ka)[0].invitee === 'kay_b')
  check('one ask at a time', !C.startCluster(ka, 'kay_c', true, 1, 0).ok)
  check('and named (whitespace collapsed)', s0.ok && s0.value.name === 'Low Meadow')
  check('the friend sees the invite, from the asker, nothing to wait on', C.invitesFor(kb).length === 1 && C.invitesFor(kb)[0].keepers.join() === 'kay_a' && C.invitesFor(kb)[0].waiting === 0)
  const cid2 = s0.ok ? s0.value.cluster_id : ''
  check('★ the friend joins on their own yes: BOTH seated at once', (() => { const r = C.answerOffer(kb, cid2, 'nw', true, 0, 0); return r.ok && r.value?.members.length === 2 })())
  check('the asker in ne, the friend in nw', C.myQuarter(ka) === 'ne' && C.myQuarter(kb) === 'nw' && C.pendingAsks(ka).length === 0)
  check('both read the same name', C.getCluster(kb)?.name === 'Low Meadow' && C.getCluster(ka)?.name === 'Low Meadow')
  check('★ ANY member renames it (no title)', C.nameCluster(kb, 'Brook Side').ok && C.getCluster(ka)?.name === 'Brook Side')
  check('a stranger cannot', !C.nameCluster(kz, 'Mine').ok && C.getCluster(ka)?.name === 'Brook Side')
  check('too long will not do', !C.nameCluster(ka, 'x'.repeat(25)).ok)
  check('in a cluster already: cannot make another', !C.startCluster(ka, 'kay_e', true, 1, 0).ok)
  // fill to four: c (sw), d (se), everyone saying yes
  C.offerQuarter(ka, 'kay_c', 'sw'); C.consentOffer(kb, 'sw'); C.answerOffer(kc, cid2, 'sw', true, 0, 0)
  C.offerQuarter(ka, 'kay_d', 'se'); C.consentOffer(kb, 'se'); C.consentOffer(kc, 'se'); C.answerOffer(kd, cid2, 'se', true, 0, 0)
  check('four keepers', C.getCluster(ka)?.members.length === 4)
  check('★★ a fifth cannot be asked: every quarter is somebody\'s', (['ne', 'nw', 'sw', 'se'] as const).every(q => !C.offerQuarter(ka, 'kay_e', q).ok) && C.invitesFor(ke).length === 0)
  check('the view shape stays title-free with a name', !/leader|owner|founder|head|admin|host/i.test(JSON.stringify(Object.keys(C.getCluster(ka)!))))
  for (const k of [ka, kb, kc, kd]) C.takeBackCorner(k)
}

// §M262 a declined or cancelled Chordstone ask changes nothing for anyone
{
  const [la, lb, lc] = ['lay_a', 'lay_b', 'lay_c'].map(mk)
  friends(la, lb, 'lay_b'); friends(la, lc, 'lay_c')
  const n0 = (accountsDb().prepare('SELECT COUNT(*) AS n FROM clusters').get() as { n: number }).n
  const a = C.startCluster(la, 'lay_b', true, 0, 0)
  check('M262 asked', a.ok && C.invitesFor(lb).length === 1)
  check('★ M262 a no: nobody in a cluster, the ask and its record gone', C.answerOffer(lb, a.ok ? a.value.cluster_id : '', 'nw', false, 0, 0).ok
    && C.getCluster(la) === null && C.getCluster(lb) === null && C.pendingAsks(la).length === 0 && C.invitesFor(lb).length === 0
    && (accountsDb().prepare('SELECT COUNT(*) AS n FROM clusters').get() as { n: number }).n === n0)
  const b = C.startCluster(la, 'lay_c', true, 0, 0)
  check('★ M262 the asker cancels: the friend\'s invite goes, nobody in', b.ok && C.cancelAsk(la).ok && C.invitesFor(lc).length === 0 && C.getCluster(la) === null
    && (accountsDb().prepare('SELECT COUNT(*) AS n FROM clusters').get() as { n: number }).n === n0)
  check('nothing to cancel twice', !C.cancelAsk(la).ok)
  check('a friend cannot cancel somebody else\'s ask', (() => { C.startCluster(la, 'lay_b', true, 0, 0); const r = C.cancelAsk(lb); return !r.ok && C.invitesFor(lb).length === 1 })())
  // the asker joined another cluster meanwhile: the old ask cannot drag them out
  C.foldCluster(lc, 'ne', true, 0, 0); friends(lc, la, 'lay_a'); C.offerQuarter(lc, 'lay_a', 'sw')
  const cOther = C.getCluster(lc)!.cluster_id
  check('the asker joins elsewhere', C.answerOffer(la, cOther, 'sw', true, 0, 0).ok)
  const inv = C.invitesFor(lb)[0]
  check('★ M262 then the old ask is refused and gone, the asker stays where they are', !C.answerOffer(lb, inv.cluster_id, 'nw', true, 0, 0).ok && C.getCluster(lb) === null && C.myQuarter(la) === 'sw' && C.invitesFor(lb).length === 0)
}

// §M262 s2 an unanswered Chordstone ask expires after ASK_TTL_MS (10 min); a standing cluster's open-quarter offer does not
{
  const [ta, tb, tc] = ['ttl_a', 'ttl_b', 'ttl_c'].map(mk)
  friends(ta, tb, 'ttl_b'); friends(ta, tc, 'ttl_c'); friends(tc, tb, 'ttl_b')
  check('M262 s2 TTL is 10 min', C.ASK_TTL_MS === 600_000)
  const a = C.startCluster(ta, 'ttl_b', true, 0, 0)
  const cid2 = a.ok ? a.value.cluster_id : ''
  check('M262 s2 a fresh ask stands through expiry', a.ok && C.expireAsks() === 0 && C.invitesFor(tb).length === 1 && C.pendingAsks(ta).length === 1)
  check('M262 s2 9 min old: still stands', C.expireAsks(Date.now() + 9 * 60_000) === 0 && C.invitesFor(tb).length === 1)
  accountsDb().prepare('UPDATE cluster_offers SET created_at = ? WHERE cluster_id = ?').run(Date.now() - 11 * 60_000, cid2)
  check('★ M262 s2 11 min old: gone for both (the invite, the ask, the record)', C.invitesFor(tb).length === 0 && C.pendingAsks(ta).length === 0
    && !accountsDb().prepare('SELECT 1 FROM clusters WHERE cluster_id = ?').get(cid2))
  check('★ M262 s2 a yes to the expired ask seats nobody', !C.answerOffer(tb, cid2, 'nw', true, 0, 0).ok && C.getCluster(ta) === null && C.getCluster(tb) === null)
  check('M262 s2 the asker may ask again after it lapsed', C.startCluster(ta, 'ttl_b', true, 0, 0).ok)
  C.cancelAsk(ta)
  // ★ M262 12-01: the invitee's card still holds the LAPSED ask when the asker asks again (her card re-reads every 8 s). The yes
  // on the old card must fail and leave the NEW ask standing; the yes on the new one seats both. Nothing reads in between here,
  // so the lapse is answerOffer's own expireAsks.
  {
    const old = C.startCluster(ta, 'ttl_b', true, 0, 0)
    const oldId = old.ok ? old.value.cluster_id : ''
    accountsDb().prepare('UPDATE cluster_offers SET created_at = ? WHERE cluster_id = ?').run(Date.now() - 11 * 60_000, oldId)
    const lapsedYes = C.answerOffer(tb, oldId, 'nw', true, 0, 0)
    check('★ M262 a yes on the lapsed card is refused and seats nobody', !lapsedYes.ok && C.getCluster(ta) === null && C.getCluster(tb) === null)
    const again = C.startCluster(ta, 'ttl_b', true, 0, 0)
    const newId = again.ok ? again.value.cluster_id : ''
    check('★ M262 the re-ask is a NEW offer (another id): the old card cannot answer it', again.ok && newId !== oldId && !C.answerOffer(tb, oldId, 'nw', true, 0, 0).ok)
    check('★ M262 ...and the new ask still stands after that refused yes', C.invitesFor(tb).length === 1 && C.invitesFor(tb)[0].cluster_id === newId && C.pendingAsks(ta).length === 1)
    const yes = C.answerOffer(tb, newId, 'nw', true, 0, 0)
    check('★ M262 the yes on the live invite seats both (asker ne, friend nw)', yes.ok && C.getCluster(ta)?.members.find(m => m.user_id === ta)?.quarter === 'ne' && C.getCluster(tb)?.members.find(m => m.user_id === tb)?.quarter === 'nw')
    C.takeBackCorner(ta); C.takeBackCorner(tb)
  }
  // a standing cluster's offer is not an ask: it does not lapse
  C.foldCluster(tc, 'ne', true, 0, 0); C.offerQuarter(tc, 'ttl_b', 'sw')
  const cc = C.getCluster(tc)!.cluster_id
  accountsDb().prepare('UPDATE cluster_offers SET created_at = ? WHERE cluster_id = ?').run(Date.now() - 60 * 60_000, cc)
  check('M262 s2 an old offer in a standing cluster stays', C.invitesFor(tb).some(i => i.cluster_id === cc))
  C.takeBackCorner(tc)
}

try { unlinkSync(path) } catch { /* */ }
console.log(failures ? `❌ clusters: ${failures} failed` : '✅ clusters: all passed')
if (failures) process.exit(1)
