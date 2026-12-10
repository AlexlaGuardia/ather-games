# M535 s1: Hollis gets a body (pose / look brief)

> Alex 12-10: yes, Hollis gets a body. Today he is a voice: his door talks, and the act-4 talk camera aims at an empty
> spot beside the manatech door (M523 s4 note: `door-folk.ts` `isTalkDoor` leaves out `front:manatech`, so no figure
> stands there). This is the brief only. No game code, no new canon. World lane, world-M535, 2026-12-10.

## 1. Who he is in canon (settled)

| fact | source |
|---|---|
| An **Alkin** who keeps **the manatech shop in Rune Hold** (1672). Builds parts and machines to order for Marks, sometimes from rare materials the keeper brings. Named because the keeper keeps coming back. | `CANON/glossary.md:194` |
| Named HOLLIS by Alex 2026-11-18. The shop keeps the plain name, *the manatech shop*. | `CANON/game/ather-rework-2026-11.md:154`, `CANON/game/ather-opening-chain-script.md:152` |
| First sight of him (signed Unit 3): *"A counter crowded with half-built things. Someone bent over a casing, a lens screwed into one eye."* | `CANON/game/ather-opening-chain-script.md:84`, shipped as `src/app/shimmer/open/shared/hollis-lines.ts:18` |
| Act 4 (signed 12-10c): *"He looks up from a casing, lens still screwed into one eye."* So: **he**, and the lens is his working look. | `CANON/game/shimmer-lines-batch-2026-12-10c.md:16`, shipped as `act4-hollis-lines.ts:14` |
| Ambient bark: *"Don't touch that. It's still hot."* Something he made is still warm beside him. | `hollis-lines.ts:29` (signed Unit 3 barks) |
| Voice: plain trade talk, short sentences, no warmth spent (*"That's the price. No credit."*). | `12-10c.md:5`, `hollis-lines.ts:23` |
| Look law for every Rune Hold Alkin: human-like, weathered, working people, **coded by trade, never by colour**, no aura, soul-colour only when a rune fires. In the smithing town: soot, leather aprons, forge-reddened hands. Small pointed ears. | `CANON/world/rune-hold.md:102-105`, `CANON/design-briefs/keepers.md:7-8, 25-29, 37` |
| Rune Hold's flavour: *"Inventors tinkering with mana-tech prototypes."* | `CANON/world/rune-hold.md:17` |

## 2. Canon gaps (NOT invented here; sent to Magii)

1. **Age look.** Adult or elder? Keepers skew elder, townsfolk are "younger and more varied" (`keepers.md:29`). Alkin do not age (`keepers.md:35`), so this is look only.
2. **Build.** Height and girth (Greg is ruled round and short; Hollis has nothing).
3. **Hair / beard.**
4. **Clothes beyond the town code.** Is he a leather-apron man like the smiths, or does manatech read differently (a shop coat, tool roll)? Palette.
5. **The lens.** Two signed scenes put it *in his eye while he works*. Is it a permanent part of his look (always worn), or a working tool he can push up / take out? Which eye is Jin's.

Until ruled, s2 ships on **placeholder colours inside the townsfolk law** (an apron, soot, warm earth tones), exactly as every unnamed door folk does today (`folk-model.tsx:8-10`), and the lens as signed.

## 3. The figure pipeline it reuses

- **Rig:** the door-folk figure. `src/app/shimmer/open/shared/folk-model.tsx` (`FolkModel`, `FolkLook`, `NAMED_LOOKS`, `poseFolk`) on `folk-figure.ts` (the NPC builder: 3 skinned draws, toon ramp, one NPC ink). Same rig as Veyra at the Station (`VEYRA_LOOK`, M421) and every runesmith / clerk at a door. Greg is his own figure (`greg-figure.ts`, locked look); Hollis does not need that.
- **Rig limits that shape the poses:** six joints (`body, head, armL, armR, legL, legR`, `friend-figure.ts:12`). Arms are one piece with mitten hands: **no elbows**, so folded arms or hands on hips are out without new joints.
- **Placement:** `src/app/shimmer/open/continent/door-folk.ts`. `standOf(door)` puts a talker 0.8 m out from the door and 1.5 m to its left, turned to where the keeper stands (1.6 m out). `door-folk-scene.tsx` draws the ones within 80 m. Hollis = add `front:manatech` to `isTalkDoor`, map it to look `hollis`, name `Hollis` in `standOf`.
- **Gate:** his body must follow his door. `page.tsx:1589` hides `front:manatech` while the repair chain is off; the act-4 marker still points at the door for a newborn (M523). s2 draws him whenever the door or the act-4 Hollis step is live, never as a lone figure in front of a hidden door.
- **Talk / idle:** `useNpcFace` already turns a door folk to the keeper in a talk; `IDLE_DOOR` (`npc-idle.ts:132`, r 0.6 m) lets him step about. Talk action = `talk` (right hand making the point).

## 4. The camera mark for act 4

Today `openDoor('front:manatech')` sets `talk.at = headOf(standOf(d))` and `talk.face = faceOf(standOf(d))` (`page.tsx:1841-1844`); the talk camera aims at `talk.face`. That point is **exactly where `standOf` will put his body**, at `FOLK_EYE_Y` (1.455 m) over the door step's ground, bubble anchored at crown + 0.45 m. So the mark needs **no move**: put the body on `standOf(d)` and the camera finds his face.

Two conditions keep that true:
- **Eye height.** `faceOf` uses the standard `FOLK_EYE_Y`, not the look's `build.height`. If the Magii ruling makes him short (Greg is 0.9), s2 must scale `faceOf`/`headOf` by the look's height (a `Talker.eyeY`), or the camera aims over his head. With `build.height` 1 nothing changes.
- **Idle drift.** With `IDLE_DOOR` he may stand up to 0.6 m off his post; `npc-idle` walks him home when the keeper comes near, so he is on the mark when E is pressed. Option A below sets r 0 (he works at his post).
- **Proof for s2:** `scripts/m523-hollis-act4-check.mts --face` (play-M523s4, 60e1d3105) already steps the keeper out in front of his stand spot facing the shop; its shot c must show his face under the HOLLIS bubble, frame centre. Add an assert that `__doorFolk.drawn()` includes `front:manatech` during the talk.

## 5. Pose / look options (words; pose over prop)

All three share the base: placeholder townsfolk colours (apron, sleeves pushed up, soot on the hands), the **lens** as a new `FolkLook` part (one small disc over one eye, a `specs`-style addition to `folk-figure.ts`), standing on the `standOf` mark.

### A. "Bent over a casing" (the signed scene, made visible)  · lane's lean
- **Stance:** at his door, shoulders rounded forward, head down, weight even. He is working, not waiting for you.
- **Hands:** both arms forward and in, mittens meeting at chest height round a small casing. A tiny idle jitter, as if turning a screw.
- **The talk:** E switches him to `talk`, the head comes up to level and the face turns to you. That is literally *"He looks up from a casing, lens still screwed into one eye."*
- **Silhouette:** a hunched figure, elbows-out curve, one bright disc where an eye is. Reads "busy craftsman" from the street.
- **Cost:** base + a new `FolkAction` `work` in `poseFolk` (both arm pitches ~-1.0 and swung in, head pitch down ~0.35) + the casing (one small cylinder in the body group in front of the chest; no hand joint needed since both arms aim at it) + `IDLE_DOOR` r 0 for him. ~1 slice. Camera mark unchanged (he straightens in the talk).

### B. "Leaning on his door frame" (the shopkeeper who has heard it all)
- **Stance:** upright, one shoulder against the door frame, weight on one leg.
- **Hands:** the near arm raised along the frame, the other hanging, holding a rag. Lens pushed up onto the brow.
- **Silhouette:** an L against the door, a disc on the forehead. Reads *"No credit."*
- **Cost:** base + a `lean` action (one arm up ~2.0 out, a body roll) + a per-door stand spot **at** the frame instead of 1.5 m beside it (`standOf` changes for one door, and the frame position differs per building: a lean into air is the risk) + the lens's second position (on the brow, needs the gap-5 ruling). The camera mark moves with him; `m523 --face` must re-aim. ~1.5 slices.

### C. "Holding it up to the light"
- **Stance:** upright, head tipped back a little, eye to the lens.
- **Hands:** right arm raised high in front, a small part held up to the sky; left arm hanging.
- **Silhouette:** a figure with one arm high and a dot at its tip. The clearest shape at range of the three.
- **Cost:** base + an `inspect` action (armR pitch ~-2.4, head pitch up) + the part attached to the right arm's joint (it has to ride the arm, not the body). On talk the arm comes down, the head levels. ~1 slice. Camera mark unchanged.

## 6. Lean and why

**A.** It is the only option whose pose is already *signed text*: Unit 3 and the 12-10c act-4 scene both describe him bent over a casing with the lens in his eye, and the act-4 talk opens with him looking up. The figure then *performs the scene box* instead of standing beside it. It keeps him on the existing `standOf` mark (the act-4 camera needs no move), needs no per-door geometry (B's risk), and the prop is the one object canon puts in his hands. C reads better at distance; if Alex finds A too small from the street, C is the cheap second.

## 7. s2 plan (if A is picked)

1. `folk-model.tsx`: `NAMED_LOOKS.hollis` (placeholder colours inside the townsfolk law), `lens` part, `work` action. Unit: `folk-figure.test.ts` lens present only for `hollis`; `poseFolk` work pose bounds.
2. `door-folk.ts`: `front:manatech` in `isTalkDoor`, look/name; `door-folk-scene.tsx` gate with the door. Unit: `door-folk.test.ts` (talk-door list, standOf for manatech, the gate).
3. Bench: `/shimmer/dev/folk?hollis=1` beside a keeper (the M421 Veyra sheet shape) for Alex's look; prod `m523-hollis-act4-check --face` for the act-4 frame; `m25-folk-perf-check` (+1 rig = +3 draws near the shop).
4. Player-facing text: none new (his name label already shows HOLLIS).

No shots in this slice: the bench has no Hollis mode yet, and adding one is game code (s2 step 3).
