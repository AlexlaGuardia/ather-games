// Run: npx tsx src/app/shimmer/open/shared/lines-12-05h.test.ts   (lark 12-05h wiring: M441 Pressure Lance dash card + Dash bench labels)
// SIGNED by Alex 2026-12-05, all MAIN (athernyx 1caafc4). The card's MAIN cell is read from the canon file and matched against
// MOVE_CARD; the four bench labels are keeps. ★ M443: Magii RULED the old pierce job retired (moves.md / runes.md amended): no cast
// carries a shield / cover pierce for Pressure Lance, and nothing in the source still names it as a piercer.
import { existsSync, readFileSync } from 'node:fs'
import { MOVE_CARD } from './move-cards'
import { castForMove } from '../../play3d/cast'
import { KEEPER_MOVES } from '../../play3d/keeper-moves'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

// ── the pierce job is retired (runs with or without the canon file) ──
const pl = castForMove('pressure-lance')
ok(pl.archetype === 'impulse' && pl.motion === 'dash', 'Pressure Lance is a dash')
ok(!pl.ampShield && !pl.ampCover && pl.ampPierce === 0 && pl.ampShots === 0 && pl.surgeSecs === 0 && pl.damage === 0, 'Pressure Lance pierces nothing (no shield / cover / body pierce, no amp rounds, no damage)')
const plEffect = KEEPER_MOVES.find(m => m.id === 'pressure-lance')!.effect
ok(!/cut|armou?r|pierce|needle|steel/i.test(plEffect) && /ride it forward like a lance/.test(plEffect), `the registry effect is the amended dash line: "${plEffect}"`)
ok(!/cut|armou?r|pierce|needle|steel/i.test(MOVE_CARD['pressure-lance']), 'the card promises no cut / pierce')
for (const f of ['../../play3d/Shimmer3D.tsx', '../../play3d/cast.ts', '../../play3d/puppet-guards.ts', '../../engine/statuses.ts', './gunplay.ts']) {
  let s = ''; try { s = src(f) } catch { continue }
  const bad = s.split('\n').filter(l => /Pressure Lance|pressure-lance/.test(l) && /pierc/i.test(l) && !/retired|M441|M443|dash/i.test(l))
  ok(bad.length === 0, `${f}: no line wires Pressure Lance as a piercer${bad.length ? ': ' + bad[0].trim().slice(0, 120) : ''}`)
}

// ── the signed lines ──
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05h.md'
if (!existsSync(F)) { console.log('(lark 12-05h not on this box: canon half skipped)') } else {
  const B = readFileSync(F, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-05[^\n]*all MAIN/.test(B), '12-05h signed, all MAIN')
  const row = (key: string) => {
    const l = B.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
    if (!l) throw new Error(`no row ${key}`)
    return l.split('|').slice(1, -1).map(c => c.trim())
  }
  const card = row('move-cards.pressure-lance')[3]
  ok(MOVE_CARD['pressure-lance'] === card, `move-cards.pressure-lance = MAIN word for word (got "${MOVE_CARD['pressure-lance']}")`)
  const keep = (key: string) => { const m = row(key)[3].match(/^`([^`]+)` \(keep\)$/); return m ? m[1] : null }
  const bench = src('../../dev/editors/moves-bench/MoveBench.tsx')
  ok(keep('bench.dash.distance') === 'Distance' && bench.includes('<label style={lab}>Distance\n'), 'bench.dash.distance kept: Distance')
  ok(keep('bench.dash.speed') === 'Speed' && bench.includes('<label style={lab}>Speed\n'), 'bench.dash.speed kept: Speed')
  ok(keep('bench.dash.reset') === 'reset' && /data-act="dash-reset"[\s\S]{0,200}>reset<\/button>/.test(bench), 'bench.dash.reset kept: reset')
  ok(keep('bench.dash.note') === "move's own: X m at Y m/s · the game uses these" && bench.includes("move&apos;s own: {own.dist} m at {own.speed} m/s · the game uses these"), 'bench.dash.note kept')
}
console.log(`lines-12-05h: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
