"""M359 s1c: ELEMENT + RUNE emblems for the Magii cards (code-drawn SVG, commercial-safe: no image model).
Canon used, nothing invented:
  - element motif = the canon ELEMENT MARK (design-briefs/letter-glyphs.md: Mana a closed ring, Storm a broken zigzag arc,
    Earth a square block, Water a single wave line), drawn by the same frame() the 20 letters use (tools/art/letter_glyphs.py)
  - colours = Magii efd99d8 lock: Mana violet, Storm gold, Earth green, Water blue
  - rune -> element = the rune matrix (game/runes.md); the rune glyph = the shipped letter-*.svg geometry, byte-for-byte paths
  - direction C nests the element's canon gem icon (Fuli / Rhyloid / Dinloid / Aqual, public/open/icons/*-crystal.svg)
  python3 emblems.py OUTDIR      (writes OUTDIR/concepts/*.svg and OUTDIR/icons/*.svg)"""
import re, sys, os
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from letter_glyphs import frame  # noqa: E402  the canon element marks, same code the letters were drawn with

REPO = Path(__file__).resolve().parents[3]
ICONS = REPO / 'public/open/icons'
ELS = ['mana', 'storm', 'earth', 'water']
EC = {'mana': '#8b5cf6', 'storm': '#fbbf24', 'earth': '#10b981', 'water': '#3b82f6'}
GEM = {'mana': 'violet', 'storm': 'storm', 'earth': 'earth', 'water': 'water'}  # *-crystal.svg (Fuli/Rhyloid/Dinloid/Aqual)
RUNES = {'mana': ['manalic', 'barrier', 'star', 'life', 'enchant'],
         'storm': ['lightning', 'tempest', 'breeze', 'static', 'illuminate'],
         'earth': ['stone', 'gem', 'magma', 'dust', 'metalergy'],
         'water': ['freeze', 'hydro', 'mist', 'fluid', 'vapor']}
EL_OF = {r: e for e, rs in RUNES.items() for r in rs}
INK = '#100d16'
BG = '#17141f'


def hexrgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def rgbhex(c): return '#%02x%02x%02x' % tuple(max(0, min(255, int(v))) for v in c)
def light(h, f=.55): return rgbhex(v + (255 - v) * f for v in hexrgb(h))
def dark(h, f=.35): return rgbhex(v * f for v in hexrgb(h))


def svg(body, defs='', note=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">\n  <!-- {note} M359 emblem, code-drawn. -->\n'
            f'  <defs><filter id="g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.1"/></filter>{defs}</defs>\n'
            f'  {body}\n</svg>\n')


def traced(geom, lit, glow, ink=INK, w=1.6, t=''):
    """one trace drawn the letter way: soft glow, dark ink bed, lit line, white core"""
    lay = lambda col, sw, extra='': (f'<g stroke="{col}" fill="{col}" stroke-width="{sw}" stroke-linecap="round" '
                                     f'stroke-linejoin="round"{extra}>{geom}</g>')
    return (f'<g{t}>' + lay(glow, w * 2.4, ' opacity=".6" filter="url(#g)"') + lay(ink, w * 1.75, ' opacity=".9"')
            + lay(lit, w) + lay('#ffffff', w * .32, ' opacity=".85"') + '</g>')


# ── the element mark, recentred on (16,16) ──────────────────────────────────────────────────────────────────────
def mark(el, s=1.25, cy=16.0):
    geom, _ = frame(el)
    oy = 14.6 + (7.0 if el == 'water' else 0)    # the wave's own middle sits 7 below the letter centre
    return geom, f' transform="translate(16 {cy}) scale({s}) translate(-16 {-oy})"'


# ── ELEMENT emblem directions ──────────────────────────────────────────────────────────────────────────────────
def el_A(el):
    """A MARK: the canon element mark alone, lit in element colour, on a dark round medallion"""
    c = EC[el]; g, t = mark(el, 1.22 if el != 'water' else 1.3)
    body = (f'<circle cx="16" cy="16" r="14.2" fill="{BG}" stroke="{c}" stroke-width="1.3"/>'
            f'<circle cx="16" cy="16" r="12.3" fill="none" stroke="{c}" stroke-width=".5" opacity=".4"/>'
            + traced(g, light(c, .45), c, t=t))
    return svg(body, note=f'{el} element, direction A (mark).')


def el_B(el):
    """B SEAL: a Blankstone coin (the letters' stone) with the element mark inlaid in gem, element-colour rim"""
    c = EC[el]; g, t = mark(el, 1.12 if el != 'water' else 1.2, cy=15.4)
    defs = '<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aaa59c"/><stop offset="1" stop-color="#7c776e"/></linearGradient>'
    body = (f'<circle cx="16" cy="16.9" r="14" fill="#5c5850" stroke="#3e3a34" stroke-width=".9"/>'
            f'<circle cx="16" cy="15.4" r="14" fill="url(#s)" stroke="#3e3a34" stroke-width=".9"/>'
            f'<circle cx="16" cy="15.4" r="12.1" fill="{dark(c, .28)}" stroke="{c}" stroke-width="1.4"/>'
            f'<path d="M8.6 5.6 Q16 1.6 23.4 5.6" fill="none" stroke="#d4cfc4" stroke-width=".6" opacity=".7"/>'
            + traced(g, light(c, .5), c, ink='#2a2622', w=1.5, t=t))
    return svg(body, defs, note=f'{el} element, direction B (Blankstone seal).')


def gem_inner(el, k=.55, cy=15.0):
    s = (ICONS / f'{GEM[el]}-crystal.svg').read_text()
    defs = ''.join(re.findall(r'<defs>(.*?)</defs>', s, re.S))
    inner = re.sub(r'<defs>.*?</defs>', '', s.split('>', 1)[1].rsplit('</svg>', 1)[0], flags=re.S)
    inner = re.sub(r'<!--.*?-->', '', inner, flags=re.S)
    inner = re.sub(r'<ellipse[^>]*opacity="\.2[0-9]?"[^>]*/>', '', inner)       # drop the ground shadow
    ids = re.findall(r'id="([^"]+)"', defs)
    for i in ids:                                                                  # no id clash with our own defs
        defs = defs.replace(f'id="{i}"', f'id="gem{i}"'); inner = inner.replace(f'url(#{i})', f'url(#gem{i})')
    return defs, f'<g transform="translate(16 {cy}) scale({k}) translate(-16 -15)">{inner}</g>'


def el_C(el):
    """C GEM: the element mark as the frame, the element's canon gem (in-game icon) set inside"""
    c = EC[el]
    if el == 'water':
        g, t = mark(el, 1.25, cy=24.2); gd, gi = gem_inner(el, .62, cy=13.2)
    else:
        g, t = mark(el, 1.32); gd, gi = gem_inner(el, .5, cy=16.2)
    body = (f'<circle cx="16" cy="16" r="14.8" fill="{BG}" stroke="{c}" stroke-width=".7" stroke-opacity=".55"/>' + gi + traced(g, light(c, .45), c, w=1.35, t=t))
    return svg(body, gd, note=f'{el} element, direction C (mark + canon gem).')


# ── RUNE corner emblems: the canon glyph, exact paths, in an element-tinted frame ───────────────────────────────
def glyph(rune):
    s = (ICONS / f'letter-{rune}.svg').read_text()
    lit = re.search(r'lit (#[0-9a-f]{6})', s).group(1)
    m = re.search(r'<g stroke="#[0-9a-f]{6}" fill="#[0-9a-f]{6}" stroke-width="0\.5"[^>]*>(.*)</g>\s*</svg>', s, re.S)  # the core layer
    return m.group(1), lit


def rune_R(rune, kind):
    el = EL_OF[rune]; c = EC[el]; geom, lit = glyph(rune)
    if kind == 'R1':      # CHIP: dark rounded square, element rim + inner hairline, top catch-light
        fr = (f'<rect x="2.2" y="2.2" width="27.6" height="27.6" rx="5.4" fill="{BG}" stroke="{c}" stroke-width="1.5"/>'
              f'<rect x="4.4" y="4.4" width="23.2" height="23.2" rx="3.6" fill="none" stroke="{c}" stroke-width=".5" opacity=".45"/>'
              f'<path d="M8 3.6 L24 3.6" stroke="{light(c, .6)}" stroke-width=".6" opacity=".7"/>')
        t = ' transform="translate(16 16.4) scale(1.12) translate(-16 -14.6)"'
    elif kind == 'R2':    # MEDALLION: dark disc, element rim, four rim studs
        studs = ''.join(f'<rect x="{x - 1}" y="{y - 1}" width="2" height="2" fill="{light(c, .3)}" transform="rotate(45 {x} {y})"/>'
                        for x, y in ((16, 1.9), (30.1, 16), (16, 30.1), (1.9, 16)))
        fr = (f'<circle cx="16" cy="16" r="14.1" fill="{BG}" stroke="{c}" stroke-width="1.5"/>'
              f'<circle cx="16" cy="16" r="12" fill="none" stroke="{c}" stroke-width=".5" opacity=".45"/>' + studs)
        t = ' transform="translate(16 16.4) scale(1.0) translate(-16 -14.6)"'
    else:                 # R3 BLANKSTONE: the letter's own grey slab, rimmed in element colour
        fr = (f'<rect x="2.6" y="3.6" width="26.8" height="26.8" rx="4.6" fill="#5c5850"/>'
              f'<rect x="2.6" y="2.2" width="26.8" height="26.8" rx="4.6" fill="#8f8a82" stroke="{c}" stroke-width="1.6"/>'
              f'<path d="M7 4 L25 4" stroke="#b8b3aa" stroke-width=".6" opacity=".8"/>')
        t = ' transform="translate(16 15.8) scale(1.08) translate(-16 -14.6)"'
    ink = '#2a2622' if kind == 'R3' else INK
    body = fr + traced(geom, lit, lit if kind != 'R3' else lit, ink=ink, w=1.25 * 1.3, t=t)
    return svg(body, note=f'{rune} rune ({el}), frame {kind}; glyph paths = letter-{rune}.svg.')


EL_DIRS = {'A': el_A, 'B': el_B, 'C': el_C}

if __name__ == '__main__':
    out = Path(sys.argv[1]); pick_el = sys.argv[2] if len(sys.argv) > 2 else 'B'; pick_r = sys.argv[3] if len(sys.argv) > 3 else 'R1'
    (out / 'concepts').mkdir(parents=True, exist_ok=True); (out / 'icons').mkdir(parents=True, exist_ok=True)
    for el in ELS:
        for d, f in EL_DIRS.items():
            (out / 'concepts' / f'element-{el}-{d}.svg').write_text(f(el))
        (out / 'icons' / f'element-{el}.svg').write_text(EL_DIRS[pick_el](el))
    for r in EL_OF:
        for k in ('R1', 'R2', 'R3'):
            (out / 'concepts' / f'rune-{r}-{k}.svg').write_text(rune_R(r, k))
        (out / 'icons' / f'rune-{r}.svg').write_text(rune_R(r, pick_r))
    print('wrote', len(list((out / 'concepts').iterdir())), 'concepts,', len(list((out / 'icons').iterdir())), 'icons')
