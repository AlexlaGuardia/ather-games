// BETA M357 s1: the champion audit, flag off (today's) vs ?champ2=1 (the rework). `npx tsx scripts/sim/m357-champ-audit.ts [n]`
import { SIM, championDuel, type FightResult } from '../../src/app/shimmer/open/ather/wilds-sim'
const n = Number(process.argv[2] ?? 100), seeds = Array.from({ length: n }, (_, i) => 7001 + i * 13)
const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0 }
export function row(label: string, rs: FightResult[]) {
  const won = rs.filter(r => r.cleared), secs = won.map(r => r.secs), avg = (f: (r: FightResult) => number) => (rs.reduce((a, r) => a + f(r), 0) / rs.length)
  const free = rs.filter(r => (r.freeAt ?? -1) >= 0).map(r => r.freeAt!)
  console.log(`${label.padEnd(30)} won ${won.length}/${n} died ${rs.filter(r => r.died).length} timeout ${rs.filter(r => !r.cleared && !r.died).length} | win s median ${pct(secs, 0.5).toFixed(0)} p10 ${pct(secs, 0.1).toFixed(0)} p90 ${pct(secs, 0.9).toFixed(0)} | taken ${avg(r => r.taken).toFixed(0)} (champ blows ${avg(r => r.champHurt ?? 0).toFixed(0)}, spits+adds ${avg(r => r.addHurt ?? 0).toFixed(0)}) | mate died ${rs.filter(r => r.mateDied).length} | crawlers ${avg(r => r.crawlers ?? 0).toFixed(1)} | free at ${free.length ? pct(free, 0.5).toFixed(0) + 's' : '-'} | by ${Object.entries(rs.reduce((a, r) => { for (const [k, v] of Object.entries(r.by ?? {})) a[k] = (a[k] ?? 0) + v / rs.length; return a }, {} as Record<string, number>)).map(([k, v]) => k + ' ' + v.toFixed(0)).join(', ')}`)
}
for (const champ2 of (process.env.ONLY2 ? [true] : [false, true])) for (const style of ['newborn', 'kite'] as const) for (const duo of [false, true]) {
  SIM.style = style
  row(`${champ2 ? 'champ2' : 'today '} ${style} ${duo ? 'duo ' : 'solo'}`, seeds.map(s => championDuel(s, { champ2, duo })))
}
SIM.style = undefined
