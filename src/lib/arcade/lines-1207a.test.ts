// Run: npx tsx src/lib/arcade/lines-1207a.test.ts
// Holds the wired 12-07a arcade lines to the SIGNED canon batch, word for word.
import { readFileSync } from 'node:fs'
import { DEWDROP_LEVEL_LABEL, dewdropLevelBanner, GRAVITAR_SHIELD_LIT, gravitarShieldDown, GRAVITAR_PANEL_ENDLESS, driftlingSummary } from './lines-1207a'

const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-07a.md', 'utf8')
let fails = 0, passes = 0
const ok = (name: string, c: boolean) => { if (c) passes++; else { fails++; console.log(`FAIL ${name}`) } }
const mainCell = (rowKey: string) => {
  const row = canon.split('\n').find((l) => l.startsWith(`| ${rowKey}`))
  if (!row) return null
  return row.split('|').map((s) => s.trim())[4] ?? null // | key | trigger | current | MAIN | ALT | why |
}

ok('batch is SIGNED all MAIN', /^\*\*SIGNED[^\n]*all MAIN/.test(canon))
const flat = (s: string) => s.replace(/`/g, '')
const fill = (s: string, n = '3') => flat(s).replace('{n}', n).replace('{N}', n).replace('{r}/{cost}', '5/16').replace('{tierName}', 'Silvergill')

ok('§1 HUD MAIN = warren {n}', mainCell('`data-level` HUD label') === '`warren {n}`' && `${DEWDROP_LEVEL_LABEL} 3` === fill(mainCell('`data-level` HUD label')!))
ok('§1 banner MAIN = WARREN {N}', mainCell('`drawLevelUp` canvas banner') === '`WARREN {N}`' && dewdropLevelBanner(3) === fill(mainCell('`drawLevelUp` canvas banner')!))
ok('§2a down MAIN', gravitarShieldDown(5, 16) === fill(mainCell('`data-gv-shield` = 0')!) && gravitarShieldDown('5/16') === '◇ shield 5/16')
ok('§2a lit MAIN (keep)', mainCell('`data-gv-shield` = 1') === `\`${GRAVITAR_SHIELD_LIT}\` (keep)`)
ok('§2b panel MAIN = endless', mainCell('`PANEL_BEST.gravitar.endless.label`') === `\`${GRAVITAR_PANEL_ENDLESS}\``)

const line = (s: { lead: string; name: string; tail: string }) => `${s.lead} ${s.name} · ${s.tail}`
ok('§3 start tier, ate 0', line(driftlingSummary(0, 0, 'Driftling', 0)) === flat(mainCell('run summary, start tier, eaten = 0')!))
ok('§3 start tier, ate 0 (formatted "0")', line(driftlingSummary(0, 0, 'Driftling', '0')) === 'still a Driftling · never fed')
ok('§3 start tier, ate n', line(driftlingSummary(0, 0, 'Driftling', 7)) === fill(mainCell('run summary, start tier, eaten > 0')!, '7'))
ok('§3 start tier ate n reads still a', line(driftlingSummary(0, 0, 'Driftling', 7)) === 'still a Driftling · ate 7')
ok('§3 grown tier (keep)', line(driftlingSummary(1, 0, 'Silvergill', 7)) === fill(mainCell('run summary, any higher tier')!.replace(' (keep)', ''), '7'))
ok('§3 tests the tier not the name (a start tier re-skinned still reads still a)', driftlingSummary(0, 0, 'Newname', 0).lead === 'still a' && driftlingSummary(2, 0, 'Driftling', 0).lead === 'became')

console.log(`lines-1207a: ${passes} pass, ${fails} fail`)
if (fails) process.exit(1)
