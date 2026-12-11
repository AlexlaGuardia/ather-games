// BETA M437: the builder's settlement footprints, read against the REAL v2 network (public/open/ather2/network-s1.json).
// Run: npx tsx src/app/shimmer/dev/editors/builder-settle-marks.test.ts
import { readFileSync } from 'node:fs'
import { SETTLEMENT_R, type Network } from '../../open/ather/network'
import { BRIGHTSTEAD_AT, BRIGHTSTEAD_RING, GATE_R, allGates } from '../../open/ather/settlement-gates'
import { settleMarks, settleMarksOverlay, withMarks, ringPts, RING_KIND, GATE_LABEL, hereAt, hereLabel, overlaps } from './builder-settle-marks'
import { lineColor, ROAD_COLOR, overviewLabels, overviewMinor, type Overlay } from './builder-pois'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('✗ ' + m) } }
const net = JSON.parse(readFileSync('public/open/ather2/network-s1.json', 'utf8')) as Network
const before = JSON.stringify(net)
const marks = settleMarks(net)
const N = net.settlements.length

ok(N >= 10, `the v2 network has its season settlements (${N})`)
ok(marks.length === N + 1, `one mark per settlement + Brightstead (${marks.length} vs ${N}+1)`)
ok(marks[0].id === 'brightstead' && marks[0].name === 'Brightstead' && marks[0].x === BRIGHTSTEAD_RING.x && marks[0].z === BRIGHTSTEAD_RING.z, 'Brightstead first, at its painted city ring, by its own name')
ok(marks[0].r === BRIGHTSTEAD_RING.r, 'Brightstead ring = the painted city ring (M438 s1)')
ok(Math.hypot(BRIGHTSTEAD_AT.x - marks[0].x, BRIGHTSTEAD_AT.z - marks[0].z) < marks[0].r / 2, 'the plaza stands well inside the ring')
// M399 s5 (Alex 12-06): Brightstead's gate moved from its ring edge (Greg's road) to the CITY CENTRE: its pin stands on the plaza
ok(Math.hypot(marks[0].gate!.x - BRIGHTSTEAD_AT.x, marks[0].gate!.z - BRIGHTSTEAD_AT.z) <= GATE_R + 0.5, 'Brightstead gate pin on the plaza (M399 s5)')
for (const s of net.settlements) {
  const m = marks.find(q => q.id === s.id)
  ok(!!m && m.name === s.name && m.x === s.x && m.z === s.z && m.r === SETTLEMENT_R, `${s.id}: name + middle are the network's own, ring = SETTLEMENT_R`)
}
// every gate is the game's own gate (settlement-gates allGates), not a re-derivation
const gates = allGates(net, null)
ok(marks.every(m => m.gate !== null), 'every mark carries its gate')
for (const g of gates) { const m = marks.find(q => q.id === g.id); ok(!!m?.gate && m.gate.x === g.x && m.gate.z === g.z, `${g.id}: gate = allGates' spot`) }
ok(gates.length === marks.length, `gate count = mark count (${gates.length})`)
for (const m of marks.slice(1)) ok(Math.abs(Math.hypot(m.gate!.x - m.x, m.gate!.z - m.z) - GATE_R) < 0.5, `${m.id}: gate stands ~GATE_R out (the road's first point may sit off the middle)`)
ok(JSON.stringify(net) === before, 'the network is not touched')
ok(settleMarks(null).length === 0, 'no network = no marks')
const noB = { ...net, paths: net.paths.filter(p => p.a !== 'brightstead' && p.b !== 'brightstead') }
ok(!settleMarks(noB).some(m => m.id === 'brightstead'), 'no road to Brightstead = no Brightstead mark')
// a moved draft settlement: its ring follows the draft
const moved = { ...net, settlements: net.settlements.map((s, i) => (i === 0 ? { ...s, x: s.x + 100 } : s)) }
ok(settleMarks(moved).find(m => m.id === net.settlements[0].id)!.x === net.settlements[0].x + 100, 'the ring follows the draft list')

// ring geometry
const r = ringPts(10, 20, 45)
ok(r.length === 73 && r[0][0] === r[72][0] && Math.abs(r[0][1] - r[72][1]) < 1e-9, 'ring closes')
ok(r.every(([x, z]) => Math.abs(Math.hypot(x - 10, z - 20) - 45) < 1e-9), 'ring at radius')

// overlay shapes
const ov = settleMarksOverlay(marks)
ok(ov.pois.filter(p => p.kind === 'settlement').length === marks.length, 'one named pin per mark')
ok(ov.pois.filter(p => p.kind === 'gate' && p.name === GATE_LABEL).length === marks.length, 'one gate pin per mark')
// M446 s42: on the whole-map overview the gate pins are unlabelled specks (marks + O drew 22 labels, 'gate' x9); names keep theirs
{
  const OV = withMarks({ pois: [{ kind: 'arrival', name: 'arrival', x: 0, z: 0 }], roads: [] }, ov)!, L = overviewLabels(OV.pois, 1)
  ok(ov.pois.filter(p => p.kind === 'gate').every(p => p.minor === true && overviewMinor(p)), 'every gate pin is an overview speck (minor)')
  ok(ov.pois.filter(p => p.kind === 'settlement').every(p => !p.minor && !overviewMinor(p)), 'no name pin is a speck')
  ok(OV.pois.every((p, k) => !(p.kind === 'gate' && L[k])), 'no gate pin labelled on the overview')
  ok(OV.pois.some((p, k) => p.kind === 'settlement' && L[k]), 'settlement names still labelled on the overview')
  ok(overviewLabels([{ kind: 'gate', name: 'gate', x: 0, z: 0 }], 1)[0] !== null, "a plain gate POI (the Glade's) keeps its overview label")
}
// M438 fix (Alex 12-06 "i dont think we need the big circle"): Brightstead's footprint is his paint: NO ring drawn over it
ok(marks[0].painted === true && marks.slice(1).every(m => !m.painted), 'Brightstead (only) is a painted city')
ok(!ov.roads.some(q => q.kind === RING_KIND && q.id === 'brightstead'), 'no ring line drawn round Brightstead')
ok(ov.roads.some(q => q.id === 'brightstead:gate') && ov.pois.some(p => p.kind === 'settlement' && p.name === 'Brightstead'), "Brightstead keeps its name pin + its gate's small ring")
ok(ov.roads.filter(q => q.kind === RING_KIND && q.id && !q.id.endsWith(':gate')).length === (marks.length - 1) * 3, 'three ring lines per season settlement mark')
ok(ov.roads.filter(q => q.id?.endsWith(':gate')).length === marks.length, 'a small ring per gate')
ok(lineColor(RING_KIND) !== ROAD_COLOR, 'the ring has its own colour (reads apart from a path)')

// merge
const O: Overlay = { pois: [{ kind: 'settlement', name: 'X', x: 0, z: 0 }, { kind: 'neck', name: 'n', x: 1, z: 1 }], roads: [{ kind: 'path', pts: [[0, 0], [1, 1]] }], outlines: [] }
ok(withMarks(null, null) === null, 'neither on = nothing')
ok(withMarks(O, null) === O, 'marks off = the overlay as it was')
ok(withMarks(null, ov) === ov, 'overlay off = the marks alone')
const both = withMarks(O, ov)!
ok(!both.pois.some(p => p.name === 'X') && both.pois.some(p => p.kind === 'neck') && both.roads.length === 1 + ov.roads.length && !!both.outlines, 'both on: the overlay keeps its own, its settlement pins give way to the marks')

// M437 s2: the HERE readout under the brush (creative mode, Alex: "is Plantainbank a zone in Brightstead")
const B = marks[0], P = marks.find(m => m.name === 'Plantainbank')!
ok(hereLabel(hereAt(marks, B.x, B.z)) === 'in Brightstead', 'Brightstead middle reads "in Brightstead"')
ok(hereLabel(hereAt(marks, B.x + B.r - 1, B.z)) === 'in Brightstead' && !hereLabel(hereAt(marks, B.x + B.r + 1, B.z)).startsWith('in '), 'the edge is the ring (r-1 in, r+1 out)')
// M438 s1: Brightstead moved into Alex's painted city, which he painted round Plantainbank (s1-9): it now stands INSIDE Brightstead
ok(!!P && hereLabel(hereAt(marks, P.x, P.z)) === 'in Plantainbank · in Brightstead', `Plantainbank middle reads "in Plantainbank · in Brightstead" (${P && hereLabel(hereAt(marks, P.x, P.z))})`)
ok(!!P && overlaps(P, B), 'Plantainbank overlaps Brightstead (M438: inside the painted city)')
const far = hereAt(marks, B.x + B.r + 30, B.z)
ok(far.inside.length === 0 && far.nearest?.id === 'brightstead' && Math.abs(far.gap - 30) < 0.01, `30 m out of Brightstead: nearest Brightstead, gap 30 (${far.nearest?.id} ${far.gap})`)
ok(hereLabel(far) === 'outside · nearest Brightstead 30 m', `the outside line (${hereLabel(far)})`)
// nested: a small mark inside a big one reads innermost first
const nest = [{ ...B }, { id: 'x', name: 'Inner', x: B.x + 10, z: B.z, r: 20, gate: null }]
ok(hereLabel(hereAt(nest, B.x + 10, B.z)) === 'in Inner · in Brightstead', 'nested footprints: innermost first')
ok(hereLabel(hereAt([], 0, 0)) === '', 'no marks = no line')

console.log(`${pass} pass / ${fail} fail`); process.exit(fail ? 1 : 0)
