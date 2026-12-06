// REKINDLE puzzle (M464 counter-clockwise turns) — run with: npx tsx src/app/rekindle/lib/puzzle.test.ts
import { TEMPLATES, scramble, turn, restoreTaps, restoreTapsDir, chargeFor, CHARGE_SLACK, solved, cloneLevel, N, E, S, W, type Cell } from './puzzle'
import { genTemplate } from './generate'
import { clearRate, botTaps } from './sim'

let pass = 0, fail = 0
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}`) }
}
function wire(base: number, rot: number): Cell {
  return { base, rot, role: 'wire', fixed: false }
}

// turn(): +1 clockwise, -1 counter-clockwise, they undo each other
{
  const c = wire(N | E, 0)
  turn(c, 1); ok('cw turn: rot 0 -> 1', c.rot === 1)
  turn(c, -1); ok('ccw turn undoes a cw turn', c.rot === 0)
  turn(c, -1); ok('ccw from 0 wraps to 3', c.rot === 3)
}

// restore cost: either direction, cheapest wins
{
  ok('elbow 3 cw off costs 1 (one ccw)', restoreTaps(wire(N | E, 1)) === 1 && restoreTapsDir(wire(N | E, 1), 1) === 3)
  ok('elbow 2 off costs 2 either way', restoreTaps(wire(N | E, 2)) === 2)
  ok('elbow 1 cw short costs 1', restoreTaps(wire(N | E, 3)) === 1 && restoreTapsDir(wire(N | E, 3), 1) === 1)
  ok('straight is period 2: one turn either way', restoreTaps(wire(N | S, 1)) === 1 && restoreTaps(wire(N | S, 3)) === 1)
  ok('cross never needs a turn', restoreTaps(wire(N | E | S | W, 2)) === 0)
}

// par = sum of cheapest restores; playing exactly that solves every board
{
  let allSolve = true, parOk = true
  const boards = [
    ...TEMPLATES.map((t, i) => scramble(t, [21, 297, 21, 108, 21][i])),
    ...Array.from({ length: 60 }, (_, i) => { const s = ((i + 1) * 2654435761) >>> 0; return scramble(genTemplate(5, 5, s), s) }),
  ]
  for (const lv of boards) {
    const b = cloneLevel(lv)
    let taps = 0
    for (const cell of b.grid.flat()) {
      if (cell.fixed) continue
      const dir = restoreTapsDir(cell, -1) < restoreTapsDir(cell, 1) ? -1 : 1
      const k = restoreTaps(cell)
      for (let i = 0; i < k; i++) { turn(cell, dir); taps++ }
    }
    if (!solved(b)) allSolve = false
    if (taps !== lv.par) parOk = false
    if (lv.charge !== chargeFor(lv.par)) parOk = false
  }
  ok(`par-tap answer solves all ${boards.length} boards`, allSolve)
  ok('par = the either-way restore count; charge = chargeFor(par)', parOk)
}

// the node table (par before -> after is in the M464 row note)
{
  const pars = TEMPLATES.map((t, i) => scramble(t, [21, 297, 21, 108, 21][i]).par)
  ok(`node pars with ccw = 4,8,6,8,8 (got ${pars})`, pars.join() === '4,8,6,8,8')
  const charges = TEMPLATES.map((t, i) => scramble(t, [21, 297, 21, 108, 21][i]).charge)
  ok(`node charges = 7,11,9,11,11 (got ${charges})`, charges.join() === '7,11,9,11,11')
}

// charge slack: a slipping ccw player at the new charge clears about as often as a
// clockwise-only player did at the old (0.45) charge; ccw at the old charge is too easy
{
  ok('CHARGE_SLACK = 0.25', CHARGE_SLACK === 0.25)
  const cwPar = (lv: ReturnType<typeof scramble>) => lv.grid.flat().filter((c) => !c.fixed).reduce((a, c) => a + restoreTapsDir(c, 1), 0)
  const oldCharge = (p: number) => p + Math.max(3, Math.ceil(p * 0.45))
  const boards = Array.from({ length: 40 }, (_, i) => { const s = ((i + 1) * 2654435761) >>> 0; return scramble(genTemplate(5, 5, s), s) })
  const avg = (f: (lv: (typeof boards)[0]) => number) => boards.reduce((a, lv) => a + f(lv), 0) / boards.length
  const slip = 0.2
  const before = avg((lv) => clearRate(lv, { ccw: false, slip, charge: oldCharge(cwPar(lv)) }, 40))
  const after = avg((lv) => clearRate(lv, { ccw: true, slip, charge: lv.charge }, 40))
  const soft = avg((lv) => clearRate(lv, { ccw: true, slip, charge: oldCharge(cwPar(lv)) }, 40))
  ok(`slip 20%: ccw@new clear ${(after * 100).toFixed(0)}% within 10 pts of cw@old ${(before * 100).toFixed(0)}%`, Math.abs(after - before) <= 0.1)
  ok(`slip 20%: ccw@old charge would be too easy (${(soft * 100).toFixed(0)}% > cw@old + 25 pts)`, soft > before + 0.25)
  ok('a perfect bot spends exactly par', boards.every((lv) => botTaps(lv, true, 0, 1) === lv.par))
}

console.log(`\n${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
