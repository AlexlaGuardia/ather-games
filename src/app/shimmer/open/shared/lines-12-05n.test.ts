// Run: npx tsx src/app/shimmer/open/shared/lines-12-05n.test.ts   (lark 12-05n wiring: M456 World Builder Roads tab, re-level)
// SIGNED by Alex 2026-12-05, all MAIN (athernyx 035f361). Each MAIN cell is read from the canon file and matched against
// TerrainEditor.tsx, with the file's runtime figures ({N}, N m, W m, P) swapped for the code's expressions.
import { existsSync, readFileSync } from 'node:fs'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const ed = readFileSync(new URL('../../dev/editors/TerrainEditor.tsx', import.meta.url), 'utf8')
ok(ed.includes('function') && ed.includes('data-testid="road-relevel"'), 'TerrainEditor Roads tab found')
// the placeholder wording is gone
for (const old of ['click on a painted road', 'Click on a painted road', 'a smooth climb with no steps', 'ground points moved (Ctrl+Z', "takes the hill's climb"])
  ok(!ed.includes(old), `placeholder gone: "${old}"`)

const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05n.md'
if (!existsSync(F)) { console.log('(lark 12-05n not on this box: canon half skipped)') } else {
  const B = readFileSync(F, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-05[^\n]*all MAIN/.test(B), '12-05n signed, all MAIN')
  const main = (key: string) => {
    const l = B.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
    if (!l) throw new Error(`no row ${key}`)
    const m = l.split('|').slice(1, -1).map(c => c.trim())[3].match(/^`([^`]+)`( \(keep\))?$/)
    if (!m) throw new Error(`no MAIN in ${key}`)
    return m[1]
  }
  const toggle = main('wb.roads.relevel.toggle')
  ok(ed.includes(`data-testid="road-relevel" /> ${toggle}</label>`), `wb.roads.relevel.toggle = "${toggle}"`)
  const help = main('wb.roads.relevel.help')
  ok(help.includes('{N}') && ed.includes(`data-testid="road-relevel-help">${help.replace('{N}', '{RELEVEL_REACH}')}</div>`), `wb.roads.relevel.help = MAIN word for word`)
  const miss = main('wb.roads.relevel.status.miss')
  ok(ed.includes(`setStatus('${miss}')`), `wb.roads.relevel.status.miss = "${miss}"`)
  const smooth = main('wb.roads.relevel.status.smooth')
  ok(smooth.includes('(N m)') && ed.includes('setStatus(`' + smooth.replace('(N m)', '(${Math.round(t.length)} m)') + '`)'), `wb.roads.relevel.status.smooth = "${smooth}"`)
  const done = main('wb.roads.relevel.status.done')
  const doneCode = done.replace('Re-levelled N m', 'Re-levelled ${Math.round(t.length)} m').replace('(W m wide)', '(${t.width} m wide)').replace(', P ground', ', ${nV} ground')
  ok(doneCode !== done && ed.includes('setStatus(`' + doneCode + '`)'), `wb.roads.relevel.status.done = MAIN word for word ("${done}")`)
  const roads = main('wb.roads.help')
  ok(ed.includes(`<div className="text-[11px] text-white/45">${roads}</div>`), 'wb.roads.help = MAIN word for word')
}
console.log(`lines-12-05n: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
