// BETA M380: the enemies gallery's roster + director. Run: npx tsx src/app/shimmer/dev/enemies/enemies.test.ts
// The roster is checked against the GAME's own kind unions read from source (combat.ts HollowKind, hollows2.ts H2Form, rootwalkers.ts
// RootKind) + the two that are no kind (crawler, champion): a mob added to the game and not to the gallery goes red here.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MOBS, ROSTER_SOURCES, spawnMob, statsOf, phasesOf, phaseAt, applyPhase, FLAT, deathOf, fallChampion, stepDeath, crumbleProg } from './enemies'
import { CRUMBLE } from '../../open/ather/champ-crumble'
import { SHAMBLER, FLOATER, POOLER } from '../../open/ather/combat'
import { ROOT } from '../../open/ather/rootwalkers'
import { CHAMP2 } from '../../open/ather/champ2'
import { H2 } from '../../open/ather/hollows2'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const ATHER = join(process.cwd(), 'src/app/shimmer/open/ather')
const union = (file: string, name: string) => {
  const m = new RegExp(`export type ${name} = ([^\\n]+)`).exec(readFileSync(join(ATHER, file), 'utf8'))
  return m ? [...m[1].matchAll(/'([a-z]+)'/g)].map(x => x[1]) : []
}
const hollow = union('combat.ts', 'HollowKind'), form = union('hollows2.ts', 'H2Form'), root = union('rootwalkers.ts', 'RootKind')
ok(hollow.length >= 3 && form.length >= 2 && root.length >= 2, `BLIND: unions not read (${hollow} / ${form} / ${root})`)
const expect = hollow.length + form.length + (root.length + 1) + ROSTER_SOURCES.others.length
ok(MOBS.length === expect, `roster ${MOBS.length} != the game's ${expect} (HollowKind ${hollow.length} + H2Form ${form.length} + Rootwalker 1 + RootKind ${root.length} + crawler + champion)`)
for (const k of hollow) ok(k in ROSTER_SOURCES.hollow, `HollowKind '${k}' not in the gallery`)
for (const k of form) ok(k in ROSTER_SOURCES.form, `H2Form '${k}' not in the gallery`)
for (const k of root) ok(k in ROSTER_SOURCES.root, `RootKind '${k}' not in the gallery`)
ok(new Set(MOBS.map(m => m.id)).size === MOBS.length, 'duplicate mob ids')

// every mob spawns through the game's spawners with the game's hp
for (const m of MOBS) {
  const c = spawnMob(m.id)
  ok(m.id === 'champion' ? !!c.champ && c.champ.root === 1 : c.hollows.length === 1, `${m.id}: spawns one`)
  ok(m.acts.length >= 3, `${m.id}: has acts`)
}
const hp = (id: Parameters<typeof spawnMob>[0]) => spawnMob(id).hollows[0].maxHp
ok(hp('walker') === SHAMBLER.hp && hp('flit') === FLOATER.hp && hp('pooler') === POOLER.hp, 'hollow hp = the tables')
ok(hp('rootwalker') === ROOT.hp && hp('vine') === ROOT.vine.hp && hp('roller') === ROOT.roller.hp, 'rootwalker hp = ROOT')
ok(hp('crawler') === CHAMP2.crawler.hp && hp('stalker') === CHAMP2.crawler.hp * H2.fuse.stalker && hp('warden') === CHAMP2.crawler.hp * H2.fuse.warden, 'brood hp = crawler hp x fused mass')
ok(spawnMob('stalker').hollows[0].form === 'stalker' && spawnMob('warden').hollows[0].form === 'warden', 'forms set by formOf')
ok(statsOf('walker').hp === String(SHAMBLER.hp) && statsOf('rootwalker').damage.includes(`slam ${ROOT.slam.damage}`), 'stats read the tables')
ok(/^1-3 /.test(statsOf('walker').drops) && /^2-4 /.test(statsOf('rootwalker').drops), `drops measured off the sim (${statsOf('walker').drops} / ${statsOf('rootwalker').drops})`)

// the director: every act of every mob puts the mob in a state distinct from its first act somewhere in its loop
const sig = (id: Parameters<typeof spawnMob>[0], act: string) => {
  const c = spawnMob(id), P = phasesOf(id, act), out = new Set<string>(); let i0 = -1
  for (let u = 0; u < 6; u += 0.05) {
    const { p, i, left } = phaseAt(P, u), alive = applyPhase(c, id, p, left, i !== i0, 0.05, { x: 3, z: 1 }); i0 = i
    const h = c.hollows[0], ch = c.champ
    out.add(id === 'champion' ? `${alive}|${ch!.state}|${ch!.root}|${ch!.attack}|${ch!.tearing}|${(ch!.rouseP ?? 0) > 0.3}|${ch!.hitFlash > 0}` : `${alive}|${h.state}|${h.root?.act}|${h.root?.link}|${h.hitFlash > 0}|${h.flit ? Math.round(h.flit.zip) : ''}|${h.x !== 0}`)
  }
  return out
}
for (const m of MOBS) {
  const base = sig(m.id, m.acts[0].id)
  for (const a of m.acts.slice(1)) ok([...sig(m.id, a.id)].some(s => !base.has(s)), `${m.id}/${a.id}: changes nothing against ${m.acts[0].id}`)
}
// M380 s2: a DEATH act on every mob that dies on screen in the game (Hollows disperse, the champion goes down, a Rootwalker settles);
// vine / roller have no death of their own yet. The act ends in a `gone` phase (the page takes the body out and plays the death).
const DIES = new Set(['walker', 'flit', 'pooler', 'crawler', 'stalker', 'warden', 'champion', 'rootwalker'])
for (const m of MOBS) {
  const d = m.acts.find(a => a.id === 'death')
  if (!DIES.has(m.id)) { ok(!d, `${m.id}: a Death act with no death in the game`); continue }
  ok(!!d && d.label === 'Death', `${m.id}: has no Death act`)
  if (!d) continue
  const P = phasesOf(m.id, 'death')
  ok(P.some(p => p.gone) && !P[0].gone, `${m.id}/death: shows the body, then a gone phase (${JSON.stringify(P.map(p => p.gone ?? false))})`)
  const c = spawnMob(m.id), gone = P.findIndex(p => p.gone)
  ok(applyPhase(c, m.id, P[gone], 1, true, 0.05, { x: 3, z: 1 }) === false && applyPhase(spawnMob(m.id), m.id, P[0], 0.2, true, 0.05, { x: 3, z: 1 }) === true, `${m.id}/death: applyPhase hides the body only in the gone phase`)
}
// the gallery draws the Hollows with the GAME's own components (combat-layer exports), not copies posed off the factories
const PAGE = readFileSync(join(process.cwd(), 'src/app/shimmer/dev/enemies/page.tsx'), 'utf8'), LAYER = readFileSync(join(ATHER, 'combat-layer.tsx'), 'utf8')
// M380 s3: the CHAMPION's death is the game's M252 ground crumble (champion.ts: dropChamp + startCrumble), not a Hollow's bloom:
// it leaves the sim, its node's crumble starts, stepping it (stepCrumbles) takes the mask 0 -> 1 through mid frames, and the act's
// gone phase lasts the whole crumble. The page feeds the Dispersals only for a 'disperse' death and mounts the game's InfectMask.
{
  ok(deathOf('champion') === 'crumble' && deathOf('walker') === 'disperse' && deathOf('rootwalker') === 'settle', `deathOf: champion ${deathOf('champion')}, walker ${deathOf('walker')}, rootwalker ${deathOf('rootwalker')}`)
  const c = spawnMob('champion')
  ok(crumbleProg(c) === null && fallChampion(c) && !c.champ && c.crumbles?.length === 1 && crumbleProg(c) === 0, `champion/death: falls out of the sim and its ground's crumble starts (champ ${!!c.champ}, crumbles ${c.crumbles?.length}, prog ${crumbleProg(c)})`)
  const progs: number[] = []
  for (let k = 0; k < Math.ceil(CRUMBLE.maskT * 20) + 2; k++) { stepDeath(c, 0.05); progs.push(crumbleProg(c) ?? -1) }
  const mid = progs.filter(x => x > 0.1 && x < 0.9).length
  ok(progs.every((x, i) => i === 0 || x >= progs[i - 1]) && mid >= 20 && progs[progs.length - 1] === 1, `champion/death: the crumble climbs 0 -> 1 (${mid} mid steps, end ${progs[progs.length - 1]})`)
  const P = phasesOf('champion', 'death'), g = P.find(p => p.gone)
  ok(!!g && g.d >= CRUMBLE.maskT, `champion/death: the gone phase (${g?.d}s) holds the whole crumble (${CRUMBLE.maskT}s)`)
  ok(/\bInfectMask\b/.test(PAGE) && /<InfectMask\b/.test(PAGE) && /from '\.\.\/\.\.\/open\/ather\/champ-crumble-view'/.test(PAGE), 'the gallery draws the game\'s InfectMask (champ-crumble-view), not a copy')
  ok(/how === 'disperse'[^\n]*dispersals\.current\.push/.test(PAGE), 'the page blooms only a disperse death (the champion no longer blooms)')
}
const fromLayer = /import \{([^}]*)\} from '\.\.\/\.\.\/open\/ather\/combat-layer'/.exec(PAGE)?.[1] ?? ''
for (const k of ['WalkerBody', 'FlitBody', 'SproutBody', 'Dispersals']) {
  ok(new RegExp(`\\bexport function ${k}\\(`).test(LAYER), `combat-layer.tsx does not export ${k}`)
  ok(new RegExp(`\\b${k}\\b`).test(fromLayer) && new RegExp(`<${k}\\b`).test(PAGE), `the gallery does not import + draw ${k} from combat-layer`)
}
for (const k of ['makeWalker', 'poseWalker', 'poseFlit', 'poseSprout']) ok(!new RegExp(`\\b${k}\\b`).test(PAGE), `the gallery still poses its own copy (${k})`)
ok(phaseAt([{ s: 'windup', d: 1 }, { s: 'recover', d: 2 }], 2.5).i === 1 && phaseAt([{ s: 'windup', d: 1 }, { s: 'recover', d: 2 }], 3.2).i === 0, 'phaseAt loops')
ok(FLAT.heightAt(5, 5) === 0, 'flat stage')

if (fails.length) { console.error(`FAIL ${fails.length}\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`enemies: ${pass} passed (roster ${MOBS.length})`)
