// Run: npx tsx src/app/shimmer/open/shared/lines-12-05a.test.ts   (lark 12-05a wiring: A1 M416 Mana'nana, A4 M427 Voranyx)
// SIGNED by Alex 2026-12-05, all MAIN (athernyx dde92a6). Every MAIN cell is read from the canon file and matched against the
// string the game shows. A1: the L8 tip changes, the readyTap line is RETIRED (no line); A4: every Voranyx label is a keep.
import { existsSync, readFileSync } from 'node:fs'
import { LABELS } from '../../../manana/lib/feel'
import { LEVELS } from '../../../manana/lib/quests'
import { SKINS } from '../../../voranyx/lib/serpent'
import { SKIN_TIERS } from '../../../voranyx/lib/progress'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05a.md'
if (!existsSync(F)) { console.log('(lark 12-05a not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-05[^\n]*all MAIN/.test(B), '12-05a signed, all MAIN')
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const row = (key: string) => {
  const l = B.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
  if (!l) throw new Error(`no row ${key}`)
  return l.split('|').slice(1, -1).map(c => c.trim())
}
const ticks = (c: string) => [...c.matchAll(/`([^`]+)`/g)].map(m => m[1])
/** the MAIN words: the first backticked string of the MAIN cell (a '(keep)' MAIN repeats the placeholder in ticks) */
const main = (key: string) => ticks(row(key)[3])[0]

// ── A1: M416 Mana'nana
const l8 = LEVELS.find(l => l.id === 8)!
ok(main('manana.tip.l8') === 'Chain matches to heat the meter. Full heat fires the Surge.', 'batch L8 MAIN is the signed line')
ok(l8.tip === main('manana.tip.l8'), `manana.tip.l8: MAIN vs game "${l8.tip}"`)
ok(!/Fire the Surge when it fills/.test(src('../../../manana/lib/quests.ts')), 'old L8 tip (fire the Surge) gone')
ok(main('manana.keys.hint') === LABELS.keysHint, `manana.keys.hint re-signed: "${LABELS.keysHint}"`)
ok(/RETIRED/.test(row('manana.surge.readyTap')[3]) && !('surgeReadyTap' in LABELS), 'manana.surge.readyTap RETIRED, not in LABELS')
const feel = src('../../../manana/lib/feel.ts'), page = src('../../../manana/page.tsx')
ok(!/Tap to Surge|Press Space or click/.test(feel + page), 'no stale tap / Space-or-click Surge line left, even in comments')

// ── A4: M427 Voranyx (all keep: the strings the page already shows)
const vx = src('../../../voranyx/page.tsx')
const has = (key: string, needle: string, hay = vx) => ok(hay.includes(needle), `${key}: "${needle}" in source`)
has('voranyx.afk.button', `>${main('voranyx.afk.button')}</button>`)
ok(main('voranyx.afk.badge') === 'AFK 4:59' && vx.includes(`'AFK ' + Math.floor(sec / 60) + ':'`), 'voranyx.afk.badge AFK m:ss')
has('voranyx.key.afk', `label: '${main('voranyx.key.afk')}'`)
has('voranyx.key.zoom', `label: '${main('voranyx.key.zoom')}'`)
ok(main('voranyx.hud.peak') === 'peak 412' && vx.includes('>peak {peak}</span>'), 'voranyx.hud.peak')
has('voranyx.end.peak', `>${main('voranyx.end.peak')}</div>`)
ok(main('voranyx.end.final') === 'final 188' && vx.includes('>final {len}</div>'), 'voranyx.end.final')
ok(main('voranyx.skin.locked') === 'locked · 1000' && vx.includes('`locked · ${t.need}`'), 'voranyx.skin.locked (MAIN, not the ALT)')
ok(main('voranyx.skin.unlocked') === 'skin unlocked: Banded' && vx.includes('>skin unlocked: {opened.map('), 'voranyx.skin.unlocked')
ok(main('voranyx.streak.day') === 'streak 1 day' && main('voranyx.streak.days') === 'streak 3 days'
  && vx.includes(`streak {streak} {streak === 1 ? 'day' : 'days'}`), 'voranyx.streak.day / days')
for (const s of ['default', 'banded', 'speckled', 'ringed']) {
  const m = main(`voranyx.skin.${s}`)
  ok(m === s && (SKINS as Record<string, { name: string }>)[s]?.name === m, `voranyx.skin.${s}: "${m}" = SKINS.${s}.name`)
}
ok(SKIN_TIERS.map(t => t.need).filter(Boolean).join() === '1000,2000,3000', 'skins open at peak 1000 / 2000 / 3000 (the batch triggers)')
console.log(`lines-12-05a: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
