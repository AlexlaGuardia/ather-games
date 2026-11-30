# Idle props s1, 2026-11-30: PROOF, NOT WIRED (Voltowrak #127, `idle_bolts`)

Alex 11-29: the props stripped off the awakened bodies (docs/looks/prop-library-2026-11-29) come back as per-spirit IDLES. This is the
first one: Voltowrak's ground lightning (the five bolts forking from under her to the ground) is **summoned, crackles, and is put
away again** inside one idle loop. It is never worn the whole time. Nothing in public/ changed and nothing in the game reads this file.

| file | what |
|---|---|
| voltowrak-idle-bolts.glb | the live voltowrak-rigged.glb (byte-identical to public/open/spirits/ at build) + the prop + the clip `idle_bolts` |
| voltowrak-idle-bolts-sheet.jpg | 12 key frames (three-quarter) + 4 front, Blender's own glTF importer (a second reader) |
| voltowrak-idle-bolts.gif / .mp4 | the 7.5 s loop, 90 frames |
| voltowrak-idle-bolts.json | build metrics |
| tools/build_idle_prop.py | `python3 tools/build_idle_prop.py`: edits the glb, no re-sculpt (the old BIN chunk is kept as a byte prefix, asserted) |
| tools/three-check.mts | `npx tsx docs/looks/idle-props-2026-11-30/tools/three-check.mts`: three's GLTFLoader + AnimationMixer |
| tools/sheet.py | sheet + gif + mp4 from the render_owl.py frames (render command below) |

**The clip.** `idle_bolts` = her live `idle` channels (the same accessors, so her body pose is the live idle to 0.000 mm) + one scale and
one y-rotation track per bolt. 7.5 s, her idle's length. Each bolt has its own new bone (b_bolt0..4, children of b_root) at the bolt's
top under her belly: at 2.3 to 2.6 s the five strike out of her one after another (0.12 s ease-out), they flicker (scale 0.9 to 1.0,
+-8 deg yaw) and re-strike once at 3.55 s, then from 4.7 s they are drawn back up into her (0.22 s each, gone by 5.1 s). Out 37% of the
loop. The bolt bones' REST scale is 1e-3, so every clip with no bolt track (idle, walk, run, sit, lie, glide) keeps the prop away.
The sculpt kept the prop at FLOOR .085 glb (4 cm over the ground); at full strike the bolt is stretched in y (x1.76 to 1.85) so the tips
land ~3 mm over the ground.

**Budget.** body 10080 / eyes 1174 / aura 530 tris and their vertex data unchanged; the prop is its own skinned mesh `prop`, +1000 tris
(520 verts, its own COLOR_0 from the library glb). Bones 25 -> 30. glb 483 KB -> 548 KB.

**three-check (ALL PASS):** live clips all present + idle_bolts 7.5 s = idle · her mesh unchanged · the plain idle keeps the prop away
(longest bolt 0.29 mm) · body pose = live idle (0.000 mm) · ground: lowest of body + eyes + aura + prop over 76 frames +1.0 mm · prop away
at the seam (0.30 mm) · prop out mid-clip 27/76 frames, longest bolt 30 cm, lowest tip 3.3 mm · seamless loop (0.000 mm). Mutations:
tips sent to -0.02 glb -> ground FAIL (-9.4 mm); no put-away -> seam + out + loop FAIL (3). The check plays LoopOnce + clamp: under
LoopRepeat, setTime(duration) wraps to 0 and the seam check compared frame 0 with itself (caught by the second mutation).

**Render:** `/opt/blender/blender -b -P docs/looks/m244-voltowl-2026-11-28/tools/render_owl.py -- voltowrak-idle-bolts.glb <out.png>
idle_bolts:<t>,... three 2.4 0.45` (and `front`), behind `tools/coord.sh memgate 1200 900`.

**Not done / for slice 2:** wiring (the game would need to pick `idle_bolts` for her idle, or the clip renamed `idle`), the 30-bone count
against the game's skinning limit, a glow on the bolts (the game's aura material, here flat vertex colour), and a pose beat with it
(the 11-28 rule: pose over prop): her body plays the plain idle under the strike; a crouch / wing-flare on the strike is the next call.
