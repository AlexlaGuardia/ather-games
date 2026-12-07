// DEWDROP — a maze chase, canon (CANON/game/dewbear-maze.md). You are a wild DEWBEAR loose in
// the collar-Moglins' burrow-warren, hoovering DEWDROPS while four collar-Moglins hunt you to
// collar you — Burr (latches on → chaser), Bramble (schemer → ambush), Nettle (vain → flank),
// Hemlock (cold baron → overseer). Touch a WILDBLOOM (power pellet) and every collar snaps: the
// Moglins DEFLATE into harmless teddies and flee (the books' deflate payoff = the predator-flip).
// Bump a deflated one and it scurries to the warren-heart for a fresh collar. Clear the dewdrops to win.
//
// Pure sim (no canvas, no React). The page queues a direction each frame and calls tick(); it reads
// events for sound/FX and the grid + mobs to render. Deterministic (mulberry32) for the Daily.

import { mulberry32, type Rng } from '@/lib/arcade/rng'
import { announceBest } from '@/lib/arcade/best-event'

// ── the maze. '#' wall · '.' mote · 'o' wildbloom · ' ' empty · 'P' player ·
//    'H' shade home · 'T' tunnel (wraps L↔R on its row).
// M467 s2: OUR OWN warren, hand-laid against the "caught on dead ends / missed the turn" complaint
// (Alex 12-06). An outer ring, an inner ring round the warren-heart, two entries from the top, one from
// the bottom, side tunnels on the heart row. Designed so that:
//   · there are NO dead ends: every corridor tile has two ways on, and every corridor sits on a loop;
//   · every turn point (corner or junction) is at least 3 tiles from the next one: junctions read at a
//     glance and there is no 1-tile dogleg to fumble;
//   · corridors are 1 tile wide (no open 2×2 rooms), so a held direction always means one thing.
// dewdrop.test.ts proves all three on this literal (section 11).
const MAZE_ROWS = [
  '###############',
  '#o...........o#',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  '#.##.......##.#',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  'T......H......T',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  '#.##.......##.#',
  '#.#####.#####.#',
  '#.#####.#####.#',
  '#.#####.#####.#',
  '#o.....P.....o#',
  '###############',
]
// M467 s3: LEVELS. Clearing a warren loads the next one, hand-laid under the same rules (and proven by the
// same graph test, dewdrop.test.ts section 14): no dead ends, every corridor on a loop, turn points >= 3
// tiles apart, 1-tile corridors, the heart + spawn + tunnels + four corner wildblooms in the same places.
// Level 2 = the lattice (two full cross corridors: more ways out, more ways for a flank).
const MAZE_ROWS_2 = [
  '###############',
  '#o...........o#',
  '#.##.##.##.##.#',
  '#.##.##.##.##.#',
  '#.............#',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  'T......H......T',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  '#.............#',
  '#.##.##.##.##.#',
  '#.##.##.##.##.#',
  '#o.....P.....o#',
  '###############',
]
// Level 3 = the halls (long straight runs, one spine top and bottom: fewer places to turn off).
const MAZE_ROWS_3 = [
  '###############',
  '#o...........o#',
  '#.#####.#####.#',
  '#.#####.#####.#',
  '#.#####.#####.#',
  '#.............#',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  'T......H......T',
  '#.##.#####.##.#',
  '#.##.#####.##.#',
  '#.............#',
  '#.#####.#####.#',
  '#.#####.#####.#',
  '#.#####.#####.#',
  '#o.....P.....o#',
  '###############',
]
const MW = 15
const MH = 17
function buildMaze(rows: string[]): string[] {
  if (rows.length !== MH || rows.some((r) => r.length !== MW)) throw new Error('dewdrop maze is not 15x17')
  return rows.slice()
}
// every warren in level order; past the last one they loop (level 4 = warren 1 again, at level-4 pressure)
export const MAZES: readonly string[][] = [buildMaze(MAZE_ROWS), buildMaze(MAZE_ROWS_2), buildMaze(MAZE_ROWS_3)]
export const MAZE = MAZES[0] // level 1 (pinned unchanged by the test + the prod check)
export const COLS = MAZE[0].length
export const ROWS = MAZE.length
export const mazeFor = (level: number): string[] => MAZES[(Math.max(1, Math.floor(level)) - 1) % MAZES.length]

export type Dir = 'up' | 'down' | 'left' | 'right'
export const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const REVERSE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }
const DIRS: Dir[] = ['up', 'down', 'left', 'right']

// the four collar-Moglins (canon personalities → ghost archetypes; see dewbear-maze.md)
export type MoglinId = 'burr' | 'bramble' | 'nettle' | 'hemlock'
export type GhostMode = 'scatter' | 'chase' | 'frightened' | 'eaten'
export type GameState = 'ready' | 'playing' | 'dead' | 'won'

// ── tuning ────────────────────────────────────────────────────────────────────────
// tiles/sec — slowed for readability (Alex: "a bit fast"); cells are bigger now too, so
// pixel-speed drops further. Ghosts stay just under the player; eyes rush home.
export const PLAYER_SPEED = 4.0
export const GHOST_SPEED = 3.5
export const FRIGHT_SPEED = 2.4
export const EYES_SPEED = 8 // eaten Moglin scurrying home for a fresh collar
export const FRIGHT_TIME = 6.5 // seconds a wildbloom keeps the Moglins deflated
export const SCATTER_TIME = 6 // wave timings
export const CHASE_TIME = 18
export const START_LIVES = 3
export const RESPAWN_HOLD = 1.6 // seconds the warren holds still after a lost life (a beat to read the board)
export const ALIGN = 1e-3
// M467 s2 cornering assist: a held turn pressed up to this many tiles PAST a junction still takes it
// (the Dewbear snaps back to the junction and turns) instead of missing it by a hair.
export const CORNER_TOL = 0.35
export const LEVEL_HOLD = 1.8 // seconds a fresh warren holds still with its level number up (a beat to read the new maze)

// M467 s3: the pressure per level. Level 1 is EXACTLY the s2 tuning (the test pins it); each level after
// speeds the Moglins up (always under the Dewbear), shortens the wildbloom's window and the calm scatter
// waves, and lengthens the hunts. Every curve caps by level 5; from there the warrens loop at full pressure.
export interface LevelTune { ghost: number; frightSpeed: number; fright: number; scatter: number; chase: number }
export const MAX_GHOST_SPEED = 3.9 // never as fast as the Dewbear (PLAYER_SPEED 4.0): a clean run can always outpace
export function levelTune(level: number): LevelTune {
  const n = Math.max(1, Math.floor(level)) - 1
  return {
    ghost: Math.min(MAX_GHOST_SPEED, GHOST_SPEED + 0.15 * n),
    frightSpeed: Math.min(2.8, FRIGHT_SPEED + 0.1 * n),
    fright: Math.max(3, FRIGHT_TIME - 1 * n),
    scatter: Math.max(3, SCATTER_TIME - 0.75 * n),
    chase: Math.min(26, CHASE_TIME + 2 * n),
  }
}

export interface Ghost {
  x: number // tile-unit position (fractional)
  y: number
  dir: Dir
  mode: GhostMode
  moglin: MoglinId
  home: [number, number] // spawn / warren-heart return tile
  scatter: [number, number] // this shade's scatter corner
}

export interface World {
  grid: string[] // mutable copy ('.'/'o' cleared to ' ' as eaten)
  px: number // player position (tile units)
  py: number
  dir: Dir | null // current heading (null = standing still)
  held: Dir | null // the direction the player is HOLDING (null = nothing held → the Dewbear stops at the next tile)
  ghosts: Ghost[]
  motesLeft: number // '.' + 'o' remaining → 0 = win
  frightT: number // seconds of fright remaining (0 = none)
  combo: number // consecutive shades eaten this bloom (200·2^n)
  waveT: number // time in the current scatter/chase wave
  scatterWave: boolean // true = scatter, false = chase
  lives: number
  holdT: number // seconds of respawn hold left (0 = moving); nothing moves while > 0
  caughtAt: [number, number] | null // where the last life was lost (the hold's life-lost beat draws there)
  score: number
  state: GameState
  spawn: [number, number] // player spawn
  rng: Rng
  level: number // M467 s3: 1-based; clearing the warren loads the next (score + lives carry)
  tune: LevelTune // this level's pressure (levelTune(level))
}

export interface TickEvents {
  mote: boolean // ate an ather-mote
  bloom: boolean // grabbed a wildbloom (flip on)
  eatGhost: number // points scored eating a shade this tick (0 = none)
  death: boolean // a shade caught you (life lost)
  won: boolean // cleared the maze
}
const noEvents = (): TickEvents => ({ mote: false, bloom: false, eatGhost: 0, death: false, won: false })

function cell(grid: string[], x: number, y: number): string {
  if (y < 0 || y >= ROWS || x < 0 || x >= COLS) return '#'
  return grid[y][x]
}
function isWall(grid: string[], x: number, y: number): boolean {
  return cell(grid, x, y) === '#'
}
const ti = (v: number) => Math.round(v)
const centered = (m: { x: number; y: number }) => Math.abs(m.x - ti(m.x)) < ALIGN && Math.abs(m.y - ti(m.y)) < ALIGN

function setCell(w: World, x: number, y: number, ch: string) {
  const row = w.grid[y]
  w.grid[y] = row.slice(0, x) + ch + row.slice(x + 1)
}

function findChar(grid: string[], ch: string): [number, number] {
  for (let y = 0; y < ROWS; y++) {
    const x = grid[y].indexOf(ch)
    if (x >= 0) return [x, y]
  }
  return [1, 1]
}

export function makeWorld(seed: number, level = 1): World {
  const rng = mulberry32(seed >>> 0)
  const grid = mazeFor(level).slice()
  const spawn = findChar(grid, 'P')
  const home = findChar(grid, 'H')
  // clear the markers to walkable floor (P/H aren't motes)
  let motes = 0
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const c = grid[y][x]
      if (c === '.' || c === 'o') motes++
      if (c === 'P' || c === 'H') grid[y] = grid[y].slice(0, x) + ' ' + grid[y].slice(x + 1)
    }
  }
  // four collar-Moglins, spawned along the warren-heart corridor, each with a scatter corner
  const moglins: MoglinId[] = ['burr', 'bramble', 'nettle', 'hemlock']
  const corners: [number, number][] = [[COLS - 2, 0], [0, 0], [COLS - 2, ROWS - 1], [0, ROWS - 1]]
  const offs = [0, -1, 1, -2]
  const ghosts: Ghost[] = moglins.map((moglin, i) => ({
    x: home[0] + offs[i],
    y: home[1],
    dir: i % 2 ? 'left' : 'right',
    mode: 'scatter' as GhostMode,
    moglin,
    home: [home[0], home[1]] as [number, number],
    scatter: corners[i],
  }))
  const w: World = {
    grid, px: spawn[0], py: spawn[1], dir: null, held: null, ghosts,
    motesLeft: motes, frightT: 0, combo: 0, waveT: 0, scatterWave: true,
    lives: START_LIVES, holdT: 0, caughtAt: null, score: 0, state: 'ready', spawn: [spawn[0], spawn[1]], rng,
    level: Math.max(1, Math.floor(level)), tune: levelTune(level),
  }
  return w
}

// M467 s3: the warren is cleared → the next level. A fresh maze + Moglins at the heart, score, lives and
// the run's rng carry; the new warren holds still for LEVEL_HOLD (no life-lost beat: caughtAt is cleared).
export function nextLevel(w: World): World {
  const n = makeWorld(0, w.level + 1)
  w.grid = n.grid; w.ghosts = n.ghosts; w.motesLeft = n.motesLeft
  w.spawn = n.spawn; w.px = n.px; w.py = n.py; w.dir = null; w.held = null
  w.frightT = 0; w.combo = 0; w.waveT = 0; w.scatterWave = true
  w.level = n.level; w.tune = n.tune
  w.caughtAt = null; w.holdT = LEVEL_HOLD; w.state = 'playing'
  return w
}

// M467 s2: FULL movement control, no auto-run. The page calls steer() every frame with the direction
// the player is holding right now (null = nothing held). Held → the Dewbear moves that way (or keeps
// rolling to the next opening for it); released → it finishes the tile it is on and stands still.
export function steer(w: World, dir: Dir | null) {
  w.held = dir
  if (dir && w.state === 'ready') w.state = 'playing' // a direction from the ready state launches the run
}
// hold a direction (alias kept for the tests + older callers)
export function setDir(w: World, dir: Dir) { steer(w, dir) }
// joystick/cursor → nearest cardinal (so the maze shares the other cabinets' input); a centred stick = released
export function setHeading(w: World, dx: number, dy: number) {
  if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) { steer(w, null); return }
  steer(w, Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
}

function wrapTunnel(m: { x: number; y: number }) {
  if (m.x < 0) m.x = COLS - 1
  else if (m.x > COLS - 1) m.x = 0
}

// move a mob along its dir, snapping to centers where decisions happen. decide() runs at
// each tile center and may change m.dir (turn / stop). Returns the tiles it centered on.
function advance(w: World, m: { x: number; y: number; dir: Dir | null }, speed: number, dt: number, decide: () => void) {
  let remaining = speed * dt
  let guard = 0
  while (remaining > 0 && m.dir && guard++ < 64) {
    const [dx, dy] = DELTA[m.dir]
    const along = dx !== 0 ? m.x : m.y
    const sign = dx + dy // ±1 (one axis is 0)
    const nextCenter = sign > 0 ? Math.floor(along + 1e-6) + 1 : Math.ceil(along - 1e-6) - 1
    const dist = Math.abs(nextCenter - along)
    // EPS so an exact step (e.g. 0.0667 tiles/frame) that accumulates to ≈center still snaps;
    // without it FP drift can leave dist a hair above remaining forever → decide()/eat skipped.
    if (remaining >= dist - 1e-6) {
      if (dx !== 0) m.x = nextCenter; else m.y = nextCenter
      remaining -= dist
      wrapTunnel(m)
      decide() // at a center → choose next dir (or stop)
      if (!m.dir) break
    } else {
      if (dx !== 0) m.x += sign * remaining; else m.y += sign * remaining
      remaining = 0
    }
  }
}

// can a mob at tile (x,y) move in dir without hitting a wall?
function open(w: World, x: number, y: number, dir: Dir): boolean {
  const [dx, dy] = DELTA[dir]
  let nx = x + dx, ny = y + dy
  if (nx < 0) nx = COLS - 1; else if (nx > COLS - 1) nx = 0 // tunnel
  return !isWall(w.grid, nx, ny)
}

function tileDist(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) ** 2 + (ay - by) ** 2
}

// the Moglin's chase target tile, by canon personality (see dewbear-maze.md)
function chaseTarget(w: World, g: Ghost): [number, number] {
  const px = ti(w.px), py = ti(w.py)
  const pdir = w.dir ?? 'left'
  const [pdx, pdy] = DELTA[pdir]
  if (g.moglin === 'burr') return [px, py] // latches on, won't let go → straight for you
  if (g.moglin === 'bramble') return [px + pdx * 4, py + pdy * 4] // the schemer → ambush 4 ahead
  if (g.moglin === 'nettle') {
    // vain/tricky flank — vector from Burr through 2-ahead of you, doubled
    const burr = w.ghosts.find((q) => q.moglin === 'burr') ?? g
    const pivx = px + pdx * 2, pivy = py + pdy * 2
    return [pivx + (pivx - ti(burr.x)), pivy + (pivy - ti(burr.y))]
  }
  // hemlock — the cold baron: closes in when far, peels off to oversee when near
  return tileDist(g.x, g.y, px, py) > 64 ? [px, py] : g.scatter
}

function ghostTarget(w: World, g: Ghost): [number, number] {
  if (g.mode === 'eaten') return g.home
  if (g.mode === 'scatter') return g.scatter
  return chaseTarget(w, g)
}

// decide a shade's next dir at a center: greedy toward target, no 180s (unless dead-end);
// frightened = a deterministic random valid turn.
function decideGhost(w: World, g: Ghost) {
  const x = ti(g.x), y = ti(g.y)
  const back = g.dir ? REVERSE[g.dir] : null
  const opts = DIRS.filter((d) => d !== back && open(w, x, y, d))
  const choices = opts.length ? opts : DIRS.filter((d) => open(w, x, y, d)) // dead-end → allow reverse
  if (!choices.length) { return } // boxed (shouldn't happen)
  if (g.mode === 'frightened') {
    g.dir = choices[Math.floor(w.rng() * choices.length)]
    return
  }
  const [tx, ty] = ghostTarget(w, g)
  let best = choices[0], bestD = Infinity
  for (const d of choices) {
    const [dx, dy] = DELTA[d]
    const dd = tileDist(x + dx, y + dy, tx, ty)
    if (dd < bestD) { bestD = dd; best = d }
  }
  g.dir = best
  // eyes reached home → revive
  if (g.mode === 'eaten' && x === g.home[0] && y === g.home[1]) {
    g.mode = w.scatterWave ? 'scatter' : 'chase'
  }
}

// at a tile center: nothing held → stand still; the held way open → go that way; the held way blocked
// here → keep rolling on the current heading so the held turn is taken at the NEXT opening (turn buffer).
function decidePlayer(w: World) {
  const x = ti(w.px), y = ti(w.py), h = w.held
  if (!h) { w.dir = null; return }
  if (open(w, x, y, h)) { w.dir = h; return }
  if (w.dir && open(w, x, y, w.dir)) return
  w.dir = null
}

function speedOf(w: World, g: Ghost): number {
  if (g.mode === 'eaten') return EYES_SPEED
  if (g.mode === 'frightened') return w.tune.frightSpeed
  return w.tune.ghost
}

function resetPositions(w: World) {
  w.px = w.spawn[0]; w.py = w.spawn[1]; w.dir = null; w.held = null
  const offs = [0, -1, 1, -2]
  w.ghosts.forEach((g, i) => {
    g.x = g.home[0] + offs[i]; g.y = g.home[1]
    g.dir = i % 2 ? 'left' : 'right'
    g.mode = w.scatterWave ? 'scatter' : 'chase'
  })
  w.frightT = 0; w.combo = 0
}

function collide(w: World, ev: TickEvents) {
  const px = ti(w.px), py = ti(w.py)
  for (const g of w.ghosts) {
    if (ti(g.x) !== px || ti(g.y) !== py) continue
    if (g.mode === 'frightened') {
      w.combo++
      const pts = 200 * 2 ** (w.combo - 1)
      w.score += pts
      ev.eatGhost = pts
      g.mode = 'eaten'
    } else if (g.mode !== 'eaten') {
      w.lives--
      ev.death = true
      if (w.lives <= 0) { w.state = 'dead'; w.score += 0 }
      else { w.caughtAt = [w.px, w.py]; resetPositions(w); w.holdT = RESPAWN_HOLD }
      return // one death per tick
    }
  }
}

// eat the mote / wildbloom on tile (x,y) if any
function eatTileAt(w: World, x: number, y: number, ev: TickEvents) {
  const c = cell(w.grid, x, y)
  if (c === '.') {
    setCell(w, x, y, ' '); w.motesLeft--; w.score += 10; ev.mote = true
  } else if (c === 'o') {
    setCell(w, x, y, ' '); w.motesLeft--; w.score += 50; ev.bloom = true
    w.frightT = w.tune.fright; w.combo = 0
    for (const g of w.ghosts) if (g.mode === 'scatter' || g.mode === 'chase') {
      g.mode = 'frightened'
      if (g.dir) g.dir = REVERSE[g.dir] // the Moglins recoil (collars snap) — turn and flee
    }
  }
}

// player uses px/py; advance() works on an {x,y,dir} view, kept in sync each center
function movePlayer(w: World, dt: number, ev: TickEvents) {
  const m = { x: w.px, y: w.py, dir: w.dir }
  const h = w.held
  if (centered(m)) { // standing on a center: take the held way / stop before moving
    m.x = ti(m.x); m.y = ti(m.y); w.px = m.x; w.py = m.y; decidePlayer(w); m.dir = w.dir
  } else if (h && m.dir && h !== m.dir) {
    const [dx, dy] = DELTA[m.dir]
    if (h === REVERSE[m.dir]) {
      m.dir = h // reverse at any point
    } else {
      // cornering assist: just past a junction whose held way is open → snap back onto it and turn
      const along = dx !== 0 ? m.x : m.y
      const back = dx + dy > 0 ? Math.floor(along + 1e-6) : Math.ceil(along - 1e-6)
      const bx = dx !== 0 ? back : ti(m.x), by = dy !== 0 ? back : ti(m.y)
      if (Math.abs(along - back) <= CORNER_TOL + 1e-9 && open(w, bx, by, h)) {
        m.x = bx; m.y = by; m.dir = h
      }
    }
    w.dir = m.dir
  }
  advance(w, m, PLAYER_SPEED, dt, () => {
    w.px = m.x; w.py = m.y
    eatTileAt(w, ti(m.x), ti(m.y), ev)
    decidePlayer(w)
    m.dir = w.dir
  })
  w.px = m.x; w.py = m.y; w.dir = m.dir
}

// Advance dt seconds. Returns events for sound/FX. No-op unless playing.
export function tick(w: World, dt: number): TickEvents {
  const ev = noEvents()
  if (w.state !== 'playing') return ev
  if (w.holdT > 0) { w.holdT = Math.max(0, w.holdT - dt); return ev } // respawn beat: the warren holds

  // ── wave timer (scatter ↔ chase); pauses during fright ────────────────────────
  if (w.frightT <= 0) {
    w.waveT += dt
    const limit = w.scatterWave ? w.tune.scatter : w.tune.chase
    if (w.waveT >= limit) {
      w.waveT = 0
      w.scatterWave = !w.scatterWave
      for (const g of w.ghosts) if (g.mode === 'scatter' || g.mode === 'chase') {
        g.mode = w.scatterWave ? 'scatter' : 'chase'
        if (g.dir) g.dir = REVERSE[g.dir] // classic reverse on wave flip
      }
    }
  } else {
    w.frightT -= dt
    if (w.frightT <= 0) {
      w.frightT = 0; w.combo = 0
      for (const g of w.ghosts) if (g.mode === 'frightened') g.mode = w.scatterWave ? 'scatter' : 'chase'
    }
  }

  // ── player → eat → first collision check ──────────────────────────────────────
  movePlayer(w, dt, ev)
  collide(w, ev)
  if (w.state !== 'playing') return ev

  // ── shades ────────────────────────────────────────────────────────────────────
  for (const g of w.ghosts) {
    if (centered(g)) decideGhost(w, g)
    advance(w, g, speedOf(w, g), dt, () => decideGhost(w, g))
  }
  collide(w, ev)

  if (w.motesLeft <= 0 && w.state === 'playing') { w.state = 'won'; ev.won = true }
  return ev
}

// ── best-score persistence (localStorage) ────────────────────────────────────────
const BEST_KEY = 'dewdrop.best'
export function loadBest(): number {
  try {
    const raw = localStorage.getItem(BEST_KEY)
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0
  } catch {
    return 0 // storage unavailable
  }
}
export function saveBest(score: number): number {
  const best = Math.max(loadBest(), Math.max(0, Math.floor(score)))
  try {
    localStorage.setItem(BEST_KEY, String(best))
    announceBest('dewdrop')
  } catch {
    /* storage unavailable */
  }
  return best
}

// the four Moglins' colours (canon render refs) + the dew-blue Dewbear
export const MOGLIN_COLOR: Record<MoglinId, string> = {
  burr: '#f0e6c8', // cream
  bramble: '#c0623a', // russet
  nettle: '#8c93a6', // slate-dun
  hemlock: '#6b5642', // dark coffee
}
export const DEWBEAR_COLOR = '#8fd6e6' // soft dew-blue (the shade "Blue" is named for)
