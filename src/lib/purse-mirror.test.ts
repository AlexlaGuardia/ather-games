// purse-mirror.ts (BETA M368 s3b): the keeper ledger's hold on the one server purse.  Run: npx tsx src/lib/purse-mirror.test.ts
// A fake server with the real move rules (never below zero, migrate once per source) and a network that can hold a reply
// or lose a request, so every race is played in a fixed order.
import assert from 'node:assert/strict'
import { PurseMirror, PURSE_SOURCE, type PursePost } from './purse-mirror'

let pass = 0
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); pass++; console.log(`✓ ${name}`) }

function world(start = 0, migrated: string[] = [], cap = Infinity) {
  const s = { marks: start, migrated: [...migrated], posts: [] as Record<string, unknown>[] }
  let held: (() => void)[] = []
  let hold = false, lose = 0
  const apply = (b: Record<string, unknown>) => {
    if (b.op === 'migrate') {
      if (!s.migrated.includes(String(b.source))) { s.migrated.push(String(b.source)); s.marks += Number(b.amount) }
      return { ok: true, marks: s.marks }
    }
    const d = Number(b.delta)
    if (d < 0 && s.marks + d < 0) return { ok: false, marks: s.marks }
    const got = d > 0 ? Math.min(d, cap) : d                   // M372: the server clamps a credit over its cap
    s.marks += got
    return { ok: true, marks: s.marks, clamped: got < d }
  }
  const post: PursePost = b => {
    s.posts.push(b)
    if (lose > 0) { lose--; return Promise.resolve({ ok: false, marks: null }) }
    if (!hold) return Promise.resolve(apply(b))
    return new Promise(res => held.push(() => res(apply(b))))
  }
  let ledger = 0
  const retries: (() => void)[] = []
  const m = new PurseMirror(post, v => { ledger = v }, fn => retries.push(fn))
  const local = { get: () => ledger, set: (v: number) => { const d = v - ledger; ledger = v; m.change(d) } }
  const tick = () => new Promise(r => setTimeout(r, 0))
  return {
    s, m, local, retries, tick,
    holdOn: () => { hold = true }, release: async () => { const h = held; held = []; hold = false; h.forEach(f => f()); for (let i = 0; i < 6; i++) await tick() },
    loseNext: (n: number) => { lose = n },
    setLedger: (v: number) => { ledger = v },
  }
}

async function main() {
await t('first link pours the ledger once (keeper:ledger) and mirrors the server', async () => {
  const w = world(240); w.setLedger(1500)
  assert.equal(await w.m.link({ marks: 240, migrated: [] }, w.local.get), true)
  assert.equal(w.s.marks, 1740); assert.equal(w.local.get(), 1740); assert.ok(w.s.migrated.includes(PURSE_SOURCE))
})

await t('★ a change BEFORE the purse answered is sent, not overwritten (the tycoon away-catch-up on reload)', async () => {
  const w = world(1000, [PURSE_SOURCE]); w.setLedger(1000)
  w.local.set(1250)                                           // businesses paid 250 while away, before GET answered
  await w.m.link({ marks: 1000, migrated: [PURSE_SOURCE] }, w.local.get)
  assert.equal(w.s.marks, 1250, 'server got the 250'); assert.equal(w.local.get(), 1250)
})

await t('★ a change before the FIRST pour is inside the pour, not sent again', async () => {
  const w = world(0); w.setLedger(1000)
  w.local.set(1250)
  await w.m.link({ marks: 0, migrated: [] }, w.local.get)
  assert.equal(w.s.marks, 1250); assert.equal(w.local.get(), 1250)
})

await t('★ a change during the first pour is sent after it, not lost and not counted twice', async () => {
  const w = world(0); w.setLedger(500)
  w.holdOn()
  const linking = w.m.link({ marks: 0, migrated: [] }, w.local.get)
  w.local.set(560)                                            // earned 60 while the pour was on the wire
  await w.release(); await linking; await w.release()
  assert.equal(w.s.marks, 560); assert.equal(w.local.get(), 560)
})

await t('★ a stale reply never rolls back a newer change (one move in flight, the last reply snaps)', async () => {
  const w = world(100, [PURSE_SOURCE]); w.setLedger(100)
  await w.m.link({ marks: 100, migrated: [PURSE_SOURCE] }, w.local.get)
  w.holdOn()
  w.local.set(110)                                            // move +10 in flight
  w.local.set(115)                                            // +5 owed meanwhile
  assert.equal(w.s.posts.filter(p => p.op === 'move').length, 1, 'only one move on the wire')
  await w.release()
  assert.equal(w.local.get(), 115, 'the ledger never read the stale 110')
  w.local.set(w.local.get() + 5)                              // a caller adding to what it sees
  await w.release()
  assert.equal(w.s.marks, 120); assert.equal(w.local.get(), 120)
})

await t('★ a move the network lost is owed and retried once, never doubled', async () => {
  const w = world(100, [PURSE_SOURCE]); w.setLedger(100)
  await w.m.link({ marks: 100, migrated: [PURSE_SOURCE] }, w.local.get)
  w.loseNext(1)
  w.local.set(130); await w.tick()
  assert.equal(w.s.marks, 100); assert.equal(w.m.owed, 30); assert.equal(w.retries.length, 1)
  w.retries.shift()!(); await w.tick(); await w.tick()
  assert.equal(w.s.marks, 130); assert.equal(w.m.owed, 0); assert.equal(w.local.get(), 130)
})

await t('★ a refused spend snaps back to the server', async () => {
  const w = world(30, [PURSE_SOURCE]); w.setLedger(80)        // the local copy thinks 80 (another tab spent)
  await w.m.link({ marks: 30, migrated: [PURSE_SOURCE] }, w.local.get)
  assert.equal(w.local.get(), 30)
  w.setLedger(100)                                            // stale view again; spends 60 the server cannot cover
  w.local.set(40); await w.tick(); await w.tick()
  assert.equal(w.s.marks, 30); assert.equal(w.local.get(), 30)
})

await t('refresh takes the server number only when nothing is pending; drain hands over the unsent sum once', async () => {
  const w = world(50, [PURSE_SOURCE]); w.setLedger(50)
  await w.m.link({ marks: 50, migrated: [PURSE_SOURCE] }, w.local.get)
  w.m.refresh(70); assert.equal(w.local.get(), 70)           // the Magi table paid out in another tab
  w.loseNext(PurseMirror.MAX_RETRIES + 1)
  w.local.set(90); await w.tick()
  w.m.refresh(70); assert.equal(w.local.get(), 90, 'a pending change is not overwritten')
  assert.equal(w.m.drain(), 20); assert.equal(w.m.drain(), 0)
})

await t('signed out / unlinked: nothing is posted, drain gives 0', async () => {
  const w = world(0)
  w.local.set(999); await w.tick()
  assert.equal(w.s.posts.length, 0); assert.equal(w.m.drain(), 0)
})

await t('M372: a CLAMPED earn snaps the ledger to the server number and is never re-sent', async () => {
  const w = world(100, [PURSE_SOURCE], 750_000); w.setLedger(100)
  await w.m.link({ marks: 100, migrated: [PURSE_SOURCE] }, w.local.get)
  w.local.set(100 + 5_000_000); await w.tick(); await w.tick()
  assert.equal(w.s.marks, 100 + 750_000, 'the server landed only the cap')
  assert.equal(w.local.get(), 100 + 750_000, 'the ledger shows what the server holds, not the minted 5M')
  assert.equal(w.s.posts.filter(p => p.op === 'move').length, 1, 'the clamped remainder is not re-sent')
  assert.equal(w.m.owed, 0)
})

await t('M372: a clamp while more changes queue: the LAST reply is the truth, legit changes still land', async () => {
  const w = world(0, [PURSE_SOURCE], 750_000); w.setLedger(0)
  await w.m.link({ marks: 0, migrated: [PURSE_SOURCE] }, w.local.get)
  w.holdOn()
  w.local.set(2_000_000); await w.tick()                     // over the cap, in flight
  w.local.set(2_000_000 + 300); await w.tick()               // a legit earn queues meanwhile
  await w.release(); await w.release()
  assert.equal(w.s.marks, 750_000 + 300)
  assert.equal(w.local.get(), 750_300)
})

await t('M373: a server-side credit (exchange claim) is TAKEN by the ledger and never sent back as a move; busy says so', async () => {
  const w = world(100, [PURSE_SOURCE]); w.setLedger(100)
  await w.m.link({ marks: 100, migrated: [PURSE_SOURCE] }, w.local.get)
  const posts = w.s.posts.length
  w.s.marks += 900_001                                         // the exchange credited the purse itself
  assert.equal(w.m.refresh(w.s.marks), true); assert.equal(w.local.get(), 900_101)
  await w.tick(); assert.equal(w.s.posts.length, posts, 'no move is posted for a server credit')
  w.holdOn(); w.local.set(900_111)                             // a move of ours in flight
  assert.equal(w.m.refresh(w.s.marks + 5), false, 'busy: not taken (the hook re-reads later)')
  await w.release(); assert.equal(w.local.get(), w.s.marks)
})

console.log(`purse-mirror: ${pass}/12 pass`)
}
main().catch(e => { console.error(e); process.exit(1) })
