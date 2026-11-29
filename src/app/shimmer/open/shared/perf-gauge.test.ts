// perf-gauge (BETA M283). Run: npx tsx src/app/shimmer/open/shared/perf-gauge.test.ts
import { readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import { GAUGE_KEY, isGaugeToggle, gaugeRows } from './perf-gauge-core'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the key filter
ok(isGaugeToggle({ code: GAUGE_KEY }), 'the gauge key toggles')
ok(!isGaugeToggle({ code: GAUGE_KEY, repeat: true }), 'a held key does not flicker it')
ok(!isGaugeToggle({ code: 'KeyE' }), 'another key does nothing')
ok(!isGaugeToggle({ code: GAUGE_KEY, target: { tagName: 'INPUT' } as unknown as EventTarget }), 'typing a backquote into a field does not toggle')
ok(!isGaugeToggle({ code: GAUGE_KEY, target: { tagName: 'TEXTAREA' } as unknown as EventTarget }), 'nor into a textarea')

// the key is free: nothing else under the open world binds it
const walk = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mts)$/.test(f) && !/perf-gauge/.test(f) ? [p] : [] })
const users = walk('src/app/shimmer/open').filter(p => readFileSync(p, 'utf8').includes(`'${GAUGE_KEY}'`))
ok(users.length === 0, `${GAUGE_KEY} is bound elsewhere in the open world: ${users.join(', ')}`)

// the rows
const s = { fps: 59.6, worstMs: 21.2, spikes: 0, dpr: 1, geometries: 412, textures: 37, programs: 22, calls: 1234, triangles: 845300, heapMB: 181.4, base: null }
const rows = Object.fromEntries(gaugeRows(s))
ok(rows.fps === '60' && rows.calls === '1.2k' && rows.tris === '845k' && rows.geo === '412' && rows.tex === '37' && rows.heap === '181 MB', `rows ${JSON.stringify(rows)}`)
ok(Object.fromEntries(gaugeRows({ ...s, calls: 87, heapMB: 0 })).calls === '87' && Object.fromEntries(gaugeRows({ ...s, heapMB: 0 })).heap === 'n/a', 'small counts plain; heap n/a off Chrome')
ok(gaugeRows(null).length === 1, 'before the first sample: one placeholder row')

// the gates, read from source: owner-only listener, nothing mounted while hidden
const src = readFileSync('src/app/shimmer/open/shared/perf-gauge.tsx', 'utf8')
ok(/if \(!owner\) \{ setOn\(false\); return \}/.test(src), 'a non-owner never installs the key listener')
ok(/if \(!owner \|\| !shown\) return null/.test(src), 'a non-owner never mounts the overlay')
ok(/return shown \? <><FrameProbe statsRef=\{stats\} \/><BreakdownProbe \/><\/> : null/.test(src), 'the probe (a useFrame) + the M293 breakdown hook mount only while shown')
ok(/from '\.\.\/\.\.\/play3d\/frame-probe'/.test(src) && /from '\.\/frame-probe'/.test(readFileSync('src/app/shimmer/play3d/GfxPanel.tsx', 'utf8')), 'one instrument: the gauge and play3d GfxPanel read the same frame-probe')

console.log(`perf-gauge: ${pass} pass, ${fails.length} fail`)
if (fails.length) { fails.forEach(f => console.log('  FAIL', f)); process.exit(1) }
