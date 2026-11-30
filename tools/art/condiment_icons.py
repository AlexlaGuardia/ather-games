#!/usr/bin/env python3
"""Condiment bag icons (M304 sauce-infusion-icons): the four infusions + Shard Salt + the spice mix, public/open/icons/<id>.svg

Run: python3 tools/art/condiment_icons.py   (rewrites the 6 files)

Canon (game/alchemy.md:17-20, glossary › Infusions, › Shard Salt): Aqual Sauce (Water) = Shimmerscale scales ground with Aqual;
Golden Glaze (Earth, save id golden_tonic) = Goldleaf with Dinloid at the Still; Storm Broth (Storm) = Stormgrass boiled with
Rhyloid; Fuli Powder (Mana) = Fuli ground at the Crusher; Shard Salt = ground Raw Mana Shards, NO element. The spice mix
(Fiery Fuli Powder, placeholder name) = Fuli Powder crushed with Firewort.
Look: the kitchen's clay ware (no metal), each holding its gem's colour (node-gems.ts LOOK, crystal_icons.py): powders and the
salt sit as a mound in a shallow dish, the wet three in a small pot. The LIGHT LAW: an element's mana glows a little; the salt
carries no element, so it only glints. Code-drawn filler: Alex judges the look.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public/open/icons'
SHADOW = '<ellipse cx="16" cy="27.5" rx="10" ry="2.2" fill="#000" opacity=".25"/>'
CLAY, CLAY_D, CLAY_L, EDGE = '#b8794a', '#8a5432', '#d49a68', '#4a2a16'


def svg(note, body, defs=''):
    d = f'<defs>{defs}</defs>' if defs else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">\n  <!-- {note} Code-drawn filler. -->\n  {d}{SHADOW}\n  {body}\n</svg>\n'


def halo(cx, cy, r, c, op):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{c}" opacity="{op}"/>'


def dish_back():
    return f'<ellipse cx="16" cy="19.4" rx="10.4" ry="3" fill="{CLAY_D}" stroke="{EDGE}" stroke-width=".8"/>'


def dish_front():
    return (f'<path d="M5.6 19.4 Q6.4 25.6 16 25.8 Q25.6 25.6 26.4 19.4 Q24 22.2 16 22.4 Q8 22.2 5.6 19.4 Z" fill="{CLAY}" stroke="{EDGE}" stroke-width=".8" stroke-linejoin="round"/>'
            f'<path d="M8 22.6 Q16 24.6 24 22.6" fill="none" stroke="{CLAY_L}" stroke-width=".7" opacity=".8"/>')


def mound(light, mid, dark):
    return (f'<path d="M7.4 20 Q9 13.6 16 12.6 Q23 13.6 24.6 20 Q16 22.6 7.4 20 Z" fill="{mid}" stroke="{dark}" stroke-width=".7" stroke-linejoin="round"/>'
            f'<path d="M10 18 Q12 14.6 16 14" fill="none" stroke="{light}" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>')


def grains(cols, pts):
    return ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{cols[i % len(cols)]}"/>' for i, (x, y, r) in enumerate(pts))


def pot(liquid, sheen, deep, lid=False):
    """a small round clay pot, mouth open, the condiment filling it to the lip"""
    body = (f'<path d="M8.4 14 Q6 19 8 23.4 Q10.4 26.4 16 26.4 Q21.6 26.4 24 23.4 Q26 19 23.6 14 Z" fill="{CLAY}" stroke="{EDGE}" stroke-width=".8" stroke-linejoin="round"/>'
            f'<path d="M9.6 21.4 Q16 24 22.4 21.4" fill="none" stroke="{CLAY_D}" stroke-width=".9"/>'
            f'<path d="M9.4 16.4 Q8.6 19.6 9.8 22" fill="none" stroke="{CLAY_L}" stroke-width=".8" opacity=".8"/>'
            f'<ellipse cx="16" cy="13.6" rx="8.6" ry="2.6" fill="{CLAY_D}" stroke="{EDGE}" stroke-width=".8"/>'
            f'<ellipse cx="16" cy="13.8" rx="7.2" ry="1.9" fill="{liquid}" stroke="{deep}" stroke-width=".5"/>'
            f'<path d="M11.6 13.4 Q14 12.6 16.4 13" fill="none" stroke="{sheen}" stroke-width=".9" stroke-linecap="round"/>')
    return body


ICONS = {}

ICONS['fuli-powder'] = ('Fuli Powder (the Mana infusion): Fuli ground to a ruby powder, heaped in a clay dish, glowing a little.',
    halo(16, 16, 10, '#ff3a3a', '.16') + dish_back() + mound('#ff8a6a', '#d42234', '#6e0716')
    + grains(['#ff6a48', '#ffc0a0', '#9a1426'], [(12, 17, .55), (15, 15.4, .5), (18.6, 16.6, .55), (20.6, 18.6, .45), (13.6, 19, .45), (17, 18.8, .5)])
    + dish_front(), '')

ICONS['fiery-fuli-powder'] = ('Fiery Fuli Powder (the spice mix, placeholder name): Fuli Powder crushed with Firewort, flecked orange, a leaf on top.',
    halo(16, 16, 10, '#ff6a2a', '.18') + dish_back() + mound('#ffb070', '#d43a24', '#6e0716')
    + grains(['#ffb43c', '#ff7a2a', '#7a1010'], [(12, 17, .6), (15, 15.4, .55), (18.6, 16.6, .6), (20.6, 18.6, .5), (13.6, 19, .5), (17, 18.8, .55)])
    + '<path d="M16.4 13.4 Q19.6 9.4 23 10.2 Q20.6 13.6 16.4 13.4 Z" fill="#e85a24" stroke="#7a2410" stroke-width=".6"/>'
    + '<path d="M16.4 13.4 Q19.4 11.6 22 10.6" fill="none" stroke="#ffc070" stroke-width=".5"/>'
    + dish_front(), '')

ICONS['shard-salt'] = ('Shard Salt: Raw Mana Shards ground to a cloudy white salt, heaped in a clay dish; no element, so it only glints.',
    dish_back() + mound('#ffffff', '#e4e6ee', '#8a90a4')
    + grains(['#ffffff', '#c8ccd8', '#f4f4ff'], [(11.6, 17.4, .6), (14.6, 15.2, .55), (18.4, 15.8, .6), (20.8, 18.4, .5), (13.4, 19.2, .5), (17.2, 18.6, .55), (16, 16.8, .45)])
    + '<path d="M19.4 11 l.6 1.4 l1.4 .6 l-1.4 .6 l-.6 1.4 l-.6 -1.4 l-1.4 -.6 l1.4 -.6 Z" fill="#ffffff" opacity=".9"/>'
    + dish_front(), '')

ICONS['aqual-sauce'] = ('Aqual Sauce (the Water infusion): Shimmerscale scales ground with Aqual, a pearl-white sauce blushed pink and blue, in a clay pot.',
    halo(16, 14, 9, '#fff1f6', '.14') + pot('#f2eef4', '#ffffff', '#b9b2c4')
    + '<path d="M13 14.4 Q15 15 17 14.6" fill="none" stroke="#f7bfd8" stroke-width=".8" opacity=".8"/><path d="M17.6 13 Q19.4 13.4 20.6 13.2" fill="none" stroke="#bfdcff" stroke-width=".8" opacity=".8"/>'
    + '<path d="M20.6 14.8 Q21.4 17 20.8 18.4 Q20.2 17 20.6 14.8 Z" fill="#f2eef4" stroke="#b9b2c4" stroke-width=".4"/>'
    + '<path d="M22.6 9.6 Q25.4 8.6 26 10.6 Q24.4 12 22.6 9.6 Z M23.6 9.8 L25.2 10.4" fill="#bfe0f0" stroke="#6a90a8" stroke-width=".5"/>', '')

ICONS['golden-tonic'] = ('Golden Glaze (the Earth infusion, save id golden_tonic): Goldleaf with Dinloid at the Still, a warm gold glaze running over the lip of a clay pot, a green glint.',
    halo(16, 14, 9, '#ffd060', '.14') + pot('#e8b030', '#fff0a0', '#a87018')
    + '<path d="M10.4 14.6 Q10 17.4 11 18.6 Q11.8 17.2 11.4 15 M19.6 15.4 Q20.2 18.6 21 19.4 Q21.6 17.6 21 15" fill="#e8b030" stroke="#a87018" stroke-width=".5"/>'
    + '<path d="M18.6 13.2 l.9 -.8 l.9 .8 l-.9 .8 Z" fill="#2ad07a" stroke="#0a4a2a" stroke-width=".3"/>'
    + '<path d="M21.6 11 Q24.6 7.6 27 8.6 Q25.4 11.8 21.6 11 Z" fill="#d8b840" stroke="#7a5a10" stroke-width=".6"/><path d="M21.6 11 Q24.4 9.4 26.4 8.8" fill="none" stroke="#fff0a0" stroke-width=".5"/>', '')

ICONS['storm-broth'] = ('Storm Broth (the Storm infusion): Stormgrass boiled with Rhyloid, a pale-blue broth with a spark over it, steam rising, in a clay pot.',
    halo(16, 13, 9, '#a8d4ff', '.14') + pot('#a8ccf4', '#eaf4ff', '#4a78c4')
    + '<path d="M13 11.6 Q12 9.6 13.4 8 Q14.6 6.6 13.6 5 M18.4 11.4 Q19.6 9.4 18.4 7.6" fill="none" stroke="#dceeff" stroke-width=".8" opacity=".75" stroke-linecap="round"/>'
    + '<path d="M22 6 l-1.6 2.2 l1.4 .4 l-1.6 2.4" fill="none" stroke="#ffffff" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<circle cx="16.6" cy="13.8" r=".7" fill="#ffb43c"/>'
    + '<path d="M8.6 13 Q7.4 9 8.6 6.4 M9.4 13 Q9.4 10 10.8 8" fill="none" stroke="#6aa868" stroke-width=".9" stroke-linecap="round"/>', '')

if __name__ == '__main__':
    for name, (note, body, defs) in ICONS.items():
        (OUT / f'{name}.svg').write_text(svg(note, body, defs))
    print(len(ICONS), 'icons')
