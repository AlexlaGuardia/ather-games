// M467 bot sim: runs the forager bot against the real sim (dewdrop.ts) in node, many seeds, to separate bot from game.
// Usage: npx tsx scripts/m467-bot-sim.mts [seeds=40] [dt=0.0167] [lagFrames=1]
import { makeWorld, steer, tick, nextLevel } from '../src/app/dewdrop/lib/dewdrop'
import { DEWDROP_BOT } from './lib/dewdrop-bot.mts'
const SRC = process.env.BOT ? (await import(process.env.BOT)).DEWDROP_BOT : DEWDROP_BOT
const bot = eval(SRC) as (s: any, mem?: any) => string | null
const N = +(process.argv[2] ?? 40), DT = +(process.argv[3] ?? 1 / 60), LAG = +(process.argv[4] ?? 1)
const snap = (w: any) => ({ grid: w.grid.slice(), px: w.px, py: w.py, dir: w.dir, frightT: w.frightT, level: w.level, motesLeft: w.motesLeft, lives: w.lives, score: w.score, holdT: w.holdT, state: w.state, tune: w.tune, ghosts: w.ghosts.map((g: any) => ({ x: g.x, y: g.y, mode: g.mode })) })
let clears = 0; const left: number[] = []
for (let seed = 1; seed <= N; seed++) {
  const w: any = makeWorld(seed * 7919); w.state = 'playing'
  const q: (string | null)[] = Array(LAG).fill(null)
  let t = 0, deaths: string[] = []; const mem = {}
  while (t < 300 && w.state === 'playing' && w.level === 1) {
    const d = w.holdT > 0 ? null : bot(snap(w), mem)
    q.push(d); steer(w, q.shift() ?? null)
    const pre = snap(w)
    const ev = tick(w, DT); t += DT
    if (ev.death) { const k = pre.ghosts.map((g: any) => `${g.mode[0]}${Math.abs(g.x - pre.px) + Math.abs(g.y - pre.py) < 1.5 ? '*' : ''}`).join(''); deaths.push(`${w.motesLeft}@${t.toFixed(0)}[${k} f${pre.frightT.toFixed(1)}]`) }
    if (ev.won) { nextLevel(w); clears++ }
  }
  if (w.level === 1) left.push(w.motesLeft)
  if (process.env.V) console.log(seed, w.level, w.state, w.motesLeft, t.toFixed(0), deaths.join(' '))
}
console.log(`dt=${DT.toFixed(4)} lag=${LAG}: L1 clears ${clears}/${N} (${(100 * clears / N).toFixed(0)}%); fails left: ${left.join(',')}`)
