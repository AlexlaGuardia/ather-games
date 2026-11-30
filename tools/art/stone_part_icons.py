#!/usr/bin/env python3
"""M185 s4: the Stonery's refined parts, public/open/icons/<id>.svg (ather/furniture.ts › STONE_REFINE)

Run: python3 tools/art/stone_part_icons.py   (writes ONLY these 3 files; never the gems, which crystal_icons.py + M304 own)

What each is cut from (shared/inventory.ts blurbs): Stone Brick = a blankstone cut square (blankstone's dull grey, dead stone,
no light) · Crystal Pane = a raw mana shard cut flat and clear (the shard's cloudy white, a faint light inside: the LIGHT LAW,
crystal is lit from within) · Stucco = blankstone ground and mixed to a plaster (pale, matte, in a plain tub).
A made QUANTITY reads as more than one (the refine makes 3 bricks / 2 panes). Code-drawn filler: Alex judges the look.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public/open/icons'
SHADOW = '<ellipse cx="16" cy="27.5" rx="10.5" ry="2.2" fill="#000" opacity=".25"/>'
EDGE = '#4a4640'


def svg(note, body, defs=''):
    d = f'<defs>{defs}</defs>' if defs else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">\n  <!-- {note} Code-drawn filler (tools/art/stone_part_icons.py). -->\n  {d}{SHADOW}\n  {body}\n</svg>\n'


def brick(x, y, w, h, d, top, front, side):
    """one dressed block seen from the front-right: front face, top face (depth d up-right), right face"""
    f = f'<path d="M{x} {y} L{x+w} {y} L{x+w} {y+h} L{x} {y+h} Z" fill="{front}" stroke="{EDGE}" stroke-width=".8" stroke-linejoin="round"/>'
    t = f'<path d="M{x} {y} L{x+d} {y-d*0.6} L{x+w+d} {y-d*0.6} L{x+w} {y} Z" fill="{top}" stroke="{EDGE}" stroke-width=".8" stroke-linejoin="round"/>'
    s = f'<path d="M{x+w} {y} L{x+w+d} {y-d*0.6} L{x+w+d} {y+h-d*0.6} L{x+w} {y+h} Z" fill="{side}" stroke="{EDGE}" stroke-width=".8" stroke-linejoin="round"/>'
    grain = f'<path d="M{x+1.4} {y+h*0.45} L{x+w-1.6} {y+h*0.45}" stroke="#aaa59c" stroke-width=".5" opacity=".7"/>'
    return f + t + s + grain


def stone_brick():
    top, front, side = '#aca79e', '#9a958c', '#7a766e'
    body = (brick(5, 19.5, 10, 5, 3, top, front, side) + brick(15.4, 19.5, 10, 5, 3, top, front, side)
            + brick(10.2, 13.2, 10, 5, 3, top, front, side)
            + '<path d="M7 23 l1.1 -.9 M22 21.6 l1 .8" stroke="#6a665e" stroke-width=".5"/>')
    return svg('Stone Brick: three blankstone blocks cut square and stacked, dull grey, no light (dead stone).', body)


def pane(x, y, w, h, lean, gid):
    """one flat cut pane standing on its bottom edge, leaning back by `lean` px at the top"""
    p = f'M{x} {y+h} L{x+w} {y+h} L{x+w+lean} {y} L{x+lean} {y} Z'
    edge = f'M{x+w} {y+h} L{x+w+1.2} {y+h-0.8} L{x+w+lean+1.2} {y-0.8} L{x+w+lean} {y} Z'
    return (f'<path d="{p}" fill="url(#{gid})" stroke="#6a7084" stroke-width=".7" stroke-linejoin="round"/>'
            f'<path d="{edge}" fill="#bcc0cc" stroke="#6a7084" stroke-width=".6" stroke-linejoin="round"/>'
            f'<path d="M{x+2+lean*0.8} {y+3} L{x+4.5+lean*0.6} {y+1.6} M{x+2.2+lean*0.5} {y+7} L{x+6.6+lean*0.4} {y+4.6}" stroke="#ffffff" stroke-width=".8" opacity=".85" stroke-linecap="round"/>')


def crystal_pane():
    defs = ('<linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8f9ff"/>'
            '<stop offset=".55" stop-color="#dfe6f6"/><stop offset="1" stop-color="#c4cde4"/></linearGradient>')
    body = ('<circle cx="16" cy="16" r="10" fill="#f4f4ff" opacity=".18"/>'
            + pane(5.6, 9.4, 11, 15.6, 2.4, 'pg') + pane(13.6, 7.6, 11, 17.4, 2.8, 'pg'))
    return svg('Crystal Pane: two raw mana shards cut flat and clear, leaning, a faint light inside.', body, defs)


def stucco():
    body = ('<path d="M6.4 16.4 L25.6 16.4 L23.8 25.4 Q16 27.4 8.2 25.4 Z" fill="#8a7a62" stroke="#3e342a" stroke-width=".8" stroke-linejoin="round"/>'
            '<path d="M7.4 19.6 Q16 21 24.8 19.6 M8 22.6 Q16 24 24.2 22.6" stroke="#6e604c" stroke-width=".6" fill="none"/>'
            '<ellipse cx="16" cy="16.4" rx="9.6" ry="2.6" fill="#6e604c" stroke="#3e342a" stroke-width=".8"/>'
            '<path d="M7.4 16.6 Q9 11.4 13 11 Q15.6 8.6 18.6 10.4 Q22.6 10.6 24.6 16.4 Q16 18.4 7.4 16.6 Z" fill="#ece6d8" stroke="#8c8474" stroke-width=".7" stroke-linejoin="round"/>'
            '<path d="M11 14.2 Q14 12.4 17 13.6 Q19.6 12.6 22 14.4" stroke="#cfc7b6" stroke-width=".7" fill="none" stroke-linecap="round"/>'
            '<path d="M14.6 11.4 Q16.4 10.6 18 11.6" stroke="#ffffff" stroke-width=".6" fill="none" opacity=".8" stroke-linecap="round"/>')
    return svg('Stucco: blankstone ground and mixed to a plaster, a pale matte heap in a plain wooden tub.', body)


FILES = {'stone-brick': stone_brick, 'crystal-pane': crystal_pane, 'stucco': stucco}

if __name__ == '__main__':
    for name, fn in FILES.items():
        (OUT / f'{name}.svg').write_text(fn())
        print('wrote', OUT / f'{name}.svg')
