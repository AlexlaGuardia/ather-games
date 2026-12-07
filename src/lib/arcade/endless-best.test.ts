// Run: npx tsx src/lib/arcade/endless-best.test.ts
// M495: a daily run must not raise the endless best; an endless run still does (lark 12-07a §2b build note).
// 12-07 (Alex): a vault story run must not raise it either; the endless row is strictly endless.
import { settleRunBest, raisesEndlessBest } from './endless-best'
import { loadDailyBest } from './daily'
import { readFileSync } from 'node:fs'

const mem = new Map<string, string>()
;(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => { mem.set(k, String(v)) },
  removeItem: (k: string) => { mem.delete(k) },
}
let fails = 0, passes = 0
const ok = (name: string, c: boolean) => { if (c) passes++; else { fails++; console.log(`FAIL ${name}`) } }

// a game whose save returns the new best (dewdrop / driftling / squall / vault shape)
const KEY = 't.best'
const load = () => Number(localStorage.getItem(KEY)) || 0
const saveRet = (s: number) => { const b = Math.max(load(), Math.floor(s)); localStorage.setItem(KEY, String(b)); return b }
const io = { load, save: saveRet }

ok('endless raises', raisesEndlessBest('endless'))
ok('story does not raise (vault, Alex 12-07: endless row is STRICTLY endless)', !raisesEndlessBest('story'))
ok('daily does not raise', !raisesEndlessBest('daily'))

let r = settleRunBest('endless', 'tgame', 120, io)
ok('endless run saves 120', load() === 120 && r.best === 120 && r.isBest && r.daily === null)

r = settleRunBest('daily', 'tgame', 500, io)
ok('daily 500 leaves endless at 120', load() === 120 && r.best === 120)
ok('daily 500 is today\'s best', r.daily === 500 && loadDailyBest('tgame') === 500 && r.isBest)

r = settleRunBest('daily', 'tgame', 300, io)
ok('lower daily is not a best', !r.isBest && r.daily === 500 && load() === 120)

r = settleRunBest('endless', 'tgame', 200, io)
ok('endless 200 still raises the endless best', load() === 200 && r.best === 200 && r.isBest)
ok('endless run leaves the daily best alone', loadDailyBest('tgame') === 500)

r = settleRunBest('endless', 'tgame', 150, io)
ok('lower endless is not a best', !r.isBest && r.best === 200)

// a game whose save returns nothing (gravitar shape): best is re-read from its own load
const KEY2 = 'g.best'
const load2 = () => Number(localStorage.getItem(KEY2)) || 0
const io2 = { load: load2, save: (s: number) => { localStorage.setItem(KEY2, String(s)) } }
r = settleRunBest('endless', 'ggame', 40, io2)
ok('void-save endless saves', load2() === 40 && r.best === 40)
r = settleRunBest('daily', 'ggame', 90, io2)
ok('void-save daily leaves endless', load2() === 40 && r.daily === 90)

// M495 (Alex 12-07): a vault story run (death or a cleared level) leaves the endless best alone and saves no daily
const dailyBefore = loadDailyBest('tgame')
r = settleRunBest('story', 'tgame', 900, io)
ok('story 900 leaves endless at 200', load() === 200 && r.best === 200)
ok('story run is no best and no daily', !r.isBest && r.daily === null && loadDailyBest('tgame') === dailyBefore)
r = settleRunBest('endless', 'tgame', 260, io)
ok('endless 260 after a story run still raises', load() === 260 && r.best === 260 && r.isBest)

// an old best already raised by a daily run is kept, never wiped
localStorage.setItem(KEY, '9999')
r = settleRunBest('daily', 'tgame', 10, io)
ok('old mixed best kept', load() === 9999 && r.best === 9999)

// every two-mode cabinet that saved its endless best on a daily run now settles through settleRunBest
// (vault's story-mode 'won' bank settles through it too since 12-07: a cleared level is a story run)
for (const g of ['dewdrop', 'driftling', 'gravitar', 'squall', 'vault']) {
  const src = readFileSync(`src/app/${g}/page.tsx`, 'utf8')
  ok(`${g} settles through settleRunBest`, src.includes(`settleRunBest(modeRef.current, '${g}', w.score`))
  const bare = src.split('\n').filter((l) => /\bsaveBest\(w\.score\)/.test(l))
  ok(`${g} has no bare saveBest(w.score) on run end`, bare.length === 0)
}

console.log(`${passes} pass / ${fails} fail`)
if (fails) process.exit(1)
