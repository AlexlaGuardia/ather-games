// The open world's Mana'mal companion (companion.ts) + Gemsense in prospecting. Run: npx tsx src/app/shimmer/open/shared/companion.test.ts
import { migrateSaved, perkBonus, COMPANIONS, checkJoins, takeJoined, activeCompanion, setCompanion, perkFires, perkChance, unlockedBy, _resetCompanion, companionDef, passiveOf, passives, MANAMAL_PASSIVE } from './companion'
import { mine, _resetProspecting, CRYSTAL_ITEM } from '../ather/prospecting'
import { _resetForestry, _setOpenLevel } from '../ather/forestry'
import type { SkillId } from '../../engine/skills'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const lv = (m: Partial<Record<SkillId, number>>) => (s: SkillId) => m[s] ?? 1

// canon's table: every skill has a lesser @15 and a true @100, sharing one perk
for (const s of ['farming', 'forestry', 'prospecting', 'rinning', 'alchemy'] as SkillId[]) {
  const two = COMPANIONS.filter(c => c.skill === s)
  ok(two.length === 2 && two.some(c => c.tier === 'lesser' && c.level === 15) && two.some(c => c.tier === 'true' && c.level === 100), `${s}: not one lesser@15 + one true@100`)
  ok(new Set(two.map(c => c.perk)).size === 1, `${s}: tiers carry different perks`)
}
ok(companionDef('glowmite').skill === 'prospecting' && companionDef('embermole').skill === 'prospecting', 'Glowmite/Embermole are not Prospecting')
ok(perkChance(companionDef('embermole')) > perkChance(companionDef('glowmite')), 'Embermole is not the strong Gemsense')

// gates
ok(unlockedBy(lv({ prospecting: 14 })).length === 0, 'something unlocks before 15')
ok(unlockedBy(lv({ prospecting: 15 })).map(c => c.id).join() === 'glowmite', 'Prospecting 15 does not bring Glowmite alone')
ok(unlockedBy(lv({ prospecting: 100 })).map(c => c.id).sort().join() === 'embermole,glowmite', 'Prospecting 100 does not bring Embermole')

// joins: the first one met walks out; a true Mana'mal steps in for its own lesser; another skill's does not displace
_resetCompanion()
ok(checkJoins(lv({ prospecting: 15 })).join() === 'glowmite' && activeCompanion()?.id === 'glowmite', 'Glowmite did not join and walk out')
ok(takeJoined().map(c => c.id).join() === 'glowmite' && takeJoined().length === 0, 'takeJoined does not report once')
ok(checkJoins(lv({ prospecting: 15 })).length === 0, 'Glowmite joined twice')
checkJoins(lv({ prospecting: 15, forestry: 15 }))
ok(activeCompanion()?.id === 'glowmite', "Drifthorn displaced Glowmite (another skill's lesser)")
checkJoins(lv({ prospecting: 100, forestry: 15 }))
ok(activeCompanion()?.id === 'embermole', 'Embermole did not step in for Glowmite')
setCompanion(null); checkJoins(lv({ prospecting: 100, forestry: 15, rinning: 15 }))
ok(activeCompanion() === null, 'a join called a companion out after the keeper sent it home')
setCompanion('deepsail'); ok(activeCompanion() === null, 'an unmet companion can be called out')
setCompanion('drifthorn'); ok(activeCompanion()?.id === 'drifthorn', 'a met companion cannot be called out')

// M273 s2 (Magii #19813): the perk is a PASSIVE: every OWNED Mana'mal's works on its own skill, the fav does not matter
_resetForestry(); _resetProspecting(); _resetCompanion()
ok(!perkFires('prospecting', () => 0) && passiveOf('prospecting') === null, 'a perk fires with no Mana\'mal earned')
checkJoins(lv({ prospecting: 15 })); setCompanion(null)
ok(passiveOf('prospecting')?.id === 'glowmite' && perkFires('prospecting', () => 0), 'Gemsense needs Glowmite to be the fav (it is a passive)')
let hits = 0; for (let i = 0; i < 20000; i++) if (perkFires('prospecting', Math.random)) hits++
ok(Math.abs(hits / 20000 - MANAMAL_PASSIVE.prospecting.lesser) < 0.01, `Gemsense fires ${hits / 200}% (table ${MANAMAL_PASSIVE.prospecting.lesser * 100}%)`)
ok(!perkFires('forestry', () => 0), 'Gemsense fires on forestry')
checkJoins(lv({ prospecting: 100, forestry: 15 })); setCompanion('drifthorn')
ok(passiveOf('prospecting')?.id === 'embermole' && perkChance(passiveOf('prospecting')!) === MANAMAL_PASSIVE.prospecting.true, 'the true Mana\'mal does not take over its skill\'s passive')
ok(perkFires('prospecting', () => MANAMAL_PASSIVE.prospecting.true - 0.001) && !perkFires('prospecting', () => MANAMAL_PASSIVE.prospecting.true + 0.001), 'the true chance is not the table\'s')
ok(perkFires('forestry', () => 0) && perkFires('prospecting', () => 0), 'two owned passives do not both work (fav = Drifthorn)')
ok(passives().map(p => p.id).sort().join() === 'drifthorn,embermole', `passives readout: ${JSON.stringify(passives())}`)
// the table: small, true = stronger, every canon skill
for (const k of ['farming', 'forestry', 'prospecting', 'rinning', 'alchemy'] as const) {
  const t = MANAMAL_PASSIVE[k]; ok(t.lesser > 0 && t.true > t.lesser && t.true <= 0.15, `${k}: passive not small / not stronger at 100`)
}

// in mine(): a bonus shard of what broke, and Embermole's gem (owned, not out)
_resetForestry(); _resetProspecting(); _resetCompanion()
_setOpenLevel('prospecting', 15); checkJoins(); setCompanion(null)
let r = mine('violet', 't:1', () => 0)
ok(r.ok && r.perk === 'Gemsense' && r.drops.find(d => d.id === CRYSTAL_ITEM.violet)?.n === 2, `Gemsense did not add a violet: ${JSON.stringify(r)}`)
ok(!(r.ok && r.drops.some(d => d.id === 'pure_mana_core')), 'Glowmite drops a gem')
_setOpenLevel('prospecting', 100); checkJoins(); setCompanion('glowmite')
r = mine('violet', 't:2', () => 0)
ok(r.ok && r.drops.some(d => d.id === 'pure_mana_core'), 'owned Embermole never drops a gem at roll 0 (Glowmite is the fav)')
r = mine('violet', 't:3', () => 0.99)
// M159 (0d54c77f) appends dewls to every crystal, so count the perk's own effects, not the drop list's length
ok(r.ok && !r.perk && r.drops.find(d => d.id === CRYSTAL_ITEM.violet)?.n === 1 && !r.drops.some(d => d.id === 'pure_mana_core'), `a perk fired at roll 0.99: ${JSON.stringify(r)}`)
_resetCompanion()
r = mine('raw', 't:4', () => 0)
ok(r.ok && !r.perk, 'mine rolled a perk with no Mana\'mal')

// Grovekin / Truesight / Tuberfind / Sporebloom at the call sites: perkBonus names the perk only on its own skill
_resetCompanion(); _setOpenLevel('forestry', 15); _setOpenLevel('rinning', 15); _setOpenLevel('prospecting', 1); checkJoins(); setCompanion(null)
ok(perkBonus('forestry', () => 0) === 'Grovekin' && perkBonus('farming', () => 0) === null, 'Grovekin misfires')
ok(perkBonus('rinning', () => 0) === 'Truesight' && perkBonus('rinning', () => 0.99) === null, 'Truesight misfires')
_setOpenLevel('farming', 15); _setOpenLevel('alchemy', 15); checkJoins()
ok(perkBonus('farming', () => 0) === 'Tuberfind' && perkBonus('alchemy', () => 0) === 'Sporebloom', 'Tuberfind / Sporebloom misfire')

// the 11-29 roster (canon shimmer-skilling.md): Forestry Drifthorn/Rootback, Prospecting Glowmite/Embermole, Rinning Wakepup/Deepsail,
// Alchemy Sporeling/Sporehound, Farming Dustwhisker/Tuskroot; Gemdigger and Prismstrike are off it
const roster = (s: string) => COMPANIONS.filter(c => c.skill === s).map(c => c.name).join()
ok(roster('forestry') === 'Drifthorn,Rootback' && roster('prospecting') === 'Glowmite,Embermole' && roster('rinning') === 'Wakepup,Deepsail' && roster('alchemy') === 'Sporeling,Sporehound' && roster('farming') === 'Dustwhisker,Tuskroot', 'roster is not the 11-29 canon table')
ok(!COMPANIONS.some(c => /gemdigger|prismstrike/.test(c.id)), 'Gemdigger / Prismstrike are still on the roster')
// saves holding a removed id: mapped or dropped, never a crash
const m1 = migrateSaved({ met: ['gemdigger', 'prismstrike', 'embermole', 'glowmite', 'nonsense'], active: 'gemdigger', sentHome: false })
ok(m1.met.join() === 'embermole,deepsail,glowmite' && m1.active === 'embermole' && m1.v === 2, `v1 save migrated wrong: ${JSON.stringify(m1)}`)
const m2 = migrateSaved({ v: 2, met: ['embermole', 'gemdigger'], active: 'prismstrike', sentHome: true })
ok(m2.met.join() === 'embermole' && m2.active === null && m2.sentHome, `v2 save kept a removed id: ${JSON.stringify(m2)}`)
ok(migrateSaved({ met: ['embermole'], active: 'embermole', sentHome: false }).met.length === 0, 'old Rinning-lesser embermole survived the migration')

console.log(`companion: ${pass} pass, ${fails.length} fail`)
if (fails.length) { fails.forEach(f => console.log('  ✗ ' + f)); process.exit(1) }
