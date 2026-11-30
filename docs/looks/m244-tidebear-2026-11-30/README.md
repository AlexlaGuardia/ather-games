# M244 sheet 31: TIDEBEAR's four AWAKENED forms (2026-11-30, PUBLIC). The second Dewbear-line sheet.
Canon spirits-species.md 'Named, the Dewbear line': **Tidebear (Water):** Tidebrok · **Hibernyx** (Virtuoso, pure; ruled 2026-07-05) ·
Tidebvex · Tidebmyr. Locked art = athernyx assets/stage3 093-096 (Alex 'yes x 24', ad52199; looked at, never traced, never in this repo).
`line-sheet.jpg` = OUR renders only, tri counts over each: the live Tidebear (dial 2.3), then the four at true relative size (dial / 4.0),
three-quarter idle over front idle. Private side-by-side vs the locked art: athernyx assets/stage3/sheets/m244-tidebear-awakened-vs-locked.jpg.

## The break-out: the slug column cracks and an ice bear steps out (sheet 27's pipeline, unedited)
- `tools/sculpt_tidebaw.py <form>` imports sheet 27's sculpt_lumaw.py (bear(), eyes(), Geo, finish, make) and hands it four new bodies;
  `tools/rig_tidebaw.py` = rig_lumaw.py with the sculpt module renamed (24-bone quadruped plan, walk / run / idle / sit / lie).
- Budget (hub 11-30): body + aura <= 19k tris, eyes excluded. No decimation pass needed.

| form | branch | dial | body + pose | motif (aura, energy) | body / aura / eyes tris |
|---|---|---|---|---|---|
| tidebrok | Champion | 3.6 | the frost bruiser: barrel chest, crystal pauldrons, ice shards up her back and crown, crystal cuffs on all four legs, a pale chest | cold light where the ice breaks out, chest chevrons | 10400 / 864 / 8640 |
| hibernyx | Virtuoso, PURE | 4.0 | the ice-titan (canon: colossal): the biggest, tall and round, big round head, blue eyes, a small smile, pale facets, a flame swirl on her belly | the swirl's three tongues + six snowflakes hanging round her shoulders | 12666 / 720 / 8640 |
| tidebvex | Ace | 3.3 | the sprinter: head low and forward, eyes shut in a grin, blush, a frost mane of spikes swept back off her neck and down her back | light along every spike, frost streaks | 8892 / 1152 / 1056 |
| tidebmyr | Enigma | 3.4 | calm, heavy, four legs, eyes shut, blush, a tall crest of ice crystals along her spine | the crest lit from inside, four motes over it | 9570 / 704 / 1056 |

## Rough / for the hub look
1. All four walk on FOUR legs (the line's plan, as sheet 27). Art: Tidebrok and Hibernyx stand upright, Tidebvex is mid-stride upright.
   A biped rig for the Dewbear line is a rig slice of its own (sheet 27 carries the same note).
2. Left out on purpose (prop-strip / echo-strip law: a move, not her body): Tidebrok's frost breath, Tidebvex's ice spray off the ground,
   Hibernyx's rainbow (a backdrop).
3. Hibernyx's facets are colour patches (the mesh is smooth-shaded), not cut planes.
4. Player-facing text: none added (names = the canon line word for word, read by spirit-tidebearaw.test against the canon file).

## Polish 2026-11-30 (hub look: SHAPES PASS, COLOUR + DETAIL FAIL)
- COLOUR: the first build read slate-GREY. Cause: three.js and Blender read a glb's COLOR_0 as LINEAR and show it through sRGB, so the
  hex written as the colour you want to see comes out lighter and greyer (display sat 0.17-0.20). PAL is now written in DISPLAY hex and
  `disp()` stores the linear byte: deep-teal creases #2ea4bd .. frost-white tops #bdeff5, pale belly #d8f8fb, ice-clear shards #c4f5fd.
  Display mean body colour now sat 0.29-0.34, hue 190 (art body #9fdfe8 = 0.31); spirit-tidebearaw.test asserts sat >= 0.27 + cyan hue.
- Hibernyx: real FACETS (`finish_tb`: the body below the head cut into ~60 cells, each pressed onto one plane, flat-shaded, five tones
  from a shade darker to a lift lighter); the belly is ONE curling flame-shaped swirl (the aura stripes are gone; the snowflakes stay).
- Tidebvex: a fan of 30 ice shards in 10 rows from behind the ears down the back, the rear rows swept flat. Tidebmyr: a 15-shard spire crest.
- Tidebrok: layered chevron plates on the chest (soft ridge per plate, every plate edged teal), a 5-shard shoulder cluster and a
  3-shard forearm cluster; the chest cracks are gone.

## Rebuild
```
cd tools; uv run --no-project --with numpy,scipy,trimesh,fast_simplification,networkx python sculpt_tidebaw.py <form> ../build/<form>.glb
/opt/blender/blender -b -P rig_tidebaw.py -- <form> ../build/<form>.glb ../build/<form>-rigged.glb ../<form>-metrics.json
/opt/blender/blender -b -P ../../m244-lumebear-2026-11-28/tools/render_lum.py -- ../build/<form>-rigged.glb ../build/fr/<form>-three.png idle:0.1 three 2.0 .62   (and front; also the live tidebear-rigged.glb)
python3 sheet.py ../build/fr      (line sheet + tri labels + icons + the private vs-locked sheet); copy the rigged glbs into public/open/spirits/
```
