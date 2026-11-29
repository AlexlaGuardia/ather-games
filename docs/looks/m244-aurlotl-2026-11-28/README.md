# M244 sheet 28: Aurlotl's four AWAKENED forms (2026-11-29, OWNER PREVIEW)
Canon: CANON/world/spirits-species.md '**Aurlotl (Mana):** Aurlok (Champion) · Aurlysse (Virtuoso) · Aurlis (Ace) · **Aureth** (Enigma, pure)'.
Art LOCKED athernyx assets/stage3/117-120 (PRIVATE, read for shape + colour, never copied here; Magii #19149, Aureth picked by Alex 11-28).
Owner gallery rows #175-#178 (after Lumebear's), not in PUBLIC_FORMS. `line-sheet.jpg` = OUR renders only (the live Aurlotl, then the four,
true relative size, three-quarter idle over run). Private vs-locked sheet: /root/athernyx/assets/stage3/sheets/m244-aurlotl-awakened-vs-locked.jpg.

Each is the LIVE Aurlotl's sculpt (m202-manalotl-line-2026-11-26 tools/sculpt_aurlotl.py, imported, never edited) re-shaped by name in
`tools/sculpt_auraw.py`: her dome head, dark eyes, smile, blush, plume gills and the gold glyph panels (dbac3642's knot) stay.
| form | dial | rig | silhouette | aura (energy, M250) |
|---|---|---|---|---|
| Aurlok (Champion) | 4.4 | ground biped (rig_auraw.py = rig_arcaw.py) | STANDS: stocky barrel, gold pauldrons + gauntlets, fists, big plumes | none (PROP-STRIP 11-29: glyph circle on the ground stripped) |
| Aurlysse (Virtuoso) | 3.7 | ground biped | STANDS slender, arms flung out, one-foot dance idle, long frilled tail | three mana wisps looping round her (chest) |
| Aurlis (Ace) | 3.6 | lotl quadruped + halo (rig_auraq.py = rig_cragq.py) | long and low, plumes swept back, plume tail | streaks trailing behind her (halo) |
| Aureth (Enigma, pure) | 4.2 | ground biped | STANDS round and soft, crystal frills, amber eyes, no glyphs | belly glow + motes round the frills (chest + head) |

## Rebuild (memory gate each step; at most two sculpts at once)
```
cd tools; P=/tmp/vulnyx-spike/venv/bin/python
tools/coord.sh memgate 1200 900 'sculpt' && AURAW_FORM=<lok|lysse|lis|eth> $P sculpt_auraw.py <out>.glb <tris>   (lok/lis/eth 7000, lysse 7700; 4-12 min each)
AURAW_FORM=<lok|lysse|eth> $P rig_auraw.py <in>.glb <name>-rigged.glb ../<name>-metrics.json
AURAW_FORM=lis /opt/blender/blender -b -P rig_auraq.py -- auraw <in>.glb aurlis-rigged.glb ../aurlis-metrics.json
cp <name>-rigged.glb ../../../../public/open/spirits/
/opt/blender/blender -b -P ../../m244-croakarc-2026-11-28/tools/render_croak.py -- <rigged.glb> <dir>/<name>-three.png idle:0 three <7.4/dial> .75   (run:.3 -> -run.png; Aurlotl at dial 2.27)
python3 sheet.py <dir>      (line sheet + 160 px icons + the private vs-locked sheet)
```
## Known (for Alex)
1. Aurlis's art leaps in the air; ours walks on four legs. Her plume tail reads as spiky fronds, not the art's soft plume.
2. Aureth's crystal frills merge into two faceted fans (the art's blades are separate); her open grin barely shows; body 11.6k verts (frills).
3. Aurlysse's one-foot dance is her IDLE only. Aurlok's armour is part of the body (no separate prop).
4. Glyph panels are heavy geometry (eyes part ~35k tris on Aurlok / Aurlysse; glbs 0.9-1.5 MB).
5. Player-facing text: none (gallery rows show canon names only).
