"""BETA M384 (look only): ABANDONED CARNIVAL SITES, three ruin kinds as procedural blockouts (owned art, Blender workbench).
Reuses concept.py's helpers (box, cyl, sph, seg, cam) by running its top half, the way concept_b.py does.
Every site is the SAME kit as the Lingston carnival (troupe wood + cord, canvas, mana cells) left to the Wilds:
  canvas faded to rag, cords slack or snapped, the mana cells DEAD (grey, unlit), grass grown through the floor.
  1 THE WHEEL GROUND   a ride-1 wheel toppled onto its side, seats spilled, a ring of tent stakes with canvas rags
  2 THE SPINNER GROUND a ride-2 spinner leaning off its post, bowls overturned, a Hollow nest in the hub's shade
  3 THE BIG TOP GROUND a big top's ribs still standing, the centre pole snapped, canvas slumped; a relic case at the ring
  tools/coord.sh memgate 1200 900 'blender m384abandoned' && /opt/blender/blender -b -P tools/art/m384/abandoned_concept.py -- <out_dir>
Writes <out_dir>/{w,s,t}-game.png (the keeper walking up, game camera) + w-top.png (one site top-down, scale)."""
import os, sys, math, random
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'concept.py')).read()
exec(src[:src.index('def scene')]); exec(src[src.index('def cam'):src.index('NAMES =')])
R = random.Random(384)
FADE1, FADE2, WOOD, DEAD, GRASS, GRASS2, NEST, NEST2, RAG = '#a98476', '#d2c9b2', '#6f6458', '#7f8a8e', '#a9c878', '#7fa85a', '#3b2f45', '#6b4f86', '#b9ae96'
def ground(g, x0, r=46):
    box(g, GRASS, (220, 220, .2), (x0, 0, -.1)); cyl(g, '#ddd0a8', r * .5, .05, (x0, 0, .02), v=40)   # the old trodden floor, gone dusty
    for k in range(45):   # grass + weeds grown back through it
        a, d = R.random() * math.tau, R.random() * r * .7
        cyl(g, GRASS2 if k % 3 else GRASS, .25 + R.random() * .35, .4 + R.random() * .9, (x0 + d * math.cos(a), d * math.sin(a), .3), v=5, r2=0)
def stakes(g, x0, cx, cy, Rr=13, n=14, rags=5):   # a tent ring: the stakes stayed, the canvas went to rag
    for k in range(n):
        if R.random() < .2: continue
        a = k / n * math.tau; px, py = x0 + cx + Rr * math.cos(a), cy + Rr * math.sin(a); h = .6 + R.random() * 1.6
        cyl(g, WOOD, .12, h, (px, py, h / 2), v=6, rot=(R.uniform(-.25, .25), R.uniform(-.25, .25), 0))
    for k in range(rags):
        a = R.random() * math.tau; px, py = x0 + cx + Rr * .8 * math.cos(a), cy + Rr * .8 * math.sin(a)
        box(g, FADE1 if k % 2 else RAG, (2.4 + R.random() * 2, 1.6 + R.random(), .06), (px, py, .1), R.random() * math.pi, R.uniform(-.2, .2))
def deadcell(g, x, y, z, r=.6): sph(g, DEAD, r, (x, y, z)); cyl(g, WOOD, r * .7, r * .5, (x, y, z - r * .8), v=8)
def wheel_down(g, x0, x, y, Rw=11):   # ride 1 toppled: the ring lies on the grass, one A-frame leg still up, seats spilled
    cx, cy = x0 + x, y
    for k in range(10):
        a = k / 10 * math.tau; b = (k + 1) / 10 * math.tau
        if k == 3: continue   # a broken spoke-bay: the rim snapped here
        seg(g, WOOD, (cx + Rw * math.cos(a), cy + Rw * math.sin(a), .5 + .9 * math.sin(a) ** 2), (cx + Rw * math.cos(b), cy + Rw * math.sin(b), .5 + .9 * math.sin(b) ** 2), .22)
        seg(g, '#8a7e6e', (cx, cy, 1.4), (cx + Rw * math.cos(a), cy + Rw * math.sin(a), .6), .08)
    cyl(g, WOOD, 1, 1.6, (cx, cy, 1.4), v=12); deadcell(g, cx, cy, 2.6)
    seg(g, WOOD, (cx - 3, cy - 13, 0), (cx - .8, cy - 11.5, 9), .2); seg(g, WOOD, (cx + 1, cy - 13.5, 0), (cx - .8, cy - 11.5, 9), .2)   # the leg left standing
    seg(g, WOOD, (cx + 5, cy - 14, .15), (cx + 12, cy - 9, .15), .2)   # the other leg, fallen
    for k in range(6):
        a = R.random() * math.tau; d = Rw + 2 + R.random() * 5
        box(g, FADE1 if k % 2 else FADE2, (1.6, 1.4, 1.1), (cx + d * math.cos(a), cy + d * math.sin(a), .5), R.random() * math.pi, R.uniform(-.6, .6))
def spinner_lean(g, x0, x, y):   # ride 2 stopped and leaning: post tilted, canopy slid, bowls overturned
    cx, cy = x0 + x, y
    cyl(g, '#8a7e6e', 6, .4, (cx, cy, .2), v=24)
    cyl(g, WOOD, .3, 5, (cx + .8, cy, 2.4), rot=(0, .32, 0)); deadcell(g, cx + 1.7, cy, 5.2, .7)
    cyl(g, FADE1, 6.4, .9, (cx + 2.6, cy, 4.4), v=12, r2=.3, rot=(0, .45, 0))
    for k in range(6):
        a = k / 6 * math.tau; px, py = cx + 4.5 * math.cos(a), cy + 4.5 * math.sin(a)
        if k in (1, 4): cyl(g, FADE2 if k % 2 else FADE1, 1.1, .9, (px + 2 * math.cos(a), py + 2 * math.sin(a), .5), v=12, r2=.7, rot=(math.pi * .9, 0, a))
        else: cyl(g, FADE2 if k % 2 else FADE1, 1.1, .9, (px, py, .9), v=12, r2=.7)
def nest(g, x0, x, y):   # a Hollow nest: dark mounds + a few violet buds in the ruin's shade
    for k in range(9):
        a, d = R.random() * math.tau, R.random() * 3.5
        sph(g, NEST, .6 + R.random() * .9, (x0 + x + d * math.cos(a), y + d * math.sin(a), .2))
    for k in range(5):
        a, d = R.random() * math.tau, R.random() * 3
        sph(g, NEST2, .25, (x0 + x + d * math.cos(a), y + d * math.sin(a), 1.1))
def bigtop_ribs(g, x0, x, y, Rt=16):   # the big top's ribs still up, the centre pole snapped, the canvas slumped
    cx, cy = x0 + x, y; n = 16
    for k in range(n):
        a = k / n * math.tau; px, py = cx + Rt * math.cos(a), cy + Rt * math.sin(a)
        if k in (5, 6, 11): seg(g, WOOD, (px, py, .2), (px + 4 * math.cos(a + 1.2), py + 4 * math.sin(a + 1.2), .3), .18); continue
        cyl(g, WOOD, .18, 5, (px, py, 2.5), v=6); seg(g, '#5a5048', (px, py, 5), (cx, cy, 7.5), .05) if k % 2 == 0 else None
    cyl(g, WOOD, .3, 7.5, (cx, cy, 3.75)); seg(g, WOOD, (cx, cy, 7.5), (cx + 6, cy + 5, .3), .28)   # snapped: the top half on the ground
    sph(g, '#c9c3b6', 1.0, (cx + 6.4, cy + 5.4, .9))   # the puff finial, fallen, grey
    cyl(g, FADE1, Rt * .82, 2.2, (cx, cy, 1.1), v=n, r2=Rt * .25)   # the canvas, slumped into a low cone
    for k in range(6):
        a = (k + .3) / 6 * math.tau; box(g, FADE2 if k % 2 else RAG, (5, .08, 3.6), (cx + Rt * math.cos(a), cy + Rt * math.sin(a), 2.6), a + math.pi / 2, .1)
def clock(g, x0, x, y):   # a stopped clock on a post (motif only; asked of Magii)
    cyl(g, WOOD, .2, 3.4, (x0 + x, y, 1.7), v=6); cyl(g, '#e4dcc8', .9, .2, (x0 + x, y - .2, 3.8), v=20, rot=(math.pi / 2, 0, 0))
    seg(g, INK, (x0 + x, y - .35, 3.8), (x0 + x + .5, y - .35, 4.2), .05); seg(g, INK, (x0 + x, y - .35, 3.8), (x0 + x - .1, y - .35, 3.2), .05)
def relic(g, x0, x, y):   # the site's relic case: a troupe chest on a plinth, one faint glint (the one thing still lit)
    box(g, STONE, (2, 1.4, .8), (x0 + x, y, .4)); box(g, '#8a5a3a', (1.6, 1, 1), (x0 + x, y, 1.3)); box(g, GOLD, (1.7, .12, .2), (x0 + x, y - .5, 1.5))
    sph(g, LAMP, .22, (x0 + x, y - .55, 1.9))
def cords_slack(g, x0, pts):
    for a, b in zip(pts, pts[1:]):
        if R.random() < .35: seg(g, INK, (x0 + a[0], a[1], 4.4), (x0 + a[0] + 1, a[1] + 1, .1), .03); continue   # snapped, hanging
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        seg(g, INK, (x0 + a[0], a[1], 4.6), (x0 + m[0], m[1], 2.6), .03); seg(g, INK, (x0 + m[0], m[1], 2.6), (x0 + b[0], b[1], 4.6), .03)
        cyl(g, FADE1, .3, .6, (x0 + m[0], m[1], 2.2), v=3, r2=0, rot=(math.pi, 0, 0))
    for p in pts: cyl(g, WOOD, .1, 4.8, (x0 + p[0], p[1], 2.4), v=6, rot=(R.uniform(-.15, .15), R.uniform(-.15, .15), 0))
def keeper(g, x, y): cyl(g, '#5b6fa8', .3, 1.2, (x, y, .6), v=10); sph(g, '#f0d2b0', .24, (x, y, 1.5))
def site(g, kind, x0):
    ground(g, x0)
    if kind == 'w':
        wheel_down(g, x0, 2, 10); stakes(g, x0, -22, 2); stakes(g, x0, 20, -4, 10, 12, 3); cords_slack(g, x0, [(-14, -12), (-6, -16), (4, -17), (12, -14)])
        relic(g, x0, -22, 2)
    elif kind == 's':
        spinner_lean(g, x0, 0, 10); nest(g, x0, -5, 15); nest(g, x0, 9, 19); stakes(g, x0, -20, -2, 11, 12, 4); relic(g, x0, 14, -6)
        cords_slack(g, x0, [(-12, -14), (-3, -18), (7, -16)])
    else:
        bigtop_ribs(g, x0, 0, 14); clock(g, x0, -7, -6); relic(g, x0, 6, -4); stakes(g, x0, 24, 8, 8, 10, 2)
    keeper(g, x0 + 2, -30)
KINDS = ('w', 's', 't')
for i, k in enumerate(KINDS):
    COLL[k] = bpy.data.collections.new(k); sc.collection.children.link(COLL[k]); site(k, k, i * 300)
for i, k in enumerate(KINDS):
    for o in KINDS: bpy.data.collections[o].hide_render = o != k
    x0 = i * 300
    sc.render.resolution_x, sc.render.resolution_y = 760, 420
    cam((x0 + 5, -32, 10), (x0, 8, 2.5), lens=24); sc.render.filepath = f'{out}/{k}-game.png'; bpy.ops.render.render(write_still=True)
    if k == 'w':
        sc.render.resolution_x, sc.render.resolution_y = 420, 420
        cam((x0, 0, 200), (x0, .001, 0), ortho=100); sc.render.filepath = f'{out}/{k}-top.png'; bpy.ops.render.render(write_still=True)
