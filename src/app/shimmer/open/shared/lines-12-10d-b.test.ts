// Run: npx tsx src/app/shimmer/open/shared/lines-12-10d-b.test.ts   (M528: lark 12-10d §B, SIGNED by Alex 2026-12-10 ALL MAIN, athernyx a269611)
// Every MAIN cell is read from the canon file and matched against the string the game shows; the old placeholders are gone.
// §B1 the controller look rows (Options > Controls) · §B2 the station payout line (no em dash) · §B3 region 6 = 'Caverns', never
// 'Voranyx' on the player map (Magii ruled, shimmer-geography.md:216-224: a label, no proper name).
import { existsSync, readFileSync } from 'node:fs'
import { parseBands } from '../ather/bands'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10d.md'
if (!existsSync(F)) { console.log('(lark 12-10d not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-10: ALL MAIN/.test(B), '12-10d: signed, all MAIN')
const sec = B.slice(B.indexOf('### B1.'), B.indexOf('## C.'))
ok(sec.length > 200, '§B found')
const rowOf = (key: string) => {
  const l = sec.split('\n').find(x => x.startsWith(`| \`${key}\``) || x.startsWith(`| ${key}`))
  if (!l) throw new Error(`no row ${key}`)
  return l.split('|').slice(1, -1).map(c => c.trim())
}
const tick = (c: string) => [...c.matchAll(/`([^`]+)`/g)].map(m => m[1])[0]
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

// ── §B1 the controller look rows: MAIN = col 3, each on its own setting id
const opts = src('../options.tsx')
for (const key of ['padSens', 'padSensX', 'padSensY', 'adsPadSens', 'padDeadIn', 'padDeadOut', 'padRampYaw', 'padRampDelay', 'padRampTime']) {
  const main = tick(rowOf(key)[2])
  ok(main && opts.includes(`<SensRow id="${key}" label="${main}"`), `§B1 ${key} label "${main}"`)
}
const curveHead = tick(rowOf('padCurve')[2])
ok(opts.includes(`<span className="w-24 shrink-0">${curveHead}</span>`), `§B1 curve heading "${curveHead}"`)
const curve = (k: string) => tick(sec.split('\n').find(x => x.startsWith(`| curve \`${k}\``))!.split('|').slice(1, -1).map(c => c.trim())[2])
ok(opts.includes(`const CURVE_LABEL: Record<PadCurve, string> = { classic: '${curve('classic')}', linear: '${curve('linear')}', steady: '${curve('steady')}' }`),
  `§B1 curve names ${curve('classic')} / ${curve('linear')} / ${curve('steady')}`)
ok(!/label="(stick|horizontal|vertical|aim \(ADS\)|inner deadzone|outer deadzone|turn ramp|ramp delay \(s\)|ramp time \(s\))"|>stick curve<|'Linear'/.test(opts), '§B1 the controller placeholders are gone')
ok(/<OptionHead>Controller<\/OptionHead>/.test(opts), '§B1 the section head stays Controller (12-06a guard)')

// ── §B2 the station payout line: '{name} hands you 3× X, but 2 would not fit' (both shipped copies)
const b2 = tick(rowOf('voxel3d/alchemy-panel.tsx:80')[3])
ok(b2 === '{name} hands you 3× X, but 2 would not fit', `§B2 MAIN read from canon ("${b2}")`)
const tail = b2.slice(b2.indexOf('X') + 1).replace('2', '${lost}')   // ', but ${lost} would not fit'
for (const [f, lbl] of [['../../voxel3d/alchemy-panel.tsx', '${ops.label(payout.itemId)}'], ['../../voxel3d/VoxelWorld.tsx', '${label(paid.itemId)}']] as const) {
  const s = src(f)
  ok(s.includes(`hands you ${f.includes('alchemy') ? '${payout.count - lost}' : '${paid.count - lost}'}× ${lbl}${tail}\``), `§B2 ${f.split('/').pop()} wires the MAIN line`)
  ok(!/hands you [^`\n]*— \$\{lost\} would not fit/.test(s), `§B2 ${f.split('/').pop()}: the em dash payout form is gone`)
}

// ── §B3 + Magii ruling: region 6 is labelled 'Caverns' on the player map; 'Voranyx' never on an Ather-side label
const label6 = /Region 6 of the Wilds is labelled \*\*([^*]+)\*\*/.exec(sec)?.[1]
ok(label6 === 'Caverns', `§B3 canon names region 6 "${label6}"`)
const rj = JSON.parse(src('../../../../../public/open/ather2/regions.json'))
const reg = parseBands(rj)
ok(reg && reg.names[6] === label6, `§B3 regions.json region 6 = "${reg?.names[6]}"`)
ok(reg && reg.ids.every(k => !/Voranyx/i.test(reg.names[k])) && !/Voranyx/i.test(JSON.stringify(rj)), "§B3 'Voranyx' is nowhere in the region file")
ok(/'caverns': 'Caverns'/.test(readFileSync(new URL('../../../../../tools/worldmap/m396/bake_ather2.py', import.meta.url), 'utf8')), '§B3 the baker writes Caverns too (a re-bake keeps it)')

console.log(`lines-12-10d-b: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
