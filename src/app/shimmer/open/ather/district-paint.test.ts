// BETA M455 s2: npx tsx src/app/shimmer/open/ather/district-paint.test.ts
import { paintDistrict, cleanDistrictPaint, dpTargets, dpRgb, dpAt, dpCounts, districtPaintTexture, DP_CELL, DP_WILDS, DP_VILLAGE, DP_CITY0, type DistrictPaint } from './district-paint'
import { CITIES } from './districts'
import { cleanLayer, sameLayer, layerSize, type Layer } from '../../world/builder'
import { toolUsable, TOOL_TIP } from '../../dev/editors/builder-layout'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// targets: one per city (Brightstead first = code 3), then the Wilds (yellow) and lone villages (brown)
const T = dpTargets()
ok(T.length === CITIES.length + 2, `a target per city + Wilds + village (${T.length})`)
ok(T[0].code === DP_CITY0 && T[0].label === 'Brightstead', `Brightstead = code ${DP_CITY0} (${T[0].code} ${T[0].label})`)
ok(new Set(T.map(t => t.code)).size === T.length && new Set(T.map(t => t.rgb.join())).size === T.length, 'every target its own code and colour')
const [wr, wg, wb] = dpRgb(DP_WILDS), [vr, vg, vb] = dpRgb(DP_VILLAGE)
ok(wr > 200 && wg > 180 && wb < 100, `Wilds reads yellow (${dpRgb(DP_WILDS)})`)
ok(vr > vg && vg > vb && vr < 200, `village reads brown (${dpRgb(DP_VILLAGE)})`)
const two = dpTargets([...CITIES, { id: 'other', ring: { x: 0, z: 0, r: 10 }, districts: [] }])
ok(two[0].code === DP_CITY0 && two[1].code === DP_CITY0 + 1 && two[1].rgb.join() !== two[0].rgb.join(), 'a second city gets the next code + its own colour')

// a dab paints a round area, only changed cells, erase removes the key
const d1 = paintDistrict(undefined, 100, 100, 100, 100, 20, DP_CITY0)
const k1 = Object.keys(d1)
ok(k1.length > 12 && k1.length < 30, `a 20 m dab sets ~pi*20^2/64 cells (${k1.length})`)
ok(Object.values(d1).every(v => v === DP_CITY0), 'every cell takes the code')
const cur: DistrictPaint = { ...d1 }
ok(dpAt(cur, 100, 100) === DP_CITY0 && dpAt(cur, 200, 200) === 0, 'dpAt reads the paint at a point')
ok(Object.keys(paintDistrict(cur, 100, 100, 100, 100, 20, DP_CITY0)).length === 0, 'repainting the same code changes nothing')
const er = paintDistrict(cur, 100, 100, 100, 100, 20, 0)
ok(Object.keys(er).length === k1.length && Object.values(er).every(v => v === 0), 'the eraser zeroes exactly the painted cells')
const re = paintDistrict(cur, 100, 100, 100, 100, 20, DP_WILDS)
ok(Object.keys(re).length === k1.length && Object.values(re).every(v => v === DP_WILDS), 'painting another area over it recolours it')
// a stroke is one continuous capsule (no gap between the ends)
const st = paintDistrict(undefined, 0, 0, 400, 0, 10, DP_VILLAGE)
let gap = false; for (let x = 0; x <= 400; x += DP_CELL) if (!st[`${Math.floor(x / DP_CELL)}_0`] && !st[`${Math.floor(x / DP_CELL)}_-1`]) gap = true
ok(!gap, 'a 400 m stroke leaves no hole along its line')
ok(Object.keys(paintDistrict(undefined, 0, 0, 0, 0, 10, 99)).every(k => paintDistrict(undefined, 0, 0, 0, 0, 10, 99)[k] === 0) && Object.keys(paintDistrict(undefined, 0, 0, 0, 0, 10, 99)).length === 0, 'a junk code paints nothing')
ok(dpCounts({ a: 3, b: 3, c: 1 })[3] === 2, 'dpCounts counts per code')

// junk-proof reader
const cl = cleanDistrictPaint({ dpaint: { '1_2': 3, '-4_5': 1, bad: 3, '3_3': 0, '4_4': 99, '5_5': 1.5, '6_6': '3' } })
ok(JSON.stringify(cl) === JSON.stringify({ '1_2': 3, '-4_5': 1 }), `junk keys / codes are dropped (${JSON.stringify(cl)})`)
ok(Object.keys(cleanDistrictPaint(null)).length === 0 && Object.keys(cleanDistrictPaint({ dpaint: [] })).length === 0, 'no layer = empty')

// the layer carries it (save / publish / reload path): cleanLayer keeps it, sameLayer sees it, an empty one is not stored
const L = cleanLayer({ v: 1, tiles: {}, water: {}, falls: {}, dpaint: { ...d1 } })
ok(L.dpaint !== undefined && Object.keys(L.dpaint).length === k1.length, 'cleanLayer keeps the Borders paint')
ok(layerSize(L).dpaint === k1.length, 'layerSize counts it')
const L0: Layer = cleanLayer({ v: 1, tiles: {}, water: {}, falls: {} })
ok(!('dpaint' in L0), 'no paint = no dpaint key (an old layer stays byte-identical)')
ok(!sameLayer(L, L0), 'sameLayer sees a painted border (publish is not a no-op)')
ok(sameLayer(L, cleanLayer(JSON.parse(JSON.stringify(L)))), 'a JSON round trip is the same layer')
// the old zone data still loads beside it
const Z = cleanLayer({ v: 1, tiles: {}, water: {}, falls: {}, dpaint: { '0_0': 1 }, zones: [{ id: 'z1', x0: 0, z0: 0, x1: 10, z1: 10, h: 1, tag: { kind: 'home', name: 'X' }, prev: {} }] })
ok(Z.zones?.length === 1 && Z.dpaint?.['0_0'] === 1, 'old building zones and the Borders paint load together')

// the Fly texture: R = the code at the cell, box = the painted cells
const tx = districtPaintTexture({ '-2_3': 3, '1_3': 1 })!
ok(tx && tx.w === 4 && tx.h === 1 && tx.x0 === -2 * DP_CELL && tx.z0 === 3 * DP_CELL && tx.data[0] === 3 && tx.data[12] === 1 && tx.data[4] === 0, `texture places the codes (${tx?.w}x${tx?.h} ${tx?.data.slice(0, 16)})`)
ok(districtPaintTexture({}) === null, 'no cells = no texture')

// the tool: on every land map, off on the Green and the Dash floor
ok(toolUsable('borders', { green: false, solo: false, nyx: false, dash: false, ather2: true }) && toolUsable('borders', { green: false, solo: false, nyx: true, dash: false }), 'Borders on Ather v2 and Nyx')
ok(!toolUsable('borders', { green: true, solo: true, nyx: false, dash: false }) && !toolUsable('borders', { green: false, solo: true, nyx: false, dash: true }), 'Borders off on the Green and the Dash floor')
ok(/Borders/.test(TOOL_TIP.borders), 'the tool has a tip')

console.log(`district-paint: ${n - fails}/${n} pass, ${fails} fail`)
if (fails) process.exit(1)
