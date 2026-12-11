// lark 12-10d (SIGNED Alex 12-10, ALL MAIN; athernyx a269611): every line the play lane wired, word for word against the
// canon file (sections A, C, D1-D7, E, F + F2), and the D6 teach line against 12-10a F5. Run:
//   npx tsx src/app/shimmer/open/shared/lines-12-10d.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { HUD_TIPS, MOMENT_TIPS, momentsOf } from './hud-tips'
import { ACT4_QUEST_ARCH } from './act4-hollis-lines'
import { T9_RETURN, T10_GATE } from './spine-station-lines'
import { T11, T11_SCENE } from './spine-gate-lines'
import { TEACH_CAST_FIRE, armTeachCast, takeTeachCast } from './teach-cast'
import { spineGregNode, spineGregStart, GO_ON, type SGregCursor } from '../ather/spine-greg'
import { GREG_PLATE } from '../ather/greg-map-cutscene'
import { freshSpine, throughGate, spineAt } from './spine'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const D = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10d.md', A = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10a.md'
const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')

if (existsSync(D) && existsSync(A)) {
  const md = readFileSync(D, 'utf8'), a = readFileSync(A, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-10: ALL MAIN\*\*/.test(md), 'the file is signed, ALL MAIN')
  /** the MAIN cell of the table row whose first cell is `key` (cells split on ' | ') */
  const main = (key: string, col: number) => {
    const row = md.split('\n').find(l => l.startsWith(`| ${key} |`)); if (!row) return null
    return row.split(' | ')[col]?.replace(/^`|`$/g, '') ?? null
  }
  // ── F + F2: the moment tips, by id (col 3 = MAIN); D7: the two chip tips
  for (const id of ['gate', 'ground', 'hollows', 'prune', 'home', 'bag'] as const) ok(main(`\`${id}\` (\`:${25 + ['gate', 'ground', 'hollows', 'prune', 'home', 'bag'].indexOf(id)}\`)`, 3) === HUD_TIPS[id], `F ${id}: "${HUD_TIPS[id]}"`)
  ok(main('a `waymark` moment tip', 2) === HUD_TIPS.waymark, `F2 waymark: "${HUD_TIPS.waymark}"`)
  ok(main('Grey matter', 1) === HUD_TIPS.greyMatter, `D7 grey matter: "${HUD_TIPS.greyMatter}"`)
  ok(main('Grimoire', 1) === HUD_TIPS.grimoire, `D7 grimoire: "${HUD_TIPS.grimoire}"`)
  ok(!src('./hud-tips.ts').includes('// lark: M540'), 'F: no `// lark: M540` placeholder left in hud-tips.ts')
  // ── E: the act-4 quest line
  ok(main('`act4:quest-arch`', 1) === `QUEST: ${ACT4_QUEST_ARCH}`, `E act4:quest-arch: "${ACT4_QUEST_ARCH}"`)
  // ── D1 / D2: Veyra's re-signs
  const veyra = (k: string) => main(k, 2)?.replace(/^VEYRA: /, '')
  ok(veyra('T10.1') === T10_GATE[0].line && veyra('T10.3') === T10_GATE[1].line && T10_GATE.length === 2 && main('T10.2', 2) === '(cut)', 'D1: T10 = T10.1 + T10.3 MAIN, T10.2 cut')
  ok(!!T10_GATE[1].scene && !T10_GATE[0].scene, 'D1: the signed scene sits between the first line and the warning')
  const d2 = md.split('\n').find(l => l.startsWith('| VEYRA: And the ship?'))?.split(' | ')[1]?.replace(/^VEYRA: /, '')
  ok(!!d2 && T9_RETURN[2].line === d2 && !T9_RETURN.some(l => l.line.includes('—')), `D2: "${T9_RETURN[2].line}", no em dash`)
  // ── D3: T11's scene is its own narrator box; Greg's first bubble holds only his line; one nameplate = Greg
  const g = throughGate(spineAt(4)); let c: SGregCursor | null = spineGregStart(g)
  const act = { go: (x: SGregCursor | null) => { c = x }, split: () => {}, hub: () => {}, hubLabels: { a: '', b: '' } }
  const n0 = spineGregNode(c!, act)
  ok(n0.narrator === true && n0.scene === T11_SCENE && n0.line === '' && n0.options.length === 1 && n0.options[0].label === GO_ON, 'D3: the first box = T11_SCENE alone, a narrator box, one go-on')
  n0.options[0].pick(); const n1 = spineGregNode(c!, act)
  ok(n1.line === T11[0] && !n1.scene && !n1.narrator, `D3: Greg's first bubble = "${T11[0]}" only`)
  ok(GREG_PLATE === 'Greg' && md.includes('nameplate = Greg'), 'D3 / gap 2: the nameplate is Greg (signed)')
  const page = src('../ather/page.tsx')
  ok(!page.includes('name="Gregory"') && /name=\{\(talkNode \?\? tourNode\)!\.narrator \? '' : (?:'Greg'|GREG_PLATE)\}/.test(page) && !page.includes("title: 'Gregory'"), 'D3: the page plates Greg (GREG_PLATE, the Glade map mark too, M546), a narrator box none')
  ok(/\{name && <div data-talk-name/.test(src('./npc-talk.tsx')), 'D3: TalkBox draws no nameplate for a narrator box')
  ok(spineGregStart(freshSpine()) === null, 'D3: off act 4, no spine talk')
  // ── D4: the map footer
  const map = src('../continent/map.tsx')
  for (const side of ['Ather', 'Continent']) { const m = main(side, 2)!; const [lead] = m.split(' · M / Esc close'); ok(map.includes(`${lead} · `), `D4 ${side}: "${lead}"`) }
  // ── D5: the kit prints the signed card line
  ok(main('`open/birth-kit.tsx:34`', 2) === '{moveCardLine(m.id, m.effect)}' && src('../birth-kit.tsx').includes('{moveCardLine(m.id, m.effect)}'), 'D5: the kit = moveCardLine')
  // ── D6: the generic miss + the teach line (12-10a F5, signed)
  ok(main('`open/shared/use-casts.ts:126` (generic cast, nothing hit)', 3) === '{label} · nothing in reach' && src('./use-casts.ts').includes('`${sp.label} · nothing in reach`'), 'D6: "{label} · nothing in reach"')
  ok(!src('./use-casts.ts').includes('nothing caught'), 'D6: "nothing caught" gone from use-casts')
  ok(a.includes(`| \`teach:cast-fire\` |`) && a.split('\n').find(l => l.startsWith('| `teach:cast-fire` |'))!.split(' | ')[2] === TEACH_CAST_FIRE, `D6: teach:cast-fire = "${TEACH_CAST_FIRE}" (12-10a F5)`)
  armTeachCast(false); ok(takeTeachCast('Firestorm') === null, 'D6: not armed = the generic line')
  armTeachCast(true); ok(takeTeachCast('Meltbore') === null, 'D6: armed, another cast = the generic line')
  ok(takeTeachCast('Firestorm') === TEACH_CAST_FIRE, 'D6: armed, Firestorm = the teach line')
  ok(takeTeachCast('Firestorm') === null, 'D6: taken once')
  armTeachCast(true); ok(takeTeachCast('Firestorm') === null, 'D6: never re-armed after it was taken')
  // ── A + C: the builder's lines, as the code renders them (the Rinn Pad = the template's ${ROOMS[kind].name})
  const ws = src('../ather/workshop.tsx'), rooms = src('../ather/rooms.ts')
  const pairs: [string, string, string][] = [
    ['A1', main('A1', 4)!, "'Planks: Woodwork Pad. Bricks, stucco and panes: Stone Pad.'"],
    ['A1b', main('A1b', 4)!.replace(/^0 Stucco/, ''), "' · mix at a Stone Pad'"],
    ['A3', main('A3', 4)!, "'R · turn the piece'"],
    ['A3b', main('A3b', 4)!, ' · Q Z · turn the view · '],
    ['A5', main('A5', 4)!, "'Lining up on the grid again.'"],
    ['C1', main('C1', 4)!.replace(/^Rinn Pad/, ''), '} planned. Build pays for it and raises it.`'],
    ['C7a', main('C7', 4)!.split(' / ')[0].replace(/^Built\. The Rinn Pad rises in 90 s\.$/, ' rises in '), ' rises in '],
    ['C7b', main('C7', 4)!.split(' / ')[1].replace(/^Built\. 3/, ''), ' Pads are rising.`'],
    ['C8', main('C8', 4)!.replace(/^Rinn Pad/, '').replace(/ Ready in 90 s\.$/, ''), ' · rising. Ready in'],
  ]
  for (const [k, canon, code] of pairs) ok(!!canon && ws.includes(code) && (code.includes(canon) || canon.includes(code.replace(/^'|'$|^ |`$|^\} /g, '').trim()) || canon.trim() === code.replace(/'/g, '').trim()), `${k}: canon "${canon}" ~ code ${code}`)
  ok(main('A4', 4)!.startsWith('Built.` when the plan held no room') && /roomed \? 'Built\. The house stands\.' : 'Built\.'/.test(ws) && ws.includes('const roomed = bom.rooms > 0'), 'A4: "Built." unless the plan enclosed a room')
  ok(main('C3', 4) === '2 Rinn Pads' && ws.includes("`${c.n} ${ROOMS[c.id as RoomKind].name}${c.n === 1 ? '' : 's'}`"), 'C3: "2 Rinn Pads"')
  ok(main('C4', 4)!.replace('5', '${ROOMS_PER_KIND}') === 'A plot holds ${ROOMS_PER_KIND} of each Pad, and your plan has the rest.' && rooms.includes('`A plot holds ${ROOMS_PER_KIND} of each Pad, and your plan has the rest.`'), 'C4')
  ok(/data-wall-mat-name[^>]*>\{WALL_MATS\[m\]\.name\}/.test(ws) && (ws.match(/data-wall-mat-name/g) ?? []).length === 2, 'A2: the material name under each chip, both bars')
  ok(!/scaffolding is up|Anchor cleared|Bricks and panes|'R · turn'|Q Z turn|Build on the plan card| x \$\{ROOMS/.test(ws), 'A/C: no old placeholder text left in workshop.tsx')
  // ── F2 trigger: a waymark in hand, in the Wilds only
  const AT = { zone: 'wilds' as const, crucible: false, near: null, prompt: null, treePrompt: false, bagGrew: false }
  ok(momentsOf({ ...AT, heldWaymark: true }).includes('waymark') && !momentsOf({ ...AT, zone: 'plot', heldWaymark: true }).includes('waymark') && !momentsOf(AT).includes('waymark'), 'F2: the waymark tip only with one in hand in the Wilds')
  ok(MOMENT_TIPS.includes('waymark'), 'F2: waymark is a moment tip')
} else console.log('(canon files absent: skipped)')

console.log(`${n - fails}/${n} lines-12-10d`)
if (fails) process.exit(1)
