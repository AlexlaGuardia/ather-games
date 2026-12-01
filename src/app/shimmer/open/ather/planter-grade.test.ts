// M242 s2: THE GRADE LADDER. Run: npx tsx src/app/shimmer/open/ather/planter-grade.test.ts
import { GRADE_LADDER, rungOf, boxGrade, nextGradeAt, rollGrade, rollFruit, fruitGradeId, parseFruitGrade, GRADED_FRUIT_IDS, oddsLine } from './planter-grade'
import { GRADES, type Grade } from './farming'
import { plantBox, pickBox, grownAt, boxTag, BUSH_BERRIES, BUSH_REGROW_MS, type Boxes } from './planter-box'
import { MOONBERRY, FRUITS } from './cooking'
import { itemDef } from '../shared/inventory'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }

// the table: the game's own grade scale, rising EXP, odds sum to 100, only the top rung can give S, each rung opens its own grade
ok(GRADE_LADDER.map(r => r.grade).join('') === GRADES.join(''), 'ladder = D C B A S (farming GRADES)')
ok(GRADE_LADDER[0].exp === 0 && GRADE_LADDER.every((r, i) => i === 0 || r.exp > GRADE_LADDER[i - 1].exp), 'EXP thresholds rise from 0')
for (const r of GRADE_LADDER) {
  ok(GRADES.reduce((a, g) => a + r.odds[g], 0) === 100, `${r.grade}: odds sum to 100`)
  ok(r.odds[r.grade] > 0 && GRADES.slice(GRADES.indexOf(r.grade) + 1).every(g => r.odds[g] === 0), `${r.grade}: gives its own grade, never above it`)
}
ok(GRADE_LADDER.filter(r => r.odds.S > 0).length === 1 && GRADE_LADDER[4].odds.S > 0, 'only the S box gives S')
const mean = (r: typeof GRADE_LADDER[number]) => GRADES.reduce((a, g, i) => a + r.odds[g] * i, 0)
ok(GRADE_LADDER.every((r, i) => i === 0 || mean(r) > mean(GRADE_LADDER[i - 1])), 'each stage raises the odds (mean grade rises)')

// stage lookup
ok(boxGrade(0) === 'D' && boxGrade(4) === 'D' && boxGrade(5) === 'C' && boxGrade(39) === 'B' && boxGrade(40) === 'A' && boxGrade(100) === 'S' && boxGrade(9999) === 'S', 'boxGrade at the edges')
ok(nextGradeAt(0) === 5 && nextGradeAt(5) === 15 && nextGradeAt(99) === 100 && nextGradeAt(100) === null, 'nextGradeAt')
ok(rungOf(-3).grade === 'D', 'negative EXP = D')

// rolls follow the odds (seeded, many draws)
for (const r of GRADE_LADDER) {
  const rand = seeded(7 + r.exp), c: Record<Grade, number> = { D: 0, C: 0, B: 0, A: 0, S: 0 }, N = 20000
  for (let i = 0; i < N; i++) c[rollGrade(r.exp, rand)]++
  ok(GRADES.every(g => Math.abs(c[g] / N * 100 - r.odds[g]) < 1.5), `${r.grade} box rolls ≈ its odds (${GRADES.map(g => `${g} ${(c[g] / N * 100).toFixed(1)}`).join(' ')})`)
}
ok(rollGrade(0, () => 0.9999999) === 'D' && rollGrade(100, () => 0.99) === 'S' && rollGrade(100, () => 0) === 'D', 'roll edges')

// ids
ok(fruitGradeId(MOONBERRY, 'D') === MOONBERRY && fruitGradeId(MOONBERRY, 'A') === 'fruit:moonberry:A', 'a D fruit is the plain id')
ok(parseFruitGrade('fruit:moonberry:S')?.grade === 'S' && parseFruitGrade(MOONBERRY)?.grade === 'D' && parseFruitGrade('fruit:moonberry:D') === null && parseFruitGrade('fruit:nope:A') === null && parseFruitGrade('crop:goldleaf:A') === null, 'parseFruitGrade')
ok(GRADED_FRUIT_IDS.length === FRUITS.length * 4, `graded fruit ids: ${GRADED_FRUIT_IDS.length}`)
ok(GRADED_FRUIT_IDS.every(id => itemDef(id).name === `${itemDef(parseFruitGrade(id)!.fruit).name} · ${parseFruitGrade(id)!.grade}` && !!itemDef(id).icon), `graded fruit have a name + icon (${itemDef('fruit:sunfruit:A').name})`)
ok(oddsLine(5) === 'D 70% · C 30%' && oddsLine(0) === 'D 100%', `oddsLine: ${oddsLine(5)}`)

// the box: a fresh box gives only D (the plain fruit), an S box gives graded stacks; the roll uses the EXP BEFORE the pick
const t0 = 1_000_000, g = grownAt({ sapling: MOONBERRY, at: t0 })
const fresh = plantBox({}, 'b', MOONBERRY, t0)!
const p0 = pickBox(fresh, 'b', g, () => 0.99)!
ok(p0.gives.length === 1 && p0.gives[0].id === MOONBERRY && p0.gives[0].n === BUSH_BERRIES && p0.give.n === BUSH_BERRIES, `fresh box: plain fruit only ${JSON.stringify(p0.gives)}`)
const sBox: Boxes = { b: { ...fresh.b, exp: 100 } }
const pS = pickBox(sBox, 'b', g, () => 0.99)!
ok(pS.gives.length === 1 && pS.gives[0].id === 'fruit:moonberry:S' && pS.boxes.b.exp === 101, `S box, top roll: S fruit ${JSON.stringify(pS.gives)}`)
const r4 = rollFruit(MOONBERRY, 400, 40, seeded(3))
ok(r4.reduce((a, s) => a + s.n, 0) === 400 && r4.some(s => s.id === 'fruit:moonberry:A') && !r4.some(s => s.id.endsWith(':S')), 'A box: totals kept, gives A, never S')
const edge: Boxes = { b: { ...fresh.b, exp: 4 } }
ok(pickBox(edge, 'b', g, () => 0.99)!.gives[0].id === MOONBERRY, 'the pick that reaches C still rolls on D (EXP before the pick)')
ok(boxTag(sBox.b, 'Moonberry') === 'Moonberry box · Grade S · EXP 100' && boxTag({ sapling: 'goldwood_sapling', at: t0 }, 'Goldwood Sapling') === 'Goldwood Sapling box · EXP 0', 'tag: grade on a bush, not on a sapling')
void BUSH_REGROW_MS

console.log(`${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('FAIL', f)
process.exit(fails.length ? 1 : 0)
