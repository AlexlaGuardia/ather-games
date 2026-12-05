// ── M407 THE BIRTH PICK: creation offers the demo pool legal for the birth rune; the pick is seated + body-held ──
// Run: npx tsx src/app/shimmer/play3d/birth-pick.test.ts
import { readFileSync } from 'node:fs'
import { RUNES, runesOf, ELEMENTS } from './birth/runes.data'
import { KEEPER_MOVES, LIVE_KEEPER_MOVES, SHELF_STAND_IN, isShelved, type KeeperMove } from './keeper-moves'
import { DEMO_POOL, creationOptions, isCreationPick, loadBirthPick, saveBirthPick, standInTactical, BIRTH_MOVE_KEY } from './birth-pick'
import { isBodyHeld, lettersOf } from './gems'
import { GREG_BRACELET_RETIRED } from './vessels'
import { birthTactical, castMoves } from '../open/shared/casting'
import { newLoadout, gloveWith } from '../open/shared/loadout'
import { stageOf, BRACELET_ERRAND_RETIRED } from '../open/business/errand'
import { newInv } from '../open/shared/inventory'

let ok = 0, bad = 0
const chk = (n: string, c: boolean, x = '') => { c ? ok++ : (bad++, console.error('  FAIL:', n, x)) }
const store: Record<string, string> = {}
;(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v }, removeItem: (k: string) => { delete store[k] },
}
const wipe = () => { for (const k of Object.keys(store)) delete store[k] }
const mv = (id: string) => KEEPER_MOVES.find(m => m.id === id)!
const birthable = ELEMENTS.flatMap(e => runesOf(e.id))

console.log('── A. each birth rune is offered its element lane\'s live tacticals, its own first ──')
for (const r of birthable) {
  const el = new Set(RUNES.filter(x => x.element === r.element).map(x => x.id))
  const want = LIVE_KEEPER_MOVES.filter(m => m.tier === 'tactical' && m.runes.length > 0 && m.runes.every(x => el.has(x))).map(m => m.id).sort()
  const got = creationOptions(r.id, 'tactical')
  chk(`${r.name}: offers exactly its element's live tacticals`, got.map(m => m.id).sort().join() === want.join(), `${got.map(m => m.id)} vs ${want}`)
  chk(`${r.name}: 4-5 tacticals on the lane`, got.length >= 4 && got.length <= 5, String(got.length))
  // M441: Lightning's own word (Forked Bolt) is shelved; Static Burst (Static, a lost-state rune) stands on its list instead
  if (r.id === 'lightning') chk('Lightning: no own word, Static Burst offered (M441)', !got.some(m => m.runes.join() === r.id) && got.some(m => m.id === 'static-burst'), got.map(m => m.id).join())
  else chk(`${r.name}: its own one-rune word first`, got[0]?.runes.join() === r.id, got[0]?.id)
  const st = new Set(RUNES.filter(x => x.state === r.state).map(x => x.id))
  const ults = creationOptions(r.id, 'ultimate')
  chk(`${r.name}: at least one glove word, every one on the STATE lane and not shelved`, ults.length > 0 && ults.every(m => m.tier === 'ultimate' && !isShelved(m.id) && m.runes.every(x => st.has(x))), ults.map(m => m.id).join())
}

console.log('── B. the demo pool is FROZEN: a move added later is a prize, never a creation pick ──')
chk('the pool names 17 tacticals + 18 ultimates', [...DEMO_POOL].filter(id => mv(id)?.tier === 'tactical').length === 17 && [...DEMO_POOL].filter(id => mv(id)?.tier === 'ultimate').length === 18)
chk('every pool id is in the registry', [...DEMO_POOL].every(id => !!mv(id)))
const fake: KeeperMove = { id: 'zz-new-prize', name: 'New Prize', tier: 'tactical', runes: ['lightning'], effect: 'a test move' } as KeeperMove
const reg = [...KEEPER_MOVES, fake]
chk('★ a fake NEW live tactical on the lane is absent from creation', !creationOptions('lightning', 'tactical', DEMO_POOL, reg).some(m => m.id === 'zz-new-prize'))
chk('...and it WOULD show if the pool named it (the filter is the pool, not the lane)', creationOptions('lightning', 'tactical', new Set([...DEMO_POOL, 'zz-new-prize']), reg).some(m => m.id === 'zz-new-prize'))
const fakeU: KeeperMove = { id: 'zz-new-ult', name: 'New Ult', tier: 'ultimate', runes: ['lightning'], effect: 'a test move' } as KeeperMove
chk('★ a fake NEW live ultimate is absent from creation too', !creationOptions('lightning', 'ultimate', DEMO_POOL, [...KEEPER_MOVES, fakeU]).some(m => m.id === 'zz-new-ult'))

console.log('── C. the picked move is seated + body-held on a fresh keeper (another rune of the element) ──')
wipe()
chk('a pick off the lane is refused', !saveBirthPick('lightning', 'ice-dart') && loadBirthPick('lightning') === null)
chk('a pool word of the wrong tier is refused', !saveBirthPick('lightning', 'chain-lightning'))
chk('the pick saves', saveBirthPick('lightning', 'squall') && loadBirthPick('lightning') === 'squall')
chk('stored under the registered key', Object.keys(store).some(k => k.endsWith(BIRTH_MOVE_KEY)))
chk('★ the picked Tempest word is body-held for a Lightning keeper', isBodyHeld(mv('squall'), 'lightning'))
chk('★ ...and needs no letters (no paper)', lettersOf(mv('squall'), 'lightning').length === 0)
chk('the own one-rune tactical is no longer the held one', !isBodyHeld(mv('forked-bolt'), 'lightning'))
chk('an ultimate is untouched by the pick (Chain Lightning still body-held for Lightning)', isBodyHeld(mv('chain-lightning'), 'lightning'))
chk('★ a blank bracelet casts the pick (Q)', birthTactical('lightning') === 'squall' && castMoves(newLoadout(), 'lightning').tactical === 'squall')
const kitted = gloveWith(newLoadout(), mv('stormbank'))
chk('★ the glove word is written on the starter glove (X)', castMoves(kitted, 'lightning').signature === 'stormbank')
chk('a glove already written is never overwritten', gloveWith(kitted, mv('chain-lightning')) === kitted)
chk('a rebirth ignores the old pick', loadBirthPick('tempest') === null && birthTactical('tempest') === 'squall' && isBodyHeld(mv('gale-cutter'), 'breeze'))
chk('isCreationPick agrees with the options', isCreationPick('lightning', 'tactical', 'squall') && !isCreationPick('lightning', 'tactical', 'ice-dart'))

console.log('── D. an old save without a pick is unchanged ──')
wipe()
for (const r of birthable) {
  wipe()   // keeperBook seeds the book per keeper: one keeper per rune (birth-tactical.test's fixture rule)
  const own = KEEPER_MOVES.find(m => m.tier === 'tactical' && m.runes.length === 1 && m.runes[0] === r.id && !isShelved(m.id))
  if (r.id === 'lightning') { chk('Lightning: no live own word to fall back on (M441: Forked Bolt shelved)', !own); continue }
  chk(`${r.name}: no pick = its own one-rune tactical, body-held, cast on Q`, !!own && isBodyHeld(own, r.id) && castMoves(newLoadout(), r.id).tactical === own.id, own?.id)
}
chk('no pick: another element-lane word is NOT body-held', !isBodyHeld(mv('squall'), 'lightning'))
chk('no pick: a new loadout\'s glove is blank', castMoves(newLoadout(), 'lightning').signature === null)

console.log('── D2. M443: an OLD Lightning save (no pick) gets Static Burst on Q, its own word being shelved ──')
wipe()
chk('★ M443: the stand-in table maps Forked Bolt to Static Burst', SHELF_STAND_IN['forked-bolt'] === 'static-burst' && isShelved('forked-bolt') && !isShelved('static-burst'))
chk('★ M443: old Lightning save: Q = Static Burst (was empty)', loadBirthPick('lightning') === null && birthTactical('lightning') === 'static-burst' && castMoves(newLoadout(), 'lightning').tactical === 'static-burst', String(birthTactical('lightning')))
chk('★ M443: ...body-held, needs no letters', isBodyHeld(mv('static-burst'), 'lightning') && lettersOf(mv('static-burst'), 'lightning').length === 0)
chk('M443: a real pick still wins over the stand-in', saveBirthPick('lightning', 'squall') && birthTactical('lightning') === 'squall' && !isBodyHeld(mv('static-burst'), 'lightning'))
wipe()
for (const r of birthable) if (r.id !== 'lightning') chk(`M443: ${r.name} has no stand-in (its own word is live, or none)`, standInTactical(r.id) === null, String(standInTactical(r.id)))
chk('M443: a stand-in that is itself shelved is not handed out', standInTactical('lightning', KEEPER_MOVES.filter(m => m.id !== 'static-burst')) === null)
chk('M443: no stand-in when the own word is live (a fake live Lightning word)', standInTactical('lightning', [...KEEPER_MOVES, { id: 'zz-live', name: 'Z', tier: 'tactical', runes: ['lightning'], effect: '' } as KeeperMove]) === null)

console.log('── E. Greg\'s bracelet errand never fires for a new keeper ──')
chk('both retire flags ship on', BRACELET_ERRAND_RETIRED && GREG_BRACELET_RETIRED)
for (const r of birthable) chk(`${r.name}: a newborn's errand stage is none`, stageOf(r.id, newInv(), newLoadout(), false) === 'none')
const s3d = readFileSync('src/app/shimmer/play3d/Shimmer3D.tsx', 'utf8')
chk('★ the voxel hand-over (greg:pair) is gated on the flag', /const pair = !GREG_BRACELET_RETIRED && word/.test(s3d))
const kitSrc = readFileSync('src/app/shimmer/open/birth-kit.tsx', 'utf8')
chk('the kit saves the pick and writes the glove', /saveBirthPick\(birth, tac\)/.test(kitSrc) && /gloveWith\(l,/.test(kitSrc))
const gate = readFileSync('src/app/shimmer/open/birth-gate.tsx', 'utf8')
chk('★ the birth gate runs the kit after the look', /setCreating\(false\); setKit\(true\)/.test(gate) && /<BirthKit birth=\{b\}/.test(gate))

console.log(`\nbirth-pick: ${ok} passed, ${bad} failed`)
process.exit(bad ? 1 : 0)
