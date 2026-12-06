// M430 fix (Alex 12-06): combo bonus on chains + triggered specials. run: npx tsx src/app/manana/lib/match3.bonus.test.ts
import { W, H, idx, gem, resolve, comboBonus, CHAIN_BONUS, TRIGGER_BONUS, type Cell } from './match3'
import { mulberry32 } from '@/lib/arcade/rng'

let ok = 0, bad = 0
const chk = (n: string, c: boolean, x = '') => { if (c) ok++; else { bad++; console.error('FAIL', n, x) } }

// the formula
chk('first link, nothing triggered = no bonus', comboBonus(0, 0, 0) === 0)
chk('2nd link pays CHAIN_BONUS', comboBonus(1, 0, 0) === CHAIN_BONUS)
chk('links climb: 4th link pays 3x', comboBonus(3, 0, 0) === 3 * CHAIN_BONUS)
chk('each special fired or forged pays TRIGGER_BONUS', comboBonus(0, 2, 1) === 3 * TRIGGER_BONUS)
chk('bonus values are small but real', CHAIN_BONUS > 0 && CHAIN_BONUS <= 50 && TRIGGER_BONUS > 0 && TRIGGER_BONUS <= 50)

// a striped board with no runs anywhere (colour by (x + 2y) % 5 never lines up 3)
const calm = (): Cell[] => Array.from({ length: W * H }, (_, i) => gem(((i % W) + 2 * Math.floor(i / W)) % 5))

{ // a plain 3-match, no specials: the first link pays no bonus
  const b = calm()
  const row = 7
  for (const x of [0, 1, 2]) b[idx(x, row)] = gem(5)
  const r = resolve(b, mulberry32(3))
  chk('plain 3-match: step 0 bonus 0', r.steps[0].bonus === 0, JSON.stringify(r.steps[0].bonus))
  chk('plain 3-match: gained = 30 orbs score', r.steps[0].gained === 30, String(r.steps[0].gained))
}
{ // a 4-run blooms a special: forging it pays TRIGGER_BONUS on top of the orb score
  const b = calm()
  const row = 7
  for (const x of [0, 1, 2, 3]) b[idx(x, row)] = gem(5)
  const r = resolve(b, mulberry32(3))
  const s0 = r.steps[0]
  chk('4-run forges a special', s0.spawned.length === 1, JSON.stringify(s0.spawned))
  chk('forging pays TRIGGER_BONUS', s0.bonus === TRIGGER_BONUS, String(s0.bonus))
  chk('gained includes the bonus (4 orbs x 10 + bonus)', s0.gained === 40 + TRIGGER_BONUS, String(s0.gained))
}

// random boards: every step's bonus is exactly the formula, it is inside gained, and a chained move pays more
let chained = 0, chainedBonus = 0
for (let seed = 1; seed <= 300; seed++) {
  const rng = mulberry32(seed)
  const b: Cell[] = Array.from({ length: W * H }, () => gem(Math.floor(rng() * 6)))
  const r = resolve(b, rng)
  r.steps.forEach((st, k) => {
    if (st.bonus !== comboBonus(k, st.fired.length, st.spawned.length)) chk(`seed ${seed} step ${k} bonus = formula`, false, `${st.bonus}`)
    if (st.gained < st.bonus) chk(`seed ${seed} step ${k} gained >= bonus`, false)
  })
  if (r.steps.length >= 2) { chained++; chainedBonus += r.steps[1].bonus }
}
chk('random boards produce chains to test', chained > 20, String(chained))
chk('every 2nd chain link pays at least CHAIN_BONUS', chainedBonus >= chained * CHAIN_BONUS, `${chainedBonus} / ${chained}`)

console.log(`\nmatch3 combo bonus: ${ok} passed, ${bad} failed`)
if (bad) process.exit(1)
