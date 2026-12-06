// M465 Gravitar sim: before (shield:false = the pre-M465 one-touch game) vs after (shield + start grace).
// Bots ported from the s1 audit (docs/plans/arcade-gravitar-audit-2026-12-06.md): the naive "point and burn"
// newcomer (aims at cores[0], burns when aligned, ignores wells) and the greedy well-avoiding bot.
// Usage: npx tsx scripts/m465-gravitar-sim.mts   (pure sim, no browser)
import { makeWorld, tick, type World } from '../src/app/gravitar/lib/gravitar'
const dt = 1 / 60
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
function naive(w: World) {
  const sh = w.ship, c = w.cores[0]
  const want = Math.atan2(c.y - sh.y, c.x - sh.x)
  const da = Math.atan2(Math.sin(want - sh.angle), Math.cos(want - sh.angle))
  return { rotate: Math.abs(da) < 0.1 ? 0 : Math.sign(da), thrust: Math.abs(da) < 0.4 }
}
function greedy(w: World) {
  const s = w.ship; let best = w.cores[0], bd = 1e9
  for (const c of w.cores) { const d = Math.hypot(c.x - s.x, c.y - s.y); if (d < bd) { bd = d; best = c } }
  let tx = best.x - s.x, ty = best.y - s.y
  for (const b of w.bodies) { const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy); if (d < b.r + 90) { tx = dx; ty = dy } }
  const dn = Math.hypot(tx, ty) || 1; const dvx = tx / dn * 150 - s.vx, dvy = ty / dn * 150 - s.vy
  const want = Math.atan2(dvy, dvx); const da = Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle))
  return { rotate: Math.abs(da) < 0.08 ? 0 : Math.sign(da), thrust: Math.abs(da) < 0.5 && Math.hypot(dvx, dvy) > 30 }
}
function run(bot: (w: World) => { rotate: number; thrust: boolean }, seedMul: number, shield: boolean, cap: number) {
  const secs: number[] = [], scores: number[] = []
  for (let s = 1; s <= 40; s++) {
    const w = makeWorld(s * seedMul, 0, { shield }); let t = 0
    while (!w.over && t < cap) { tick(w, dt, bot(w)); t += dt }
    secs.push(Math.round(t)); scores.push(w.score)
  }
  return { secs, scores }
}
const rows: string[] = ['| bot (40 seeds) | build | median survival s | died <=4 s | median cores | best cores |', '|---|---|---|---|---|---|']
const out: Record<string, any> = {}
for (const [name, bot, mul, cap] of [['naive point-and-burn', naive, 999, 300], ['greedy well-avoider', greedy, 31337, 300]] as const) {
  for (const shield of [false, true]) {
    const r = run(bot, mul, shield, cap)
    const k = `${name}|${shield ? 'after' : 'before'}`
    out[k] = { medSecs: med(r.secs), early: r.secs.filter((x) => x <= 4).length, medScore: med(r.scores), maxScore: Math.max(...r.scores) }
    rows.push(`| ${name} | ${shield ? 'after (shield + grace)' : 'before (one touch)'} | ${out[k].medSecs} | ${out[k].early}/40 | ${out[k].medScore} | ${out[k].maxScore} |`)
  }
}
console.log(rows.join('\n'))
console.log('JSON ' + JSON.stringify(out))
