// BETA M572: npx tsx src/app/shimmer/open/ather/ground-paint-cap.test.ts
// The paint cap: one number everywhere (readers, save, editor), and paint is never dropped silently: the brush refuses past the cap
// out loud (capPaintDelta), and anything a save still cuts is reported (groundPaintOver -> the route's gpaintOver).
import { readFileSync } from 'node:fs'
import { GROUND_PAINT_MAX, GROUND_PAINT_WARN, paintLevel, capPaintDelta, groundPaintOver, cleanGroundPaint, paintStroke, gpKey, type GroundPaint } from './ground-paint'
import { cleanLayer } from '../../world/builder'
import { nyxLayerPaint } from '../continent/nyx-layer'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// 1. the measured cap (see GROUND_PAINT_MAX's note): Alex's ather2 draft held 400 000 = the OLD cap; it now sits well under the warning
ok(GROUND_PAINT_MAX === 1_000_000, `GROUND_PAINT_MAX = 1 000 000 (was 400 000): ${GROUND_PAINT_MAX}`)
ok(400_000 < GROUND_PAINT_MAX * GROUND_PAINT_WARN, 'Alex\'s 400k draft is under the warning line, with room to paint')
ok(paintLevel(400_000) === 'ok' && paintLevel(GROUND_PAINT_MAX * GROUND_PAINT_WARN) === 'near' && paintLevel(GROUND_PAINT_MAX - 1) === 'near' && paintLevel(GROUND_PAINT_MAX) === 'full', 'paintLevel: ok -> near at 90% -> full at the cap')

// 2. consistency: every reader keeps exactly the cap (one number), and the over-count names what a save would cut
const big = (n: number): GroundPaint => { const g: GroundPaint = {}; for (let k = 0; k < n; k++) g[gpKey(k % 3000, Math.floor(k / 3000))] = 1 + (k % 7); return g }
const atCap = big(GROUND_PAINT_MAX), over = big(GROUND_PAINT_MAX + 7)
ok(Object.keys(cleanLayer({ gpaint: atCap }).gpaint ?? {}).length === GROUND_PAINT_MAX, 'the save (cleanLayer) keeps a layer AT the cap whole')
ok(Object.keys(cleanGroundPaint({ gpaint: atCap })).length === GROUND_PAINT_MAX && Object.keys(nyxLayerPaint({ gpaint: atCap }) ?? {}).length === GROUND_PAINT_MAX, 'the game readers (cleanGroundPaint, nyxLayerPaint) keep it whole too')
ok(groundPaintOver({ gpaint: atCap }) === 0, 'at the cap nothing is reported cut')
ok(Object.keys(cleanLayer({ gpaint: over }).gpaint ?? {}).length === GROUND_PAINT_MAX && groundPaintOver({ gpaint: over }) === 7, `past the cap: the save keeps the cap and REPORTS the 7 it cut (${groundPaintOver({ gpaint: over })})`)
ok(groundPaintOver({ gpaint: { ...over, junk: 3, '1_1x': 2 } }) === 7 && groundPaintOver(null) === 0 && groundPaintOver({ gpaint: [] }) === 0, 'the over-count counts only valid cells (junk is not "cut paint")')
const alex = big(400_000)
ok(Object.keys(cleanLayer({ gpaint: alex }).gpaint ?? {}).length === 400_000, 'Alex\'s 400k-cell layer survives a save whole')

// 3. the brush: past the cap a NEW cell is refused (counted), a painted cell can still be repainted or erased (which frees room)
const cur: GroundPaint = { a: 1, b: 2, c: 3 }
const r1 = capPaintDelta(cur, { a: 5, d: 1, e: 1 }, 3, 3)
ok(r1.d.a === 5 && !('d' in r1.d) && !('e' in r1.d) && r1.refused === 2 && r1.n === 3, `at the cap: repaint passes, 2 new cells refused (${r1.refused}), count stays 3`)
const r2 = capPaintDelta(cur, { b: 0, d: 1, e: 1 }, 3, 3)
ok(r2.d.b === 0 && r2.d.d === 1 && !('e' in r2.d) && r2.refused === 1 && r2.n === 3, 'an erase frees one cell, the next new cell takes it, the one after is refused')
const r3 = capPaintDelta(cur, { d: 1, e: 1, f: 1 }, 3, 5)
ok(Object.keys(r3.d).length === 2 && r3.refused === 1 && r3.n === 5, 'under the cap a dab fills up to exactly the cap, the rest is refused')
ok(capPaintDelta(cur, { d: 1 }, 3).refused === 0, 'far under the real cap: nothing refused')

// 4. no silent drop end to end: the editor's store a few cells under a (small) cap, a dab, then the save: what the editor shows is
//    what the save keeps, and the refusal is the only loss, and it is reported
const cap = 50, store: GroundPaint = {}
for (let k = 0; k < cap - 4; k++) store[gpKey(1000 + k, 1000)] = 1
const dab = paintStroke(store, 0, 0, 0, 0, 6, 'terrain', 3, 1)
const c = capPaintDelta(store, dab, Object.keys(store).length, cap)
for (const [k, v] of Object.entries(c.d)) { if (v) store[k] = v; else delete store[k] }
const newCells = Object.keys(dab).length
ok(newCells > 4 && c.refused === newCells - 4 && Object.keys(store).length === cap, `a ${newCells}-cell dab 4 under the cap: 4 kept, ${c.refused} refused out loud, store at the cap`)
const saved = cleanLayer({ gpaint: store }).gpaint ?? {}
ok(Object.keys(saved).length === Object.keys(store).length && Object.keys(store).every(k => saved[k] === store[k]), 'the save keeps every cell the editor shows (nothing dropped after the brush)')

// 5. wiring: every editor write of the paint goes through the cap, the route and the mock store report a cut, the editor shows it
const ed = readFileSync(new URL('../../dev/editors/TerrainEditor.tsx', import.meta.url), 'utf-8')
ok(!/\[GPAINT_KEY\]: paintStroke\(/.test(ed), 'TerrainEditor: no paint stroke is merged uncapped')
ok((ed.match(/gpCap\(/g) ?? []).length === 3, `TerrainEditor: brush, Fly hook and road paint all call gpCap (${(ed.match(/gpCap\(/g) ?? []).length} calls)`)
ok(/data-testid="paint-count"/.test(ed) && /data-testid="paint-full"/.test(ed) && /b\?\.gpaintOver \? PAINT_CUT_MSG/.test(ed), 'TerrainEditor: the counter, the full message and the save-cut message exist')
const route = readFileSync(new URL('../../save-builder/route.ts', import.meta.url), 'utf-8')
ok(/groundPaintOver\(body\.layer\)/.test(route) && /gpaintOver: over/.test(route), 'save route: a draft save reports gpaintOver')
const mock = readFileSync(new URL('../../../../../scripts/lib/mock-builder-store.mts', import.meta.url), 'utf-8')
ok(/groundPaintOver\(b\.layer\)/.test(mock), 'mock store mirrors the route\'s report')

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
