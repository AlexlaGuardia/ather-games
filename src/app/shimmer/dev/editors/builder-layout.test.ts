// M324: npx tsx src/app/shimmer/dev/editors/builder-layout.test.ts
import { readFileSync } from 'node:fs'
import { toolUsable, toolKey, toolTitle, historyRows, HISTORY_SHORT, TOOL_TIP, type MapKind, type LayoutTool } from './builder-layout'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

const wilds: MapKind = { green: false, solo: false, nyx: false, dash: false }
const nyx: MapKind = { green: false, solo: false, nyx: true, dash: false }
const glade: MapKind = { green: false, solo: true, nyx: false, dash: false }
const dash: MapKind = { green: false, solo: true, nyx: false, dash: true }
const green: MapKind = { green: true, solo: true, nyx: false, dash: false }

for (const t of ['void', 'nodes', 'settle'] as LayoutTool[]) {
  ok(toolUsable(t, wilds), `${t} works on the Wilds`)
  ok(!toolUsable(t, nyx), `${t} is off on Nyx (audit C3: 8 Void / 10 Nodes / 11 Settle did nothing there)`)
  ok(!toolUsable(t, glade) && !toolUsable(t, dash), `${t} is off on the one-tile maps`)
}
for (const t of ['raise', 'lower', 'flatten', 'smooth', 'water', 'dry', 'falls', 'zone'] as LayoutTool[]) {
  ok(toolUsable(t, wilds) && toolUsable(t, nyx) && toolUsable(t, glade) && toolUsable(t, dash), `${t} works on every sculpt map`)
  ok(!toolUsable(t, green), `${t} is off on the Green (scenery only)`)
}
ok([wilds, nyx, glade, dash, green].every(m => toolUsable('build', m)), 'M447: Build is on every map (Roads or the Hotbar)')
ok(toolUsable('spray', dash) && !toolUsable('spray', wilds) && !toolUsable('spray', nyx), 'the spray can is the Dash map only')

ok(toolKey(0) === '1' && toolKey(8) === '9' && toolKey(9) === null && toolKey(11) === null, 'keys 1-9 = the first nine tools; Nodes/Settle/Spray have none')
ok(toolTitle('raise', 0, wilds) === `${TOOL_TIP.raise} (key 1)`, 'a tool tip names its key')
ok(toolTitle('nodes', 9, wilds) === TOOL_TIP.nodes, 'no key, no key text')
ok(/not on this map/.test(toolTitle('void', 7, nyx)) && /key 8/.test(toolTitle('void', 7, nyx)), 'an off tool says why and keeps its key')
for (const t of Object.keys(TOOL_TIP) as LayoutTool[]) ok(TOOL_TIP[t].length > 8 && !TOOL_TIP[t].includes('—'), `${t}: a plain tip, no em dash`)

const vs = Array.from({ length: 70 }, (_, i) => 70 - i)
const short = historyRows(vs, false)
ok(short.rows.length === HISTORY_SHORT && short.rows[0] === 70 && short.hidden === 65, `the short history: the newest ${HISTORY_SHORT}, 65 behind "show all"`)
ok(historyRows(vs, true).rows.length === 70 && historyRows(vs, true).hidden === 0, 'show all = every version')
ok(historyRows([3, 2, 1], false).rows.length === 3 && historyRows([3, 2, 1], false).hidden === 0, 'a short list is not cut')

// the editor wires it: the rail + the fullscreen bar both read toolUsable, Roll back goes through a confirm
const ed = readFileSync(new URL('./TerrainEditor.tsx', import.meta.url), 'utf8')
ok((ed.match(/toolUsable\(/g) ?? []).length >= 2, 'TerrainEditor: the rail and the fullscreen bar both ask toolUsable')
ok(!/onClick=\{\(\) => rollback\(v\.v\)\}/.test(ed), 'TerrainEditor: no one-click Roll back (it asks first)')
ok(/data-testid="rollback-confirm"/.test(ed) && /data-testid="rollback-cancel"/.test(ed), 'TerrainEditor: the confirm row has Yes + Cancel')

console.log(`${fails ? 'FAIL' : 'PASS'} builder-layout ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
