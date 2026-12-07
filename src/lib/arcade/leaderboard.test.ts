// M495 s2: a failed / refused daily submit still returns today's board (GET), so the over card never reads
// 'no runs yet today' over a board that has runs. Run: npx tsx src/lib/arcade/leaderboard.test.ts
import { submitDailyScore } from './leaderboard'
const G: any = globalThis
const store: Record<string, string> = {}
G.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v } }
const BOARD = { number: 341, top: [{ id: 'a', name: 'wanderer', score: 99 }] }
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const calls: string[] = []
const mock = (post: 'ok' | 'reject' | 'throw', get: 'ok' | 'fail') => {
  calls.length = 0
  G.fetch = async (url: string, init?: any) => {
    const m = init?.method ?? 'GET'; calls.push(m)
    if (m === 'POST') {
      if (post === 'throw') throw new Error('net')
      return post === 'ok' ? { ok: true, json: async () => ({ ...BOARD, rank: 1, best: 120 }) } : { ok: false, json: async () => ({}) }
    }
    return get === 'ok' ? { ok: true, json: async () => BOARD } : { ok: false, json: async () => ({}) }
  }
}
void (async () => {
mock('ok', 'ok'); let r = await submitDailyScore('seedfall', 120)
ok(r?.rank === 1 && calls.join() === 'POST', 'accepted submit returns its own board, no extra GET')
mock('reject', 'ok'); r = await submitDailyScore('seedfall', 120)
ok(r?.top.length === 1 && calls.join() === 'POST,GET', 'refused submit (non-ok) falls back to the GET board')
mock('throw', 'ok'); r = await submitDailyScore('seedfall', 120)
ok(r?.top.length === 1 && calls.join() === 'POST,GET', 'network error on submit falls back to the GET board')
mock('reject', 'fail'); r = await submitDailyScore('seedfall', 120)
ok(r === null, 'both fail -> null (the card shows its empty line)')
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
})()
