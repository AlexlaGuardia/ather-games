// BETA M280: the dev Legendaries (owner-only, in no roster). Run: npx tsx src/app/shimmer/open/shared/dev-legendaries.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import { DEV_LEGENDARIES, ownedDevLegendaries, ownedManamalIds, isDevLegendary } from './dev-legendaries'
import { COMPANIONS } from './companion'
import { manamalModel } from './manamal-models'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ROOT = join(__dirname, '../../../../..')

ok(DEV_LEGENDARIES.length === 1 && DEV_LEGENDARIES[0].id === 'stillwyrm', 'one dev Legendary: the Stillwyrm')
ok(ownedDevLegendaries({ owner: true }).map(d => d.id).join() === 'stillwyrm', 'the owner keeper owns it')
ok(ownedDevLegendaries({ owner: false }).length === 0, 'a non-owner owns none')
ok(ownedManamalIds(['drifthorn'], { owner: true }).join() === 'drifthorn,stillwyrm', "the owner's Mana'mal list = met + the Stillwyrm")
ok(ownedManamalIds(['drifthorn'], { owner: false }).join() === 'drifthorn', "a non-owner's list never has it")
ok(!COMPANIONS.some(c => isDevLegendary(c.id)), 'it is in no companion roster (no skill unlock, no join, no earn path)')
const s = manamalModel('stillwyrm')
ok(!!s && s.h >= 1.2 && s.h <= 2.2 && s.walkV < s.runV, `Stillwyrm has a model row: big enough to carry its keeper (got h ${s?.h})`)
// the name is canon, word for word (athernyx glossary.md, Magii #19813)
let gloss = ''; try { gloss = readFileSync('/root/athernyx/CANON/glossary.md', 'utf8') } catch { /* canon not on this box: skip */ }
if (gloss) ok(gloss.includes(`| **${DEV_LEGENDARIES[0].name}** |`), 'the name matches the glossary entry')
// no drop / shop / earn code names it: only these files may
// M273 s4 (014f84f6, 11-29): the swimmer pick names it (swimmer.ts ride row, swimmer-view.tsx draw) and lists only OWNED water-able
// Mana'mals; M304 asset ledger (c2947203) + the owner's dev tuning save (shimmers.json) are data rows, not a drop / shop / earn path
const allowed = ['dev-legendaries.ts', 'dev-legendaries.test.ts', 'manamal-models.ts', 'companion-slot.tsx', 'ManamalGallery.tsx', 'swimmer.ts', 'swimmer-view.tsx', 'assets-ledger.json', 'shimmers.json']
import { execSync } from 'child_process'
const hits = execSync(`grep -rl "stillwyrm" ${join(ROOT, 'src')} || true`).toString().trim().split('\n').filter(Boolean).map(p => p.split('/').pop()!)
ok(hits.every(h => allowed.includes(h) || h.endsWith('.test.ts')), `only the dev list, the model row and the owner's views name it (${hits.join(' ')})`)
if (fails) { console.log(`${fails} FAIL`); process.exit(1) } else console.log('ALL PASS')
