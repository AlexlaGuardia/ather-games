"""BETA M384 re-plan B (look only): the plots-round-a-centre layout (plan_b.py) as one procedural blockout (owned art,
Blender workbench), dressed in look B (Garden Fair, the earlier lean; the look itself is still Alex's call).
Reuses concept.py's helpers (kerb, bell, stall, bigtop, wheel, spinner, cords) by running its top half.
  tools/coord.sh memgate 1200 900 'blender m384b' && /opt/blender/blender -b -P tools/art/m384/concept_b.py -- <out_dir>
Writes <out_dir>/b2-game.png (the keeper at the carnival gate, game camera), b2-event.png (event plot 1 dressed for the
example week) and b2-coming.png (event plot 2 fenced, 'coming').
Blender frame: x = ATC-local x, y = ATC-local z - 84 (the hub at the origin, +y away from the Green)."""
import os, sys, math
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'concept.py')).read()
exec(src[:src.index('def scene')]); exec(src[src.index('def cam'):src.index('NAMES =')])
HZ = 84; g = 'b2'; COLL[g] = bpy.data.collections.new(g); sc.collection.children.link(COLL[g]); s = STY['b']
L = lambda x, z: (x, z - HZ)
TENT = dict(clash='#3f6e9c', dash='#c98128', smash='#8c468c')
def sqkerb(x, y, h, lamps=True):
    for sx, sy, w, d in ((0, -h, 2 * h, .3), (0, h, 2 * h, .3), (-h, 0, .3, 2 * h), (h, 0, .3, 2 * h)): box(g, GOLD, (w, d, .16), (x + sx, y + sy, .08))
    if lamps:
        for cx in (-1, 1):
            for cy in (-1, 1): cyl(g, INK, .07, 2, (x + cx * (h + .5), y + cy * (h + .5), 1)); sph(g, LAMP, .25, (x + cx * (h + .5), y + cy * (h + .5), 2.15))
def path(a, b, w=4):
    v = (b[0] - a[0], b[1] - a[1]); n = math.hypot(*v); box(g, PATH, (w, n, .06), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .03), math.atan2(v[1], v[0]) - math.pi / 2)
def pickets(x, y, h):   # the 'coming' fence: low pickets round a plot, a blank board, covered crates
    for k in range(int(8 * h / 3)):
        t = -h + k * 3 / 4 * 1.0
        for (px, py) in ((x + t, y - h), (x + t, y + h), (x - h, y + t), (x + h, y + t)): box(g, '#e9dfc6', (.25, .25, 1.2), (px, py, .6))
    for sy in (-h, h): box(g, '#e9dfc6', (2 * h, .12, .15), (x, y + sy, .9))
    for sx in (-h, h): box(g, '#e9dfc6', (.12, 2 * h, .15), (x + sx, y, .9))
def board(x, y, rz=0, col='#8a5a3a', face='#efe6cf'):
    for sx in (-1, 1): cyl(g, col, .1, 2.6, (x + sx * 1.3 * math.cos(rz), y + sx * 1.3 * math.sin(rz), 1.3), v=6)
    box(g, face, (3, .15, 1.6), (x, y, 2), rz)
box(g, MEADOW, (420, 360, .2), (0, 0, -.1))
# the Green behind (trade side), the gate and its spoke
cyl(g, '#6ea050', 11, .1, (*L(0, 0), .05), v=32); kerb(g, 11.2, *L(0, 0), 32, 8)
path(L(0, 11), L(0, 50))
box(g, GOLD, (10, .8, .6), (*L(0, 36), 6)); [cyl(g, GOLD, .35, 6, (sx * 5, L(0, 36)[1], 3), v=8) for sx in (-1, 1)]; [sph(g, LAMP, .35, (sx * 5, L(0, 36)[1], 6.5)) for sx in (-1, 1)]
# the CENTRE hub: three default tents + a lamp at the heart
cyl(g, PATH, 34, .06, (0, 0, .03), v=64); kerb(g, 34.2, 0, 0, 56, 12)
cyl(g, INK, .15, 7, (0, 0, 3.5), v=8); sph(g, LAMP, .6, (0, 0, 7.2))
for k, deg in (('clash', 210), ('dash', 330), ('smash', 90)):
    a = math.radians(deg); x, y = 20 * math.cos(a), 20 * math.sin(a)
    bigtop(g, dict(s, c1=TENT[k]), x, y, R=8.5)
bell(g, dict(s, c1=TENT['smash']), 0, 9)   # SMASH: the bell stands at its tent's mouth, facing the centre
for sx in (-1, 1): cyl(g, s['pole'], .15, 4, (20 * math.cos(math.radians(330)) + sx * 3 - 6, 20 * math.sin(math.radians(330)) + 5, 2), v=6)
box(g, TENT['dash'], (7, .2, .9), (20 * math.cos(math.radians(330)) - 6, 20 * math.sin(math.radians(330)) + 5, 3.6))   # DASH start arch
PLOTS = [('ride1', -72, 50, 16), ('ride2', 72, 50, 16), ('ev1', -110, 92, 24), ('ev2', 110, 92, 24), ('ev3', 72, 128, 18), ('stalls', -72, 128, 18), ('camp', 0, 138, 10)]
for k, x, z, h in PLOTS:
    px, py = L(x, z); a = math.atan2(py, px); path((34 * math.cos(a), 34 * math.sin(a)), (px - h * math.cos(a) * .9, py - h * math.sin(a) * .9))
    if k.startswith('ev') and k != 'ev1':
        box(g, '#b8c890', (2 * h, 2 * h, .05), (px, py, .02)); pickets(px, py, h); board(px, py - h + 3, 0, '#8a5a3a', '#d8cfb8')
        for j in range(3): box(g, s['c2'], (2.4, 2.4, 1.6 + .3 * j), (px + 6 + j * 2.6, py + 4, .8 + .15 * j), .2 * j)   # covered crates
        continue
    box(g, '#a8c07a', (2 * h, 2 * h, .05), (px, py, .02)); sqkerb(px, py, h)
    if k == 'ride1': wheel(g, s, px, py, R=8)
    if k == 'ride2': spinner(g, s, px, py)
    if k == 'stalls':
        for j, (ox, oy) in enumerate(((-7, -7), (7, -7), (-7, 7), (7, 7))): stall(g, s, px + ox, py + oy, 0)
    if k == 'camp':
        board(px, py + 4); board(px + 5, py + 3, -.4); board(px - 5, py + 3, .4)
        for ox in (-4, 4): box(g, '#8a5a3a', (3, .6, .5), (px + ox, py - 3, .25))
    if k == 'ev1':   # EXAMPLE week: a tougher Dash. Longer, 3 lanes, taller walls, wider gaps, a double climb. Gold + ink event canvas.
        EV, EI = '#d9b24a', '#2f2a3a'
        box(g, '#c8a670', (2 * h - 4, 2 * h - 4, .1), (px, py, .06))
        for j in range(4): box(g, EI, (.2, 2 * h - 4, .14), (px - 13.5 + j * 9, py, .1))
        for j in range(3):
            lx = px - 9 + j * 9
            box(g, EV, (6, 1, 2.2), (lx, py + 14, 1.1)); box(g, '#5c7cb0', (7, 6, .2), (lx, py + 5, .1)); box(g, STONE, (7, 2, 3.2), (lx, py - 4, 1.6))
            box(g, STONE, (7, 2, 4.6), (lx, py - 9, 2.3)); box(g, EV, (6, 1, 2.2), (lx, py - 16, 1.1))
        for sx in (-1, 1): cyl(g, EI, .2, 8, (px + sx * 15, py + 20, 4), v=6)
        box(g, EV, (30, .3, 2), (px, py + 20, 7.5)); box(g, EI, (30, .32, .5), (px, py + 20, 6.3))
        cords(g, dict(s, c1=EV, cords='pennant'), [(px - 22, py - 22), (px + 22, py - 22), (px + 22, py + 22), (px - 22, py + 22), (px - 22, py - 22)], 4.5)
        for cx in (-1, 1):
            for cy in (-1, 1): cyl(g, EI, .1, 4.8, (px + cx * 22, py + cy * 22, 2.4), v=6)
cyl(g, '#5b6fa8', .3, 1.2, (0, L(0, 30)[1], .6), v=10); sph(g, '#f0d2b0', .24, (0, L(0, 30)[1], 1.5))   # the keeper at the gate
sc.render.resolution_x, sc.render.resolution_y = 960, 500
cam((14, -70, 26), (-10, 6, 0), lens=20); sc.render.filepath = f'{out}/b2-game.png'; bpy.ops.render.render(write_still=True)
sc.render.resolution_x, sc.render.resolution_y = 640, 400
cam((-62, -30, 20), (-112, 10, 1), lens=24); sc.render.filepath = f'{out}/b2-event.png'; bpy.ops.render.render(write_still=True)
cam((72, -22, 16), (112, 10, 1), lens=24); sc.render.filepath = f'{out}/b2-coming.png'; bpy.ops.render.render(write_still=True)
