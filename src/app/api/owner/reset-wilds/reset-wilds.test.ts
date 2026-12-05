// M180 oracle: run `npx tsx src/app/api/owner/reset-wilds/reset-wilds.test.ts`
// The pure reset (lib/accounts/reset-wilds.ts) + the REAL owner route + the REAL save route on a scratch sqlite: owner only,
// only the named keeper, only the Wilds keys, and an open page cannot write the old Wilds back (stale CAS -> adopt on boot).
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { NextRequest } from 'next/server'
import { signJwt, SESSION_COOKIE, SESSION_TTL_SEC } from '@/lib/accounts/session'
import { _openAt, getOpenSave, casOpenSave, upsertGoogleAccount, claimUsername } from '@/lib/accounts/db'
import { resetWildsDoc, WILDS_KEYS } from '@/lib/accounts/reset-wilds'
import { GARDEN_KEY_SPECS } from '@/lib/keeper-key-specs'
import { decideBoot, contentHash, type OpenDoc } from '@/lib/open-cloud-core'
import { proxy } from '@/proxy'
import * as route from './route'
import * as saveRoute from '../../saves/open/route'
import { _resetSaveRateLimit } from '@/lib/accounts/save-guards'
import { addFriend, acceptFriend } from '@/lib/accounts/db'
import * as C from '@/lib/accounts/clusters'
import { accountsDb } from '@/lib/accounts/db'

process.env.ATHER_SESSION_SECRET = 'test-secret-not-the-real-one'
process.env.OWNER_KEY = 'owner-test-key'
delete process.env.ATHER_SITE_ORIGIN
delete process.env.ATHER_GOOGLE_REDIRECT_URI

let failures = 0, passes = 0
function check(label: string, ok: boolean, detail = '') {
  if (ok) { passes++; return }
  failures++
  console.log(`  FAIL  ${label}${detail ? ` - ${detail}` : ''}`)
}

// ── the pure reset ───────────────────────────────────────────────────────────────────────────────────────────────────
const WILDS = {
  'ather.nodes.v2': '{"v":2,"epoch":1,"at":5,"clean":["n1","n2"]}',
  'ather.nodes.v2.ather2': '{"v":2,"epoch":1,"at":6,"clean":["w0_1:1,1"]}',   // M396 s2b: the v2 Wilds' own ledger
  'ather.nodes.skew': '86400000',
  'ather.spreadmap.v1': '{"v":1,"seen":{"a":1},"first":true,"grey":{"a":2},"rule":{"seed":9,"day":3,"since":1}}',
  'ather.infection.v1': '{"v":1,"season":4,"next":null,"active":{"id":"s1","at":1,"online":0,"clue":1,"sent":[]},"saved":[],"lost":["s2"],"told":1,"assigned":1}',
  'ather.infection-told.v1': '{"v":1,"season":4,"said":["x"],"clueOf":{},"met":[],"heard":[1],"open":true}',
  'ather.zones.v1': '{"v":1,"cleared":["d:brightstead:A"],"grey":{},"calm":{},"rule":{"seed":1,"day":2,"since":3}}',   // M445 s2: the zone state
  'ather.zones.v1.ather2': '{"v":1,"cleared":[],"grey":{"z1,1":{"at":1,"city":"brightstead"}},"calm":{},"rule":{"seed":1,"day":2,"since":3}}',
}
const KEEP = {
  'ather.fog.v2': 'FOG-bytes', 'ather.waymarks.v1': '[{"x":1}]', 'ather.garden.v1': 'GARDEN', 'open.tutorial.v1': '{"m70":"down"}',
  'ather.grimoire.v1': 'G', 'ather.spiritParty.v1': '["p"]', 'open.bank.v1': 'B',
}
const keeperKeys = { 'open.inv.v1': 'BAG-bytes', 'open.loadout.v1': 'L' }
function mkdoc(uid: string, garden: Record<string, string> = { ...KEEP, ...WILDS }) {
  const keepers = [{ id: 'k1', created_at: 1, keys: { ...keeperKeys } }, { id: 'k2', created_at: 2, keys: { 'open.inv.v1': 'K2' } }]
  return { v: 1, _owner: uid, _epoch: 2, garden: { keys: garden }, keepers, active: 'k1', retired: [] as unknown[] }
}
{
  const d = mkdoc('u_x'), before = JSON.stringify(d)
  const r = resetWildsDoc(d)
  check('pure: every Wilds key named is a real garden key (synced)', WILDS_KEYS.every(k => GARDEN_KEY_SPECS.some(s => s.base === k)))
  check('pure: all five Wilds keys go', WILDS_KEYS.every(k => !(k in (r.doc.garden.keys as Record<string, string>))), JSON.stringify(r.doc.garden.keys))
  check('pure: removed lists them, sorted', JSON.stringify(r.removed) === JSON.stringify([...WILDS_KEYS].sort()), JSON.stringify(r.removed))
  check('pure: every other garden key is byte-identical', JSON.stringify(r.doc.garden.keys) === JSON.stringify(KEEP))
  check('pure: keepers, active, retired, epoch, owner untouched', JSON.stringify({ ...r.doc, garden: 0 }) === JSON.stringify({ ...d, garden: 0 }))
  check('pure: the input doc is not mutated', JSON.stringify(d) === before)
  const again = resetWildsDoc(r.doc)
  check('pure: a second reset removes nothing and returns the same doc', again.removed.length === 0 && again.doc === r.doc)
  const odd = { v: 1, keepers: [] }
  check('pure: a doc with no garden comes back unchanged', resetWildsDoc(odd).doc === odd)
  const newborn = mkdoc('u_x', { ...KEEP })
  check('pure: the result equals a newborn Wilds (no Wilds key at all) with the rest kept', JSON.stringify(r.doc) === JSON.stringify(newborn))
}

// ── the routes ───────────────────────────────────────────────────────────────────────────────────────────────────────
_openAt(join(tmpdir(), `reset-wilds-test-${process.pid}.sqlite`))
const now = () => Math.floor(Date.now() / 1000)
const tokenFor = (uid: string) => signJwt({ user_id: uid, username: uid, iat: now(), exp: now() + SESSION_TTL_SEC }, process.env.ATHER_SESSION_SECRET!)
const ownerReq = (body: unknown, owner: string | null = 'owner-test-key', origin = 'https://ather.games') => {
  const h: Record<string, string> = { 'content-type': 'application/json', host: 'ather.games', origin }
  if (owner !== null) h.cookie = `ather_owner=${owner}`
  return route.POST(new NextRequest('http://localhost:3200/api/owner/reset-wilds', { method: 'POST', headers: h, body: JSON.stringify(body) }))
}
const push = (uid: string, base_rev: number, doc: unknown, device = 'dA') => saveRoute.POST(new NextRequest('http://localhost:3200/api/saves/open', {
  method: 'POST', body: JSON.stringify({ base_rev, device, doc }),
  headers: { 'content-type': 'application/json', host: 'ather.games', origin: 'https://ather.games', cookie: `${SESSION_COOKIE}=${tokenFor(uid)}` } }))

async function main() {
  _resetSaveRateLimit()
  const a = upsertGoogleAccount('g-a', null, null), b = upsertGoogleAccount('g-b', null, null)
  claimUsername(a.user_id, 'testwilds_a'); claimUsername(b.user_id, 'testwilds_b')
  check('setup: A saved', casOpenSave(a.user_id, 0, JSON.stringify(mkdoc(a.user_id)), 'dA') === 1)
  check('setup: B saved', casOpenSave(b.user_id, 0, JSON.stringify(mkdoc(b.user_id)), 'dB') === 1)
  const bBefore = getOpenSave(b.user_id)!.data

  // owner only
  for (const [label, cookie] of [['no cookie', null], ['wrong cookie', 'nope']] as const) {
    const r = await ownerReq({ username: 'testwilds_a' }, cookie)
    check(`403 for a non-owner (${label})`, r.status === 403, String(r.status))
  }
  check('A unchanged after the refused calls', getOpenSave(a.user_id)!.rev === 1)
  const px = proxy(new NextRequest('http://localhost:3200/api/owner/reset-wilds', { method: 'POST' }))
  check('the proxy 403s /api/owner/* for a non-owner', px.status === 403, String(px.status))
  const pub = proxy(new NextRequest('http://localhost:3200/api/owner'))
  check('the proxy still lets /api/owner (the public probe) through', pub.status === 200 && !pub.headers.get('location'), String(pub.status))
  check('cross-site refused', (await ownerReq({ username: 'testwilds_a' }, 'owner-test-key', 'https://evil.example')).status === 403)
  check('unknown name = 404', (await ownerReq({ username: 'nobody_here' })).status === 404)
  check('no name = 400', (await ownerReq({})).status === 400)

  // dry run writes nothing
  const dry = await ownerReq({ username: 'testwilds_a', dry: true }), dj = await dry.json()
  check('dry run lists the Wilds keys (M396 s2b: + the v2 ledger)', dry.status === 200 && dj.removed.length === WILDS_KEYS.length && dj.dry === true, JSON.stringify(dj))
  check('dry run wrote nothing', getOpenSave(a.user_id)!.rev === 1)

  // the reset, with A's page OPEN on device dA holding rev 1 and the lease
  const res = await ownerReq({ username: 'TestWilds_A' }), rj = await res.json()
  const row = getOpenSave(a.user_id)!, doc = JSON.parse(row.data)
  check('reset: 200, rev bumped to 2', res.status === 200 && rj.rev === 2 && row.rev === 2, JSON.stringify(rj))
  check('reset: Wilds keys gone', WILDS_KEYS.every(k => !(k in doc.garden.keys)))
  check('reset: fog, waymarks, garden, tutorial byte-identical', JSON.stringify(doc.garden.keys) === JSON.stringify(KEEP))
  check('reset: the bag (keeper keys) byte-identical', JSON.stringify(doc.keepers) === JSON.stringify(mkdoc(a.user_id).keepers))
  check('reset: the lease is left with the open page', row.lease_device === 'dA')
  check('reset: B (not named) untouched', getOpenSave(b.user_id)!.data === bBefore && getOpenSave(b.user_id)!.rev === 1)

  // the open page now pushes its OLD state (a tick or the pagehide beacon), from rev 1: refused, nothing written back
  const old = mkdoc(a.user_id); old.garden.keys['ather.fog.v2'] = 'FOG-moved'
  const wb = await push(a.user_id, 1, old), wbj = await wb.json()
  check('write-back: the open page\'s push is refused stale', wb.status === 409 && wbj.reason === 'stale', `${wb.status} ${JSON.stringify(wbj).slice(0, 80)}`)
  check('write-back: the server still holds the reset', getOpenSave(a.user_id)!.rev === 2 && !('ather.nodes.v2' in JSON.parse(getOpenSave(a.user_id)!.data).garden.keys))
  // that page's next boot: local = its old doc, rec = what it last agreed (rev 1)
  const server = { doc: JSON.parse(getOpenSave(a.user_id)!.data) as OpenDoc, rev: 2 }
  const oldDoc = mkdoc(a.user_id) as unknown as OpenDoc
  const unmoved = decideBoot(oldDoc, { rev: 1, hash: contentHash(oldDoc) }, server, 2)
  check('next boot, page had not moved: adopt the reset', unmoved.do === 'adopt' && !unmoved.backup, JSON.stringify(unmoved))
  const moved = decideBoot(old as unknown as OpenDoc, { rev: 1, hash: contentHash(oldDoc) }, server, 2)
  check('next boot, page had moved too: adopt the reset, backing local up', moved.do === 'adopt' && moved.backup, JSON.stringify(moved))

  // a push landing between the route's read and write is not lost: the route re-reads (CAS)
  const race = mkdoc(a.user_id); (race.garden.keys as Record<string, string>)['ather.nodes.v2'] = '{"v":2,"epoch":9,"at":9,"clean":[]}'
  check('setup: a newer push', casOpenSave(a.user_id, 2, JSON.stringify(race), 'dA') === 3)
  const r2 = await (await ownerReq({ username: 'testwilds_a' })).json()
  check('second reset takes the Wilds out of the NEWER doc', r2.rev === 4 && JSON.stringify(r2.removed) === JSON.stringify([...WILDS_KEYS].sort()))
  const r3 = await (await ownerReq({ username: 'testwilds_a' })).json()
  check('a reset with nothing to take writes nothing', r3.removed.length === 0 && getOpenSave(a.user_id)!.rev === 4, JSON.stringify(r3))

  // ── M306 (Alex 11-30): lost zones came back void after a reset. The cluster's ONE Wilds record (M161) held them and its union
  //    wrote them straight back into the fresh save. The reset resets the record too, and a send from before it cannot put them back.
  {
    const c = upsertGoogleAccount('g-c', null, null), m = upsertGoogleAccount('g-m', null, null)
    claimUsername(c.user_id, 'testwilds_c'); claimUsername(m.user_id, 'testwilds_m')
    addFriend(c.user_id, 'testwilds_m'); acceptFriend(m.user_id, c.user_id)
    const f = C.foldCluster(c.user_id, 'ne', true, 1, 0); const cid = f.ok ? f.value.cluster_id : ''
    C.offerQuarter(c.user_id, 'testwilds_m', 'nw'); C.answerOffer(m.user_id, cid, 'nw', true, 2, 0)
    check('M306 setup: a cluster of two', !!cid && C.getCluster(m.user_id)?.cluster_id === cid)
    check('M306 setup: C saved', casOpenSave(c.user_id, 0, JSON.stringify(mkdoc(c.user_id)), 'dC') === 1)
    const T0 = Date.now() - 86_400_000
    const old = { v: 1 as const, clean: { 'z0,2': T0 }, told: 3, grey: { 'z1,2': T0 }, lost: { 'z0,1': { at: T0, season: 1 }, 'z1,3': { at: T0 + 5, season: 1 } } }
    C.clusterLedger(c.user_id, old); C.clusterLedger(m.user_id, old)
    const pre = C.clusterLedger(c.user_id, null)
    check('M306 setup: the record holds 2 lost zones', pre.ok && Object.keys(pre.value.lost ?? {}).length === 2, JSON.stringify(pre))
    const dj = await (await ownerReq({ username: 'testwilds_c', dry: true })).json()
    check('M306 dry names the cluster and writes nothing', dj.cluster === cid && Object.keys((C.clusterLedger(c.user_id, null) as { value: { lost?: object } }).value.lost ?? {}).length === 2, JSON.stringify(dj))
    const rj = await (await ownerReq({ username: 'testwilds_c' })).json()
    check('M306 the reset says it reset the cluster', rj.cluster === cid && rj.removed.length === WILDS_KEYS.length, JSON.stringify(rj))
    const after = C.clusterLedger(c.user_id, null)
    check('★ M306 the record is empty after the reset (no lost, no clears, no retakes)', after.ok && !after.value.lost && !after.value.grey && !Object.keys(after.value.clean).length, JSON.stringify(after))
    // the mate's save (and C's own still-open page) still hold the old Wilds and send them: cut by the reset
    const stale = C.clusterLedger(m.user_id, old)
    check('★ M306 a send holding the old lost zones does not put them back', stale.ok && !stale.value.lost && !Object.keys(stale.value.clean).length, JSON.stringify(stale))
    const staleOwn = C.clusterLedger(c.user_id, old)
    check('★ M306 nor does her own open page', staleOwn.ok && !staleOwn.value.lost, JSON.stringify(staleOwn))
    // after the reset the rules run as before: a new loss and a new clear travel
    const T1 = Date.now() + 1000
    const fresh = C.clusterLedger(m.user_id, { v: 1, clean: { 'z4,4': T1 }, told: 0, lost: { 'z5,5': { at: T1, season: 1 } } })
    check('M306 a loss / clear after the reset still travels (M235 + M161 unchanged)', fresh.ok && !!fresh.value.lost?.['z5,5'] && fresh.value.clean['z4,4'] === T1, JSON.stringify(fresh))
    const row = accountsDb().prepare('SELECT data FROM cluster_ledgers WHERE cluster_id = ?').get(cid) as { data: string }
    check('M306 the reset stamp stays in the row across later sends', typeof JSON.parse(row.data).reset === 'number')
    // a keeper in no cluster: the reply says so
    check('M306 a keeper in no cluster: cluster null', r3.cluster === null, JSON.stringify(r3))
  }

  console.log(failures ? `reset-wilds: ${passes} pass, ${failures} FAIL` : `reset-wilds: ${passes} pass, 0 fail`)
  process.exit(failures ? 1 : 0)
}
main()
