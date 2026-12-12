// M564 s2: spirit icons from the models. The icon is the model she is drawn with (base / form / awakened), every id in the
// generated list has its three files, and a spirit with no rig render falls back (null) to the caller's concept art.
// Run: npx tsx src/app/shimmer/open/ather/spirit-icons.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { rigIdOf, iconPx, spiritIconById, keeperSpiritIcon, speciesIcon, ICON_SIZES } from './spirit-icons'
import { SPIRIT_ICON_IDS } from './spirit-icon-ids'
import { keeperSpiritLook } from './spirit-keeper-look'
import { formLook, spiritModelFor } from './spirit-models'
import type { Pot } from './spirit-seeds'
import { formPageIcon } from './spirit-icons'
import { SECOND_FORMS, AWAKENED_FORMS } from './spirit-models'
import { PUBLIC_FORMS } from './spirit-public'
import { awakenedName } from './spirit-awaken'
import type { AwakenedBranch, Species } from '../../spirits/spirit'
import type { FormElement } from '../../spirits/second-form-gate'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const pub = (p: string) => join(process.cwd(), 'public', p.split('?')[0])
const pot = (seed: string, extra: Partial<Pot> = {}): Pot => ({ seed, at: 0, bloomed: true, ...extra } as Pot)

// 1. the URL -> rig id rule
ok(rigIdOf('/open/spirits/vulnara-rigged.glb') === 'vulnara', 'rigIdOf reads the rig id')
ok(rigIdOf('/open/spirits/tidemere-v2-rigged.glb') === 'tidemere-v2', 'rigIdOf keeps a -v2 id')
ok(rigIdOf('/open/spirits/athowl.glb') === 'athowl', 'a base spirit\'s static body maps to her rig id')
ok(rigIdOf('/open/manamals/drifthorn-rigged.glb') === null && rigIdOf(undefined) === null, 'a model outside /open/spirits has no icon id')
// 2. size: the smallest icon >= the box
ok(iconPx(36) === 36 && iconPx(30) === 36 && iconPx(44) === 48 && iconPx(60) === 64 && iconPx(96) === 96 && iconPx(200) === 96, 'iconPx picks the smallest icon >= the box')
// 3. every generated id: a rig exists and all three files are on disk
ok(SPIRIT_ICON_IDS.length > 0, 'the generated list is not empty')
for (const id of SPIRIT_ICON_IDS) {
  ok(existsSync(join(process.cwd(), 'public/open/spirits', `${id}-rigged.glb`)), `${id}: its rig exists`)
  for (const s of ICON_SIZES) ok(existsSync(pub(spiritIconById(id, s)!)), `${id}: ${s} px icon on disk`)
}
ok(spiritIconById('not-a-spirit', 36) === null && spiritIconById(null, 36) === null, 'an unknown id = null (the caller keeps its art)')
// 4. the icon follows the model she is drawn with
const have = new Set(SPIRIT_ICON_IDS)
for (const sp of ['bat', 'owl', 'rabbit', 'turtle', 'frog', 'axolotl', 'hummingbird', 'water-bear', 'fox', 'firefly'] as const) {
  const id = rigIdOf(spiritModelFor(sp)?.url)
  if (id && have.has(id)) ok(speciesIcon(sp, 36) === spiritIconById(id, 36), `${sp}: base page icon = ${id}`)
  for (const el of ['mana', 'storm', 'earth', 'water'] as const) {
    const f = formLook(sp, el), fid = rigIdOf(f?.url)
    if (f && fid && have.has(fid)) ok(keeperSpiritIcon(sp, pot(`mana_seed_${sp}`, { element: el }), true, 36) === spiritIconById(fid, 36), `${sp}/${el}: owner's icon = her form ${fid}`)
  }
}
// a player's base spirits draw their static body (vulnyx.glb, not -rigged): those must still find the rig's icon
for (const [sp, id] of [['fox', 'vulnyx'], ['axolotl', 'manalotl'], ['bat', 'noctyx'], ['owl', 'athowl'], ['hummingbird', 'hovari'], ['water-bear', 'dewbear']] as const)
  ok(speciesIcon(sp, 36)?.startsWith(`/open/spirits/icons/${id}-36.png`) === true, `${sp}: a player's base icon = ${id} (got ${speciesIcon(sp, 36)})`)
const noct = pot('mana_seed_bat', { element: 'mana', meals: ['mana', 'mana', 'mana'] })
ok(keeperSpiritIcon('bat', noct, true, 36)?.includes('/noctara-36.png') === true, `an evolved Noctyx's icon is Noctara (got ${keeperSpiritIcon('bat', noct, true, 36)})`)
ok(keeperSpiritIcon('bat', noct, true, 36) !== speciesIcon('bat', 36), 'an evolved spirit does not show her base icon')
ok(rigIdOf(keeperSpiritLook('bat', noct, true)?.url) === 'noctara', 'the icon id IS the drawn model')
ok(keeperSpiritIcon(null, noct, true, 36) === null, 'no species = null')
// 5. the spots: bed grid, planter list, base pages, party roster read the model icon; concept art stays the fallback
const panels = readFileSync(join(process.cwd(), 'src/app/shimmer/open/ather/spirit-panels.tsx'), 'utf8')
ok(/keeperSpiritIcon\(sp, pot, owner, 36\) \?\? card\?\.img/.test(panels), 'bed grid: model icon, concept art fallback')
ok(/keeperSpiritIcon\(sp, b\.pots\[k\], owner, w - 12\) \?\? card\?\.img/.test(panels), 'planter bloomed list: model icon, concept art fallback')
ok(/p\.form \? formPageIcon\(p\.species, p\.form, p\.aw, owner, 44\) : speciesIcon\(p\.species, 44\)\) \|\| pageImg\(p, c\)/.test(panels), 'grimoire page grid: base = species icon, form = form icon, art fallback')
ok(/formPageIcon\(page\.species, page\.form, page\.aw, owner, 96\) \?\? pageImg\(page, null\)/.test(panels), 'open form page picture: form model icon (96), art fallback')
// 6. M564 s3: form pages. Every second form + every awakened form has its model icon (owner), the gates hold for a player
let forms = 0
for (const [sp, els] of Object.entries(SECOND_FORMS) as [Species, Record<string, { url: string }>][]) for (const el of Object.keys(els) as FormElement[]) {
  forms++; const f = formPageIcon(sp, el, undefined, true, 44)
  ok(f === spiritIconById(rigIdOf(formLook(sp, el)?.url), 44) && f !== null, `${sp}/${el}: second-form page icon (got ${f})`)
  for (const b of ['champion', 'virtuoso', 'ace', 'enigma'] as AwakenedBranch[]) {
    forms++; const n = awakenedName(sp, { element: el }, b), a = formPageIcon(sp, el, b, true, 96)
    ok(!!n && a !== null && a === spiritIconById(rigIdOf(AWAKENED_FORMS[n!.toLowerCase()]?.url), 96), `${sp}/${el}/${b}: awakened page icon (got ${a})`)
  }
  const pub = PUBLIC_FORMS.has(formLook(sp, el)!.name)
  ok((formPageIcon(sp, el, undefined, false, 44) !== null) === pub, `${sp}/${el}: a player sees the form icon only when the form is public`)
}
ok(forms === 200, `200 form pages covered (got ${forms})`)
ok(formPageIcon('bat', 'mana', undefined, true, 44)?.includes('/noctara-48.png') === true, 'Noctara page = noctara 48')
ok(formPageIcon('bat', 'mana', undefined, true, 96)?.includes('/noctara-96.png') === true, 'the open page = the 96 icon')
const roster = readFileSync(join(process.cwd(), 'src/app/shimmer/open/ather/spirit-roster.tsx'), 'utf8')
ok(/data-roster-icon/.test(roster) && /keeperSpiritIcon\(sp, pot, owner, 28\)/.test(roster), 'party roster row: her model icon')

if (fails.length) { console.error(`FAIL ${fails.length} (pass ${pass})\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`PASS ${pass}`)
