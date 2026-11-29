# M244 sheet 30: LEPARC's four awakened forms (2026-11-29). OWNER PREVIEW only (not in PUBLIC_FORMS).
Canon: spirits-species.md 'Named, the Lepara line': **Leparc (Storm): Leparkor · Leparaya · Brontis (Ace, pure) · Leparceth**, art LOCKED
athernyx #125-128 (Magii #19149; Leparceth = Alex's pick: meditative, hovering, no element prop). Canon gives Leparc no break-out rule, so the
awakening is a **re-shape** of the live Leparc (the storm hare kept: violet brow crystal, cheek tufts, tufted ears, puff tail, lightning veins).
The art's POSE is the idea (M250, pose over a prop): three of the four STAND UP in their idle, Leparceth sits up HOVERING with her eyes shut.
`line-sheet.jpg` = our renders only (live Leparc then the four; rows: three-quarter idle / later idle / run, side mid-idle; same ortho scale).
The private side-by-side vs the locked art: athernyx `assets/stage3/sheets/m244-leparc-awakened-vs-locked.jpg`.

## Built off the live Leparc, by name
`tools/sculpt_leparcaw.py` loads m202 `sculpt_leparc.py` fresh (never edited) and re-shapes it; `tools/rig_leparcaw.py` runs m202 `rig_lep.py`
(the base Lepara's 20 bones + clips) with the sculpt + paths swapped, adds a 21st bone `glow` (root child) that carries the whole AURA, and
splices in HER OWN IDLE: the root turned STAND rad about her rump (PIVOT), feet re-planted under her, head held level; the glow bone's local
turn cancels the root's, so the aura reads upright as drawn. In walk / run / sit / lie (the live hops / grooming / loaf) the aura rides at
0.7 scale, lifted clear of the ground.
- **Leparkor** (Champion): broad trunk, big hind feet, heavy fists, bigger cheek tufts; idle = a fighter's guard, bouncing, a jab + a snap kick.
  Aura: a burst of forked bolts round her + two along the ground.
- **Leparaya** (Virtuoso): slender, a pale chevron on her chest; idle = arms spread, swaying. Aura: storm ribbons off both arms + one off her tail.
- **Brontis** (Ace): lean, long jagged ears, long racing feet; idle = leaning into a sprint, arms pumping, ears back. Aura: a ring behind her + speed streaks.
- **Leparceth** (Enigma): round, lavender-blue, eyes shut; idle = sits up, paws together, HOVERING .07 glb (~14 cm as drawn). Aura: a halo ring + motes.
In game: `spirit-models.ts` LEPARC_AWAKENED (h = BASE_PREVIEW.rabbit.h x LEPARC_AW_DIAL 2.9 / 2.6 / 2.6 / 2.7, Leparc is 1.89; glbLen = nose_to_tail).

## Rough / for Alex
1. The art draws long-legged standing hares; ours is the live round hare stood up on its stub legs (one-bone legs), so it reads as a bunny
   sitting / standing up, not a lanky biped. A real biped needs new leg joints (two-bone legs).
2. The four differ more in pose than in silhouette (same head, same body plan). Leparaya's spread arms are short.
3. Leparceth's halo is centred on her upper body, not round the whole of her as in #128.
Player-facing text: none added (names from canon).

## Rebuild
```
cd tools; P=/tmp/vulnyx-spike/venv/bin/python
tools/coord.sh memgate 1200 900 'sculpt <f>' && $P sculpt_leparcaw.py <f> ../<f>.glb && $P rig_leparcaw.py <f>; cp ../<f>-rigged.glb public/open/spirits/
/opt/blender/blender -b -P render_leparcaw.py -- ../<f>-rigged.glb <dir>/<f>-three.png idle:0,idle:0.65,run:0.3 three 1.7 0.5  (+ side idle:0.5 -> <f>-side.png)
python3 sheet.py <dir>
```
