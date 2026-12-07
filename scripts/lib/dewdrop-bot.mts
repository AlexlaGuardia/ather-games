// M467 s3: a scripted Dewdrop bot, as SOURCE TEXT (tsx compiles with keepNames, so a serialised function would
// call esbuild's __name in the page). Same text runs in node against the sim (dewdrop-bot.test.ts) and in the page
// (scripts/m467-s3-levels-check.mts), where it reads window.__dewdrop.state() and presses REAL keys (KeyboardEvent).
// The bot is a plain greedy forager: Dijkstra from the Dewbear's tile, each tile costed by how close a hunting
// Moglin is (graph distance), toward the cheapest dewdrop; a Moglin close by sends it for a wildbloom; a deflated
// Moglin close by is fair game. It returns the direction to HOLD this frame.
export const DEWDROP_BOT = `(function (s) {
  var W = s.grid[0].length, H = s.grid.length
  var wall = function (x, y) { if (y < 0 || y >= H) return true; x = (x + W) % W; return s.grid[y][x] === '#' }
  var D = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]
  var key = function (x, y) { return y * W + x }
  var bfs = function (sx, sy) {
    var d = new Array(W * H).fill(1e9); var q = [[sx, sy]]; d[key(sx, sy)] = 0
    for (var i = 0; i < q.length; i++) { var c = q[i]
      for (var k = 0; k < 4; k++) { var nx = (c[0] + D[k][1] + W) % W, ny = c[1] + D[k][2]
        if (wall(nx, ny) || d[key(nx, ny)] < 1e9) continue; d[key(nx, ny)] = d[key(c[0], c[1])] + 1; q.push([nx, ny]) } }
    return d
  }
  var px = Math.round(s.px), py = Math.round(s.py); px = (px + W) % W
  var hunters = s.ghosts.filter(function (g) { return g.mode === 'scatter' || g.mode === 'chase' })
  var prey = s.ghosts.filter(function (g) { return g.mode === 'frightened' })
  var gd = hunters.map(function (g) { return bfs((Math.round(g.x) + W) % W, Math.round(g.y)) })
  var near = 1e9; for (var h = 0; h < gd.length; h++) near = Math.min(near, gd[h][key(px, py)])
  // reach-first search: only tiles the Dewbear gets to (with a margin) before any hunting Moglin are walked
  var gmin = function (i) { var m = 1e9; for (var h = 0; h < gd.length; h++) m = Math.min(m, gd[h][i]); return m }
  var n = W * H, md = new Array(n).fill(1e9), first = new Array(n).fill(null), q = [[px, py]]
  md[key(px, py)] = 0
  for (var qi = 0; qi < q.length; qi++) { var c = q[qi], ci = key(c[0], c[1])
    for (var k = 0; k < 4; k++) { var nx = (c[0] + D[k][1] + W) % W, ny = c[1] + D[k][2]
      if (wall(nx, ny)) continue; var ni = key(nx, ny); if (md[ni] < 1e9) continue
      if (md[ci] + 1 + 0.25 >= gmin(ni)) continue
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
  for (var i3 = 0; i3 < n; i3++) if (first[i3]) { var mg = gmin(i3) - md[i3] + md[i3] * 0.1; if (mg > fv) { fv = mg; far = first[i3] } }
  if (far) return far
  for (var k = 0; k < 4; k++) { var nx = (px + D[k][1] + W) % W, ny = py + D[k][2]; if (wall(nx, ny)) continue
    var m = gmin(key(nx, ny)); if (m > fv) { fv = m; far = D[k][0] } }
  return far
})`
