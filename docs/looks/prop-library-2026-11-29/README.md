# Prop library 2026-11-29: props stripped off the awakened bodies, kept for later

Alex 11-29: "i dont want them to lose them all together but they are moves we need to seperate the two.. like later each spirit can get
idle animations that bring these props back in a more atractive way". So the echo copies and the ground-contact lightning came off the
body models (echo-strip slice, assets lane) and each one is kept here, alone, as the seed for a later per-spirit idle / move.

NOT shipped: nothing in public/, nothing wired. Each glb is the prop's static mesh in HER frame (the same transform relative to her root
as in the file it came from), vertex colours (COLOR_0) byte for byte as the shipped part stored them, no skin, no clips.

| form (#) | prop | file | what it was | source (script @ the strip's parent commit) |
|---|---|---|---|---|
| Vulnavex (#53) | 2 gold copies of her | vulnavex-gold-copies.glb | 2 whole copies behind / to one side; in game they ran her run a beat behind on their own skeletons (e0_* / e1_*), drifted back and shrank away, hidden when she was not running | sculpt_awaken.py `vex` aura (this static pose) + rig_awaken.py / echoes.py (the running copies), docs/looks/m244-vulnara-2026-11-27/tools |
| Arcvex (#57) | 2 ice-white copies | arcvex-ice-copies.glb | as Vulnavex's, ice-white, 8 mm up | same scripts, `arcvex` |
| Vulnoris (#61) | 2 gold copies | vulnoris-gold-copies.glb | as Vulnavex's, pale gold | same scripts, `noris` (rig: m244-vulnore-2026-11-28/tools/rig_q.py) |
| Vulnisk (#65) | 2 water copies | vulnisk-water-copies.glb | as Vulnavex's, water-cyan; their brushes took her run's brush lift | same scripts, `nisk` (rig: m244-vulnix-2026-11-28/tools/rig_q.py) |
| Croakavis (#93) | pale ghost copy | croakavis-ghost-copy.glb | an opaque pale-lilac copy of her sat behind her, up to her right, on the root | m244-croakara-2026-11-28/tools/sculpt_croakaraw.py `avis` aura_parts |
| Arcet (#73) | 2 afterimage copies | arcet-afterimage-copies.glb | 2 whole copies (0.80 + 0.62 size, paler) streaming behind her on the hover bone, rigid | m244-luminarc-2026-11-28/tools/sculpt_lumarc.py `arcet` ghosts() |
| Luminthar (#71) | 7 lightning forks | luminthar-lightning-forks.glb | seven forks (+ a branch each) crackling down + out beneath her, rigid on the hips | sculpt_lumarc.py `luminthar` aura_parts() |
| Voltowrak (#127) | ground lightning | voltowrak-ground-lightning.glb | five bolts forking from under her down to the ground, on the root | m244-voltowl-2026-11-28/tools/sculpt_voltaw.py `voltowrak` aura() `below` |

The builders are still in each script, switched off with a PROP-STRIP 11-29 comment, so a later idle can rebuild a prop at full detail
(Vulnavex's family: restore the rig_awaken.py echo block, it still calls echoes.py). The four Vulna copies here are the sculpt's static
pose; the game drew the rigged running copies instead (same body mesh, decimated, on copy skeletons).

Not stripped (stay on her, per the hub call): Lumixeth's crown tendrils, Croakrilleth's rain cloud, Voltoweth's cloud spirals, Voltmeth's
storm cloud, the Fulvex / Voltari hoops, Voltowrak's crest + wing-root shards, Arcet's / Luminthar's lamp. Vulnarok's four gold self-echoes
(#51) were not on the audit's list and are still on her (a call for the hub).
