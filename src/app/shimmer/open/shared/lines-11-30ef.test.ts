// npx tsx src/app/shimmer/open/shared/lines-11-30ef.test.ts
// BETA M410: lark 11-30e (radio hosts) + 11-30f (register, Sorbz stall, station prop) SIGNED by Alex 12-03 eve (athernyx 8077130):
// the wired strings match the canon files word for word, the venue is the Ember Bowl, and no placeholder wording survives.
import { readFileSync } from 'node:fs'
import { STUDIOS } from '../radio/radio-lines'
import { BUY_SORBZ } from '../continent/concerts'
import { FIRST_BUY } from './sorbz'
import { PROP_ROLES, pickSay, stationRefusal, theStation, STATION_PLACE, type PlaceAt } from '../../world/prop-roles'
import { SCENERY_BY } from '../ather/scenery'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const E = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30e.md', 'utf8')
const F = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30f.md', 'utf8')
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// ── 11-30e: both files carry the signature; every host line is in the signed B set under its host's label ──
ok(E.startsWith('**SIGNED by Alex 2026-12-03') && F.startsWith('# ') && F.includes('**SIGNED by Alex 2026-12-03'), 'both batches are signed')
const SP: Record<string, string> = { lastdark: 'MARTA', duskfall: 'DEZ', 'deep-night': 'AMBROSE' }
for (const st of STUDIOS) {
  const L = st.lines, sp = SP[st.id]
  const all: [string, string][] = [['B1', L.b1], ['B2', L.b2], ['B3', L.b3], ['B5', L.b5], ['B6', L.b6], ['B7', L.b7], ['B8', L.b8],
    ...L.b4.map((b, j): [string, string] => [`B4${'abcd'[j]}`, `${b.night ? '[night] ' : ''}${b.text}`])]
  for (const [k, t] of all) ok(new RegExp(`^${k} +${sp}: +${esc(t)}$`, 'm').test(E), `${st.id} ${k}: "${t}" is not the signed line`)
  ok(L.b5.includes('the Ember Bowl') && L.b6.includes('the Ember Bowl'), `${st.id}: B5/B6 name the Ember Bowl`)
  ok(!JSON.stringify(L).includes('Fernhollow'), `${st.id}: no 'Fernhollow' left in the on-air lines`)
}
ok(STUDIOS.map(s => s.host).join() === 'Marta Lowe,Dez Harlow,Ambrose Vantry', 'hosts: Marta Lowe / Dez Harlow / Ambrose Vantry')
ok(!JSON.stringify(STUDIOS).includes('Augie'), 'no Augie anywhere (the Duskfall host is Dez Harlow)')
// the three ALTs Alex took (11-30e header): Marta B5, Dez B4a, Ambrose B8
ok(STUDIOS[0].lines.b5 === '${act} at the Ember Bowl, come ${when}. Worth staying up for.', 'ALT Marta B5 (Ember Bowl)')
ok(STUDIOS[1].lines.b4[0].text === 'Ivory Ash says the tab is paid. Ivory Ash says a lot of things.', 'ALT Dez B4a')
ok(STUDIOS[2].lines.b8 === 'That is all from me. Keep the music box wound.', 'ALT Ambrose B8')
// signs MAIN ('... Studio')
for (const st of STUDIOS) ok(st.sign === `${st.station} Studio` && E.includes(`**${st.sign}**`), `${st.id}: sign MAIN '${st.sign}'`)

// ── 11-30f ──
const main = (n: string) => new RegExp(`\\| ${n} \\|[^\\n]*\\n`).exec(F)?.[0] ?? ''
ok(main('1a').includes('**Keep** `Cash register`') && SCENERY_BY.get('filler:register')?.label === 'Cash register', '1a catalog label Cash register')
ok(main('1b').includes('**Keep** `Shop`') && PROP_ROLES.shop.label === 'Shop', '1b role label Shop')
ok(main('1c').includes(`| \`${PROP_ROLES.shop.empty}\` |`), `1c picker empty choice '${PROP_ROLES.shop.empty}'`)
ok(main('1d').includes(`| \`${pickSay('Cash register', PROP_ROLES.shop)}\` |`), `1d say '${pickSay('Cash register', PROP_ROLES.shop)}'`)
ok(F.includes(`MAIN: **Keep** \`${BUY_SORBZ}\``), `2a talk option '${BUY_SORBZ}'`)
for (const [id, sp] of [['lantern-hour', 'LANTERN HOUR'], ['ivory-ash', 'IVORY ASH'], ['juniper-wells', 'JUNIPER WELLS']]) ok(F.includes(`${sp}: ${FIRST_BUY[id]}\n`), `2b (11-30d C3) ${id} word for word`)
const station = SCENERY_BY.get('filler:station')!
ok(F.includes(`MAIN: \`${station.label}\``), `3a station name '${station.label}'`)
ok(!!station.desc && F.includes(`MAIN: \`${station.desc}\``), `3b station description '${station.desc}'`)
// G1 (signed): the station prop is Rune Hold only: the builder refuses one elsewhere, the game reads none elsewhere
const places: PlaceAt[] = [{ id: STATION_PLACE, x: 0, z: 0, r: 150 }, { id: 'fernhollow', x: 1000, z: 0, r: 150 }]
const at = (x: number) => ({ id: `s${x}`, k: 'filler:station', x, z: 0, q: 0 }) as Parameters<typeof theStation>[0][number]
ok(stationRefusal(at(10), [], places) === null && stationRefusal(at(1000), [], places) !== null, 'G1: station placeable in Rune Hold, refused elsewhere')
ok(theStation([at(1000)], places) === null && theStation([at(1000), at(10)], places)?.x === 10, 'G1: a station outside Rune Hold is never THE station')
// no placeholder wording survives in the strings this batch replaced
ok(!/PLACEHOLDER/.test(readFileSync(new URL('../continent/concerts.ts', import.meta.url), 'utf8').split('\n').find(l => l.includes('Sorbz stall\'s door')) ?? 'PLACEHOLDER'), 'BUY_SORBZ placeholder tag dropped')
ok(!readFileSync(new URL('../../dev/editors/place-mode.tsx', import.meta.url), 'utf8').includes('Shift + left it to pick'), 'old 1d placeholder say gone')

console.log(`lines-11-30ef: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
