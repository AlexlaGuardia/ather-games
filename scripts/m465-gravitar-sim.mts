// M465 Gravitar sim. s2: before (shield:false = the pre-M465 one-touch game) vs after (shield + start grace).
// s3: the s2 game (fixed trio, flat) vs seeded well layouts + a challenge step every RAMP_EVERY cores.
// Bots ported from the s1 audit (docs/plans/arcade-gravitar-audit-2026-12-06.md): the naive "point and burn"
// newcomer (aims at cores[0], burns when aligned, ignores wells), the greedy well-avoiding bot, and idle (no input).
// Usage: npx tsx scripts/m465-gravitar-sim.mts   (pure sim, no browser)
import { makeWorld, tick, RAMP_EVERY, RAMP_MAX, type World, type WorldOpts } from '../src/app/gravitar/lib/gravitar'
const dt = 1 / 60
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
type Bot = (w: World) => { rotate: number; thrust: boolean }
const idle: Bot = () => ({ rotate: 0, thrust: false })
const naive: Bot = (w) => {
  const sh = w.ship, c = w.cores[0]
  const want = Math.atan2(c.y - sh.y, c.x - sh.x)
  const da = Math.atan2(Math.sin(want - sh.angle), Math.cos(want - sh.angle))
  return { rotate: Math.abs(da) < 0.1 ? 0 : Math.sign(da), thrust: Math.abs(da) < 0.4 }
}
const greedy: Bot = (w) => {
  const s = w.ship; let best = w.cores[0], bd = 1e9
  for (const c of w.cores) { const d = Math.hypot(c.x - s.x, c.y - s.y); if (d < bd) { bd = d; best = c } }
  let tx = best.x - s.x, ty = best.y - s.y
  for (const b of w.bodies) { const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy); if (d < b.r + 90) { tx = dx; ty = dy } }
  const dn = Math.hypot(tx, ty) || 1; const dvx = tx / dn * 150 - s.vx, dvy = ty / dn * 150 - s.vy
  const want = Math.atan2(dvy, dvx); const da = Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle))
  return { rotate: Math.abs(da) < 0.08 ? 0 : Math.sign(da), thrust: Math.abs(da) < 0.5 && Math.hypot(dvx, dvy) > 30 }
}
export function run(bot: Bot, seedMul: number, opts: WorldOpts, cap = 300, n = 40) {
  const secs: number[] = [], scores: number[] = [], layouts: string[] = []
  for (let s = 1; s <= n; s++) {
    const w = makeWorld(s * seedMul, 0, opts); let t = 0
    layouts.push(w.layout + ':' + w.bodies.map((b) => `${Math.round(b.x)},${Math.round(b.y)}`).join(';'))
    while (!w.over && t < cap) { tick(w, dt, bot(w)); t += dt }
    secs.push(Math.round(t * 10) / 10); scores.push(w.score)
  }
  return { secs, scores, layouts }
}
const S2: WorldOpts = { seeded: false, ramp: false }
const S3: WorldOpts = {}
const rows = ['| bot (40 seeds) | build | distinct maps | median survival s | died <=4 s | median cores | best cores | idle death s (min..max) |', '|---|---|---|---|---|---|---|---|']
const out: Record<string, any> = {}
const steps: string[] = []
for (const [name, bot, mul] of [['idle (no input)', idle, 7], ['naive point-and-burn', naive, 999], ['greedy well-avoider', greedy, 31337]] as const) {
  for (const [bname, opts] of [['s2 (fixed trio, flat)', S2], ['s3 (seeded + ramp)', S3]] as const) {
    const r = run(bot, mul, opts)
    const k = `${name}|${bname.slice(0, 2)}`
    out[k] = { maps: new Set(r.layouts).size, medSecs: med(r.secs), early: r.secs.filter((x) => x <= 4).length, medScore: med(r.scores), maxScore: Math.max(...r.scores), minSecs: Math.min(...r.secs), maxSecs: Math.max(...r.secs) }
    const o = out[k]
    rows.push(`| ${name} | ${bname} | ${o.maps} | ${o.medSecs} | ${o.early}/40 | ${o.medScore} | ${o.maxScore} | ${name.startsWith('idle') ? `${o.minSecs}..${o.maxSecs}` : '-'} |`)
    if (name.startsWith('greedy')) {
      // per-step survival: share of runs that reach each RAMP_EVERY-core mark
      const marks = Array.from({ length: RAMP_MAX + 3 }, (_, i) => (i + 1) * RAMP_EVERY)
      steps.push(`| ${bname} | ` + marks.map((m) => `${r.scores.filter((s) => s >= m).length}/40`).join(' | ') + ' |')
      if (steps.length === 1) steps.unshift('| greedy reaches | ' + marks.map((m) => `${m} cores`).join(' | ') + ' |', '|---|' + marks.map(() => '---').join('|') + '|')
    }
  }
}
console.log(rows.join('\n'))
console.log('\n' + steps.join('\n'))
console.log('JSON ' + JSON.stringify(out))
