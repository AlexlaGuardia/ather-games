# M244 sheet 24 REDO: Tidari's four awakened forms (owner preview)
Alex 11-28: "too alike" (the first pass, docs/looks/m244-tidari-2026-11-28: four teal hummingbirds in one pose). Redone from the locked art
(athernyx stage3 #141-#144, looked at, never in this repo) so each reads apart by SILHOUETTE: her art's pose held in idle + one body idea.

| form | art read | redo (sculpt_tidaw.py / rig_tidaw.py IDLE_POSE) |
|---|---|---|
| tidarok | big wings flung up in a V, spiky crest, stands in a splash, short tail | spiky crest (no crown drop), the biggest egg, long broad blades RAISED in a V, slow heavy beat, chest up, short tail; no aura (PROP-STRIP 11-29: her splash crown under her stripped) |
| nimbelle | slim glider, wings spread flat and long, body tipped up, beak to the sky, long fan tail, mist | no crown piece, slim, the longest blades spread FLAT (shallow glide flutter), body pitched up, a long fanned tail; droplets in the air (PROP-STRIP 11-29: the mist below her stripped) |
| tidarvex | a round ball, beak OPEN with the tongue out, blush, drop on her crown | near-round egg, a static open lower jaw + pink tongue on her head (eyes mesh), pink blush, lopsided fast beat, tipped forward; short level fan; wake aura |
| tidareth | perched still, wings FOLDED, long tail fan, dripping into a puddle | wings FOLDED along her flanks (the line's sleep fold), hanging still and upright, long tail fan; drips hanging on her chest (PROP-STRIP 11-29: the falling drop + ripple rings under her stripped) |

Walk / run / sit / lie stay the Hovari line's flight. Rig, grow and hover height unchanged (Hovari 24-bone rig, HOVER x 3.75 / grow).
Still not done: Tidarok and Tidareth STAND in their art; here they hover (the line's rig). Run the sculpts with a python that has trimesh
(/tmp/vulnyx-spike/venv/bin/python) through `tools/coord.sh memgate 1200 900`; tidareth's tail fan made a handle at td (0,-.10,-.40), keep (0,-.24,-.34).
sheet.png = the four from the PROD owner gallery (idle). The art-vs-model sheet is private: /root/athernyx/assets/stage3/sheets/m244-tidari-redo-art-vs-prod.jpg.

RING 2026-11-29 (Alex 11-29 04:5x "a floating ring she sits in / holds onto, since she is not flapping her wings"): Tidareth (#170) gets an upright water hoop on her PELVIS bone (aura, M250 energy) with a winding strand + 3 drips off its bar; her feet hold still curled on the bar in every clip (rig_tidaw IDLE_POSE feet=-.12). Body/eyes/shimmer byte-identical; hover_low unchanged (her tail stays lowest), hover_top 4.545 -> 4.597. Before/after: docs/looks/tidareth-ring-2026-11-29/before-after.png
