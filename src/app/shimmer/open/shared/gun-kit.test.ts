// M81 blockout (gun-kit.ts): the rail + swappable-sight models. Run: npx tsx src/app/shimmer/open/shared/gun-kit.test.ts
import { KIT_GUNS, KIT_SIGHTS, kitModel, sightsFor, type KitGunId } from './gun-kit'
import { modelOf, previewGunModel, sightOf, adsPos } from './fp-gun'
import { OPTICS, adsFov, lensFov, viewFov } from './optics'
import { V2_GUNS, V2_SIGHTS, v2Model, type V2GunId } from './gun-kit-v2'
import { trisOf, modelGeometry } from './gun-kit-geo'
import { builtModel, gameBuild } from './gun-build'
import { VM, GUN_DEFAULTS, defaultsFor, selectGunTune, GUN_TUNE_KEYS } from './fp-gun'
import { createHash } from 'node:crypto'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-9)

const live = { backbone: modelOf({ id: 'backbone', slot: 'LONGBARREL' }), 'charred-rifle': modelOf({ id: 'charred-rifle', slot: 'LONGBARREL' }), lance: modelOf({ id: 'x', slot: 'REACHER', optic: 'reddot' }) }
for (const id of Object.keys(KIT_GUNS) as KitGunId[]) {
  const g = KIT_GUNS[id]
  // Alex's 11-22 hand values are offsets from grip / fore: the new bodies must keep the shipped anchors or the gloves float
  // M150 s6 LIVE: the game draws the FAMILY model now, so the gloves land on the family's anchors on the game's build (the ones Alex's
  // GUN_BAKED holds were tuned against on the bench), not the old kit's
  if (id !== 'lance') ok(same(builtModel(id, 'iron', gameBuild(id)).grip, live[id].grip) && same(builtModel(id, 'iron', gameBuild(id)).fore, live[id].fore), `${id}: grip/fore are the family's anchors on the game's build (hand tune lands)`)
  else ok(same(g.grip, live[id].grip) && same(g.fore, live[id].fore), `${id}: grip/fore are the shipped reacher anchors (hand tune lands)`)
  ok(sightsFor(g)[0] === 'irons' && (sightsFor(g)[1] === g.own || g.own === 'irons') && sightsFor(g).length >= 3, `${id}: M178 irons first, then its own sight (the Lance has none), plus alternatives`)
  for (const s of sightsFor(g)) {
    const m = kitModel(id, s), sight = KIT_SIGHTS[s]
    ok(m.parts.length === g.parts.length + (s === 'irons' ? 6 : (g.rail?.length ?? 0) + sight.parts.length), `${id}+${s}: the sight is its own part set (+ the Lance's mount), seated on the gun`)
    ok(JSON.stringify(m.parts.slice(0, g.parts.length)) === JSON.stringify(g.parts), `${id}+${s}: the body is untouched under the sight`)
    ok(m.eye! > g.railTop && m.optic === sight.optic, `${id}+${s}: the sight line sits above the rail and names the sight's optic`)
    // the dot of a non-scope sight lies ON the sight line, so ADS puts it dead centre
    const dot = m.parts.filter(p => p.c === 'dot')
    ok(s === 'scope2' /* the old tube, drawn only under ?guns=old (live: the prism, live-guns) */ || (dot.length === 1 && Math.abs(dot[0].o[1] - m.eye!) < (s === 'irons' ? 0.005 : 1e-9)), `${id}+${s}: the etched mark is on the sight line (irons: the pip at the post's tip)`)
    ok(Math.abs(sightOf(m, OPTICS[sight.optic]).y - m.eye!) < 1e-9 && Number.isFinite(adsPos(m, OPTICS[sight.optic])[1]), `${id}+${s}: the rig aims down this sight line`)
  }
}
ok(sightsFor(KIT_GUNS.backbone)[1] !== sightsFor(KIT_GUNS['charred-rifle'])[1], 'each gun has its own issue sight')

// the live game is untouched: only the dev page's preview swaps a model in, and letting go restores the shipped one
const kit = kitModel('backbone', 'scope2')
previewGunModel('backbone', kit)
ok(modelOf({ id: 'backbone', slot: 'LONGBARREL' }) === kit, 'preview draws the kit model for that gun id')
ok(modelOf({ id: 'charred-rifle', slot: 'LONGBARREL' }) === live['charred-rifle'], 'preview touches no other gun')
previewGunModel('backbone', null)
ok(modelOf({ id: 'backbone', slot: 'LONGBARREL' }) === live.backbone, 'letting go restores the shipped model')

// ── M149 s1: the locked family (gun-kit-v2.ts), off in the game ──
// every model a player draws today, byte for byte as it was before M149 (verified against HEAD's data 11-24; change it only with a look Alex OK'd)
// M178 (Alex 11-25) adds irons to every body; the hash pins the BODIES + the pre-M178 sights (a gun naming the red dot draws the bare body)
{ const all = [...(['SIDEARM', 'SHORTBARREL', 'LONGBARREL', 'BREACHER', 'REACHER'] as const).map(slot => modelOf({ id: 'x', slot, optic: 'reddot' })), kitModel('backbone', 'scope2'), kitModel('charred-rifle', 'scope2'), ...(['backbone', 'charred-rifle'] as const).flatMap(id => [KIT_GUNS[id].own, 'lens', 'scope2'] as const).map((s, i) => kitModel(i < 3 ? 'backbone' : 'charred-rifle', s))]   // M178 s2: the M81 rail lists by name (new guns + sights must not move the pin)
  ok(createHash('sha1').update(JSON.stringify(all)).digest('hex') === 'cc8dcb4a4cf7e9942e85f4298c84102af7350861', 'every model in the game is byte-identical to before M149: ' + createHash('sha1').update(JSON.stringify(all)).digest('hex')) }
const SLOT: Record<V2GunId, 'LONGBARREL' | 'REACHER' | 'SHORTBARREL' | 'SIDEARM' | 'BREACHER'> = { backbone: 'LONGBARREL', 'charred-rifle': 'LONGBARREL', lance: 'REACHER', spitter: 'SHORTBARREL', repeater: 'SIDEARM', roar: 'BREACHER' }
ok(Object.keys(V2_GUNS).includes('spitter') && V2_GUNS.spitter.own === 'iron' && V2_GUNS.spitter.parts.some(p => p.c === 'bronze'), 'M196: the Spitter is in the new family, iron by default, with bronze on it')
{ // M150 family pass (11-28): the Spitter on the locked card: an IRON shroud (not bronze), two rows of slots, a skeleton stock to a bronze butt
  const sp = V2_GUNS.spitter.parts, shroud = sp.filter(p => p.shape === 'poly' && p.axis === 'z' && p.s[0] >= 0.12)
  ok(shroud.length === 1 && shroud[0].c === 'iron', 'family pass: the Spitter shroud is iron (the card), not bronze')
  const slotYs = new Set(sp.filter(p => p.c === 'slot' && p.shape === 'poly' && p.o[0] > 0 && p.pts!.every(([z]) => z < -0.17)).map(p => Math.round(p.pts!.reduce((a, [, y]) => a + y, 0) / p.pts!.length * 1000)))
  ok(slotYs.size === 2, `family pass: two rows of shroud slots (rows at y ${[...slotYs]})`)
  ok(sp.some(p => p.shape === 'cyl' && (p.axis ?? 'z') === 'z' && p.c === 'iron' && p.o[2] > 0.1 && p.s[2] >= 0.1), 'family pass: a skeleton stock tube runs back off the receiver')
  ok(!sp.some(p => p.shape === 'poly' && p.c === 'iron' && p.s[0] >= 0.025 && p.pts!.some(([z]) => z > 0.18) && p.pts!.some(([, y]) => y < -0.06)), 'family pass: no solid stock slab any more')
}
for (const g of Object.values(V2_GUNS)) {
  const shipped = modelOf({ id: 'x', slot: SLOT[g.id] })
  ok(same(g.grip, shipped.grip) && same(g.fore, shipped.fore), `new ${g.id}: grip/fore are the shipped anchors (a saved hand tune lands)`)
  const cols = new Set(g.parts.map(p => p.c)), low = Math.max(...g.parts.map(p => p.o[2] + p.s[2] / 2))
  ok(!cols.has('ember') && !cols.has('body') && low < 0.5, `new ${g.id}: dead metal, no lit seam, no rack colour`)
  ok(cols.has('core') === (g.id !== 'charred-rifle'), `new ${g.id}: ${g.id === 'charred-rifle' ? 'the Prototype takes no core' : 'a sigil core below'}`)
  ok(cols.has('cell') === (g.id === 'charred-rifle'), `new ${g.id}: the sealed cell is the Prototype's mark alone`)
  for (const s of g.sights) {
    const m = v2Model(g.id, s), si = V2_SIGHTS[s], t = trisOf(m), dot = m.parts.filter(p => p.c === 'dot')
    ok(v2Model(g.id, s) === m && m.parts.length === g.parts.length + si.parts.length, `new ${g.id}+${s}: the sight is its own part set, one cached object`)
    ok(t > 500 && t < 4500 && modelGeometry(m).size <= 12, `new ${g.id}+${s}: cheap (${t} tris, ${modelGeometry(m).size} draws)`)
    ok(dot.length === 1 && Math.abs(dot[0].o[1] - m.eye!) < 1e-9, `new ${g.id}+${s}: the mark is on the sight line`)
    const p = adsPos(m, OPTICS[si.optic]), z = p[2] + m.sightZ * VM.S
    ok(Math.abs(p[1] + m.eye! * VM.S) < 1e-9 && z < -0.1, `new ${g.id}+${s}: aimed, the sight sits on the camera's axis, clear of the lens's near plane`)
    ok(OPTICS[si.optic].scoped === false, `new ${g.id}+${s}: no full-screen scope ring`)
  }
}
// the prism: the view only punches in, the glass makes up the rest to a TRUE 3x; every optic worn today sees exactly adsFov
const tanH = (d: number) => Math.tan(d * Math.PI / 360), P = OPTICS.prism3
ok(Math.abs(tanH(75) / tanH(viewFov(75, P)) * (0.05 / 2 / 0.16) / tanH(lensFov(0.05, 0.16, P.mag / P.view!)) - 3) < 1e-9, 'prism: what is in the glass is a true 3x')
for (const o of ['reddot', 'irons', 'irons-long'] as const) ok(viewFov(75, OPTICS[o], 0.7) === adsFov(75, OPTICS[o], 0.7), `${o}: the view is unchanged`)
// M149 s2: an owned 2x is a prism now: the view punches in only 1.1, the glass makes up a true 2x
{ const Q = OPTICS.scope2; ok(Math.abs(viewFov(75, Q) - viewFov(75, P)) < 1e-9 && Math.abs(tanH(75) / tanH(viewFov(75, Q)) * (0.05 / 2 / 0.16) / tanH(lensFov(0.05, 0.16, Q.mag / Q.view!)) - 2) < 1e-9, 'scope2: a prism, a true 2x in the glass') }
// an untuned gun's preview hold sits UNDER a saved or baked tune and goes when the preview goes
// M265: every family gun is baked now (Alex's bench), so an untuned id stands in for the untuned gun (was the Charred Rifle)
selectGunTune('m265-untuned'); previewGunModel('m265-untuned', v2Model('charred-rifle', 'ring'), V2_GUNS['charred-rifle'].hold)
ok(VM.S === 1.2, 'preview: an untuned gun wears the hold'); previewGunModel('m265-untuned', null)
ok(GUN_TUNE_KEYS.every(k => VM[k] === GUN_DEFAULTS[k]), 'preview off: back on the shipped numbers')
selectGunTune('charred-rifle'); previewGunModel('charred-rifle', v2Model('charred-rifle', 'ring'), { ...V2_GUNS['charred-rifle'].hold, S: 0.7 })
ok(GUN_TUNE_KEYS.every(k => VM[k] === defaultsFor('charred-rifle')[k]), 'a baked gun keeps its baked hold over a preview hold'); previewGunModel('charred-rifle', null)
selectGunTune('backbone'); previewGunModel('backbone', v2Model('backbone', 'holo'), { S: 9, HIP_X: 9 })
ok(GUN_TUNE_KEYS.every(k => VM[k] === defaultsFor('backbone')[k]), "a hold never beats Alex's baked numbers"); previewGunModel('backbone', null)

console.log(`gun-kit: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
