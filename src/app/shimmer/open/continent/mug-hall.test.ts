// M359: the Kindled Mug hall's pure layout. npx tsx src/app/shimmer/open/continent/mug-hall.test.ts
import { readFileSync } from 'node:fs'
import { mugDoorOpens, MUG_DOOR_KEY, MUG_TABLES, RESERVED_TABLE, DOOR, ENTRY, HALL, BAR, TABLE_BLOCK, hallReach, hallMove } from './mug-hall'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

ok(mugDoorOpens(MUG_DOOR_KEY, '?mugroom=1') && !mugDoorOpens(MUG_DOOR_KEY, '') && !mugDoorOpens(MUG_DOOR_KEY, '?mugroom=0'), 'the Mug door opens only behind ?mugroom=1')
ok(!mugDoorOpens('front:forgelight-inn', '?mugroom=1') && !mugDoorOpens('front:smithy', '?mugroom=1') && !mugDoorOpens(null, '?mugroom=1'), 'every other closed door stays closed')
ok(MUG_TABLES.length >= 2 && MUG_TABLES.length <= 4, `2-4 card tables (${MUG_TABLES.length})`)
ok(RESERVED_TABLE >= 0 && RESERVED_TABLE < MUG_TABLES.length, 'one table is the player\'s')
// every table stands inside the walls, clear of the bar and of each other, with room to walk round it
for (const [i, t] of MUG_TABLES.entries()) {
  ok(Math.abs(t.x) + TABLE_BLOCK < HALL.w / 2 && t.z - TABLE_BLOCK > BAR.z + BAR.d / 2 && t.z + TABLE_BLOCK < HALL.d / 2, `table ${i} fits the hall`)
  for (let j = i + 1; j < MUG_TABLES.length; j++) ok(Math.hypot(t.x - MUG_TABLES[j].x, t.z - MUG_TABLES[j].z) > 2 * TABLE_BLOCK + 0.7, `tables ${i}/${j} leave a walkway`)
}
// you come in facing the room, out of reach of the door (E does not throw you straight back out) and of every table
ok(hallReach(ENTRY.x, ENTRY.z) === null, 'the entry spot reaches nothing')
ok(hallReach(DOOR.x, DOOR.z - 0.6)?.kind === 'door', 'by the door, E reaches the door')
for (const [i, t] of MUG_TABLES.entries()) {
  const s = hallMove(t.x, t.z + 3, t.x, t.z + TABLE_BLOCK + 0.2)
  const r = hallReach(s.x, s.z)
  ok(r?.kind === 'table' && r.i === i, `standing at table ${i}, E reaches table ${i}`)
}
// you cannot walk through a table, a wall or the bar
const t0 = MUG_TABLES[0], into = hallMove(t0.x, t0.z + 3, t0.x, t0.z + 0.2)
ok(Math.hypot(into.x - t0.x, into.z - t0.z) >= TABLE_BLOCK - 1e-9, `a step into table 0 stops at its edge (${Math.hypot(into.x - t0.x, into.z - t0.z).toFixed(2)})`)
const w = hallMove(0, 0, 99, 0), bar = hallMove(0, 0, 0, -99), out = hallMove(0, 0, 0, 99)
ok(w.x < HALL.w / 2 && bar.z > BAR.z + BAR.d / 2 && out.z < HALL.d / 2, 'walls and the bar hold you in')
// the hall only shows lark's labels (no new player text): the component's visible strings are the panel's and the door's name
const src = readFileSync(new URL('./mug-hall-view.tsx', import.meta.url), 'utf8')
const texts = [...src.matchAll(/>([^<>{}\n]*[A-Za-z][^<>{}\n]*)</g)].map(m => m[1].trim()).filter(Boolean)
ok(texts.every(t => ['Leave (Esc)', 'E'].includes(t)), `the hall's literal JSX text is only existing labels (${JSON.stringify(texts)})`)
ok(/MUG_LABELS|L\.title/.test(src) && /FRONT_SHOPS\[/.test(src), 'table + door names come from MUG_LABELS (lark 12-02a) and FRONT_SHOPS (the door\'s own name)')
console.log(fails ? `FAIL ${fails}` : 'PASS')
process.exit(fails ? 1 : 0)
