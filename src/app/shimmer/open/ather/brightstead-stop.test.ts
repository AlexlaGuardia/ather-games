// BETA M455 (Alex 12-05, "One row, lands at the gate"): the fold map's Stops list carries exactly ONE Brightstead row in every state,
// and it travels to the right place: none before the map opens Brightstead (M403 order); the place row on the old Wilds (no gates);
// Brightstead's gate on the v2 Wilds (M399 s5: the city centre, act 5 too); the tower door in act 5 on the old Wilds only. Renders the real FoldMap (server markup).
// Run: npx tsx src/app/shimmer/open/ather/brightstead-stop.test.ts
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Module from 'node:module'
import { brightsteadRow } from './brightstead-stop'
// the Hearth kit loads `next/font` (Next's compiler only) and a stylesheet: stub both for this render (StationMenus.test does the same)
const realLoad = (Module as unknown as { _load: (...a: unknown[]) => unknown })._load
;(Module as unknown as { _load: (...a: unknown[]) => unknown })._load = function (req: unknown, ...rest: unknown[]) {
  if (req === 'next/font/local' || req === 'next/font/google') { const f = () => ({ variable: '', className: '' }); return Object.assign(f, { default: f }) }
  return realLoad.call(this, req, ...rest)
}
;(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions['.css'] = (m) => { m.exports = {} }
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { FoldMap } = require('./panels') as typeof import('./panels')
import { ALL_OPEN, MAP_PLACES, type MapPlace } from './map-unlock'
let n = 0, fails = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log('✗', m) } }
const quiet = <T,>(f: () => T): T => { const e = console.error; console.error = () => {}; try { return f() } finally { console.error = e } }

const GATES = [
  { id: 'brightstead', name: 'Brightstead', x: 0, z: 0, open: true, seen: true },
  { id: 's1-2', name: 'Fernwick', x: 50, z: 50, open: true, seen: true },
  { id: 's1-9', name: 'Ashby', x: 90, z: 90, open: false, seen: true },
]
type G = typeof GATES | undefined
const unlockTo = (upTo: MapPlace | null) => ({ toggle: true, places: new Set(upTo ? MAP_PLACES.slice(0, MAP_PLACES.indexOf(upTo) + 1) : ['glade' as MapPlace]) })
const render = (gates: G, act5: boolean, unlock = ALL_OPEN) => quiet(() => renderToStaticMarkup(createElement(FoldMap, {
  view: 'ather', travel: true, W: null, fog: null, waymarks: [], here: { x: 0, z: 0 }, inWilds: false, onTravel: () => {}, tile: 'x', pitstops: [],
  onClose: () => {}, onFlip: () => {}, unlock, brightsteadGo: act5, gates,
})))
// a Stops row = a stop button or a place row; its first line is the row's name
const rowNames = (html: string) => [...html.matchAll(/<span style="flex:1">([^<]*)<br\/>/g)].map(m => m[1])
const brightRows = (html: string) => rowNames(html).filter(s => /Brightstead/.test(s))
const places = (html: string) => (html.match(/data-map-place="brightstead"/g) ?? []).length

// ── the pure row ──
ok(brightsteadRow(false, GATES, false) === null && brightsteadRow(false, GATES, true) === null && brightsteadRow(false, undefined, false) === null, 'not opened on the map: no row')
const g = brightsteadRow(true, GATES, false)
ok(!!g && g.name === 'Brightstead' && g.sub === 'the Wilds' && g.dest?.kind === 'gate' && g.dest.id === 'brightstead' && !g.tower, `gate open: travels to Brightstead's gate (${JSON.stringify(g)})`)
const t = brightsteadRow(true, GATES, true)
// M399 s5 (Alex 12-06): act 5 on the v2 Wilds lands at the same city-centre gate (was: the tower door); the act 5 hook stays on
ok(!!t && t.name === 'Brightstead' && t.dest?.kind === 'gate' && t.dest.id === 'brightstead' && t.tower, `act 5 (v2): the same row goes to Brightstead's gate (${JSON.stringify(t)})`)
const o = brightsteadRow(true, undefined, false)
ok(!!o && o.dest === null && o.sub === 'the Spirit Meadows', `old Wilds, no gates: a plain place row (${JSON.stringify(o)})`)
const o5 = brightsteadRow(true, undefined, true)
ok(!!o5 && o5.dest?.kind === 'brightstead' && o5.tower, 'old Wilds, act 5: the tower door')
const ng = brightsteadRow(true, GATES.filter(x => x.id !== 'brightstead'), false)
ok(!!ng && ng.dest === null, "gates but no Brightstead gate (no Greg road): a plain place row, never another settlement's gate")

// ── the real panel: exactly one Brightstead row per state ──
const states: [string, G, boolean, ReturnType<typeof unlockTo> | typeof ALL_OPEN, number, RegExp | null][] = [
  ['before Brightstead opens (glade only)', GATES, false, unlockTo(null), 0, null],
  ['before Brightstead opens, act 5 flag set', GATES, true, unlockTo(null), 0, null],
  ['old Wilds (no gates)', undefined, false, ALL_OPEN, 1, /<div data-map-place="brightstead"[^>]*border:1px dashed/],
  ['gate open (v2 Wilds)', GATES, false, ALL_OPEN, 1, /<div data-map-place="brightstead" style="display:contents"><button[^>]*data-gate-stop="brightstead" data-gate-open="1"/],
  ['gate open, just Brightstead unlocked (M403)', GATES, false, unlockTo('brightstead'), 1, /data-gate-stop="brightstead"/],
  ['act 5 open (v2 Wilds)', GATES, true, ALL_OPEN, 1, /<div data-map-place="brightstead" data-brightstead-stop="" style="display:contents"><button[^>]*data-gate-stop="brightstead" data-gate-open="1"/],
  ['act 5 open (old Wilds)', undefined, true, ALL_OPEN, 1, /data-brightstead-stop=""/],
]
for (const [name, gates, act5, unlock, want, shape] of states) {
  const html = render(gates, act5, unlock)
  const rows = brightRows(html)
  ok(rows.length === want, `${name}: ${want} Brightstead row(s) (got ${rows.length}: ${rows.join(' | ')})`)
  ok(places(html) === want, `${name}: ${want} data-map-place="brightstead" (got ${places(html)})`)
  if (want) ok(rows[0] === 'Brightstead', `${name}: the row reads 'Brightstead' (${rows[0]})`)
  if (shape) ok(shape.test(html), `${name}: the row's shape ${shape}`)
  // the act 5 hook only in act 5; the gate hook whenever the row goes to the gate (M399 s5: act 5 too)
  const tower = /data-brightstead-stop/.test(html), gateHook = /data-gate-stop="brightstead"/.test(html)
  ok(tower === (want === 1 && act5), `${name}: data-brightstead-stop ${tower ? 'on' : 'off'}`)
  ok(gateHook === (want === 1 && !!gates), `${name}: data-gate-stop="brightstead" ${gateHook ? 'on' : 'off'}`)   // M399 s5: act 5 too
}
// the other gates stay their own rows (Fernwick a stop, Ashby greyed) and no "Brightstead gate" row is left on the list
const html = render(GATES, false)
ok(/data-gate-stop="s1-2"/.test(html) && /data-gate-stop="s1-9" data-gate-open="0"/.test(html), "the other settlements' gates keep their rows")
ok(!rowNames(html).includes('Brightstead gate'), 'no separate "Brightstead gate" row')
ok(!/Gregory&#x27;s waymark|Gregory's waymark/.test(html), "v2 Wilds: no Gregory's waymark stop")
ok(/Gregory(&#x27;|')s waymark/.test(render(undefined, false)), "old Wilds: Gregory's waymark stays its own stop")
// the M403 order: Glade before Brightstead before the garden
const order = [...html.matchAll(/data-map-place="(\w+)"/g)].map(m => m[1])
ok(order.indexOf('glade') < order.indexOf('brightstead') && order.indexOf('brightstead') < order.indexOf('garden'), `M403 order kept (${order.join()})`)
console.log(`${n - fails}/${n} pass${fails ? `, ${fails} FAIL` : ''}`)
if (fails) process.exit(1)
