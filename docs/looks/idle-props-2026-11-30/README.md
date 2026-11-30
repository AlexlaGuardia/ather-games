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

## s2, 2026-11-30 (M314, WIRED: sprites-M314s2)
Alex 11-30: "a crouch or wing-flare on the strike (pose over prop), wire her". `tools/build_idle_bolts_s2.py` writes the LIVE
public/open/spirits/voltowrak-rigged.glb from the m244 sheet-10 glb (old BIN = byte prefix, asserted).
- **Pose:** she gathers 1.9-2.3 s (pelvis drops 3.4 cm glb, hunch, chest + head dip), FLARES on the strike (wings thrown up/out, tips
  flicked, tail up), kicks on the re-strike, settles 4.6-5.7 s as the bolts are drawn away. Legs solved per key (hip + shin pitch IK,
  foot re-aimed to the idle's world turn): her soles stay planted (0.35 mm). Outside 1.85-5.8 s every bone = the live idle (0.000 mm).
- **Glow:** the bolts are merged INTO her `aura` mesh (her 295 aura verts first, unchanged) because the game draws only body / eyes /
  the glow part; Voltowrak's look now has `energy: true` (M250: see-through, additive, crackle), which also applies to her crest + shards.
- **Wiring:** any glb clip named `idle_<x>` plays as her idle every 3rd idle loop (spirit-rig `idleVariant`, spirit-rig-body swaps at
  the loop seam). No per-spirit code: the next prop-library spirits only need their clip.
- **Bones:** 30. three r183 skins from a float bone TEXTURE (skinning_pars_vertex: `uniform highp sampler2D boneTexture`, no uniform
  array, no maxBones), so the limit is texture size (30 bones = a 12x12 texture; WebGL2 / UHD 630 MAX_TEXTURE_SIZE 16384) and
  JOINTS_0 uint8 (255). 30 is fine.
- three-check-s2.mts ALL PASS (two s1 asserts MOVED: 'body pose = idle' -> 'body = idle outside the pose window' + 'posed on the strike';
  new 'feet planted' = her soles). voltowrak-idle-bolts-s2-blender.jpg = Blender's importer, t = 1.0 / 2.15 / 2.6 / 3.6 / 4.9 / 5.6 s.

## Roll-out #2, 2026-11-30 (M314, Alex "looks good, roll out": sprites-M314-next): LUMINTHAR (#71) `idle_forks`
Picked from the prop library because her prop is the same kind of move as Voltowrak's (her own lightning, forking down from under her) and
reads as a cast with no new rule; the copies (Vulnavex / Arcvex / Vulnoris / Vulnisk / Croakavis / Arcet) need a "copies run with her" move.
`tools/build_idle_forks_luminthar.py` writes the LIVE public/open/spirits/luminthar-rigged.glb from her stripped glb at 878eaa04 (old BIN =
byte prefix, asserted; body / eyes / lamp unchanged). Metrics: luminthar-idle-forks.json. Blender key frames: luminthar-idle-forks-blender.jpg.
- **Prop:** her seven forks + a branch each (prop-library luminthar-lightning-forks.glb, 910 tris) on seven bones b_fork0..6, children of
  b_hips (they were rigid on her hips), rest scale 1e-3; merged INTO her `aura` mesh after her lamp's 282 verts. Bones 19 -> 26.
- **Clip:** `idle_forks` = TWO of her idle loops (4.8 s; every idle channel resampled on her own keys, so it is the idle outside 0.88-4.25 s).
  The forks strike out one after another from 1.32 s, crackle (scale + yaw flicker), re-strike at 2.25 s, are drawn back up by ~3.5 s.
- **Pose (pose over prop):** she draws up and back (hips rise 6 cm glb, chest arches, arms + antennae lift) 0.9-1.3 s, then throws the forks
  down (chest / head bow to look at them, arms flung down + out, wings flared), a kick on the re-strike, and settles 3.0-4.2 s. A hoverer: no feet.
- **Floor:** each fork's y scale is solved per frame from where her hips are (bob + pose) so every tip lands ON her gallery floor (her hover
  low 1.792 + 4 mm) and never through it (y scale 0.32-1.19). In the world she hangs ~1.35 m up, so the forks end in the air under her.
- **Glow:** Luminthar's look gets `energy: true` (M250 crackle, no new shader); it also hits her lamp (her aura was her lamp alone).
- Test: src/app/shimmer/open/ather/spirit-idle-forks.test.ts 12/0 (the real body: plain idle forks away, loop 3 idle_forks its whole 4.8 s,
  forks out ~1/3, tips on the floor, body = idle outside the window and posed inside, seams no pop). Mutations red: floor -3 cm, no pose, no put-away.

## Roll-out #3, 2026-11-30 (M314, the first COPY prop; Alex 11-30 "Copies run beside, fade": sprites-M314-copies): VULNAVEX (#53) `idle_copies`
`tools/build_idle_copies_vulnavex.py` (run under `uv run --offline --with fast_simplification --with scipy --with numpy`, behind memgate; deterministic,
same md5 twice) writes the LIVE public/open/spirits/vulnavex-rigged.glb from her echo-stripped glb at 878eaa04 (old BIN = byte prefix, asserted;
body / eyes unchanged). Metrics: vulnavex-idle-copies.json.
- **Copies:** her body (9408 tris) decimated to 3500 tris each (fast_simplification), skin weights from the nearest body vertex, tinted her gold
  (pale gold 255,232,150 x 0.78-1.0 of her own shading: drawn additive, the first deeper gold read muddy olive on prod). Each rides its OWN copy of her 24-bone skeleton (b_e0_* / b_e1_*, under b_e<k>_root, a child of b_root),
  REST scale 1e-3, so no other clip shows them. Both are merged into a NEW `aura` mesh (the game draws body / eyes / glow part only).
- **Translucent:** her look gets `energy: true` (M250: see-through additive + crackle) and glow lo/hi 1.0/1.5 (the usual 0.35/0.7 read muddy olive on prod: two body-sized additive copies need the brighter emissive). She had no aura before, so it touches only the copies.
- **Fade:** the material cannot fade per copy, so a copy fades by SCALE + SLIDE: it grows out of her body as it slides out (full size only once
  clear of her), and at the end it slides back into her and shrinks to 1e-3. No new shader, no vertex-colour animation.
- **Move:** one idle loop (4.8 s). Copy 0 peels off her right at 0.75 s, copy 1 her left at 1.05 s; each runs ~1.2 laps of an ellipse round
  her (1.0 x 1.65 glb, centred on her middle), legs on her RUN clip at the phase their feet cover (stride = clipV.run x run length x 0.86),
  heading = real velocity, root takes the run's bounce; copy 1 = copy 0 turned half way round her, so they chase (a mirrored pair met head-on).
  Back in her by 3.35 / 3.65 s. Out at full size ~49% of the loop.
- **Pose (pose over prop):** a quick head-up flinch as the first peels off, then neck + head yaw follow the copies (low-passed, up to 0.86 rad,
  looks ahead when they are behind her), tail up + swish while they run, settled by 4.3 s. Only neck / head / tail move: every leg hangs off
  the pelvis / chest, so her paws = the idle's (0.000 mm).
- **Budget:** tris 10376 -> 17376 (+7000 aura), bones 24 -> 72 (bone texture, fine), glb 409 KB -> 754 KB.
- Test: src/app/shimmer/open/ather/spirit-idle-copies.test.ts 28/0 (the real body: plain idle copies away, loop 3 idle_copies, copies run
  round her clear of her body box >2 cm, on the ground, legs moving, peel out of + fade back INTO her, paws planted, head turns, seams no pop).
  Mutations red: no fade back (2), copies sunk 3 cm (ground), the swish moved onto her chest (paws 23 mm). spirit-awakened vulnavex asserts
  MOVED (no copies -> copies resting at 1e-3 keyed by idle_copies only); m244-awakened-check NO_AURA drops vulnavex.
