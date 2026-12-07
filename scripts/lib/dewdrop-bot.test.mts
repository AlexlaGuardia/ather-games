// M467 bot: the forager bot (scripts/lib/dewdrop-bot.mts) against the real sim (src/app/dewdrop/lib/dewdrop.ts), fixed seeds,
// at a slow-box frame (dt 0.05, the page's cap) with 2 frames of key lag. The prod check (m467-s3-levels-check) needs it to
// clear level 1 within 4 runs: for that to go red under 1 run in 100 a run must clear >= 69% (0.31^4 = 0.9%). Bound 75% on
// 40 seeds (0.25^4 = 0.4%). The s3 bot: 24/40 and 26/40 here (red, the mutation check); this bot ~37/40 and ~33/40. Usage: npx tsx scripts/lib/dewdrop-bot.test.mts   (BOT=<path> tests another bot text)
import { makeWorld, steer, tick, nextLevel } from '../../src/app/dewdrop/lib/dewdrop'
import { DEWDROP_BOT } from './dewdrop-bot.mts'
const SRC = process.env.BOT ? (await import(process.env.BOT)).DEWDROP_BOT : DEWDROP_BOT
const bot = eval(SRC) as (s: any, mem?: any) => string | null
const snap = (w: any) => ({ grid: w.grid.slice(), px: w.px, py: w.py, dir: w.dir, frightT: w.frightT, level: w.level, motesLeft: w.motesLeft, lives: w.lives, score: w.score, holdT: w.holdT, state: w.state, tune: w.tune, ghosts: w.ghosts.map((g: any) => ({ x: g.x, y: g.y, mode: g.mode })) })
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }
function run(seed: number, dt: number, lag: number) {
  const w: any = makeWorld(seed * 7919); w.state = 'playing'
  const q: (string | null)[] = Array(lag).fill(null); const mem = {}
  for (let t = 0; t < 300 && w.state === 'playing'; t += dt) {
    q.push(w.holdT > 0 ? null : bot(snap(w), mem)); steer(w, q.shift() ?? null)
    if (tick(w, dt).won) { nextLevel(w); return true }
  }
  return false
}
const N = 40
let c = 0; for (let s = 1; s <= N; s++) if (run(s, 0.05, 2)) c++
check(c >= 0.75 * N, `slow frame (dt 0.05, lag 2): the bot clears level 1 on ${c}/${N} seeds (>= ${0.75 * N})`)
let c2 = 0; for (let s = 1; s <= N; s++) if (run(s, 1 / 60, 1)) c2++
check(c2 >= 0.75 * N, `60 fps (lag 1): the bot clears level 1 on ${c2}/${N} seeds (>= ${0.75 * N})`)
// the bot is a pure function of (state, mem): the same seed plays the same game
check(run(3, 0.05, 2) === run(3, 0.05, 2), 'deterministic: the same seed gives the same result')
console.log(`RESULT ${fails ? 'FAIL' : 'PASS'} (${fails} failed)`); process.exit(fails ? 1 : 0)
