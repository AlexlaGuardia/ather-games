#!/usr/bin/env python3
"""Prospecting bag icons: the crystal ladder + Blankstone (ather/prospecting.ts), public/open/icons/<id>.svg

Run: python3 tools/art/crystal_icons.py   (rewrites the 8 files)

Canon looks (game/shimmer-skilling.md › Prospecting; design-briefs/shimmer-resources.md): Raw Mana Shard = cloudy white,
chipped · Violet = deep purple, inner glow · Storm = pale blue, crackling sparks · Earth = brown-amber, dense and heavy ·
Water = teal, cool, fluid shimmer inside, always slightly damp · Pure Mana Core = clear, bright, perfectly formed, rings
like a bell · Ather Crystal = golden, translucent, pulsing. The LIGHT LAW: crystal is lit from within. A gathered
QUANTITY reads as two or three together (the raw shards); the rarer ones as one stone.
Blankstone (the base a letter is cut from, RULED 11-16; name Jin's) is dead stone: DULL, no light, a plain dressed blank.
Code-drawn filler: Alex judges the look.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public/open/icons'
SHADOW = '<ellipse cx="16" cy="27.5" rx="10" ry="2.2" fill="#000" opacity=".25"/>'


def svg(note, body, defs=''):
    d = f'<defs>{defs}</defs>' if defs else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">\n  <!-- {note} Code-drawn filler. -->\n  {d}{SHADOW}\n  {body}\n</svg>\n'


def shard(cx, base, w, h, lean, light, mid, dark, edge, gid=None):
    """one hexagonal crystal standing on `base`: a lit face, a shaded face, a point; lean tilts it (px at the tip)"""
    tx = cx + lean
    L = f'M{cx-w} {base} L{cx-w+lean*0.7} {base-h} L{tx} {base-h-w*1.1} L{tx} {base-h*0.15}Z'.replace('Z', f' L{cx} {base+0.6} Z')
    R = f'M{cx} {base+0.6} L{tx} {base-h*0.15} L{tx} {base-h-w*1.1} L{cx+w+lean*0.7} {base-h} L{cx+w} {base} Z'
    fillL = f'url(#{gid})' if gid else light
    return (f'<path d="{L}" fill="{fillL}" stroke="{edge}" stroke-width=".7" stroke-linejoin="round"/>'
            f'<path d="{R}" fill="{mid}" stroke="{edge}" stroke-width=".7" stroke-linejoin="round"/>'
            f'<path d="M{tx} {base-h-w*1.1} L{tx} {base-h*0.15}" stroke="{dark}" stroke-width=".5" opacity=".6"/>')


def halo(cx, cy, r, c, op):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{c}" opacity="{op}"/>'


def lin(gid, a, b):
    return f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>'


def rock_foot(cx=16, y=25, fill='#7a7068', dark='#3e3832'):
    return f'<path d="M{cx-9} {y} Q{cx-8} {y-3} {cx-4} {y-3.2} Q{cx} {y-4.2} {cx+4} {y-3.2} Q{cx+8.6} {y-3} {cx+9} {y} Z" fill="{fill}" stroke="{dark}" stroke-width=".8"/>'


ICONS = {}

ICONS['blankstone'] = ('Blankstone: a plain dressed blank, dull grey, no light (dead stone).',
    '<path d="M7 22 L9 9.6 L22.4 8 L25.4 20.6 Z" fill="#9a958c" stroke="#4a4640" stroke-width=".9" stroke-linejoin="round"/>'
    '<path d="M7 22 L25.4 20.6 L25.6 23.4 L7.2 25 Z" fill="#7a766e" stroke="#4a4640" stroke-width=".9" stroke-linejoin="round"/>'
    '<path d="M25.4 20.6 L22.4 8 L23.4 10.4 L25.6 23.4 Z" fill="#86817a" stroke="#4a4640" stroke-width=".7" stroke-linejoin="round"/>'
    '<path d="M10.4 12 L21.4 10.8 M10 15.6 L22.2 14.6 M9.6 19 L23 18" stroke="#aaa59c" stroke-width=".5" opacity=".7"/>'
    '<path d="M12 21 l1.2 -1 M19 10.4 l1 1.4" stroke="#6a665e" stroke-width=".5"/>', '')

ICONS['raw-mana-shard'] = ('Raw Mana Shard: three cloudy white shards, chipped, a faint light inside.',
    halo(16, 16, 10, '#f4f4ff', '.18')
    + shard(11, 24, 2.6, 8, -1.5, '#eef0f6', '#c8ccd8', '#8a90a4', '#6a7084')
    + shard(20.6, 24.6, 2.4, 7, 1.6, '#e6e8f0', '#bcc0cc', '#8a90a4', '#6a7084')
    + shard(15.6, 25, 3, 12, 0.4, '#f6f6fa', '#d0d4de', '#8a90a4', '#6a7084')
    + '<path d="M14 10 l1.4 1 M13.6 15 l1.6 .4 M19.6 17 l1.2 .8" stroke="#a8aec0" stroke-width=".6"/>', '')

# ★ M304 gem-icons (11-30): the four element crystals ARE the gems (canon world/ather.md › THE FOUR GRADES, ruled 11-26):
#   Rhyloid = diamond (clear, hard, fire inside) · Fuli = ruby (deep red) · Dinloid = emerald (green) · Aqual = pearl (soft white
#   lustre). Colours + shapes follow the shipped node models (open/ather/node-gems.ts LOOK, Alex-locked art) so the bag gem reads
#   as the node it came off: Aqual a fan of milky points blushed pink/blue on pale sandstone; Dinloid tall narrow green points out of
#   brown rubble; Fuli one big ruby point with small ones at its foot, on grey stone; Rhyloid packed pale-blue points, amber fire
#   inside, on dark rock. The save ids stay the old *_crystal ones (prospecting.ts CRYSTAL_ITEM), so the files keep their names.

ICONS['violet-crystal'] = ('Fuli (the Mana gem): ruby red, one big point with small ones at its foot, orange-hot facets.',
    halo(16, 15, 11, '#ff3a3a', '.2') + halo(16, 14, 6, '#ff8a60', '.25') + rock_foot(dark='#4e4a46', fill='#8a8580')
    + shard(16, 22.6, 4.2, 12.4, 0.4, 'url(#vg)', '#9a1426', '#5a0612', '#4a0610')
    + shard(10.4, 23.4, 2, 5, -1.6, '#e0303a', '#8e1020', '#5a0612', '#4a0610')
    + shard(21.8, 23.4, 1.9, 4.4, 1.6, '#d82834', '#86101e', '#5a0612', '#4a0610')
    + '<path d="M13.2 12 L14.6 9.6 L14.8 16" fill="none" stroke="#ffb090" stroke-width=".6" opacity=".8"/>'
    + '<circle cx="14.6" cy="12.6" r="1.4" fill="#ffd0b0" opacity=".85"/>',
    lin('vg', '#ff6a48', '#c41a30'))

ICONS['storm-crystal'] = ('Rhyloid (the Storm gem): diamond, clear pale-blue points packed tight, amber fire inside.',
    halo(16, 15, 11, '#a8d4ff', '.24') + rock_foot(dark='#1e1c1a', fill='#3e3a36')
    + shard(12, 23, 2.6, 8.6, -1.2, '#d6ebff', '#7ea8e0', '#4a78c4', '#3a5a90')
    + shard(20.4, 23, 2.6, 8, 1.2, '#cfe6ff', '#7aa4dc', '#4a78c4', '#3a5a90')
    + shard(16, 23.4, 3.4, 12, 0.2, 'url(#sg)', '#94c0f2', '#4a78c4', '#3a5a90')
    + '<path d="M15.2 20 Q14.4 17 16 14.6 Q17.4 13 16.6 10.6" fill="none" stroke="#ffb43c" stroke-width="1.2" opacity=".85" stroke-linecap="round"/>'
    + '<path d="M11.4 20 L12.2 17.2 M20.8 19.6 L20.2 17" stroke="#ff7a2a" stroke-width=".9" opacity=".75" stroke-linecap="round"/>'
    + '<circle cx="16.6" cy="12" r="1.2" fill="#ffe070"/><circle cx="14.6" cy="9.6" r="1" fill="#ffffff" opacity=".95"/>',
    lin('sg', '#f2f9ff', '#a8ccf4'))

ICONS['earth-crystal'] = ('Dinloid (the Earth gem): emerald, tall narrow green points standing close, out of brown rubble.',
    halo(16, 15, 10.6, '#2ad07a', '.2') + rock_foot(dark='#2a1c10', fill='#5a4028')
    + shard(11.6, 23, 1.9, 9, -1.4, '#3cc070', '#12703a', '#0a4a2a', '#08381e')
    + shard(20.4, 23, 1.9, 8.4, 1.4, '#36b868', '#106a36', '#0a4a2a', '#08381e')
    + shard(16, 23.4, 2.6, 13.6, 0.2, 'url(#eg)', '#18934f', '#0a4a2a', '#08381e')
    + '<path d="M9 24 q1.4 -2 3 -1 M20 22.6 q2 -1.6 3.4 .6" fill="#4a3220" stroke="#2a1c10" stroke-width=".6"/>'
    + '<circle cx="15" cy="11" r="1.1" fill="#c8ffd8" opacity=".9"/>',
    lin('eg', '#78eba0', '#18934f'))

ICONS['water-crystal'] = ('Aqual (the Water gem): pearl, a fan of milky white points blushed pink and sky blue, on pale sandstone.',
    halo(16, 15, 11, '#fff1f6', '.3') + rock_foot(dark='#8a7a5e', fill='#d2c2a4')
    + shard(9.6, 23.2, 2, 6.4, -2.4, '#f7d4e6', '#cfc4da', '#b9b2c4', '#8e88a0')
    + shard(22.4, 23.2, 2, 6.8, 2.4, '#d6e8ff', '#c4cada', '#b9b2c4', '#8e88a0')
    + shard(13, 23.4, 2.4, 10, -1, '#ffffff', '#e2dcea', '#b9b2c4', '#8e88a0')
    + shard(18.8, 23.4, 2.4, 9.4, 1, '#fbe6f0', '#dcd8e6', '#b9b2c4', '#8e88a0')
    + shard(16, 23.8, 2.8, 12.6, 0.2, 'url(#wg)', '#ece8ee', '#b9b2c4', '#8e88a0')
    + '<path d="M14.6 18 L15.4 10.6" stroke="#f7bfd8" stroke-width="1" opacity=".7"/><path d="M17.2 18.6 L17.6 12" stroke="#bfdcff" stroke-width="1" opacity=".7"/>'
    + '<circle cx="15.4" cy="10" r="1.1" fill="#ffffff"/>',
    lin('wg', '#ffffff', '#e4dcec'))

ICONS['pure-mana-core'] = ('Pure Mana Core: clear, bright, perfectly formed; it rings like a bell.',
    halo(16, 15, 11, '#ffffff', '.22')
    + '<path d="M16 3.6 L23 11 L16 26 L9 11 Z" fill="url(#pg)" stroke="#8aa0c0" stroke-width=".8" stroke-linejoin="round"/>'
    + '<path d="M9 11 L23 11 M16 3.6 L13 11 L16 26 M16 3.6 L19 11 L16 26" fill="none" stroke="#a8bcd8" stroke-width=".6"/>'
    + '<path d="M5 9 q-1.6 3 0 6 M27 9 q1.6 3 0 6 M3 7.6 q-2.4 4.4 0 8.8 M29 7.6 q2.4 4.4 0 8.8" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".7"/>'
    + '<circle cx="14.4" cy="9.4" r="1.2" fill="#ffffff"/>',
    lin('pg', '#ffffff', '#d4e4f6'))

ICONS['ather-crystal'] = ('Ather Crystal: golden, translucent, pulsing with the Ather inside.',
    halo(16, 15, 12.6, '#ffd860', '.22') + halo(16, 15, 8.4, '#fff0a8', '.3')
    + '<path d="M16 3 L22.4 9 L21 21 L16 26 L11 21 L9.6 9 Z" fill="url(#ag)" stroke="#a87a1a" stroke-width=".8" stroke-linejoin="round" opacity=".92"/>'
    + '<path d="M16 3 L16 26 M9.6 9 L16 12 L22.4 9 M11 21 L16 18 L21 21" fill="none" stroke="#c8962a" stroke-width=".55" opacity=".8"/>'
    + '<circle cx="16" cy="15" r="2.4" fill="#fffbe0"/><circle cx="16" cy="15" r="4" fill="#fff0a0" opacity=".45"/>',
    lin('ag', '#fff4b0', '#e0a830'))

if __name__ == '__main__':
    for name, (note, body, defs) in ICONS.items():
        (OUT / f'{name}.svg').write_text(svg(note, body, defs))
    print(len(ICONS), 'icons')
