# M244 sheet 18: Marlotl's four AWAKENED forms (2026-11-28, OWNER PREVIEW)
Canon: CANON/world/spirits-species.md '**Marlotl (Water):** Marlothar · **Marnami** (Virtuoso, pure: a big-bellied water-dragon build, dragon = analog only)
· Marlivex · Marleth' (ledger #089-092; src drafts champion_02 / virtuoso_02 / ace_01 / enigma_02 per the ledger). Art LOCKED athernyx
assets/stage3/089-092 (PRIVATE, read for shape + colour, never copied here). Owner gallery rows #135-#138 (after Tidemere's), not in
PUBLIC_FORMS. `line-sheet.jpg` = OUR renders only (the live Marlotl at dial 1.4, then the four at true relative size, three-quarter idle
over run). Private comparison: /root/athernyx/assets/stage3/sheets/m244-marlotl-awakened-vs-locked.jpg.

Each is the LIVE Marlotl's sculpt (m202-marlotl-v2 tools/sculpt_marlotl_v2.py, imported, never edited) re-shaped by name in
`tools/sculpt_marlaw.py`: her dome head, gentle smile, blue-ring eyes, webbed gill frills, crest, paddle tail, spots and teal stay on all four.
All four stay on four legs (the art: each a sprawled axolotl) on `tools/rig_marlq.py` (= sheet 16's rig_cragq.py: the live rig_lotl.py + a
'halo' bone; one change, the run plants its paws 4 mm up because her webbed fingers reach past the paw joint).
| form | dial | silhouette | motif (aura, ENERGY per M250) |
|---|---|---|---|
| Marlothar (Champion) | 1.85 | broader, big raised spiky frills, a tall saw-tooth crest, an OPEN roaring mouth | none (PROP-STRIP 11-29: the splash arcs + ripple rings on the ground were stripped) |
| Marnami (Virtuoso, pure) | 1.9 | the heavy barrel: a big pale belly hung low, a heavy back, blunt snout, three dorsal sails, gills mostly lost, a small tail fin | none (PROP-STRIP 11-29: the ripple rings on the ground were stripped) |
| Marlivex (Ace) | 1.75 | slim and glassy: narrower, longer, a brighter paler coat, long frills swept back + up, pale rib bands across her belly | light streaming back off her frills (head) |
| Marleth (Enigma) | 1.8 | long and fine: longer, long frills | long gill ribbons hanging down like rain (head) |

Sizes (M249): Marlotl was not sized by Alex (formGrow 1.4 at HEAD), so the dials sit ~1.3x hers, as Craglotl's did before her x2.0 follow.
MARLOTL_AW_DIAL joins gallery-size AWAKENED_DIALS so Copy values prints them.

## Rebuild
```
cd tools; P=/tmp/vulnyx-spike/venv/bin/python
MARLAW_FORM=<thar|nami|vex|leth> $P sculpt_marlaw.py ../build/<form>.glb 6500        (5-8 min each)
MARLAW_FORM=<form> /opt/blender/blender -b -P rig_marlq.py -- marlaw ../build/<form>.glb ../build/<name>-rigged.glb ../<name>-metrics.json
cp ../build/<name>-rigged.glb ../../../../public/open/spirits/
/opt/blender/blender -b -P ../../m244-croakarc-2026-11-28/tools/render_croak.py -- <rigged.glb> <dir>/<name>-three.png idle:0 three <3.0*1.4/dial> .62   (run:.3 -> -run.png)
python3 sheet.py <dir>
```
## Known (for Alex)
1. Marlothar's art leaps out of the water; ours stands in a ring of splash arcs (energy, on the ground, never in front of her).
2. Marnami's art SITS up tall like a seal; ours keeps four legs (the lotl rig) with the heavy barrel + pale belly; her tail does not curl.
3. Marlivex's art is see-through with visible ribs; ours is a paler, brighter coat with pale rib bands (the body is not transparent).
4. Marleth's art has many fine tail threads; ours has none (threads() is in the sculpt, but every decimation of them broke the closed one-piece body). Her rain ribbons carry the motif.
5. Bodies not watertight after decimation (as the live line), rigs clean. Player-facing text: none (gallery rows show canon names only).
