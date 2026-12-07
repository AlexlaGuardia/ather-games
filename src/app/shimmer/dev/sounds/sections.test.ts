// Run: npx tsx src/app/shimmer/dev/sounds/sections.test.ts
// BETA M92: the sounds page sorts into PENDING (top, the working list) / NAY (Remove or Try again) / APPROVED (collapsed, bottom).
import { sections, removeNay, areaCounts, filterRows, byArea } from './sections'
import { readFileSync } from 'fs'
import { join } from 'path'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
type R = { id: string; status: 'needed' | 'proposed' | 'yay' | 'nay'; area: string }
const rows: R[] = [
  { id: 'a', status: 'yay', area: 'ui' }, { id: 'b', status: 'proposed', area: 'rinning' }, { id: 'c', status: 'nay', area: 'ui' },
  { id: 'd', status: 'proposed', area: 'ui' }, { id: 'e', status: 'yay', area: 'rinning' },
]
const s = sections(rows)
ok(s.pending.map(r => r.id).join() === 'b,d', 'pending = proposed rows, file order: ' + s.pending.map(r => r.id))
ok(s.nay.map(r => r.id).join() === 'c', 'nay = nay rows')
ok(s.approved.map(r => r.id).join() === 'a,e', 'approved = yay rows')
ok(s.pending.length + s.nay.length + s.approved.length === rows.length, 'every row lands in exactly one section')
// vote moves: yay -> approved, try again -> pending
const moved = sections(rows.map(r => (r.id === 'b' ? { ...r, status: 'yay' as const } : r.id === 'c' ? { ...r, status: 'proposed' as const } : r)))
ok(moved.approved.some(r => r.id === 'b') && moved.pending.some(r => r.id === 'c') && moved.nay.length === 0, 'yay moves to approved, try again moves nay back to pending')
// remove: only a nay row, and only that row
const rm = removeNay(rows, 'c')
ok(rm.ok && rm.rows.length === 4 && !rm.rows.some(r => r.id === 'c'), 'remove drops the nay row')
ok(!removeNay(rows, 'a').ok && removeNay(rows, 'a').rows === rows, 'remove refuses a yay row (un-nay it first)')
ok(!removeNay(rows, 'b').ok, 'remove refuses a pending row')
ok(!removeNay(rows, 'zz').ok, 'remove refuses an unknown id')

// M298: per-area counts + filters
const inv: R[] = [...rows, { id: 'f', status: 'needed', area: 'guns' }, { id: 'g', status: 'needed', area: 'ui' }, { id: 'h', status: 'needed', area: 'guns' }]
const cn = areaCounts(inv), by = (a: string) => cn.find(c => c.area === a)!
ok(by('guns').needed === 2 && by('guns').total === 2 && by('ui').needed === 1 && by('ui').yay === 1 && by('ui').nay === 1 && by('ui').proposed === 1, 'counts per area and status')
ok(cn[cn.length - 1].area === 'TOTAL' && cn[cn.length - 1].total === inv.length && cn[cn.length - 1].needed === 3, 'TOTAL row last, sums every area')
ok(sections(inv).needed.length === 3, 'sections() has a needed list')
ok(filterRows(inv, 'needed', 'guns').length === 2 && filterRows(inv, '', 'ui').length === 4 && filterRows(inv, 'yay', '').length === 2 && filterRows(inv, '', '').length === inv.length, 'filter by status and area')
// 12-02: the newest batch's pending rows sit in NEW <batch> at the top and leave Pending; an older batch or a voted row does not
{ type B = R & { batch?: string }
  const br: B[] = [{ id: 'n1', status: 'proposed', area: 'combat', batch: '12-02' }, { id: 'o1', status: 'proposed', area: 'ui', batch: '11-30' },
    { id: 'p1', status: 'proposed', area: 'ui' }, { id: 'v1', status: 'yay', area: 'ui', batch: '12-02' }, { id: 'n2', status: 'proposed', area: 'guns', batch: '12-02' }]
  const t = sections(br)
  ok(t.batch === '12-02' && t.fresh.map(r => r.id).join() === 'n1,n2', 'NEW = the newest batch, pending rows only: ' + t.fresh.map(r => r.id))
  ok(t.pending.map(r => r.id).join() === 'o1,p1', 'an older batch / unbatched row stays in Pending: ' + t.pending.map(r => r.id))
  ok(t.fresh.length + t.pending.length + t.needed.length + t.nay.length + t.approved.length === br.length, 'every row in exactly one section (with NEW)')
  ok(sections(rows).fresh.length === 0 && sections(rows).batch === '', 'no batch = no NEW group') }
// the real registry: the 12-02 run-through group holds mana-skin-full
{ const reg = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../../open/shared/sounds.json'), 'utf8')) as (R & { batch?: string })[]
  const t = sections(reg); ok(t.batch >= '12-02' && t.fresh.some(r => r.id === 'mana-skin-full') || reg.find(r => r.id === 'mana-skin-full')?.status !== 'proposed', 'registry: mana-skin-full is in the NEW group while unvoted') }
// M494: the NEW group renders per area (arcade cabinets), first-seen order, every row in exactly one group
{ const g = byArea([{ id: 'a', area: 'arcade-x' }, { id: 'b', area: 'arcade-y' }, { id: 'c', area: 'arcade-x' }])
  ok(g.length === 2 && g[0].area === 'arcade-x' && g[0].rows.map(r => r.id).join() === 'a,c' && g[1].rows.map(r => r.id).join() === 'b', 'byArea groups by area in first-seen order')
  const reg = JSON.parse(readFileSync(join(process.cwd(), 'src/app/shimmer/open/shared/sounds.json'), 'utf8')) as { id: string; area: string; status: string; batch?: string; files?: string[] }[]
  const arc = reg.filter(r => r.area.startsWith('arcade-'))
  const cabs = ['atherdash', 'dewdrop', 'driftling', 'gravitar', 'lucernyx', 'manana', 'rekindle', 'seedfall', 'squall', 'updraft', 'voranyx']
  for (const c of cabs) { const n = arc.filter(r => r.area === `arcade-${c}`).length; ok(n >= 7 && n <= 12, `arcade-${c} has 7-12 event rows (${n})`) }
  ok(arc.every(r => r.status !== 'proposed' || (r.files ?? []).length >= 2), 'every proposed arcade row carries 2+ takes') }
console.log(`sounds sections: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL ' + f)
process.exit(fails.length ? 1 : 0)
