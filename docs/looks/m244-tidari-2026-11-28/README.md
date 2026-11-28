# M244 sheet 24: Tidari's four awakened forms (owner preview)
Canon spirits-species.md 'Named, the Hovari line': **Tidari (Water):** Tidarok · **Nimbelle** (Virtuoso, pure) · Tidarvex · Tidareth.
Art: athernyx stage3 #141-#144 (LOCKED, Magii #19164), looked at, never traced, never in this repo. Same route as sheet 22 (Voltari, ef52ea1a).

- `tools/sculpt_tidaw.py <form> <out.glb>` runs the live m202-hovari-redo `sculpt_tidari.py` with checked text swaps (egg, wings FE, tail TF/TD,
  beak BK, thighs, eyes, coat) + a separate `aura` part (the motif as energy, M250), one bone per piece (`<form>-aura.json`).
- `tools/rig_tidaw.py <form>` runs the live `rig_hov.py` (24 bones, b_hover, idle / walk / run / sit / lie / glance), HOVER x 3.75 / grow so she
  hangs at Tidari's height. No dive (sheet 22's Voltarelle pitch is off for all four).
- `tools/render_tid.py` (Blender's own glTF importer = a second reader), `tools/sheet.py <frames>` = line-sheet.jpg + gallery icons.

| form | branch | grow | body | aura (energy) |
|---|---|---|---|---|
| tidarok | Champion | 4.9 | heaviest egg, short broad wings, thick legs, long heavy beak, darker coat | the splash she stands in: a crown of water spikes + ring under her, flung drops |
| nimbelle | Virtuoso (pure) | 4.6 | slim, long wide pale wings, a long narrow trailing tail | the mist she rides: soft flattened puffs below her, a few droplets |
| tidarvex | Ace | 4.4 | compact round bullet (her art is round), long straight beak, big eyes | a wake of droplets off her tail + two swirl trails |
| tidareth | Enigma | 4.5 | small and slim, long tail fan, pale wings | drips hanging under her, a falling drop, ripple rings below where it lands |

Not done / calls: Tidarok's and Tidareth's art STAND (in a splash / on a ledge); on the line's hover rig they hover (same call as Lumarkor and
Voltarok, Alex's queue). Tidarvex's art draws her beak wide open with a tongue; ours keeps the beak shut (no jaw bone on the hover rig).
Canon says an Ace is a thin dart; the locked art draws Tidarvex round, so the art won (compact body, the speed is in the wake).
