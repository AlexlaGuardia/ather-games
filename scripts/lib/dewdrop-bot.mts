// M467 s3: a scripted Dewdrop bot, as SOURCE TEXT (tsx compiles with keepNames, so a serialised function would
// call esbuild's __name in the page). Same text runs in node against the sim (scripts/m467-bot-sim.mts) and in the page
// (scripts/m467-s3-levels-check.mts), where it reads window.__dewdrop.state() and presses REAL keys (KeyboardEvent).
// The bot is a greedy forager: a reach-first search from the Dewbear's tile walks only the tiles it gets to (in TIME,
// Dewbear vs Moglin speed) before any hunting Moglin can, toward the cheapest dewdrop; a Moglin close by sends it for a
// wildbloom; a deflated Moglin close by is fair game. It returns the direction to HOLD this frame.
// M467 bot (12-07): the s3 bot cleared L1 on ~1 run in 2 (node sim, 60 seeds) and died with 2-9 dewdrops left, caught
// again and again by chasing Moglins it read as able to turn back on themselves. Now it keeps a memory across frames
// (`mem`, the caller passes the same object every frame): each Moglin's heading (from its last two positions), so a
// Moglin's reach starts from the tile it is heading for and cannot go straight back (decideGhost never reverses outside
// a wave flip / dead end); a deflated Moglin whose wildbloom is about to run out counts as a hunter again.
export const DEWDROP_BOT = `(function (s, mem) {
  mem = mem || {}
  var W = s.grid[0].length, H = s.grid.length
  var wall = function (x, y) { if (y < 0 || y >= H) return true; x = (x + W) % W; return s.grid[y][x] === '#' }
  var D = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]
  var key = function (x, y) { return y * W + x }
  var vG = (s.tune && s.tune.ghost) || 3.5, vP = 4.0, MARGIN = 0.3 // s: the Dewbear must be there this much before any hunter
  // a Moglin's reach (tiles, BFS): from the tile it is heading for, never straight back on its first step
  var bfs = function (g, i) {
    var d = new Array(W * H).fill(1e9)
    var gx = (Math.round(g.x) + W) % W, gy = Math.round(g.y), back = -1, off = 0
    var pv = i >= 0 && mem.prev && mem.prev[i]
    if (pv) { var dx = g.x - pv.x, dy = g.y - pv.y
      if (Math.abs(dx) > 1.5) dx = -dx // through the side tunnel
      if (Math.abs(dx) + Math.abs(dy) > 1e-4 && Math.abs(dx) + Math.abs(dy) < 1.5) {
        var hx = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0, hy = hx ? 0 : Math.sign(dy)
        var tx = hx ? (hx > 0 ? Math.ceil(g.x - 1e-3) : Math.floor(g.x + 1e-3)) : Math.round(g.x)
        var ty = hy ? (hy > 0 ? Math.ceil(g.y - 1e-3) : Math.floor(g.y + 1e-3)) : Math.round(g.y)
        off = Math.abs(tx - g.x) + Math.abs(ty - g.y); gx = (tx + W) % W; gy = ty
        if (!wall(gx, gy)) { for (var k = 0; k < 4; k++) if (D[k][1] === -hx && D[k][2] === -hy) back = k } else { gx = (Math.round(g.x) + W) % W; gy = Math.round(g.y); off = 0 }
      } }
    var q = [[gx, gy]]; d[key(gx, gy)] = off
    for (var qi = 0; qi < q.length; qi++) { var c = q[qi]
      for (var k2 = 0; k2 < 4; k2++) { if (qi === 0 && k2 === back) continue
        var nx = (c[0] + D[k2][1] + W) % W, ny = c[1] + D[k2][2]
        if (wall(nx, ny) || d[key(nx, ny)] < 1e9) continue; d[key(nx, ny)] = d[key(c[0], c[1])] + 1; q.push([nx, ny]) } }
    return d
  }
  var px = Math.round(s.px), py = Math.round(s.py); px = (px + W) % W
  var soon = s.frightT < 1.5 // a wildbloom about to run out: its Moglins are hunters again
  var hunt = function (g) { return g.mode === 'scatter' || g.mode === 'chase' || (g.mode === 'frightened' && soon) }
  // the warren heart: where the first Moglin stands at a (re)start hold; eaten Moglins revive there as hunters
  if (!mem.home || s.holdT > 0 || mem.level !== s.level) { mem.home = { x: Math.round(s.ghosts[0].x), y: Math.round(s.ghosts[0].y) }; mem.level = s.level; mem.prev = null }
  var gd = [], prey = []
  for (var gi = 0; gi < s.ghosts.length; gi++) { var g0 = s.ghosts[gi]
    if (hunt(g0)) gd.push(bfs(g0, gi)); else if (g0.mode === 'frightened') prey.push(g0)
    else if (g0.mode === 'eaten') gd.push(bfs(mem.home, -1)) }
  mem.prev = s.ghosts.map(function (g) { return { x: g.x, y: g.y } })
  var gmin = function (i) { var m = 1e9; for (var h = 0; h < gd.length; h++) m = Math.min(m, gd[h][i]); return m }
  var near = gmin(key(px, py))
  // reach-first search, in time: a tile is walked only if the Dewbear is there a margin before any hunting Moglin
  var n = W * H, md = new Array(n).fill(1e9), first = new Array(n).fill(null), q = [[px, py]]
  md[key(px, py)] = 0
  for (var qi = 0; qi < q.length; qi++) { var c = q[qi], ci = key(c[0], c[1])
    for (var k = 0; k < 4; k++) { var nx = (c[0] + D[k][1] + W) % W, ny = c[1] + D[k][2]
      if (wall(nx, ny)) continue; var ni = key(nx, ny); if (md[ni] < 1e9) continue
      if ((md[ci] + 1) / vP + MARGIN >= gmin(ni) / vG) continue
      if (s.grid[ny][nx] === 'o' && near >= 7 && s.frightT < 1) { md[ni] = md[ci] + 1; first[ni] = ci === key(px, py) ? D[k][0] : first[ci]; continue } // save the wildblooms: a target, not a road
      md[ni] = md[ci] + 1; first[ni] = ci === key(px, py) ? D[k][0] : first[ci]; q.push([nx, ny]) } }
  var best = null, bestV = 1e12
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var cc = s.grid[y][x], i2 = key(x, y)
    if (!first[i2]) continue
    var v = 1e12, d0 = md[i2]
    if (cc === '.') v = d0
    else if (cc === 'o') v = near < 7 ? d0 - 50 : d0 + 25 // a hunter close by: the wildbloom is the way out; else save it
    for (var j = 0; j < prey.length; j++) if ((Math.round(prey[j].x) + W) % W === x && Math.round(prey[j].y) === y && d0 < (s.frightT - 1.5) * 3) v = Math.min(v, d0 - 20)
    if (v < bestV) { bestV = v; best = first[i2] } }
  if (best) return best
  // nothing safe worth going for: head for the reachable tile with the most room to spare
  var far = null, fv = -1e9
  for (var i3 = 0; i3 < n; i3++) if (first[i3]) { var mg = gmin(i3) / vG - md[i3] / vP + md[i3] * 0.025; if (mg > fv) { fv = mg; far = first[i3] } }
  if (far) return far
  for (var k3 = 0; k3 < 4; k3++) { var nx3 = (px + D[k3][1] + W) % W, ny3 = py + D[k3][2]; if (wall(nx3, ny3)) continue
    var m3 = gmin(key(nx3, ny3)); if (m3 > fv) { fv = m3; far = D[k3][0] } }
  return far
})`
