# M575 spirit roster audit (magi-M576, 2026-12-12) - AUDIT ONLY, no data changed

Alex's rule (12-12): each spirit sits on ONE rune (no spirit on several runes); a base form has one element lean; the
starter deck = base forms + a few second forms + one awakened; a spirit may come back in another collection with
all-new art as its own card. This doc measures today's game against that rule. Source: `src/app/magii/lib/data.ts`
(read 12-12), art on disk, and canon `/root/athernyx/CANON/world/spirits-species.md` (Magii answered the canon
questions below from existing canon, 12-12; no new ruling).

## 1. Canon word + base-form lean (already canon)

- The word is **affinity**, not "inclination" ("affinity is a lean, not a leash", spirits-species.md:440). A card label
  would read e.g. `Affinity: Water`.
- Base-form affinity = the `Element Affinity` column, spirits-species.md:21-32. Our game species codes map 1:1:

| Game code (data.ts / art) | Canon name | Affinity |
|---|---|---|
| fox | Vulnyx | Mana |
| owl | Athowl | Mana |
| firefly | Luminara | Mana |
| axolotl | Manalotl | Water |
| frog | Croakling | Water |
| waterbear | Dewbear | Earth |
| turtle | Shellmere | Earth |
| rabbit | Lepara | Earth |
| hummingbird | Hovari | Storm |
| bat | Noctyx | Storm |

- Note: the game uses **10** species, not 11. `public/magii/spirits/tardigrade_*.png` is an unused second Dewbear art
  set (data.ts never names `tardigrade`; Dewbear is `waterbear` in code).
- Affinity split: Mana 3, Earth 3, Water 2, Storm 2. A collection is 2 runes per element, so if base forms sit on runes of
  their own affinity, Water and Storm runes get fewer base forms than Mana and Earth.
- Second forms: element = its column in the stage-2 grid (spirits-species.md:427-438, 40 forms, 10 per element).
  Awakened forms sit under their second form's element (:340). Grid (Mana / Storm / Earth / Water):
  Vulnyx: Vulnara / Vulnarc / Vulnore / Vulnix · Manalotl: Aurlotl / Arclotl / Craglotl / Marlotl ·
  Dewbear: Lumebear / Voltbear / Cragbear / Tidebear (cocoon bodies) · Shellmere: Aurmere / Voltmere / Mesamere / Tidemere ·
  Athowl: Mystowl / Voltowl / Cragowl / Tideowl · Croakling: Croakara / Croakarc / Croakore / Croakrill ·
  Luminara: Luminel / Luminarc / Luminore / Luminix · Lepara: Lepaura / Leparc / Lepore / Lepnix ·
  Hovari: Lumari / Voltari / Obsidari / Tidari · Noctyx: Noctara / Noctarc / Noctore / Noctix.

## 2. Today: collection x rune x spirit (data.ts)

Each collection = 8 runes (2 per element) x 3 spirits = **24 card slots**, x 4 copies = 96 cards. The card's art key is
`<species>_<rune element>`, so the same species on two runes of one element is the SAME picture twice.

| Collection | Mana runes | Storm runes | Earth runes | Water runes |
|---|---|---|---|---|
| tavern (Tavern Standard, the starter) | Barrier: turtle, waterbear, owl · Enchant: fox, bat, firefly | Lightning: fox, rabbit, hummingbird · Tempest: owl, frog, turtle | Stone: turtle, waterbear, axolotl · Magma: fox, frog, bat | Freeze: waterbear, turtle, rabbit · Mist: fox, owl, axolotl |
| wildwood (80 Marks) | Life: firefly, fox, owl · Illuminate: firefly, hummingbird, bat | Breeze: hummingbird, rabbit, fox · Static: bat, firefly, rabbit | Gem: turtle, axolotl, waterbear · Dust: frog, bat, fox | Hydro: axolotl, frog, waterbear · Vapor: owl, frog, turtle |
| aeterna (Aeterna Court, 200 Marks) | Manalic: owl, fox, bat · Star: firefly, hummingbird, owl | Lightning: fox, rabbit, hummingbird · Tempest: owl, frog, turtle | Metallurgy: turtle, waterbear, axolotl · Magma: fox, frog, bat | Fluid: waterbear, axolotl, rabbit · Mist: fox, owl, axolotl |

Species repeats per collection (runes each species sits on):

| Collection | distinct species | repeats |
|---|---|---|
| tavern | 10 | turtle 4, fox 4, waterbear 3, owl 3, bat/rabbit/frog/axolotl 2, firefly 1, hummingbird 1 |
| wildwood | 10 | firefly 3, fox 3, bat 3, frog 3, owl/hummingbird/rabbit/turtle/axolotl/waterbear 2 |
| aeterna | 10 | owl 4, fox 4, axolotl 3, bat/hummingbird/rabbit/frog/turtle/waterbear 2, firefly 1 |

Every collection breaks the one-rune rule 14 times (24 slots, 10 species). Distinct card faces: tavern 24, wildwood 21,
aeterna 22; 28 faces across all three (all have painterly art, see section 4). Aeterna also repeats 4 tavern runes
(Lightning, Tempest, Magma, Mist) with the identical spirit lists.

## 3. The gap

- Each collection needs **24 distinct spirits** (one per slot) under the rule. Base forms available: **10**. Gap: **14 per
  collection**, which second forms (40) and awakened (160) can fill.
- The rule's starter = base forms + "a few" second forms + one awakened. With 10 bases, the tavern starter needs 13 second
  forms + 1 awakened (or fewer bases, more second forms). Three collections with no repeats inside a collection = 72 slots;
  a spirit may repeat ACROSS collections only as a new card with all-new art.
- Natural fit: put each spirit on a rune of its own element (base = its affinity, second form = its grid column). Per
  element per collection that is 6 slots: Mana bases 3 + 3 second forms; Earth bases 3 + 3; Water bases 2 + 4;
  Storm bases 2 + 4. Second forms per element in canon: 10 each, so the 14-a-collection gap fits for all three
  collections only if second forms repeat across collections (3 x 14 = 42 > 40) or awakened fill the rest.

## 4. Art: what exists for cards today

| Set | Where | Card style? | Count |
|---|---|---|---|
| Card faces (Living Light, flux-kontext-pro, commercial) | public/magii/c/*.webp, `C_ART` in card-face2.ts | YES (the painterly style) | 28 base-species x element keys |
| Old card faces (flux-dev, non-commercial) | public/magii/spirits/*.png | no (cream watercolor; only at ?cards2=0) | 44 |
| Ather stage-2 forms | public/spirits/forms/*.png | no (cream watercolor; same pictures as the old faces) | 40 (+2 nobg) |
| Ather Grimoire | public/spirits/grimoire/*.webp | base `<species>.webp` = dark glow, close; forms + awakened = cream watercolor | 10 base + 40 forms + 160 awakened |
| Awakened concepts | public/spirits/awakened/*.png | no (concepts, placeholder names) | 160 |

So: **no second form and no awakened has card-style art.** Every second form / awakened that goes onto a card needs a
new painterly face (the C pipeline `tools/art/magii/card_full_gen.py` restyled existing art, so the Grimoire / forms
pictures are usable SOURCES for it; who runs it is Alex's call). Minimum for a rule-clean tavern starter: 13 second
forms + 1 awakened = 14 new faces; 42 for three rule-clean collections.

Also: 12 of the 40 base x element combos have no C face (e.g. firefly_earth, rabbit_mana). A base form on its own
affinity rune needs 10 faces (fox_mana, owl_mana, firefly_mana, axolotl_water, frog_water, waterbear_earth,
turtle_earth, rabbit_earth, hummingbird_storm, bat_storm): 9 exist, only **`rabbit_earth`** has no C face today.

## 5. Copies vs "no multiple of the same spirit in a deck"

Today a collection deals each of its 24 cards 4 times (96). Under the one-rune rule, the 4 copies of a card are the
same spirit on the same rune, so a literal "never the same spirit twice in a deck" would forbid copies and leave a
24-card deck. The consistent reading: **a spirit appears on only one CARD (one rune) per deck; that card's 4 copies
are fine.** Also note the deck builder (M511) lets a player build a custom 24-card grid; the rule should then say a
spirit may fill only one cell of the grid. Needs Alex's yes (Q1).

## 6. Questions

For Alex (design):
1. Copies: "one spirit per deck" = one card (one rune), 4 copies allowed? (section 5)
2. Should base forms only sit on runes of their own affinity element, and second forms on their grid column element?
3. Starter mix: 10 bases + 13 second forms + 1 awakened, or fewer bases?
4. Who makes the 14 (starter) / 42 (all three collections) new painterly faces? (Not generated in this slice.)
5. Aeterna repeats 4 tavern runes with the same spirit lists: keep the rune overlap, or new runes per collection?

For Magii (canon, only if the build goes there):
6. Which awakened form is the starter's one awakened (awakened are named in sets of four, :340+)? A name must come
   from the canon list, not the build's placeholder names in public/spirits/awakened.
7. Can a second form whose element is not its base's affinity (e.g. Arclotl) appear in a collection whose base
   (Manalotl) is absent, or must a line be introduced base-first?
