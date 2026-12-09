// Run: npx tsx src/app/shimmer/open/shared/lines-12-04de.test.ts   (lark 12-04d + 12-04e wiring: M416 M422 M423 M424 M402)
// SIGNED by Alex 2026-12-04, all MAIN (athernyx 196ef72). Every MAIN cell is read from the canon files and matched against the
// string the game shows. Two 12-04d A1 rows describe the Surge BAR + Space key that M416 s8 retired before the sign-off; they are
// pinned below as RETIRED (the code must be the MAIN minus exactly the retired clause), so a later change still fails loud.
import { existsSync, readFileSync } from 'node:fs'
import { LABELS } from '../../../manana/lib/feel'
import { LEVELS } from '../../../manana/lib/quests'
import { EDGE_TEXT } from '../ather/edges'
import { RESET_WILDS_TEXT } from '../reset-wilds-text'
import { AWAKENED_SEEN } from '../ather/grimoire-form-pages'
import { SPINE_ACT_ROWS } from '../../../../lib/spine-acts'
import { defaultWaypointName } from './waypoints'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const DIR = '/root/athernyx/CANON/game/'
if (!existsSync(DIR + 'shimmer-lines-batch-2026-12-04e.md')) { console.log('(lark 12-04d/e not on this box: skipped)'); process.exit(0) }
const D = readFileSync(DIR + 'shimmer-lines-batch-2026-12-04d.md', 'utf8'), E = readFileSync(DIR + 'shimmer-lines-batch-2026-12-04e.md', 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-04[^\n]*all MAIN/.test(D), '12-04d signed, all MAIN')
ok(/^\*\*SIGNED by Alex 2026-12-04[^\n]*all MAIN[^\n]*Climb Brightstead[^\n]*towers/.test(E), '12-04e signed, all MAIN, act 5 Climb Brightstead, towers')
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
/** the row's cells: [key, trigger, placeholder, MAIN, ALT] */
const row = (f: string, key: string) => {
  const l = f.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
  if (!l) throw new Error(`no row ${key}`)
  return l.split('|').slice(1, -1).map(c => c.trim())
}
const ticks = (c: string) => [...c.matchAll(/`([^`]+)`/g)].map(m => m[1])
/** the MAIN words: the first backticked string of the MAIN cell; a bare '(keep)' MAIN = the placeholder. A 4-cell row has no
 *  placeholder column (key, trigger, MAIN, ALT: the 12-04d Moglin lines), so MAIN is its third cell. */
const main = (f: string, key: string) => {
  const r = row(f, key)
  if (r.length === 4) return ticks(r[2])[0]
  return (ticks(r[3])[0] ?? (/^\(keep\)$/.test(r[3]) ? ticks(r[2])[0] : undefined))!
}
const eq = (f: string, key: string, got: string) => { const m = main(f, key); ok(m === got, `${key}: MAIN "${m}" vs game "${got}"`) }

// ── 12-04d A1: M416 Mana'nana labels
eq(D, 'manana.legend.title', LABELS.legendTitle)
eq(D, 'manana.pause.title', LABELS.pauseTitle); eq(D, 'manana.pause.resume', LABELS.pauseResume)
eq(D, 'manana.pause.restart', LABELS.pauseRestart); eq(D, 'manana.pause.home', LABELS.pauseHome)
eq(D, 'manana.end.cascade', LABELS.statCascade); eq(D, 'manana.end.specials', LABELS.statSpecials); eq(D, 'manana.end.puffs', LABELS.statPuffs)
eq(D, 'manana.end.fromBest', LABELS.fromBest(1240))
// RETIRED by M416 s8 (6452ed98, before the sign-off): Space no longer fires the Surge and the Surge bar's ready line is gone.
ok(main(D, 'manana.keys.hint') === `${LABELS.keysHint} · Space Surge`, `manana.keys.hint = MAIN minus the retired ' · Space Surge' ("${LABELS.keysHint}")`)
ok(main(D, 'manana.surge.readyTap') === 'Ready. Tap to Surge.' && !('surgeReadyTap' in LABELS), 'manana.surge.readyTap: signed, its bar retired (s8), not shown')
// ── 12-04d A2: M399 waypoints
const wp = src('./waypoint-map.tsx')
ok(wp.includes(`{placing ? '${main(D, 'waypoint.add').replace('Add', 'Cancel')}' : '${main(D, 'waypoint.add')}'}`), 'waypoint.add (Add, armed = Cancel)')
for (const k of ['waypoint.rename', 'waypoint.delete']) ok(wp.includes(`>${main(D, k)}</button>`), `${k} (${main(D, k)})`)
for (const w of ['>None<', '>Save<', `>${'Click the map to place it'}<`]) ok(wp.includes(w) && D.includes(`\`${w.slice(1, -1)}\``), `kept ${w}`)
ok(defaultWaypointName([]) === 'Waypoint 1' && D.includes('`Waypoint N`'), 'default name Waypoint N')
// ── 12-04d A3: M417 Edges milestone line
eq(D, 'edges.milestone.bonus', EDGE_TEXT.milestone('Forestry', 10))
eq(D, 'edges.milestone.none', EDGE_TEXT.milestone('Forestry', 3))
// ── 12-04d A4: M306 owner Reset Wilds
eq(D, 'owner.reset.dry', RESET_WILDS_TEXT.dry(3, true))
eq(D, 'owner.reset.done', RESET_WILDS_TEXT.done('Alex', 3, true))
// ── 12-04d A5: the six Moglin {KEEPER} lines have NO call site (the M158 remembered greeting uses its own signed 12-03c pools,
// triggered by visit count; nothing fires on talk-open-for-a-listed-keeper / after a trade / on close). Not wired: pinned absent.
const moglin = ['greet1', 'greet2', 'return', 'sit', 'thanks', 'leave'].map(k => main(D, `moglin.name.${k}`))
ok(moglin.length === 6 && moglin.every(l => l.includes('{KEEPER}')), 'six Moglin {KEEPER} templates in the batch')
ok(!moglin.some(l => src('../ather/folk-memory-lines.ts').includes(l)), 'Moglin 12-04d lines not wired (no call site)')
// ── 12-04d Part B: the 40 awakened Seen lines
const seen = [...D.matchAll(/^form\.(\w+)\.seen\s+(.+)$/gm)]
ok(seen.length === 40 && seen.every(r => AWAKENED_SEEN[r[1]] === r[2].trim()), `40 awakened Seen lines word for word (${seen.filter(r => AWAKENED_SEEN[r[1]] !== r[2].trim()).map(r => r[1]).join(' ')})`)
ok(Object.keys(AWAKENED_SEEN).join() === seen.map(r => r[1]).join(), 'same 40 keys, same order')

// ── 12-04e A1: M416 s7 zone tips
// l8 was re-signed in lark 12-05a A1 (the Surge fires itself): pinned in lines-12-05a.test.ts
for (const [id, k] of [[1, 'l1'], [3, 'l3'], [5, 'l5'], [7, 'l7']] as const) eq(E, `manana.tip.${k}`, LEVELS.find(l => l.id === id)!.tip!)
// ── 12-04e A2: M416 s8 labels
eq(E, 'manana.meter.name', LABELS.meterName); eq(E, 'manana.meter.endlessEnd', LABELS.meterNextMoves(5))
// manana.goal.scoreNeeded + manana.end.scoreShort RETIRED in lark 12-05d: pinned retired in lines-12-05d.test.ts
ok(ticks(row(E, 'manana.clear.stars')[3]).join('|') === [1, 2, 3].map(LABELS.starsEarned).join('|'), 'manana.clear.stars 1 star / 2 stars / 3 stars')
// ── 12-04e A3: M422 courser keys
ok(src('../keys-slot.tsx').includes(`>${main(E, 'keys.slot.title')}</div>`), 'keys.slot.title')
ok(src('../continent/spine-courser.ts').includes(`export const WEAR_KEYS_HINT = '${main(E, 'keys.hud.wear')}'`), 'keys.hud.wear (WEAR_KEYS_HINT, read from source: the module pulls the HUD)')
// ── 12-04e A4: M423 Travelers Station
const st = src('../continent/station-hall.tsx')
// M432 s6: SUPERSEDED by lark 12-09a (g) station:counter-prompt (signed 12-09): the counter now says COUNTER_PROMPT (asserted word
// for word in lines-12-09a.test.ts); here only: the 12-04e row is still in canon and its old words are gone from the hall
ok(!!main(E, 'station.veyra.prompt') && !st.includes(`'${main(E, 'station.veyra.prompt')}'`) && st.includes('hudSay(COUNTER_PROMPT'), 'station.veyra.prompt -> 12-09a counter-prompt')
ok(st.includes(`onReach?.(r ? '${main(E, 'station.chip.talk')}' : null)`), 'station.chip.talk = the E chip word (continent poiReach)')
// ── 12-04e A5: M424 spine timeline (owner)
const tl = src('./spine-timeline.tsx'), bar = src('../../../_components/SpineSandboxBar.tsx')
ok(tl.includes(`>${main(E, 'spine.tl.title')}</OptionHead>`), 'spine.tl.title')
ok(tl.includes(`>${main(E, 'spine.tl.note')}</p>`), 'spine.tl.note')
for (const r of SPINE_ACT_ROWS) { eq(E, `spine.act.${r.act}.title`, r.title); eq(E, `spine.act.${r.act}.beats`, r.beats) }
ok(SPINE_ACT_ROWS.length === 7, 'seven acts')
ok(main(E, 'spine.bar.act') === `Test keeper · Act 5 · ${SPINE_ACT_ROWS[4].title}` && bar.includes('Test keeper · Act {rec.act}{row ? ` · ${row.title}`'), 'spine.bar.act shape + act 5 title')
for (const k of ['spine.bar.restart', 'spine.bar.next', 'spine.bar.exit']) ok(bar.includes(`>${main(E, k)}</button>`), `${k} (${main(E, k)})`)
ok(tl.includes(`label="${main(E, 'spine.bar.exit')}" tail="test keeper"`), 'timeline exit row + tail')
console.log(`lines-12-04de: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
