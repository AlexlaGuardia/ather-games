// BETA M264: awakening plays the M254 moment + a caption, once. Run: npx tsx src/app/shimmer/open/ather/awaken-moment.test.ts
import { readFileSync } from 'node:fs'
import { AWAKENED_NAMES } from '../../spirits/spirit'
import { linesAt } from '../shared/hud-say'
import { playAwakening } from './awaken-moment'
import { evolveEl, evolveProbe, EVOLVE_TOTAL, _resetEvolve } from './evolve-moment'
import { autoAwaken, awakenedNow, AWAKEN_WORDS } from './spirit-awaken'
import { BOND_MAX } from './spirit-dishes'
import type { Pot } from './spirit-seeds'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const STRONG = () => 9999
// Croakarc (frog, Storm), 8 Storm, every key met -> pure Ace = Arcvik (the m244-public-check leg A spirit)
const pre: Pot = { seed: 'mana_seed_frog' as Pot['seed'], at: 1, bloomed: true, element: 'storm', meals: Array(8).fill('storm'), bond: BOND_MAX }
const aw = autoAwaken(pre, 'frog', STRONG)!
const arcvik = AWAKENED_NAMES.croakarc?.ace ?? ''
ok(aw?.awakened === 'ace' && arcvik === 'Arcvik', `fixture: Croakarc awakens into Ace = ${arcvik}`)
const a = awakenedNow(pre, aw, 'frog')
ok(a?.branch === 'ace' && a.el === 'storm' && a.name === arcvik, `awakenedNow: the write that awakens her -> ace / storm / ${a?.name}`)
ok(awakenedNow(aw, aw, 'frog') === null, 'awakenedNow: already awakened before (a reload, a later save) -> null')
ok(awakenedNow(pre, pre, 'frog') === null && awakenedNow(pre, null, 'frog') === null, 'awakenedNow: no awakening in the write -> null')
ok(AWAKEN_WORDS.awakened('Arcvik').includes('Arcvik'), 'the caption names her new form')
// signed canon, word for word (Alex 11-28): the file's MAIN line, `She awakens as ${name}.`
const canonLine = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-28b.md', 'utf8').match(/MAIN ships, `([^`]+)`/)?.[1] ?? ''
ok(/SIGNED by Alex/.test(readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-28b.md', 'utf8')) && canonLine.replace('${name}', 'Arcvik') === AWAKEN_WORDS.awakened('Arcvik'), `caption = the signed canon line (${canonLine})`)

_resetEvolve()
ok(playAwakening('pot-a', 'frog', pre, aw), 'playAwakening: plays on the awakening write')
ok(evolveProbe().plays['pot-a'] === 1 && evolveEl('pot-a') === 'storm', `the M254 moment begins once, in her branch's element (${evolveEl('pot-a')})`)
ok(!playAwakening('pot-a', 'frog', aw, aw), 'no replay: a second write with her already awakened plays nothing')
ok(evolveProbe().plays['pot-a'] === 1, 'still one play')
ok(!linesAt().some(l => l.kind === 'caption'), 'the caption waits for the moment to settle')
setTimeout(() => {
ok(linesAt().some(l => l.kind === 'caption' && l.text === AWAKEN_WORDS.awakened(arcvik)), `after the moment: caption "${AWAKEN_WORDS.awakened(arcvik)}"`)

console.log(`awaken-moment: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL ' + f)
process.exit(fails.length ? 1 : 0)
}, EVOLVE_TOTAL * 1000 + 100)
