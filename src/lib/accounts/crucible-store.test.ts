// Crucible line persistence oracle (BETA M520 s3) — run: npx tsx src/lib/accounts/crucible-store.test.ts
// A chord party + a place in the line are made through the route's own state door (cruState), saved the way the route saves them,
// then the process memory is forgotten (a restart) and the next call must find the same party, members, launch order and place.
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt } from './db'
import { cruState, saveCru, loadCruRaw, resumeCru, packCru, _forgetCruMemory, CRU_STORE } from './crucible-store'
import { joinCru, CRU_QUEUE } from '@/app/shimmer/open/ather/crucible-queue'
import { invite, answer, launch, launchSize, hostPoll, mateView, CRU_INVITE } from '@/app/shimmer/open/ather/crucible-invite'
import { SQUADS } from '@/app/shimmer/open/ather/crucible-squads'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const path = join(tmpdir(), `cru-store-${process.pid}-${Date.now()}.db`)
_openAt(path)
_forgetCruMemory()

// ── a chord mid-launch: host A invites G and B; G says yes, B says no; A launches and joins the line; a solo S queued first ──
const T0 = 1_000_000_000
{
  const { q, ps } = cruState(T0)
  joinCru(q, 'g:solo-s', 1, T0); saveCru({ q, ps }, T0)
  invite(ps, 'CHORD1', 'lookA', 'u:alex', 'Alex', [{ id: 'lookG', name: 'Gus' }, { id: 'lookB', name: 'Bo' }], T0 + 1000)
  answer(ps, q, 'CHORD1', 'lookG', true, T0 + 2000)
  answer(ps, q, 'CHORD1', 'lookB', false, T0 + 2000)
  launch(ps, 'CHORD1', 'lookA', T0 + 3000)
  hostPoll(ps, q, 'CHORD1', 'lookA', T0 + 3000)
  joinCru(q, 'u:alex', launchSize(ps, 'CHORD1', 'u:alex'), T0 + 3000)
  joinCru(q, 'g:solo-s', 1, T0 + 3000)          // the solo keeps polling
  mateView(ps, q, 'CHORD1', 'lookG', T0 + 3000, SQUADS)
  saveCru({ q, ps }, T0 + 3000)
}
const before = (() => { const { q, ps } = cruState(T0 + 3000); return { waiting: q.waiting.map(u => `${u.key}:${u.size}`), p: JSON.stringify(ps.get('CHORD1')) } })()
ok(before.waiting.join() === 'g:solo-s:1,u:alex:2', `before: the line = solo then the chord of 2 (${before.waiting})`)

// ── the restart: memory gone, the next call (35 s later, a deploy) reads the db ──
_forgetCruMemory()
const GAP = 35_000, T1 = T0 + 3000 + GAP
{
  const { q, ps } = cruState(T1)
  const p = ps.get('CHORD1')
  ok(!!p, 'after restart: the party is there')
  ok(p?.host === 'lookA' && p?.hostKey === 'u:alex' && p?.hostName === 'Alex', 'after restart: same host')
  ok(JSON.stringify(p?.order) === JSON.stringify(['lookA', 'lookG']), `after restart: same launch order (${JSON.stringify(p?.order)})`)
  ok(p?.mates.map(m => `${m.id}:${m.state}`).join() === 'lookG:yes,lookB:no', `after restart: same members and answers (${p?.mates.map(m => `${m.id}:${m.state}`)})`)
  ok(q.waiting.map(u => `${u.key}:${u.size}`).join() === before.waiting.join(), `after restart: same queue order (${q.waiting.map(u => u.key)})`)
  // the pollers come back: same place, the search clock kept the seconds it had (time stopped while down)
  const tA = joinCru(q, 'u:alex', launchSize(ps, 'CHORD1', 'u:alex'), T1)
  ok(tA.state === 'waiting' && tA.inLine === 3 && tA.size === 2, `after restart: host's poll = waiting, 3 in line, unit of 2 (${JSON.stringify(tA)})`)
  ok(tA.state === 'waiting' && tA.waited === 3000, `after restart: the search clock did not count the downtime (waited ${tA.state === 'waiting' ? tA.waited : '-'})`)
  ok(q.waiting.findIndex(u => u.key === 'u:alex') === 1, 'after restart: the chord is still second in line')
  const v = mateView(ps, q, 'CHORD1', 'lookG', T1, SQUADS)
  ok(v.state === 'yes', `after restart: the chordmate still reads yes (${v.state})`)
  ok(v.state === 'yes' && !!v.search && v.search.inLine === 3, 'after restart: the mate sees the host\'s search')
}

// ── a dead line is not brought back: a snapshot older than RESUME_MS loads empty ──
{
  const raw = loadCruRaw()
  ok(!!raw, 'the db holds a snapshot')
  const old = resumeCru(raw, T0 + 3000 + CRU_STORE.RESUME_MS + 1)
  ok(old.q.waiting.length === 0 && old.ps.size === 0 && old.q.matched.size === 0, 'a snapshot past RESUME_MS resumes empty')
  const fresh = resumeCru(raw, T0 + 3000 + CRU_STORE.RESUME_MS)
  ok(fresh.ps.has('CHORD1'), 'a snapshot just inside RESUME_MS resumes')
  ok(resumeCru('not json', T1).ps.size === 0 && resumeCru(null, T1).q.waiting.length === 0, 'a bad row resumes empty')
  ok(resumeCru(JSON.stringify({ v: 99, at: T1, waiting: [], matched: [], parties: [] }), T1).ps.size === 0, 'a foreign version resumes empty')
}

// ── what was already gone at the save stays gone (stale at the save's own clock), what was fresh stays fresh ──
{
  const st = resumeCru(packCru({
    q: { waiting: [{ key: 'g:gone', size: 1, since: 0, seen: 0 }, { key: 'g:here', size: 1, since: 0, seen: CRU_INVITE.KEEP_MS - 5_000 }], matched: new Map([['g:m', { code: 'OLD', at: 0, sqs: [0], keepers: 1 }]]) },
    ps: new Map([['DEADP', { chord: 'DEADP', host: 'h', hostKey: 'g:h', hostName: '', at: 0, seen: 0, mates: [], order: null, done: false }]]),
  }, CRU_INVITE.KEEP_MS + 1), CRU_INVITE.KEEP_MS + 1 + 60_000)
  ok(st.q.waiting.map(u => u.key).join() === 'g:here', `stale-at-save unit dropped, fresh one kept (${st.q.waiting.map(u => u.key)})`)
  ok(st.ps.size === 0, 'a party nobody polled for KEEP_MS at the save is not resurrected')
  ok(st.q.matched.size === 0, 'an expired match answer is not resurrected')
  ok(st.q.waiting[0]?.seen === CRU_INVITE.KEEP_MS - 5_000 + 60_000, 'the kept unit\'s seen moved by the gap')
  // never matches on load: a unit due at the save is still waiting (a match needs a live op and a real code)
  const due = resumeCru(packCru({ q: { waiting: [{ key: 'g:due', size: 1, since: 0, seen: CRU_QUEUE.WAIT_MS + 5 }], matched: new Map() }, ps: new Map() }, CRU_QUEUE.WAIT_MS + 5), CRU_QUEUE.WAIT_MS + 10)
  ok(due.q.waiting.length === 1 && due.q.matched.size === 0, 'resume makes no match')
}

try { unlinkSync(path); unlinkSync(path + '-wal'); unlinkSync(path + '-shm') } catch { /* gone */ }
console.log(`\ncrucible-store: ${passes} passed, ${failures} failed`)
if (failures) process.exit(1)
