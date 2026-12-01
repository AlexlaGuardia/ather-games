#!/usr/bin/env python3
"""M344: the courser yard's nine parts, public/open/icons/courser-<slot>-<tier>.svg (courser-build.ts › PART_LABEL)

Run: python3 tools/art/courser_part_icons.py   (writes ONLY these 9 files)

Canon settles the NAMES (CANON_GAPS › courser tiers, RULED 2026-11-13): Mana Core Cell -> Lattice -> Prism · Channel Trim
Etched -> Inlaid -> Gilded (raw gold feeds the Gilded Trim) · Driver's Rune Cut -> Bound -> Living. It settles NO LOOK, so each
icon is a clean symbol of what the part is and does, the tier read from the material ladder, never a canon design:
  · Mana Core  = a metal canister with a window; the mana inside is lit from within (the LIGHT LAW) and grows with the tier:
                 one small shard (Cell) -> a cluster scored with a grid (Lattice) -> a cut prism throwing colour (Prism).
  · Channel Trim = a curved strip of the frame, riveted at the ends: grooves cut in iron (Etched) -> a glowing channel set
                 into it (Inlaid) -> a gold strip with a bright channel (Gilded).
  · Driver's Rune = a blankstone tablet with a plain carved ring (no glyph: no rune glyph is canon): bare cut stone (Cut) ->
                 strapped in a metal band, the ring faintly lit (Bound) -> the ring alight, breathing light (Living).
Mana is the shard's white / pale blue, as raw-mana-shard.svg + pure-mana-core.svg. Code-drawn filler: Alex judges the look.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public/open/icons'
SHADOW = '<ellipse cx="16" cy="27.5" rx="10.5" ry="2.2" fill="#000" opacity=".25"/>'
INK = '#2a2622'


def svg(note, body, defs=''):
    d = f'<defs>{defs}</defs>' if defs else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">\n  <!-- {note} Code-drawn filler (tools/art/courser_part_icons.py). -->\n  {d}{SHADOW}\n  {body}\n</svg>\n'


# ── Mana Core: canister + window, the mana inside grows with the tier ──────────────────────────────────────────────────────
def canister(glow):
    """a squat metal canister seen a little from above: body, top + bottom caps, a round glass window in front"""
    return (f'<circle cx="16" cy="16" r="11.5" fill="#eef4ff" opacity="{glow}"/>'
            f'<path d="M7 9.4 L7 23.4 Q16 27 25 23.4 L25 9.4 Z" fill="#5c6470" stroke="{INK}" stroke-width=".9" stroke-linejoin="round"/>'
            f'<path d="M7 21.6 Q16 25.2 25 21.6" fill="none" stroke="#434a54" stroke-width="1.1"/>'
            f'<path d="M9 11 L9 21.4" stroke="#7a838f" stroke-width="1" opacity=".8" stroke-linecap="round"/>'
            f'<ellipse cx="16" cy="9.4" rx="9" ry="3" fill="#7a838f" stroke="{INK}" stroke-width=".9"/>'
            f'<ellipse cx="16" cy="9.4" rx="5.4" ry="1.6" fill="#454c56"/>'
            f'<circle cx="16" cy="16.6" r="5.6" fill="#1e2a3a" stroke="#8a929c" stroke-width="1.2"/>')


def core(tier):
    if tier == 1:   # Cell: one small shard, a faint light
        inner = ('<circle cx="16" cy="16.6" r="4.6" fill="#e8f0fc" opacity=".35"/>'
                 '<path d="M16 12.2 L18.4 16.6 L16 21 L13.6 16.6 Z" fill="#e8f0fc" stroke="#8aa0c0" stroke-width=".5" stroke-linejoin="round"/>')
        return svg('Mana Core, Cell: a metal canister, one small mana shard behind its window, a faint light.', canister(.12) + inner)
    if tier == 2:   # Lattice: a cluster scored with a grid, brighter
        inner = ('<circle cx="16" cy="16.6" r="5" fill="#e8f0fc" opacity=".6"/>'
                 '<path d="M12.6 19.6 L13.4 14.6 L16 12 L18.6 14.6 L19.4 19.6 L16 21 Z" fill="#e8f0fc" stroke="#8aa0c0" stroke-width=".5" stroke-linejoin="round"/>'
                 '<path d="M13.2 16.2 L18.8 16.2 M13 18.2 L19 18.2 M14.6 13.4 L14.6 20.4 M16 12 L16 21 M17.4 13.4 L17.4 20.4" stroke="#8aa0c0" stroke-width=".4" opacity=".9"/>')
        return svg('Mana Core, Lattice: the canister holds a mana cluster scored with a lattice grid, lit from within.', canister(.22) + inner)
    # Prism: a cut prism throwing colour, the brightest
    inner = ('<circle cx="16" cy="16.6" r="5.4" fill="#ffffff" opacity=".85"/>'
             '<path d="M16 11.8 L20 19.6 L12 19.6 Z" fill="#e8f0fc" stroke="#8aa0c0" stroke-width=".6" stroke-linejoin="round"/>'
             '<path d="M16 11.8 L16 19.6" stroke="#b8c8e0" stroke-width=".5"/>'
             '<path d="M20.4 15.4 L26 13.2" stroke="#e86a6a" stroke-width=".9" stroke-linecap="round"/>'
             '<path d="M20.8 16.6 L26.6 15.8" stroke="#e8c85a" stroke-width=".9" stroke-linecap="round"/>'
             '<path d="M20.8 17.8 L26.6 18.4" stroke="#6ac87a" stroke-width=".9" stroke-linecap="round"/>'
             '<path d="M20.4 19 L26 21" stroke="#6a8ae8" stroke-width=".9" stroke-linecap="round"/>'
             '<circle cx="14.8" cy="14.6" r=".8" fill="#ffffff"/>')
    return svg('Mana Core, Prism: the canister holds a cut prism, bright, throwing colour out of its window.', canister(.32) + inner)


# ── Channel Trim: a curved frame strip, riveted, the material climbs ───────────────────────────────────────────────────────
STRIP = 'M4.4 21.4 Q15 9.6 27.6 10.6 L27.6 15.8 Q16.6 15.2 6.6 25.8 Z'
MID = 'M5.6 23.6 Q15.8 12.6 27.6 13.2'


def strip(face, hi, rivet):
    return (f'<path d="{STRIP}" fill="{face}" stroke="{INK}" stroke-width=".9" stroke-linejoin="round"/>'
            f'<path d="M5.4 21.2 Q15.2 10.4 27 11.4" fill="none" stroke="{hi}" stroke-width=".8" opacity=".9" stroke-linecap="round"/>'
            f'<circle cx="7" cy="22.6" r=".9" fill="{rivet}" stroke="{INK}" stroke-width=".4"/>'
            f'<circle cx="25.8" cy="13.2" r=".9" fill="{rivet}" stroke="{INK}" stroke-width=".4"/>')


def trim(tier):
    if tier == 1:   # Etched: grooves cut in iron, no light
        body = (strip('#6a6e74', '#9a9ea4', '#4a4e54')
                + f'<path d="M9.4 21.2 Q16 14.4 23.6 13.4" fill="none" stroke="#3e4248" stroke-width=".6" stroke-dasharray="2 1.2"/>'
                + f'<path d="M10.4 22.6 Q16.8 16 23.8 15" fill="none" stroke="#3e4248" stroke-width=".6" stroke-dasharray="2 1.2"/>')
        return svg('Channel Trim, Etched: a curved strip of iron frame, riveted, channel grooves etched in, no light.', body)
    if tier == 2:   # Inlaid: a glowing channel set in
        body = (strip('#6a6e74', '#9a9ea4', '#4a4e54')
                + f'<path d="M8.6 22.4 Q16.4 14.8 24 14.2" fill="none" stroke="#eef4ff" stroke-width="2.6" opacity=".35" stroke-linecap="round"/>'
                + f'<path d="M8.6 22.4 Q16.4 14.8 24 14.2" fill="none" stroke="#2a3444" stroke-width="1.5" stroke-linecap="round"/>'
                + f'<path d="M8.6 22.4 Q16.4 14.8 24 14.2" fill="none" stroke="#d4e4f6" stroke-width=".8" stroke-linecap="round"/>')
        return svg('Channel Trim, Inlaid: the iron strip with a mana channel inlaid along it, softly lit.', body)
    body = ('<circle cx="16" cy="16.4" r="11" fill="#fff6d8" opacity=".18"/>'
            + strip('#d8a840', '#f6dc88', '#a8782a')
            + f'<path d="M8.6 22.4 Q16.4 14.8 24 14.2" fill="none" stroke="#ffffff" stroke-width="3" opacity=".45" stroke-linecap="round"/>'
            + f'<path d="M8.6 22.4 Q16.4 14.8 24 14.2" fill="none" stroke="#8a6020" stroke-width="1.5" stroke-linecap="round"/>'
            + f'<path d="M8.6 22.4 Q16.4 14.8 24 14.2" fill="none" stroke="#ffffff" stroke-width=".9" stroke-linecap="round"/>'
            + '<path d="M12 18 l.9 -.9 M20.6 13.4 l.8 -.7" stroke="#fff6d8" stroke-width=".7" stroke-linecap="round"/>')
    return svg('Channel Trim, Gilded: the strip in gold, its mana channel bright white.', body)


# ── Driver's Rune: a blankstone tablet with a plain carved ring (no glyph) ────────────────────────────────────────────────
TABLET = 'M16 5.4 L24.6 10.2 L24.6 20.6 L16 25.4 L7.4 20.6 L7.4 10.2 Z'


def tablet(top='#a8a39a'):
    return (f'<path d="{TABLET}" fill="#8e8980" stroke="{INK}" stroke-width=".9" stroke-linejoin="round"/>'
            f'<path d="M16 6.6 L23.6 10.8 L23.6 20 L16 24.2 L8.4 20 L8.4 10.8 Z" fill="{top}"/>')


def rune(tier):
    if tier == 1:   # Cut: bare cut stone, the ring carved, unlit
        body = (tablet() + '<circle cx="16" cy="15.4" r="4.6" fill="none" stroke="#6a665e" stroke-width="1.4"/>'
                + '<circle cx="16" cy="15.4" r="4.6" fill="none" stroke="#c6c1b6" stroke-width=".4" transform="translate(.5 .6)"/>'
                + '<path d="M10 11.6 l1.2 -.6 M21 20 l1 -.7" stroke="#7a766e" stroke-width=".5"/>')
        return svg("Driver's Rune, Cut: a blankstone tablet with a plain ring carved in it, unlit (no glyph is canon).", body)
    if tier == 2:   # Bound: strapped in a metal band, the ring faintly lit
        body = (tablet() + '<circle cx="16" cy="15.4" r="5.4" fill="#eef4ff" opacity=".25"/>'
                + '<circle cx="16" cy="15.4" r="4.6" fill="none" stroke="#5a6070" stroke-width="1.4"/>'
                + '<circle cx="16" cy="15.4" r="4.6" fill="none" stroke="#c4d4ec" stroke-width=".6"/>'
                + f'<path d="M7 13.6 L25 13.6 L25 15.8 L7 15.8 Z" fill="#6a7078" stroke="{INK}" stroke-width=".7"/>'
                + '<path d="M7.6 14.2 L24.4 14.2" stroke="#9aa0a8" stroke-width=".5"/>'
                + f'<circle cx="9" cy="14.7" r=".7" fill="#4a4e54"/><circle cx="23" cy="14.7" r=".7" fill="#4a4e54"/>')
        return svg("Driver's Rune, Bound: the carved tablet strapped in a metal band, its ring faintly lit.", body)
    body = ('<circle cx="16" cy="15.4" r="12" fill="#eef4ff" opacity=".28"/>'
            + tablet('#b2ada4') + '<circle cx="16" cy="15.4" r="6.4" fill="#ffffff" opacity=".55"/>'
            + '<circle cx="16" cy="15.4" r="4.6" fill="none" stroke="#d4e4f6" stroke-width="1.8"/>'
            + '<circle cx="16" cy="15.4" r="4.6" fill="none" stroke="#ffffff" stroke-width=".8"/>'
            + '<path d="M4.6 11 q-1.6 4.4 0 8.8 M27.4 11 q1.6 4.4 0 8.8 M2.6 9.6 q-2.4 5.8 0 11.6 M29.4 9.6 q2.4 5.8 0 11.6" fill="none" stroke="#ffffff" stroke-width=".7" opacity=".75"/>')
    return svg("Driver's Rune, Living: the tablet's ring alight, breathing light out of the stone.", body)


SLOTS = {'core': core, 'trim': trim, 'rune': rune}
FILES = {f'courser-{s}-{t}': (lambda fn=fn, t=t: fn(t)) for s, fn in SLOTS.items() for t in (1, 2, 3)}

if __name__ == '__main__':
    for name, fn in FILES.items():
        (OUT / f'{name}.svg').write_text(fn())
        print('wrote', OUT / f'{name}.svg')
