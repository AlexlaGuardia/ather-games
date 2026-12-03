// BETA M369 s2: every gun's first-person RELOAD POSE (reload-pose.ts), timed to its own reload, ending at rest, interrupting cleanly.
// Run: npx tsx src/app/shimmer/open/shared/m369s2.test.ts
import { readFileSync } from 'node:fs'
import { RANGE_GUNS, holdGun, stepGun, type Round } from './gunplay'
import { armedGun } from './gun-sigil'
import { newLoadout } from './loadout'
import { reloadTrack, sampleReload, stepReload, appliedReload, newReloadState, poseMag, styleOf, RELOAD_STYLE, RELOAD_BLEND, REST, type ReloadLink } from './reload-pose'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('✗', m) } }
const row = (id: string) => RANGE_GUNS.find(g => g.id === id)!
const fields = Object.keys(REST) as (keyof typeof REST)[]
const isRest = (p: typeof REST) => fields.every(f => Math.abs(p[f]) < 1e-9)

// ── every gun has its own track, as long as its reload, starting and ending at rest, moving in between ──────────────────────
ok(RANGE_GUNS.length >= 7, `the roster (${RANGE_GUNS.length} guns)`)
for (const g of RANGE_GUNS) {
  ok(g.id in RELOAD_STYLE, `${g.id}: has a reload style of its own`)
  for (const [tag, gun] of [['row', g], ['armed', armedGun(g, newLoadout())]] as const) {
    const tr = reloadTrack(gun)
    ok(tr.length === gun.reloadTime && tr.length > 0, `${g.id} (${tag}): track length ${tr.length} == reload ${gun.reloadTime}`)
  }
  const tr = reloadTrack(g)
  ok(tr.keys[0].u === 0 && tr.keys[tr.keys.length - 1].u === 1, `${g.id}: keys span 0..1`)
  ok(tr.keys.every((k, i) => i === 0 || k.u > tr.keys[i - 1].u), `${g.id}: keys in order`)
  ok(isRest(sampleReload(tr, 0)) && isRest(sampleReload(tr, tr.length)) && isRest(sampleReload(tr, tr.length + 1)), `${g.id}: rest at 0 and from the end on`)
  ok(poseMag(sampleReload(tr, tr.length * 0.999)) < 0.01, `${g.id}: eases into rest at the end (no snap)`)
  const mags = [0.2, 0.4, 0.5, 0.6].map(f => poseMag(sampleReload(tr, tr.length * f)))
  ok(mags.every(m => m > 0.1), `${g.id}: the pose moves over the reload (${mags.map(m => m.toFixed(2)).join(' ')})`)
  // continuity: no jump between samples 1/120 of the reload apart
  let worst = 0
  for (let k = 0; k < 120; k++) { const a = sampleReload(tr, tr.length * k / 120), b = sampleReload(tr, tr.length * (k + 1) / 120); worst = Math.max(worst, ...fields.map(f => Math.abs(a[f] - b[f]))) }
  ok(worst < 0.12, `${g.id}: continuous (worst step ${worst.toFixed(3)})`)
}
// a Reload Speed rune changes the time: the track follows (length = whatever reload the armed gun has)
ok(reloadTrack({ id: 'repeater', reloadTime: 0.9 }).length === 0.9, 'track length follows a tuned reload time')

// ── the actions read as what they are ──────────────────────────────────────────────────────────────────────────────────────
for (const id of ['repeater', 'spitter', 'backbone']) ok(styleOf(id) === 'mag', `${id}: a mag change`)
ok(styleOf('lance') === 'bolt' && styleOf('roar') === 'shells' && styleOf('twins') === 'break' && styleOf('charred-rifle') === 'cell', 'lance bolt, roar shells, twins break, charred cell')
{ const tr = reloadTrack(row('repeater')), mid = sampleReload(tr, tr.length * 0.4)
  ok(mid.ly < -0.08 && mid.roll > 0.3, 'mag: the left hand drops to the well, the gun cants') }
{ const tr = reloadTrack(row('lance')), back = sampleReload(tr, tr.length * 0.46), up = sampleReload(tr, tr.length * 0.3)
  ok(back.rz > 0.07 && up.ry > 0.03 && Math.abs(back.lx) + Math.abs(back.ly) + Math.abs(back.lz) === 0, 'bolt: the RIGHT hand lifts and draws the bolt back, the left holds') }
{ const tr = reloadTrack(row('twins')), low = sampleReload(tr, tr.length * 0.45)
  ok(low.brk < -0.7 && low.pitch > 0, 'twins: both barrels broken muzzle-down, lifted into view') }
{ const tr = reloadTrack(row('roar')), p = sampleReload(tr, tr.length * 0.3)
  ok(p.pitch < -0.25 && p.dy < -0.05, 'roar: muzzle down to the breech, held low (out of the middle of the screen)') }

// ── the Lance's bolt between shots: a shot leaves the clip empty, the reload (= the bolt) runs its 2.45 s on the bolt track ───
{ const g = holdGun(row('lance')), out: Round[] = []
  stepGun(g, 0.016, true, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, Math.random, out)
  stepGun(g, 0.016, false, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, Math.random, out)
  ok(g.ammo === 0 && g.reloading > 0 && g.gun.clip === 1, `lance: fired, now cycling its bolt (${g.reloading.toFixed(2)} s)`)
  const s = newReloadState(), link = (): ReloadLink => ({ gun: 'lance', left: g.reloading, total: g.gun.reloadTime })
  let peak = 0, t = 0
  while (g.reloading > 0 && t < 5) { stepGun(g, 0.05, false, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, Math.random, out); stepReload(s, 'lance', link(), 0.05); peak = Math.max(peak, poseMag(appliedReload(s, 0))); t += 0.05 }
  ok(Math.abs(t - row('lance').reloadTime) < 0.06, `lance: the bolt took its reload time (${t.toFixed(2)} s)`)
  ok(peak > 0.2, `lance: the bolt moved the gun (peak ${peak.toFixed(2)})`)
  stepReload(s, 'lance', link(), 0.05)
  ok(isRest(appliedReload(s, 0)) || poseMag(appliedReload(s, 0)) < 0.01, 'lance: back at rest, ready for the next shot') }

// ── interrupts ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const midReload = (id: string, f = 0.4) => { const s = newReloadState(), T = row(id).reloadTime; for (let e = 0; e <= T * f; e += 0.02) stepReload(s, id, { gun: id, left: T - e, total: T }, 0.02); return s }
{ // a SWAP mid-reload: the new gun starts from its own hold (its model is a new one), no leftover pose
  const s = midReload('repeater'); ok(poseMag(appliedReload(s, 0)) > 0.1, 'swap: repeater mid-reload')
  stepReload(s, 'lance', { gun: 'repeater', left: 0.8, total: 1.25 }, 0.016)   // the link still names the old gun for a frame
  ok(isRest(appliedReload(s, 0)) && s.gun === 'lance', 'swap: the lance comes up at rest (the repeater\'s reload is not its own)')
  // and swapping back onto a part-done reload (the rack kept it) eases in, never pops
  stepReload(s, 'repeater', { gun: 'repeater', left: 0.5, total: 1.25 }, 0.016)
  ok(s.w > 0 && s.w < 1, `swap back: eases into the resumed reload (w ${s.w.toFixed(2)})`) }
{ // the reload STOPS early (the link drops): the pose eases home from where it was, it does not snap
  const s = midReload('roar'), before = poseMag(appliedReload(s, 0))
  stepReload(s, 'roar', { gun: 'roar', left: 0, total: 2.2 }, 0.016)
  const after1 = poseMag(appliedReload(s, 0))
  ok(after1 > before * 0.7 && after1 < before, `stop: one frame later still mostly there (${before.toFixed(2)} -> ${after1.toFixed(2)})`)
  for (let e = 0; e < RELOAD_BLEND.OUT + 0.02; e += 0.016) stepReload(s, 'roar', null, 0.016)
  ok(isRest(appliedReload(s, 0)), 'stop: home within the blend') }
{ // a SPRINT: the s1 run pose takes the gun, the reload pose fades under it
  const s = midReload('backbone'), full = poseMag(appliedReload(s, 0))
  ok(Math.abs(poseMag(appliedReload(s, 0.5)) - full / 2) < 1e-9, 'sprint: half the run pose = half the reload pose')
  ok(isRest(appliedReload(s, 1)), 'sprint: the full low ready shows no reload pose') }
{ // stowed: nothing drawn, nothing posed
  const s = midReload('spitter'); stepReload(s, '', null, 0.016); ok(isRest(appliedReload(s, 0)) && s.w === 0, 'stow: back to nothing') }

// ── wiring (source) ────────────────────────────────────────────────────────────────────────────────────────────────────────
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const fp = src('./fp-gun.tsx'), cl = src('../ather/combat-layer.tsx'), pg = src('../ather/page.tsx')
ok(/stepReload\(rl\.current, i\.gun\.id, i\.reload, d\)/.test(fp) && /appliedReload\(rl\.current, rp\)/.test(fp), 'fp-gun steps the reload pose under the run pose')
ok(/const aiming = i\.aiming && !i\.reloading/.test(fp), 'aim during a reload: the sights still wait for it (the current rule)')
ok(/sight\.current\.reload = \{ gun: C\.gun\.id, left: Math\.max\(0, C\.keeper\.reloading\), total: C\.gun\.reloadTime \}/.test(cl), 'combat layer tells the gun its ARMED reload (C.gun.reloadTime) and what is left')
ok(/reload: sg\.reload \}/.test(pg), 'the Ather page passes it to the gun')

console.log(`m369s2 reload poses: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
