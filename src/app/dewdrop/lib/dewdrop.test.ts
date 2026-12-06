// DEWDROP sim sanity — run with: npx tsx src/app/dewdrop/lib/dewdrop.test.ts
import {
  makeWorld,
  setDir,
  setHeading, // ensure exports resolve
  steer,
  tick,
  loadBest,
  saveBest,
  MAZE,
  COLS,
  ROWS,
  DELTA, // ensure exports resolve
  START_LIVES,
  RESPAWN_HOLD,
  CORNER_TOL,
  type World,
} from './dewdrop'

let pass = 0
let fail = 0
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`  ✓ ${name}`) }
  else { fail++; console.error(`  ✗ ${name}`) }
}
const ti = (v: number) => Math.round(v)
const dailyLikeSeed = 20261206
function run(w: World, frames: number, dt = 1 / 60) { for (let i = 0; i < frames; i++) tick(w, dt) }

// 0. maze sanity: rectangular, and every mote is reachable from the player spawn
{
  ok('maze is rectangular', MAZE.every((r) => r.length === COLS) && ROWS === MAZE.length)
  // flood-fill walkable tiles from spawn; assert no '.'/'o' is stranded
  const w = makeWorld(1)
  const sx = w.spawn[0], sy = w.spawn[1]
  const seen = new Set<string>()
  const stack = [[sx, sy]]
  const wrap = (x: number) => (x < 0 ? COLS - 1 : x > COLS - 1 ? 0 : x)
  while (stack.length) {
    const [x, y] = stack.pop()!
    const k = `${x},${y}`
    if (seen.has(k)) continue
    if (y < 0 || y >= ROWS) continue
    if (MAZE[y][wrap(x)] === '#') continue
    seen.add(k)
    stack.push([wrap(x - 1), y], [wrap(x + 1), y], [x, y - 1], [x, y + 1])
  }
  let stranded = 0
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const c = MAZE[y][x]
    if ((c === '.' || c === 'o') && !seen.has(`${x},${y}`)) stranded++
  }
  ok('every mote is reachable from spawn', stranded === 0)
  ok('seeded with motes to clear', w.motesLeft > 50)
}

// 1. ready → playing on first input
{
  const w = makeWorld(1)
  ok('starts ready', w.state === 'ready')
  ok('tick no-op while ready', tick(w, 0.1).mote === false && w.state === 'ready')
  setDir(w, 'left')
  ok('input launches', w.state === 'playing')
}

// 2. moves down a corridor; a wall stops it
{
  const w = makeWorld(1); w.ghosts = [] // solo the player
  const x0 = w.px
  setDir(w, 'left'); run(w, 40)
  ok('moves left along the corridor', w.px < x0)

  const w2 = makeWorld(1); w2.ghosts = []
  const sy = w2.py
  setDir(w2, 'down'); run(w2, 30) // spawn sits on the bottom corridor: wall directly below
  ok('a wall stops it (no move down)', ti(w2.py) === ti(sy) && w2.py === sy)
}

// 3. a held turn that is blocked here keeps the Dewbear rolling and is taken at the next opening
{
  const w = makeWorld(1); w.ghosts = []
  const sy = w.py
  setDir(w, 'left'); run(w, 8) // ~0.5 tile left of spawn: past the up-spoke by more than CORNER_TOL
  setDir(w, 'up') // up is a wall along the bottom corridor until x=1
  run(w, 120)
  ok('held turn rolls on and turns up at the next opening (x=1)', w.py < sy && w.px === 1)
}

// 4. eating motes scores; clearing the last mote wins
{
  const w = makeWorld(1); w.ghosts = []
  setDir(w, 'left'); run(w, 30)
  ok('eating a mote scores', w.score > 0)

  const w2 = makeWorld(1); w2.ghosts = []
  w2.motesLeft = 1 // pretend only the (8,15) mote remains
  setDir(w2, 'left'); run(w2, 40)
  ok('clearing the last mote wins', w2.state === 'won')
}

// 5. a rune-bloom frightens the void; eating a shade scores + sends its eyes home; a normal shade kills
{
  // drive onto a rune-bloom (top-left 'o' at (2,2)); place player just below it
  const w = makeWorld(1)
  w.px = 1; w.py = 2; w.dir = null; w.held = null; w.state = 'playing' // (1,1) is the bloom, up from here
  setDir(w, 'up'); run(w, 30)
  ok('a rune-bloom triggers fright', w.frightT > 0 && w.ghosts.every((g) => g.mode === 'frightened' || g.mode === 'eaten'))

  // eat a frightened shade: drop one onto the player
  const before = w.score
  const g = w.ghosts[0]; g.mode = 'frightened'; g.x = ti(w.px); g.y = ti(w.py)
  tick(w, 1 / 60)
  ok('eating a frightened shade scores', w.score > before && (g.mode as string) === 'eaten')

  // a normal shade kills (life lost)
  const w2 = makeWorld(2); w2.state = 'playing'; w2.frightT = 0
  const lives0 = w2.lives
  const k = w2.ghosts[1]; k.mode = 'chase'; k.x = ti(w2.px); k.y = ti(w2.py)
  const ev = tick(w2, 1 / 60)
  ok('a hunting shade costs a life', ev.death && w2.lives === lives0 - 1)
}

// 6. a chasing Burr closes distance on a stationary player over time
{
  const w = makeWorld(3); w.state = 'playing'
  const burr = w.ghosts.find((g) => g.moglin === 'burr')!
  burr.mode = 'chase'
  w.frightT = 0; w.scatterWave = false; w.waveT = 0
  // freeze the player by jamming it against a wall; measure Burr's distance
  const d0 = Math.hypot(burr.x - w.px, burr.y - w.py)
  for (let i = 0; i < 60 * 5; i++) { setDir(w, 'down'); if (w.state !== 'playing') break; tick(w, 1 / 60) }
  const wsh = w.ghosts.find((g) => g.moglin === 'burr')!
  const d1 = Math.hypot(wsh.x - w.px, wsh.y - w.py)
  ok('Burr hunts closer (or catches you)', d1 < d0 || w.lives < 3)
}

// 7. heading → cardinal mapping
{
  const w = makeWorld(1)
  setHeading(w, -0.9, 0.1)
  ok('heading maps to a cardinal', w.held === 'left')
  setHeading(w, 0, 0)
  ok('a centred stick releases (held = null)', w.held === null)
  ok('DELTA is wired', DELTA.left[0] === -1)
}

// 8. determinism — same seed, same run
{
  const a = makeWorld(2024), b = makeWorld(2024)
  a.state = b.state = 'playing'
  for (let i = 0; i < 60 * 6; i++) { setDir(a, 'left'); setDir(b, 'left'); tick(a, 1 / 60); tick(b, 1 / 60) }
  ok('same seed → same score', a.score === b.score)
  ok('same seed → same shade positions', a.ghosts[0].x === b.ghosts[0].x && a.ghosts[2].y === b.ghosts[2].y)
}

// 10. M467: a lost life (not the last) holds the warren still for RESPAWN_HOLD, then play resumes
{
  const w = makeWorld(dailyLikeSeed)
  w.state = 'playing'
  let t = 0, died = false
  while (!died && t < 60) { const ev = tick(w, 1 / 60); t += 1 / 60; if (ev.death) died = true }
  ok('a standing Dewbear loses a life', died && w.lives === START_LIVES - 1)
  ok('the hold starts at RESPAWN_HOLD', Math.abs(w.holdT - RESPAWN_HOLD) < 1e-9)
  ok('a fresh warren has no caught spot; the hold remembers where the life was lost (M478 beat)', makeWorld(dailyLikeSeed).caughtAt === null && !!w.caughtAt && Number.isFinite(w.caughtAt[0]) && Number.isFinite(w.caughtAt[1]))
  const g0 = w.ghosts.map((g) => `${g.x},${g.y}`).join('|')
  setDir(w, 'left')
  run(w, Math.floor(RESPAWN_HOLD * 60) - 2)
  ok('nothing moves during the hold', w.ghosts.map((g) => `${g.x},${g.y}`).join('|') === g0 && w.px === w.spawn[0])
  run(w, 30)
  ok('after the hold the warren moves again (queued turn kept)', w.holdT === 0 && w.px < w.spawn[0])
  // the last life ends the run with no hold
  const z = makeWorld(dailyLikeSeed); z.state = 'playing'; z.lives = 1
  for (let i = 0; i < 3600 && z.state === 'playing'; i++) tick(z, 1 / 60)
  ok('the last lost life ends the run (no hold)', (z.state as string) === 'dead' && z.holdT === 0)
}

// 11. M467 s2: OUR maze has no dead ends, every corridor loops, turn points are >= 3 tiles apart, no 2x2 rooms
{
  const wrapX = (x: number) => (x < 0 ? COLS - 1 : x > COLS - 1 ? 0 : x)
  const walk = (x: number, y: number) => y >= 0 && y < ROWS && MAZE[y][wrapX(x)] !== '#'
  const nbrs = (x: number, y: number): [number, number][] =>
    ([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as [number, number][]).filter(([a, b]) => walk(a, b)).map(([a, b]) => [wrapX(a), b])
  const cells: [number, number][] = []
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (walk(x, y)) cells.push([x, y])
  const deadEnds = cells.filter(([x, y]) => nbrs(x, y).length < 2)
  ok(`zero dead ends (every walkable tile has >= 2 ways on; found ${deadEnds.length})`, deadEnds.length === 0)
  // every corridor loops: removing any one edge leaves the warren connected (no bridges)
  const key = (x: number, y: number) => `${x},${y}`
  const edges: [string, string][] = []
  for (const [x, y] of cells) for (const [a, b] of nbrs(x, y)) if (key(x, y) < key(a, b)) edges.push([key(x, y), key(a, b)])
  const connectedWithout = (cut: [string, string]) => {
    const adj = new Map<string, string[]>()
    for (const e of edges) {
      if (e === cut) continue
      adj.set(e[0], [...(adj.get(e[0]) ?? []), e[1]]); adj.set(e[1], [...(adj.get(e[1]) ?? []), e[0]])
    }
    const seen = new Set<string>([cut[0]]); const st = [cut[0]]
    while (st.length) for (const n of adj.get(st.pop()!) ?? []) if (!seen.has(n)) { seen.add(n); st.push(n) }
    return seen.size === cells.length
  }
  const bridges = edges.filter((e) => !connectedWithout(e))
  ok(`every corridor sits on a loop (no bridge edges; found ${bridges.length})`, bridges.length === 0)
  // turn points = corners (2 ways, not straight) + junctions (3+ ways); walking any corridor, the next one is >= 3 tiles on
  const isTurn = (x: number, y: number) => {
    const n = nbrs(x, y)
    if (n.length !== 2) return true
    const [[ax, ay], [bx, by]] = n
    return !(ay === by || ax === bx) // not a straight run
  }
  let minGap = Infinity
  for (const [x, y] of cells) {
    if (!isTurn(x, y)) continue
    for (const [nx, ny] of nbrs(x, y)) {
      let px = x, py = y, cx = nx, cy = ny, steps = 1
      while (!isTurn(cx, cy) && steps < 99) {
        const nxt = nbrs(cx, cy).find(([a, b]) => !(a === px && b === py))!
        px = cx; py = cy; cx = nxt[0]; cy = nxt[1]; steps++
      }
      minGap = Math.min(minGap, steps)
    }
  }
  ok(`turn points are >= 3 tiles apart: no 1-tile doglegs (min ${minGap})`, minGap >= 3)
  let rooms = 0
  for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLS - 1; x++) if (walk(x, y) && walk(x + 1, y) && walk(x, y + 1) && walk(x + 1, y + 1)) rooms++
  ok(`corridors are 1 tile wide (no open 2x2; found ${rooms})`, rooms === 0)
  ok('four wildblooms, one spawn, one warren-heart, a tunnel pair', MAZE.join('').split('o').length - 1 === 4 && MAZE.join('').split('P').length - 1 === 1 && MAZE.join('').split('H').length - 1 === 1 && MAZE.join('').split('T').length - 1 === 2)
}

// 12. M467 s2: full control. Held = moves; released = finishes the tile and stands; a tap = one tile
{
  const w = makeWorld(1); w.ghosts = []
  setDir(w, 'left'); run(w, 20)
  steer(w, null); run(w, 30)
  const x1 = w.px
  ok('released: stands on a tile center', x1 === Math.round(x1) && w.dir === null)
  run(w, 180)
  ok('released: no auto-run (still after 3 s)', w.px === x1 && w.py === w.spawn[1])
  const t = makeWorld(1); t.ghosts = []
  setDir(t, 'left'); run(t, 1); steer(t, null); run(t, 60)
  ok('a one-frame tap moves exactly one tile', t.px === t.spawn[0] - 1 && t.dir === null)
  const r = makeWorld(1); r.ghosts = []
  setDir(r, 'left'); run(r, 10); const xr = r.px
  setDir(r, 'right'); run(r, 3)
  ok('reverse is taken mid-tile', r.px > xr && r.dir === 'right')
}

// 13. M467 s2: cornering assist. A held turn pressed just PAST a junction (<= CORNER_TOL) still turns there
{
  const at = (past: number) => {
    const w = makeWorld(1); w.ghosts = []; w.state = 'playing'
    w.px = 4 + past; w.py = 1; w.dir = 'right'; w.held = 'right' // top corridor, (4,1) has a way down
    setDir(w, 'down'); run(w, 6)
    return w
  }
  const a = at(0.25)
  ok(`a turn held 0.25 tile past the junction still turns (x ${a.px}, y ${a.py.toFixed(2)})`, a.px === 4 && a.py > 1 && a.dir === 'down')
  const b = at(CORNER_TOL)
  ok(`... and at exactly CORNER_TOL (${CORNER_TOL})`, b.px === 4 && b.py > 1)
  const c = at(CORNER_TOL + 0.1)
  ok('past CORNER_TOL it rolls on (no snap back across a whole tile)', c.px > 4 && c.py === 1)
  ok('CORNER_TOL is a real assist (>= 0.25 tile) but under half a tile', CORNER_TOL >= 0.25 && CORNER_TOL < 0.5)
  // early: held before the junction → turns AT it
  const e = makeWorld(1); e.ghosts = []; e.state = 'playing'
  e.px = 3.6; e.py = 1; e.dir = 'right'; setDir(e, 'down'); run(e, 12)
  ok('a turn held before the junction is taken at it', e.px === 4 && e.py > 1)
}

// 9. best-score helpers survive a no-storage env (headless / SSR)
{
  let threw = false, bb = -1
  try { bb = saveBest(150); loadBest() } catch { threw = true }
  ok('best-score helpers survive no-storage', !threw && bb >= 0)
}

console.log(`\nDEWDROP sim: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
