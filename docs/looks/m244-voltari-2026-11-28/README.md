# M244 sheet 22: Voltari's four awakened forms (owner preview)
Canon spirits-species.md 'Named, the Hovari line': **Voltari (Storm):** Voltarok · Voltarelle · **Fulvex** (Ace, pure) · Voltareth.
Art: athernyx stage3 #133-#136 (LOCKED, Magii #19164), looked at, never traced, never in this repo. Same route as sheet 19 (Lumari, be8ffef3).

- `tools/sculpt_voltaw.py <form> <out.glb>` runs the live m202-hovari-redo `sculpt_voltari.py` with checked text swaps (egg, wings FE, tail TF/TD,
  beak BK, thighs, eyes, coat) + a separate `aura` part (the motif as energy, M250), one bone per piece (`<form>-aura.json`).
- `tools/rig_voltaw.py <form>` runs the live `rig_hov.py` (24 bones, b_hover, idle / walk / run / sit / lie / glance), HOVER x 3.75 / grow so she
  hangs at Voltari's height; Voltarelle's body pitched nose-down 0.75 rad (her art: diving through her hoop), the hoop on the unpitched hover bone.
- `tools/render_volt.py` (Blender's own glTF importer = a second reader), `tools/sheet.py <frames>` = line-sheet.jpg + gallery icons.

| form | branch | grow | body | aura (energy) |
|---|---|---|---|---|
| voltarok | Champion | 4.9 | heaviest egg, short broad wings, thick legs, down-curved beak | two forked lightning feelers off the crown, shoulder shards |
| voltarelle | Virtuoso | 4.6 | long narrow trailing tail, dives nose-down | a pale hoop round her + one spark |
| fulvex | Ace (pure) | 4.4 | thin dart, long narrow wings, long straight needle beak | two ghost after-images at her flanks |
| voltareth | Enigma | 4.5 | round puff, stubby wings, tiny tail, beak pointing UP, frosted coat | sparks drifting round her |

Not done: Voltareth's art is see-through/iridescent; ours is a pale frosted coat (no transparency in the glb pipeline). Voltarok's art STANDS on a
rock; on the line's hover rig she hovers (same call as Lumarkor, Alex's queue).
