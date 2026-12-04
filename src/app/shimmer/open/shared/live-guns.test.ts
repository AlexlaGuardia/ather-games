// M150 s6: the six family guns LIVE (live-guns.ts) + the game's builds (gun-build.ts gameBuild / gun-build.json / the save route's merge).
// Run: npx tsx src/app/shimmer/open/shared/live-guns.test.ts
import { LIVE_FAMILY, isLiveFamily, liveModel, isFamilyModel, familySightOf, oldGuns } from './live-guns'
import { builtModel, bakedBuild, gameBuild, GAME_BUILDS, BUILD_BAKED, cleanBuildFile, mergeBuildFile, buildFileText, BUILD_DIALS, type BenchKitId } from './gun-build'
import { V2_GUNS, V2_SIGHTS } from './gun-kit-v2'
import { KIT_SIGHTS, kitModel } from './gun-kit'
import { RANGE_GUNS } from './gunplay'
import { opticOf, OPTICS as OPTICS_ } from './optics'
import { readFileSync } from 'fs'
import { join } from 'path'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }

// the live set: the six, never the Twins or the Grinder
ok(LIVE_FAMILY.length === 6 && LIVE_FAMILY.every(id => id in V2_GUNS), 'six family guns live')
ok(!isLiveFamily('twins') && !isLiveFamily('grinder'), 'Twins + Grinder are not in the live set')
for (const g of RANGE_GUNS) if (g.id !== 'twins') ok(isLiveFamily(g.id), `${g.id}: every range gun but the Twins is live in the family`)

for (const id of LIVE_FAMILY) {
  const row = RANGE_GUNS.find(g => g.id === id)!, irons = opticOf(row).id, b = gameBuild(id)
  const m = liveModel(id, null, irons)
  ok(isFamilyModel(m), `${id}: the live model is tagged family`)
  ok(m.parts.some(p => p.c === 'iron') && m.merge === true, `${id}: drawn in the family's colours, merged`)
  // irons: the family's iron sight on the game's build, today's irons optic (zoom), the post tip on the sight line
  const ref = builtModel(id, 'iron', b)
  ok(m.parts.length === ref.parts.length && m.grip[2] === ref.grip[2], `${id}: irons = the bench's model on the game's build`)
  ok(m.optic === irons, `${id}: irons keep today's optic (${irons})`)
  ok(!!m.post && Math.abs(m.post[0] - m.eye!) < 1e-9, `${id}: the front post tip sits on the sight line`)
  ok(liveModel(id, null, irons) === m && liveModel(id, 'irons', irons) === m, `${id}: one cached object per (gun, sight, build)`)
  // every family sight the gun takes: drawn as the family draws it, exactly once (no iron notch under a holo)
  for (const s of V2_GUNS[id].sights) if (s !== 'iron') {
    const fitted = s === 'ring' ? 'ring' : s, lm = liveModel(id, fitted, irons), want = builtModel(id, s, b)
    ok(lm.parts.length === want.parts.length, `${id}+${s}: one sight, the family's`)
    ok(lm.optic === KIT_SIGHTS[fitted].optic && lm.adsK === V2_SIGHTS[s].adsK, `${id}+${s}: today's optic for the fitted sight`)
  }
}
// a fitted piece the family has no version of sits on the family rail, the body sightless (never doubled)
// M149 s2 (Alex 12-04, the scope ring gone): an owned 2x is REDRAWN as the family prism on any family gun, keeping its own 2x optic,
// the prism's lens in the glass, no scope tube (was: the old tube on a sightless body, in the loop below)
for (const id of ['backbone', 'charred-rifle', 'lance'] as const) {
  const m = liveModel(id, 'scope2', 'irons-long'), want = builtModel(id, 'prism', gameBuild(id))
  ok(familySightOf(id, 'scope2') === 'prism', `${id}: an owned 2x is drawn as the prism`)
  ok(m.parts.length === want.parts.length && m.eye === want.eye && !!m.lens && m.adsK === V2_SIGHTS.prism.adsK, `${id}+scope2: the prism, once, its lens in the glass`)
  ok(m.optic === 'scope2' && !OPTICS_.scope2.scoped, `${id}+scope2: its own 2x optic, never a scope ring`)
}
for (const f of ['hood', 'lens'] as const) {
  const m = liveModel('backbone', f, 'irons-long'), body = builtModel('backbone', null, gameBuild('backbone'))
  ok(familySightOf('backbone', f) === null, `${f}: no family version`)
  ok(m.parts.length === body.parts.length + KIT_SIGHTS[f].parts.length, `backbone+${f}: sightless body + the old piece, once`)
  ok(m.optic === KIT_SIGHTS[f].optic && !m.post, `backbone+${f}: its own optic, no irons post`)
  ok(Math.abs(m.eye! - (body.top + KIT_SIGHTS[f].eye * gameBuild('backbone').scale)) < 1e-9, `backbone+${f}: sight line on the family rail`)
}
// a family sight a gun does not take (the Charred Rifle and the holo) falls to the old-piece path, still once
ok(familySightOf('charred-rifle', 'holo') === null, 'charred-rifle: the family gives it no holo')
// the old model differs (the compare under ?guns=old)
ok(kitModel('backbone', 'irons').parts.length !== liveModel('backbone', null, 'irons-long').parts.length, 'old vs family: different models')
ok(!isFamilyModel(kitModel('backbone', 'irons')), 'an old model is not tagged family')
ok(oldGuns('?guns=old') && !oldGuns('?guns=new') && !oldGuns(''), '?guns=old reads the flag')

// the game's builds: gun-build.json, else the baked bench defaults; Twins / Grinder never read the file
const any = { ...bakedBuild('roar'), scale: 1.11 }
ok(gameBuild('roar', { roar: any }).scale === 1.11, 'gameBuild: a gun the file names takes the file')
ok(gameBuild('roar', {}).scale === bakedBuild('roar').scale, 'gameBuild: a gun the file does not name takes the bake')
ok(gameBuild('twins', { twins: { ...bakedBuild('twins'), scale: 0.5 } }).scale === 0.5, 'gameBuild: the Twins take the file (M152 s2; was: ignore it)')
ok(gameBuild('grinder', { grinder: { ...bakedBuild('grinder'), scale: 0.5 } }).scale === bakedBuild('grinder').scale, 'gameBuild: the bench-only Grinder ignores the file')
ok(BUILD_DIALS.every(d => GAME_BUILDS.twins?.[d.k] === BUILD_BAKED.twins?.[d.k]), 'twins: gun-build.json = the M266 bake (no look change on the switch)')
// seeded 11-29 from Alex's own browser (open:gun-build.v1), word for word: it equals the M265 bake
const file = JSON.parse(readFileSync(join(__dirname, 'gun-build.json'), 'utf-8'))
for (const id of LIVE_FAMILY) ok(BUILD_DIALS.every(d => GAME_BUILDS[id]?.[d.k] === file[id]?.[d.k] && file[id]?.[d.k] === BUILD_BAKED[id]?.[d.k]), `${id}: gun-build.json = Alex's saved dials (= the M265 bake)`)
// cleaning + the route's merge
ok(Object.keys(cleanBuildFile({ nope: {}, roar: { scale: 99 } })).join() === 'roar' && cleanBuildFile({ roar: { scale: 99 } }).roar!.scale <= 2, 'clean: unknown guns dropped, dials clamped')
ok(Object.keys(cleanBuildFile([1, 2])).length === 0 && Object.keys(cleanBuildFile(null)).length === 0, 'clean: junk = nothing')
const cur = { roar: bakedBuild('roar') }, m1 = mergeBuildFile(cur, { roar: bakedBuild('roar'), lance: bakedBuild('lance') })
ok(m1.conflicts.length === 0 && m1.changed.join() === 'lance', 'merge: same dials = no conflict, a new gun = changed')
const m2 = mergeBuildFile(cur, { roar: any })
ok(m2.conflicts.join() === 'roar' && m2.next.roar!.scale === 1.11, 'merge: different dials on a held gun = a conflict the owner must confirm')
const text = buildFileText(m1.next), back = cleanBuildFile(JSON.parse(text))
ok((Object.keys(back) as BenchKitId[]).every(id => BUILD_DIALS.every(d => back[id]![d.k] === m1.next[id]![d.k])) && text.split('\n').length === 5, 'file text: one gun a line, round-trips')

console.log(`live-guns: ${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('  FAIL', f)
process.exit(fails.length ? 1 : 0)
