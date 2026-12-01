// BETA M242 s2 (Alex 11-27, cut on the row): THE GRADE LADDER. A planter box's own EXP (one per harvest, planter-box.ts) clears
// stages D -> C -> B -> A -> S; the stage it stands at sets the odds each picked fruit comes out a higher grade. Only an S-stage
// box (an "S-grade fruit planter") can give an S fruit. Grades are the game's ONE grade scale (farming.ts GRADES, D < C < B < A < S).
//
// A GRADED FRUIT is an id like a graded crop: `fruit:<fruit>:<grade>`. A D fruit is the PLAIN fruit id (`moonberry`), so every
// fruit picked in the Wilds or off a young box is the same D fruit it always was (recipes, raw feeding, replanting unchanged).
//
// ★ PURE: randomness is injected (rand: () => number in [0, 1)). The numbers below are ours (Jin's dials; feel: Alex).
import { GRADES, type Grade } from './farming'
import { FRUITS } from './cooking'

/** One rung: the box reaches it at `exp`; `odds` = % each picked fruit comes out D / C / B / A / S (sums to 100). */
export interface Rung { grade: Grade; exp: number; odds: Readonly<Record<Grade, number>> }
const R = (grade: Grade, exp: number, D: number, C: number, B: number, A: number, S: number): Rung => Object.freeze({ grade, exp, odds: Object.freeze({ D, C, B, A, S }) })
/** THE LADDER (one table). EXP = harvests (BOX_EXP_PER_HARVEST 1). A bush bears every half game day (32 real min), so an
 *  S box is ~100 picks: days of tending, not an afternoon. */
export const GRADE_LADDER: readonly Rung[] = Object.freeze([
  R('D', 0, 100, 0, 0, 0, 0),
  R('C', 5, 70, 30, 0, 0, 0),
  R('B', 15, 45, 35, 20, 0, 0),
  R('A', 40, 25, 35, 25, 15, 0),
  R('S', 100, 10, 25, 30, 25, 10),
])
/** The rung a box with `exp` stands on. */
export const rungOf = (exp: number): Rung => { let r = GRADE_LADDER[0]; for (const x of GRADE_LADDER) if (exp >= x.exp) r = x; return r }
/** The box's grade (its stage on the ladder). */
export const boxGrade = (exp: number): Grade => rungOf(exp).grade
/** EXP the next stage needs (null = an S box, the top). */
export const nextGradeAt = (exp: number): number | null => GRADE_LADDER.find(x => x.exp > exp)?.exp ?? null
/** One fruit's grade off a box with `exp`. */
export function rollGrade(exp: number, rand: () => number): Grade {
  const o = rungOf(exp).odds, roll = Math.min(0.999999, Math.max(0, rand())) * 100
  let acc = 0
  for (const g of GRADES) { acc += o[g]; if (roll < acc) return g }
  return 'D'
}
/** The bag id of `fruit` at grade `g` (D = the plain fruit id). */
export const fruitGradeId = (fruit: string, g: Grade): string => (g === 'D' ? fruit : `fruit:${fruit}:${g}`)
/** `fruit:moonberry:A` -> { fruit: 'moonberry', grade: 'A' }; a plain fruit -> grade D; anything else null. */
export function parseFruitGrade(id: string): { fruit: string; grade: Grade } | null {
  if (typeof id !== 'string') return null
  if (FRUITS.includes(id)) return { fruit: id, grade: 'D' }
  const p = id.split(':')
  if (p.length !== 3 || p[0] !== 'fruit' || !FRUITS.includes(p[1]) || !GRADES.includes(p[2] as Grade) || p[2] === 'D') return null
  return { fruit: p[1], grade: p[2] as Grade }
}
/** Every graded (C..S) fruit id, for the item table. */
export const GRADED_FRUIT_IDS: readonly string[] = FRUITS.flatMap(f => GRADES.filter(g => g !== 'D').map(g => fruitGradeId(f, g)))
/** `n` fruit off a box: rolled one by one, gathered into stacks (D first, then up the ladder). */
export function rollFruit(fruit: string, n: number, exp: number, rand: () => number): { id: string; n: number }[] {
  const c: Partial<Record<Grade, number>> = {}
  for (let i = 0; i < n; i++) { const g = rollGrade(exp, rand); c[g] = (c[g] ?? 0) + 1 }
  return GRADES.filter(g => c[g]).map(g => ({ id: fruitGradeId(fruit, g), n: c[g]! }))
}
/** The odds line on the box's card: 'D 70% · C 30%' (zero rungs left out). Plain functional label (@lark). */
export const oddsLine = (exp: number): string => GRADES.filter(g => rungOf(exp).odds[g] > 0).map(g => `${g} ${rungOf(exp).odds[g]}%`).join(' · ')
