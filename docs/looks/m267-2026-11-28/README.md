# M267 slice 1: Luminore's awakened four as prehistoric-parts bodies (2026-11-28, SHEET ONLY)
Alex 11-28: "these are basically the same creature lets have some fun with it and have them each adopt a dino look ... and lose the egg
shells". Magii RULED-AFK #19363: build from prehistoric PARTS (heavy balancing tail, back plates / spines, head frill, long neck, beaked /
crested head), a different mix each, never a copy of one Earth species, still unmistakably Luminore; names unchanged; nothing costly until
Alex yays. So this slice is a SHEET: quick unrigged sculpts, NOT in the game, public glbs untouched, no build.

`dino-sheet.jpg`: per form, three-quarter view over side view, with the live egg-break-out form at half size under it, all from one ortho
camera (true relative size), plus the stance and rig each would need.

| form | branch read | parts mix | stance | rig it would need |
|---|---|---|---|---|
| Orebrak (Champion) | heavy + armoured | wide low barrel, short thick neck, blunt beaked head + brow horns, a double row of amber crystal back plates, heavy tail ending in a crystal-studded club | four legs, short + thick | EXISTING quadruped (the M132 plan, `rig_lotl.py`; its tail chain carries the club) |
| Lumoraya (Virtuoso) | showy frill / sail | fan frill behind the head (glowing rim), a ribbed membrane sail down the back (her wings turned fin), crested snout, arms held up like a dancer, long balancing tail | two legs, leaning forward over the tail | NEW: a tailed biped (horizontal spine + tail chain + frill / sail bones). `rig_lumore.py` is an upright biped with no tail |
| Lumorvex (Ace) | light + fast | slim body on long legs, long neck, small beaked head with a swept-back blade crest, whip tail with a fin, wings kept as narrow vanes on the arms | two long legs, a runner | the SAME new tailed biped as Lumoraya, with a longer neck chain |
| Lumorun (Enigma, pure Mana) | strange + ancient | low and sprawled, a swan neck that arches up then hangs the head low (eyes shut, as today), helmet crest over a hooked beak, thin pale spines down neck + back, moss on the shoulders, short curled tail; her light is PALE, not amber | four sprawled legs | EXISTING quadruped + a 3-bone neck chain (sprawl = wider hip / shoulder offsets) |

**One new rig** (the tailed biped) serves two forms; the other two ride the existing quadruped plan.

Kept on every form (the line's identity): the Luminore egg's warm brown flecked stone, tan face, amber eyes, the amber lamp under her
rear, the firefly ABDOMEN (a striped glowing rear segment), two stone WING-CASES over it (parted a little), amber crystals as the Earth
element. Gone: every shell half, shard, the hatch line and the plate seams.

## Rebuild
```
cd tools; P=/tmp/vulnyx-spike/venv/bin/python; O=<frames dir>
$P sculpt_dino.py <form> $O/<form>.glb                       # each form, ~100 s, ~0.55 GB (run through `coord memgate`)
/opt/blender/blender -b -P render_dino.py -- $O 2.9 orebrak=$O/orebrak.glb ... now-orebrak=../../../../public/open/spirits/orebrak-rigged.glb ...
python3 sheet.py $O
```
## Known (for Alex)
Quick sculpts: no mouths (beaks only), no rig, no motif parts, round mitt feet; colours are the egg's palette, the workbench render is
flat (the firefly stripes read tan here; in game they are unlit light). Lumorun's sprawl reads weaker than meant (her legs look
near-straight in the 3/4 view: widen the elbows on a yay); her wing-cases read as a lid. Words on the sheet are internal labels (canon names only; nothing player-facing). Next on a yay: wire per form (sculpt into a
rigged glb, the motif aura, gallery + m244-awakened-check), the tailed biped rig first.
