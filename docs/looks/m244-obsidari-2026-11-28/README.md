# M244 sheet 23: Obsidari's four awakened forms (owner preview)
Canon spirits-species.md 'Named, the Hovari line': **Obsidari (Earth):** **Geothar** (Champion, pure) · Obsidaya · Obsidis · Obsidmyr.
Art: athernyx stage3 #137-#140 (LOCKED, Magii #19164), looked at, never traced, never in this repo. Same route as sheet 22 (Voltari, ef52ea1a).

- `tools/sculpt_obsaw.py <form> <out.glb>` runs the live m202-hovari-redo `sculpt_obsidari.py` with checked text swaps (egg, wings FE, tail TF/TD,
  beak BK, thighs, eyes, coat, belly) + a separate `aura` part (the motif as energy, M250), one bone per piece (`<form>-aura.json`). All four
  art pieces have a long needle beak, so every form gets a longer beak than Obsidari's short one.
- `tools/rig_obsaw.py <form>` runs the live `rig_hov.py` (24 bones, b_hover, idle / walk / run / sit / lie / glance), HOVER x 3.75 / grow so she
  hangs at the line's height. No pitch on any of the four.
- `tools/render_obs.py` (Blender's own glTF importer = a second reader), `tools/sheet.py <frames>` = line-sheet.jpg + gallery icons.

| form | branch | grow | body | aura (energy) |
|---|---|---|---|---|
| geothar | Champion (pure) | 4.9 | heaviest egg, short broad wings, thick legs | obsidian armour plates on chest + shoulders, a green gem in each |
| obsidaya | Virtuoso | 4.6 | round and settled, long narrow trailing tail | green crystals at her back (PROP-STRIP 11-29: the cradle of energy rings under her was stripped) |
| obsidis | Ace | 4.4 | thin dart, long wings, long straight needle beak | a prism wing (three light bands) behind each wing, on the wing bone; green gem flecks |
| obsidmyr | Enigma | 4.5 | round puff, stubby wings, tiny tail, mottled moss-green coat | gems floating in a loose crown over her head |

Not done: Geothar, Obsidaya and Obsidmyr's art stands or sits (Obsidaya in a bowl); on the line's hover rig they hover (same open call as
Voltarok / Lumarkor, Alex's queue). Obsidis's art wing is iridescent; ours is three opaque light bands (no transparency in the glb pipeline).
