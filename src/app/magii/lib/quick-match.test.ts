// Magi QUICK MATCH queue (BETA M391) — run: npx tsx src/app/magii/lib/quick-match.test.ts
import { QUICK, newQueue, join, leave, tick, newTableCode, isQueueKey } from './quick-match'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }
let n = 0
const code = () => `QMTEST${String(++n).padStart(4, '0')}`
const W = QUICK.WAIT_MS

// ── a lone player: waits, then the regulars fill ──
{
  const q = newQueue()
  const t0 = join(q, 'u:alone1', 'Ash', 0, code)
  ok(t0.state === 'waiting' && t0.inLine === 1, 'lone player waits first')
  const t1 = join(q, 'u:alone1', 'Ash', W - 1, code)
  ok(t1.state === 'waiting', 'still waiting one ms before the window')
  const t2 = join(q, 'u:alone1', 'Ash', W, code)
  ok(t2.state === 'seated' && t2.players === 1, '★ lone player seated alone at the window (NPCs fill 3 chairs)')
  ok(q.waiting.length === 0, 'the line is empty after the fill')
}

// ── two players inside the window land at the SAME table ──
{
  const q = newQueue()
  join(q, 'g:guestAAAA', 'A', 0, code)
  const b = join(q, 'g:guestBBBB', 'B', 5_000, code)
  ok(b.state === 'waiting' && b.inLine === 2, 'two in line')
  ok(b.state === 'waiting' && b.waited === 5_000, 'the window runs from the OLDEST waiter')
  // keep both polling
  join(q, 'g:guestBBBB', 'B', 9_000, code)
  const a = join(q, 'g:guestAAAA', 'A', W, code)
  const b2 = join(q, 'g:guestBBBB', 'B', W + 500, code)
  ok(a.state === 'seated' && b2.state === 'seated' && a.code === b2.code, '★ two waiters share one table code')
  ok(a.state === 'seated' && a.players === 2 && a.names.join() === 'A,B', 'the table lists both, oldest first')
}

// ── four waiting = a full table at once, no wait; the fifth starts a new line ──
{
  const q = newQueue()
  for (let i = 0; i < 4; i++) join(q, `u:full${i}xx`, `P${i}`, i * 10, code)
  const c0 = q.seated.get('u:full0xx')?.code
  ok(!!c0 && [1, 2, 3].every(i => q.seated.get(`u:full${i}xx`)?.code === c0), '★ four waiters = one full table immediately')
  const fifth = join(q, 'u:full4xx', 'P4', 50, code)
  ok(fifth.state === 'waiting' && fifth.inLine === 1, 'the fifth waits for the next table')
}

// ── no double seat ──
{
  const q = newQueue()
  join(q, 'u:dupe1', 'D', 0, code)
  join(q, 'u:dupe1', 'D', 100, code)
  join(q, 'u:dupe1', 'D', 200, code)
  ok(q.waiting.length === 1, '★ joining three times = one place in line')
  const s = join(q, 'u:dupe1', 'D', W, code)
  ok(s.state === 'seated', 'seated')
  const again = join(q, 'u:dupe1', 'D', W + 1000, code)
  ok(again.state === 'seated' && s.state === 'seated' && again.code === s.code, '★ joining while seated returns the SAME table, never a second chair')
  ok(q.waiting.length === 0, 'a seated key never re-enters the line')
}

// ── leave / rejoin ──
{
  const q = newQueue()
  join(q, 'u:leaver', 'L', 0, code)
  join(q, 'u:stayer', 'S', 1_000, code)
  ok(leave(q, 'u:leaver', 2_000).state === 'left', 'leave answers left')
  ok(q.waiting.length === 1 && q.waiting[0].key === 'u:stayer', 'leave takes you out of the line, the other stays')
  const s = join(q, 'u:stayer', 'S', W, code)
  ok(s.state === 'waiting', '★ the window now runs from the stayer (the leaver no longer starts the clock)')
  const back = join(q, 'u:leaver', 'L', W + 100, code)
  ok(back.state === 'waiting' && back.inLine === 2, 'rejoin = a fresh place at the back')
  const st = join(q, 'u:stayer', 'S', 1_000 + W, code)
  const lv = join(q, 'u:leaver', 'L', 1_000 + W + 10, code)
  ok(st.state === 'seated' && lv.state === 'seated' && st.code === lv.code, 'rejoined player sits with the stayer')
  // leaving a table, then joining = a NEW table, not the old code
  const old = lv.state === 'seated' ? lv.code : ''
  leave(q, 'u:leaver', 20_000)
  join(q, 'u:leaver', 'L', 20_001, code)
  const nw = join(q, 'u:leaver', 'L', 20_001 + W, code)
  ok(nw.state === 'seated' && nw.code !== old, '★ leave a table then rejoin = a new table')
}

// ── a closed tab (no polls) drops out and never holds a chair ──
{
  const q = newQueue()
  join(q, 'u:ghost1', 'G', 0, code)
  join(q, 'u:alive1', 'A', 1_000, code)
  for (let t = 2_000; t <= W + 1_000; t += 2_000) join(q, 'u:alive1', 'A', t, code)
  const a = join(q, 'u:alive1', 'A', 1_000 + W, code)
  ok(a.state === 'seated' && a.players === 1, '★ the stale waiter was dropped, the live one sits alone')
  ok(join(q, 'u:ghost1', 'G', 1_000 + W + 1, code).state === 'waiting', 'the ghost polling again is a fresh wait')
  tick(q, 1_000 + W + 1 + QUICK.SEATED_KEEP_MS + 1, code)
  ok(!q.seated.has('u:alive1'), 'a table assignment is forgotten after SEATED_KEEP_MS')
}

// ── codes + keys ──
{
  const c = newTableCode()
  ok(/^QM[A-Z0-9]{8}$/.test(c), 'table code shape survives the table server (alnum, upper, 4..12)')
  ok(isQueueKey('u:abcd1234') && isQueueKey('g:Ab_-1234') && !isQueueKey('x') && !isQueueKey('g:../etc') && !isQueueKey(5), 'queue key guard')
}

console.log(`quick-match: ${passes} passed, ${failures} failed`)
if (failures) process.exit(1)
