// The voxel walker's locomotion — play3d's Apex-lineage movement, re-grounded on block collision.
//
// ★ PURE. No three, no react, no DOM. Positions are plain numbers, the world is an injected
// `solid(x,y,z)` probe — so the whole state machine runs against a synthetic grid in a test, and a
// feel bug can be reproduced as an assert instead of a repro video.
//
// ── PROVENANCE (2026-08-07, Alex: "slide jump became a dash · climbing and wall jumping are
// non-existent") ─────────────────────────────────────────────────────────────────────────────
// Every constant below is play3d's (`Shimmer3D.tsx`, Alex-tuned across the crucible sessions) —
// copied, not invented, because the FEEL is the ruled thing and the numbers are the feel. Tier
// units ≈ voxel blocks (both 1 world unit), so they carry unscaled. What could NOT carry is
// collision: play3d resolves against tile heightmaps + segs; here everything is the one `solid`
// probe. Same split as the guns (engine/weapons.ts shares maths, each walker owns its hits).
// The old voxel walker was a placeholder — instant velocity, Shift = ×2.4 sprint. THAT was the
// "dash": Shift is crouch/slide in play3d, and muscle memory pressed it expecting a slide.
//
// ── The verbs ────────────────────────────────────────────────────────────────────────────────
//   run        auto-run with an accel ramp; friction coast on release; backpedal caps to a walk
//   slide      crouch at speed = a speed burst that bleeds back to run; eye dips
//   slide-hop  jump mid-slide pops takeoff speed ×1.12 (capped)
//   bhop       jump within 0.15s of landing chains the landing speed (×0.97 fatigue)
//   lurch      a sharp new air-input snaps momentum toward it once, at a small speed cost
//   vault      jump next to a 1-block rise = a quick eased mantle onto it, speed carried through
//              (Alex, playtest 2026-08-07: the AUTOMATIC step-up "was breaking the movement" —
//              climbing a block is a deliberate press now, one press per block, so a staircase
//              ladders under repeated jumps. A 2-high face never vaults; that is climb country.)
//   climb      airborne + push into a 2-high face + HOLD Space ≥0.18s = scramble up; grip is a
//              distance budget (2.5) refilled on landing
//   mantle     a lip in reach during a held climb = GRAB and HANG; push in to pull up (eased,
//              0.3s — never a snap), push away to drop. Tap-jump never mantles.
//   wall jump  tap Space against a wall (0.18s coyote after leaving it) = kick up and away;
//              re-grip locked 0.22s so the push actually separates

// ── ★ THE RUN IS A RAMP NOW (2026-08-31, Alex: "the run itself needs to ramp up from a walk into
// a sprint .. then once the player reaches peak speed then the slide jump .. using it before the
// peak is reached causes a dead slide") ──────────────────────────────────────────────────────────
// WHAT WAS HERE, measured before changing it: ONE ground speed, reached in 0.43s (GROUND_ACCEL 7
// is a 0.14s time constant). The slide's own gate, SLIDE_MIN_SPEED 3.8, was crossed 0.13s after
// the first press — eight frames at 60fps — so the burst was always available and there was
// nothing to build toward. That is the whole of "the slide jump is a little meh": it was not a
// weak payout, it was an unearned one.
//
// ⚠ AND THE ENTRY PAID YOU FOR ENTERING SLOW. `max(SLIDE_SPEED, curSpeed * 1.35)` is 2.56x at a
// barely-qualifying 3.9 against 1.54x at full run, and its scaling branch only beats the floor
// above 7.41 — which is ABOVE RUN_SPEED, so unreachable from the ground. Every ground slide in the
// game was exactly 10 however you entered it. Building speed first bought literally nothing.
//
// Now: WALK_SPEED is what a press gives you, RUN_SPEED is what SPRINT_RAMP seconds of held input
// EARNS you, and the slide gate sits just under the top so the burst is the ramp's payout.
//
// ⚠⚠ RUN_SPEED IS NO LONGER A SPEED YOU HAVE, IT IS ONE YOU REACH, and every importer that reads
// it as "the keeper's speed" is now reading the BEST case. `hollows.test.ts` is the one that
// matters — it asserts running outruns every Hollow form ("menace, not a wall") and it is CORRECT
// to keep reading the top, because canon's word is *runs*: a walk is not a run, and the stalker at
// 3.9 is meant to close on somebody who dawdles. That is a ruling this ramp makes true rather than
// one it breaks, but it is true by argument now and not by there being only one number.
export const WALK_SPEED = 4.2       // what a press gives you, free and immediately
export const RUN_SPEED = 6.5        // the TOP of the ramp — earned, see SPRINT_RAMP
export const SPRINT_RAMP = 1.2      // seconds of sustained ground input from walk to full sprint
export const BACK_SPEED = 3.5
export const CROUCH_SPEED = 2.6

/**
 * ⚠ THE DRAINED SPEED IS PINNED BY `HOLLOW_SPEED` (hollows.ts)`, NOT BY TASTE. The ruling this body is built on
 * says a keeper who runs, ESCAPES — "menace, not a wall". Drain her below the Hollow's own glide
 * and one touch becomes a death sentence by arithmetic: it is faster than you forever, so the
 * pack closes and never lets go, and the ruling is broken by a tuning number nobody would think
 * to re-read. It must stay above 3.4. The oracle asserts exactly that, so a future balance pass
 * that lowers it fails loudly instead of quietly turning menace into a wall.
 *
 * ★ SINCE THE RAMP (2026-08-31) THE RULE IS A BAND, AND THE BAND IS THE DESIGN: at or above
 * WALK_SPEED (a drain must never take you below the speed a single press gives everyone — below
 * that it is a wall again, by a different door) and strictly below RUN_SPEED (a drain has to
 * actually cost you the sprint, or it costs nothing). It currently sits exactly ON WALK_SPEED,
 * which reads as *drained: you can no longer run* — a clean rule, and the oracle asserts the two
 * inequalities rather than the coincidence, so either number may move without the other.
 */
export const DRAINED_SPEED = 4.2

export const GROUND_ACCEL = 7
export const GROUND_FRICTION = 13
export const GRAVITY = 22
export const JUMP_V0 = 7.4          // apex ≈ 1.24 blocks — clears a 1-block step with a tap
/** ★ THE DOUBLE JUMP (Alex, 2026-11-15). One mid-air jump per airtime, refilled by landing, a wall-kick or a
 *  ledge grab. A FLOOR on vy, never additive: pressed at the apex it is a second full-ish hop, pressed while
 *  falling it cancels the fall — and pressed while still rising fast it can never stack into the skybox.
 *  0.9 of the ground jump so the first jump still matters (apex ≈ 1.0 block on top of wherever you are). */
export const AIR_JUMPS = 1
export const AIR_JUMP_V = JUMP_V0 * 0.9
/** How hard the double jump turns you toward the stick. 1 = snap fully to input (keeping your speed);
 *  0.6 lets a hard 90° re-aim most of the way while a straight run keeps its line exactly. */
export const AIR_JUMP_STEER = 0.6
export const SLIDE_SPEED = 10       // the nominal peak slide — the BLEED rate is still sized off it
/** ★ DERIVED, NEVER A LITERAL. The slide is the ramp's payout, so its gate has to move when the top
 *  of the ramp moves. A hand-written 5.98 here is a mirror of RUN_SPEED, and it would go stale the
 *  first time anyone retunes the sprint — SILENTLY, because an un-gated slide looks exactly like a
 *  working one. 0.92 leaves the last ~8% of the ramp as the window (~0.1s of held input): tight
 *  enough that an early press is a real mistake, wide enough that it is not frame-perfect. */
export const SLIDE_MIN_SPEED = RUN_SPEED * 0.92
/** Entry multiplier, applied to the LIVE speed with NO FLOOR under it — the floor was the whole bug
 *  (see the ramp note above). Sized so a slide entered at the top of the ramp still lands on
 *  SLIDE_SPEED: 6.5 x 1.55 = 10.1. The peak slide keeps the number it has always had, it just has
 *  to be earned now; and an entry above the ramp (a bhop chain) scales PAST it toward SPEED_CAP
 *  instead of being clamped back down to 10. */
export const SLIDE_BOOST = 1.55
export const SLIDE_TIME = 0.6
/** ★ MOMENTUM (Alex, 2026-11-15: "if i am running then slide and double jump into another slide i should keep
 *  momentum and after a second be able to do it again"). The slide's BURST recharges on this clock; a slide taken
 *  inside it still slides — it carries what you have, it just doesn't add. So chaining keeps speed, and spacing
 *  the slides a second apart is how you build it, up to SPEED_CAP. */
export const SLIDE_RECHARGE = 1.0
/** The SKID: crouch held out of a slide (or landed into) keeps gliding on low friction instead of the crouch
 *  walk's hard 0.14 s lag down to CROUCH_SPEED. m/s lost per second — "a little slippery". */
export const SKID_DECEL = 2.6
export const SKID_STEER = 0.04
export const AIR_CONTROL = 0.4
export const SLIDEHOP_BOOST = 1.12
export const SPEED_CAP = 14
export const BHOP_WINDOW = 0.15
export const BHOP_KEEP = 0.97
export const LURCH_TURN = 0.64
export const LURCH_STRENGTH = 0.65
export const LURCH_KEEP = 0.93
// ★ 0.32 → 0.55 (2026-08-11, Alex: "make the descent glue too, same as going up"). play3d still
// carries 0.32 and should: it resolves tile heightmaps and has no half-blocks. HERE the widened
// band contains EXACTLY ONE THING — surfaces in a voxel world sit at whole or half blocks, so the
// only drop that can land between 0.32 and 0.55 is a slab. A 1-block drop is still a fall, so the
// downhill coyote ruling is untouched. Mirrors STEP_CAPTURE 0.55 on the way up, and deliberately:
// a half-block is a STEP in both directions or it is a step in neither.
export const FALL_OFF = 0.55
export const CLIMB_SPEED = 2.5
export const CLIMB_STRAFE = 1.6
export const CLIMB_MAX_RISE = 2.5
// ── ★ LADDERS (BETA M169 s3b, Alex 11-25 'yes': "walk into a ladder and climb it to any height, on and off at the top and the bottom,
// phone too") ── A ladder is NOT the grip climb above: no Space, no CLIMB_MAX_RISE budget, no wall-catch. Walking INTO it (the
// joystick or W, nothing else) takes hold and climbs; walking away climbs down; at the bottom that walks off; at the top, walking on
// steps over it onto what it leans on, and walking toward it from up there swings onto it. Space lets go (a small kick back off it).
// Only a world that answers `ladderAt` has ladders, so every other world (the voxel oracle, the server) ticks byte-for-byte as before.
export const LADDER_SPEED = CLIMB_SPEED   // 4.8 m in ~2 s
export const LADDER_PUSH = 0.3            // how much of the wish must point at / away from the ladder to climb (a sideways walk passes by)
export const LADDER_REACH = 0.15          // past the body's radius, how near the ladder counts as touching it
export const LADDER_LOCK = 0.35           // after letting go, the same ladder does not take hold again at once
export const MANTLE_REACH = 1.4
export const WALLJUMP_UP = 7.0
/** FLOOR on the kick's speed, not the kick's speed. See `kickOffWall`. */
export const WALLJUMP_PUSH = 6.0
// ── ★★★ THE WALL CATCH (2026-09-01, Alex: "when the player runs into an object it should feel
// like a collision, sort of like the game is waiting for an input for a second — if no input the
// player falls, forward the player climbs, and wall jump if the player hits the jump button") ──
// THIS IS NOT A NEW MECHANIC. `hanging` already does exactly this at a LEDGE — its own comment
// reads "a guaranteed beat, THEN input decides — in = pull up, away = drop". The catch is that
// same beat generalised to a BLANK wall, with a third branch for jump.
//
// ⚠⚠ AND IT IS THE ROOT FIX FOR THREE SEPARATE DEFECTS, WHICH IS WHY IT IS WORTH THE STATE.
// Measured on the old build: (1) contact only registered while pressing INTO the wall, while the
// kick was REFUSED while pressing into it — so the move demanded press-in → reverse → jump inside
// WALL_COYOTE. It fired at 150ms after reversing and was DEAD at 200ms, and nothing taught the
// sequence or showed the window. (2) `airSpeed = WALLJUMP_PUSH` was an ASSIGNMENT, so arriving at
// a full sprint 6.5 kicked at 6.00 and arriving off a slide at 10 also kicked at 6.00 — it paid
// you for arriving slow, the same inverted reward the slide had until this morning. (3) the kick
// threw you along the wall's GRID CARDINAL: measured 45° off a diagonal wish and 90° off a strafe.
// All three trace to one root — CONTACT WAS DEFINED BY YOUR INPUT DIRECTION. The catch defines it
// by the collision instead, which is what frees the kick to read input as steering.
export const WALL_CATCH_TIME = 0.45
/** ★★ THE GUARANTEED PIN, AND IT IS THE WHOLE FEATURE — see the branch block for what it cost to
 *  leave out. Mirrors HANG_MIN, which exists for exactly this reason at a ledge. */
export const WALL_CATCH_MIN = 0.18
/** ★ DERIVED, and the derivation is the design: a WALK never catches, a sprint does. Casual
 *  navigation must not pin you to every wall you brush, and after this morning's ramp the walk is
 *  a real tier rather than the only speed — so the catch becomes one more thing the sprint EARNS.
 *  A literal here goes stale the day RUN_SPEED moves and silently starts catching walkers. */
export const WALL_CATCH_SPEED = RUN_SPEED * 0.8
export const WALL_CATCH_SLIDE = 1.2   // slow slip down the face during the beat — grip, not glue
export const WALL_CATCH_LOCK = 0.30   // after a release, the same wall cannot re-catch immediately
/**
 * Momentum carried OUT of a kick, against WALLJUMP_PUSH as a FLOOR.
 * ⚠⚠ THIS WAS 0.92 AND THE FIX DID NOT FIX ANYTHING AT THE SPEED PEOPLE ACTUALLY ARRIVE AT.
 * A sprint lands you at RUN_SPEED 6.5; 6.5 × 0.92 = 5.98, which is UNDER the 6.0 floor, so the
 * floor won and the kick came out at exactly 6.00 — the old constant, the old speed loss, and a
 * carry term that only paid above 6.52 (a slide or a bhop). The dead band covered essentially the
 * whole realistic range and the code READ like a momentum fix the entire time.
 * At 1.0 a wall returns exactly what you brought and never less. That cannot run away: the kick
 * SETS speed from the arrival rather than adding to it, so a wall-to-wall chain is flat, not
 * growing — which is why this does not need the bhop's fatigue term to stay bounded.
 */
export const WALLJUMP_KEEP = 1.0
/** How far the move wish may angle the kick off the wall normal. Any component back INTO the face
 *  is stripped before it is applied, so steering can never kick you into the wall you just left. */
export const WALLJUMP_STEER = 0.8
export const WALL_COYOTE = 0.18
export const WALLJUMP_LOCK = 0.22
/** Inward component of the move wish above which a jump press is read as "up this", not "off this".
 *  Sized to clear float noise on an exactly-perpendicular strafe (6.1e-17) and nothing else. */
export const WALLJUMP_INTO = 0.05
export const CLIMB_HOLD_MIN = 0.18
// ── ★ THE CLIMB'S REGRIP WINDOW (2026-08-28, Alex: "upon reaching the top it jumps to the left") ──
// A release of Space used to zero `spaceHeldT` instantly, so a 2-FRAME chatter — a pump, a key
// repeat, a stutter — dropped `climbActive`, which dropped `s.climbing`, which is one of the terms
// keeping the wall-jump off. The re-press then arrived as a fresh `jumpEdge` with `wallStick` still
// alive and LAUNCHED the keeper off the wall mid-climb. Measured: a 33ms gap aborted the climb at
// every height including the last frame before the lip.
//
// ⚠⚠ THE GRACE IS FOR AN ENGAGED CLIMB ONLY, AND THAT RESTRICTION IS THE WHOLE DESIGN. If a release
// merely PAUSED the counter, repeated taps would accumulate across their gaps, `spaceHeldT` would
// cross CLIMB_HOLD_MIN on the third tap, and "a jump tap is ALWAYS a pure ballistic jump, never a
// mantle" would quietly stop being true — which is the 2026-08-07 "jump lunges sideways" bug
// (a tap near a wall read as a mantle-grab) walking back in through the door built to stop it.
// So: below the threshold a release still zeroes instantly; only a climb that has already earned
// its hold may survive a gap this short.
export const CLIMB_REGRIP = 0.12
export const HANG_DROP = 0.9
export const MANTLE_TIME = 0.30
export const HANG_MIN = 0.22
// ── ★★★ THE LEDGE IS PART OF THE MOVEMENT NOW (2026-09-01, Alex: "what if we just make grabbing
// the ledges part of the movement.. so a grab leads to a mantle and at the end of a mantle if the
// player taps the jump button it vaults") ──────────────────────────────────────────────────────
// Three changes, and the first is the one that makes the ledge stop being a stop:
//  1. A GRAB NO LONGER NEEDS A HELD SPACE. Measured before: with no key held, a keeper falling
//     with their hands inside the grab window fell straight past it to the floor; the identical
//     fall holding Space grabbed. That is the same "entry gated on an input rather than on the
//     situation" defect the wall jump had this morning, wearing a ledge.
//  2. A GRAB LEADS TO A MANTLE. The hang used to WAIT — it needed a fresh push into the ledge past
//     HANG_COMMIT to commit. The default is inverted: after the beat it pulls up on its own, and
//     pushing AWAY is what still drops you. The beat survives because it is what makes the drop
//     possible at all, and because a catch that pulls instantly reads as a snap.
//  3. AND THE TOP OF A MANTLE IS AN INPUT. Tap jump in the last MANTLE_VAULT_WINDOW and you leave
//     the lip carrying what you brought to it instead of settling on it — the same rhythm the
//     vault-chain combo already rewards on a staircase, extended to the ledge.
// ⚠ WHAT DELIBERATELY DID NOT CHANGE: the camera-facing gate. It is what stops "keeps grabbing
// adjacent blocks that happen to be 2 high" (Alex, 08-07) and its guard is still green — the fix
// there was contact+facing, and only the HELD-KEY half of the entry was the problem.
export const MANTLE_VAULT_WINDOW = 0.15
export const HANG_COMMIT = 0.35
export const WALL_FACING = 0.5      // camera-forward · wall-cardinal for a CLIMB or a GRAB — both
                                    // belong to the wall directly ahead of your eyes, never a face
                                    // you happen to be strafing into or a 2-high block beside your
                                    // jump (Alex, 07-08-07, both rulings)
export const VAULT_TIME = 0.16      // quick — a vault is a step with intent, not a climb animation
export const VAULT_REACH = 0.55     // how close the face must be (beyond the body radius) to vault
export const VAULT_FACING = 0.4     // camera-forward · step-direction must exceed this — the vault
                                    // is an INTERACTION with a ledge you are LOOKING AT (Alex,
                                    // 07-08-07), never a side effect of brushing one sideways
export const COYOTE_TIME = 0.12     // jump grace after the ground drops away. Stepped terrain makes
                                    // every downhill run a chain of micro-falls, and without this a
                                    // jump pressed between two 1-block descents simply vanished —
                                    // Alex: "i tried jumping as i ran down a hill and nothing
                                    // would happen"

// ── swimming (2026-08-08 — the probe learned what water IS) ─────────────────────────────────
export const SWIM_SPEED = 3.4       // drag-dominated — half a run, deliberate
export const SWIM_ACCEL = 5
export const SWIM_UP = 3.6          // Space climbs the water
export const SWIM_SINK = 2.8        // crouch dives
export const SWIM_IDLE_SINK = 0.5   // hands-off drift: down, slowly — water is patient, not a floor
/** M446 s8: how far a free swimmer's feet may lift in one step to glide up a shelving bed (a taller rise is a wall) */
export const SWIM_BED_LIFTS = [0.05, 0.1, 0.2, 0.35, 0.5] as const
export const SWIM_DRAG = 5
export const TREAD_SINK_CAP = 1.8   // water catches a fall fast — no crater dives from a cliff

// ── half-steps (2026-08-08, the half-slab pass) ─────────────────────────────
// The grounded floor capture widens to this so a +0.5 surface is WALKED onto — that is the slab's
// whole mechanic (stairs without a press). A full block's +1 top stays out of reach: the vault
// ruling ("going up a block is always a deliberate press") is untouched, because only fractional
// surfaces can exist inside this band. Airborne landing keeps the tiny FLOOR_CAPTURE — the
// falling-past-a-lip pop this band would reintroduce is exactly what 07-08-07 ruled out.
export const STEP_CAPTURE = 0.55
/** The most a FALLING keeper lands up onto in one frame: a 46° slope at a 12 m/s hop rises ~0.21 m per 1/60 s. Above it
 *  is a lip, which belongs to the ledge grab. */
export const AIR_STEP_RISE = 0.25
/** Land steeper than this is not a floor you walk UP: it blocks like a wall (and climbs, if tall). The voxel grid never
 *  needed it (a cell is flat or it is a face). ~46 deg. terrain-world.ts applies it to land; the tick reads it for M222's
 *  rising sliver (see `stepped`). */
export const MAX_WALK_GRADIENT = 1.035

// ── ★ STEP SMOOTHING (2026-08-11, Alex: walking up half slabs "feels jagged") ────────────────
// A step-up is a TELEPORT and has to be: the body cannot be halfway inside the slab for a few
// frames, or the next frame's bodyFree pushes it back out and the walk stutters. So the FEET snap
// (physics stays exact) and the EYE carries the lag — `stepSmooth` holds how far the camera is
// still behind the body, and drains to nothing over ~0.2s. Feel only; collision never reads it.
// Half-life, not a per-frame factor: the eye ease below is `* 0.25` every frame, which means it
// resolves twice as fast at 120fps as at 60. A step must climb at the same rate on every machine.
// Signed since the descent joined it (2026-08-11): + = climbed, the eye is still below the body;
// − = dropped, the eye is still above it. ⚠ The negative direction is the one with a ceiling: a
// slide down a stair-per-column flight peaks near −0.42, putting the eye 2.04 above the feet
// against a standing 1.62. Under a 2-high roof that clips the camera into the ceiling block for a
// few frames. Not seen in play — the world has no slab stairs in a tight tunnel yet — but that is
// where it will show up first, and the fix then is a ceiling probe in eyeY, not a smaller cap
// (clamping is a pop, see below).
export const STEP_SMOOTH_HALF_LIFE = 0.06
// ⚠ A BACKSTOP, NOT A BUDGET — it must never bind in real play. Clamping the debt THROWS AWAY
// eye-height, which is a pop, which is the exact bug this whole block exists to remove. The first
// cut capped at one slab (0.5) and a continuous staircase hit it on every single stair: each rise
// arrived while ~0.07 of the last one was still owed, the clamp ate that remainder, and the camera
// jerked 0.16 at every step — smooth on one slab, jagged on the flight. Sized so it cannot be
// reached below SPEED_CAP: a stair every column at full speed steady-states near 0.72.
export const STEP_SMOOTH_MAX = 0.9

export const BODY_R = 0.3           // the old walker's half-width, kept — the world was built around it
export const BODY_H = 1.75
export const EYE_STAND = 1.62       // camera sits this far above the feet (the old walker's eye)
export const EYE_SLIDE = 1.02       // eye height mid-slide/crouch
// How far above the feet the floor probe may CAPTURE a surface. Small on purpose: at 1.05 this was
// the automatic step-up (and it also popped a falling player up onto lips they fell past), which
// playtest ruled out — going up a block is the vault now, always a deliberate press.
const FLOOR_CAPTURE = 0.1

export type Solid = (x: number, y: number, z: number) => boolean

/**
 * ── ★ THE CELL PROBE (2026-08-08) — the probe's question grew from "solid?" to "what IS this" ──
 * A boolean probe cannot say "water" (you waded riverbeds like a submarine with legs) and cannot
 * say "half" (the slab problem). The probe now returns a CODE; booleans are still accepted and
 * normalised at the boundary, so every existing caller and every feel test keeps speaking boolean.
 * CELL_HALF is live (same day, the half-slab pass): bodyFree blocks only its lower half,
 * floorProbe supports at +0.5, and the grounded STEP_CAPTURE walks up half-rises. Wall, climb,
 * grab and vault verbs stay FULL-only — a slab is a step, never a wall.
 */
export const CELL_EMPTY = 0
export const CELL_SOLID = 1
export const CELL_WATER = 2
export const CELL_HALF = 3
export type CellProbe = (x: number, y: number, z: number) => boolean | number

export interface LocoState {
  px: number; py: number; pz: number      // py = FEET, not eye — eye is derived (py + eye)
  hvx: number; hvz: number; vy: number
  eye: number
  airborne: boolean
  coyoteT: number
  slideT: number; crouchHeld: boolean
  /** Seconds until the slide burst recharges (SLIDE_RECHARGE). `skidding` = crouch-glide latched out of a slide. `wasAir` = last tick airborne. */
  slideCD: number; skidding: boolean; wasAir: boolean
  /** Air speed a mid-air wall block took off `airSpeed`, kept so a wall-kick still pays the approach. Cleared on landing. */
  kickBank: number
  /** Seconds of sustained ground input banked toward the sprint, 0..SPRINT_RAMP. */
  sprintT: number
  airSpeed: number; prevMvX: number; prevMvZ: number
  landGrace: number; landSpeed: number
  jumpHeld: boolean; spaceHeldT: number
  /** Seconds since Space was released, while an ENGAGED climb is inside its regrip window. */
  jumpGapT: number
  climbRise: number
  onWall: boolean; wallNX: number; wallNZ: number; wallCX: number; wallCZ: number
  wallStick: number; wallLock: number
  /** Seconds left in the wall-catch beat; >0 means the keeper is pinned and the game is waiting. */
  wallCatchT: number
  /** The speed the keeper ARRIVED with. This is what a kick carries out — see kickOffWall. */
  catchSpeed: number
  catchCX: number; catchCZ: number
  catchLock: number
  /** Armed by a catch resolving into a climb, so "forward" climbs without a held Space. */
  catchClimb: boolean
  hanging: boolean; hangT: number; hangLock: number
  /** Speed the keeper brought to the ledge — what a vault-out at the top gives back. */
  grabSpeed: number
  /** A jump tapped in the mantle's tail: leave the lip instead of settling on it. */
  vaultArmed: boolean
  justLedgeVault: boolean
  hangLipX: number; hangLipY: number; hangLipZ: number; hangCX: number; hangCZ: number
  mantleT: number; mantleDur: number
  mFromX: number; mFromY: number; mFromZ: number; mToX: number; mToY: number; mToZ: number
  /** True while the mantle lerp is a VAULT — speed is carried through instead of the ledge settle. */
  vaulting: boolean; carryVX: number; carryVZ: number
  /** Set for one tick when a verb fires — the host reads these for HUD/FX and they self-clear. */
  justWallJumped: boolean; justHopped: boolean
  /** Mid-air jumps spent this airtime (see AIR_JUMPS); `justAirJumped` is the one-tick edge for FX. */
  airJumps: number; justAirJumped: boolean
  sliding: boolean; crouching: boolean; climbing: boolean
  /** Body submerged — the swim physics own this tick. The host reads it for HUD/FX. */
  swimming: boolean
  /** Set by a swimming tick, spent by the first treading tick after it: a held jump that carried
   *  the body UP to the surface kicks once more there instead of dying as a stale hold. */
  kickArmed: boolean
  /** A drink's pace (2026-09-15): scales the walk/run target only, never a crouch, a backpedal or
   *  the drain cap. Set by the host each frame from the live buffs; 1 when nothing is drunk. */
  speedMult: number
  /** BETA M273 s4 THE SWIMMER (shared/swimmer.ts), set by the host each frame. null/absent = no swimmer: she BOBS (the swim physics
   *  below, unchanged). A number = a swimmer has her in deep water: her FEET are held this far from the water's top (tow ~-1, ride /
   *  carry ~+0.1, up on its back) and the swim pace is `swimMult` x SWIM_SPEED. `swimHeld` / `swimHoldLock` are locomotion's own. */
  swimHold?: number | null; swimMult?: number; swimHeld?: boolean; swimHoldLock?: number
  /** while held: the water's top over her (the host draws the swimmer at it) */
  swimTop?: number
  /** How far the EYE is still below the feet after a step-up, draining to 0. Render only —
   *  read it through `eyeY()`, never in collision. */
  stepSmooth: number
  /** Seconds of Hollow-drain left on the keeper. While positive her run is capped to
   *  `DRAINED_SPEED`. The host sets it on contact; locomotion only spends it. */
  drainT: number
  /** M169 s3b: on a ladder (the ladder rule owns the tick); `ladderLock` = seconds before a ladder takes hold again after a let-go */
  onLadder?: boolean; ladderLock?: number
}

/** Where the camera goes. The one place the step-smoothing offset is applied, so a new call site
 *  cannot forget it and re-introduce the jag on its own screen. A POSITIVE debt means the body
 *  climbed and the eye is still below it; negative means it dropped and the eye is still above. */
export function eyeY(s: LocoState): number {
  return s.py + s.eye - s.stepSmooth
}

/** Hand the eye a height change the feet already took. Signed: + climbed, − dropped. */
function stepDebt(s: LocoState, rise: number): void {
  s.stepSmooth = Math.max(-STEP_SMOOTH_MAX, Math.min(STEP_SMOOTH_MAX, s.stepSmooth + rise))
}

/**
 * ── ★ THE ONE KICK — both the catch and the airborne wallStick path come through here ─────────
 * Two call sites producing wall jumps with different momentum rules is exactly the drift this file
 * keeps re-learning, so there is one function and no second copy of the maths.
 *
 * `carry` is the speed the keeper brought to the wall. It is a FLOOR, never an assignment: a walk
 * into a wall still gets WALLJUMP_PUSH, and a slide into one leaves faster than it arrived.
 * ⚠ The steer is stripped of any component back INTO the face BEFORE it is applied, so no wish can
 * kick you into the wall you are leaving; if steering collapses the vector (a wish pointing exactly
 * into the wall) it falls back to the pure normal rather than to a zero-length direction.
 */
function kickOffWall(s: LocoState, cx: number, cz: number, carry: number, mvX: number, mvZ: number): void {
  let nx = -cx, nz = -cz                                   // the face's outward normal
  if (mvX !== 0 || mvZ !== 0) {
    let bx = nx + mvX * WALLJUMP_STEER, bz = nz + mvZ * WALLJUMP_STEER
    const into = bx * cx + bz * cz                         // component pointing back at the face
    if (into > 0) { bx -= cx * into; bz -= cz * into }
    if (Math.hypot(bx, bz) > 1e-3) { nx = bx; nz = bz }
  }
  const n = Math.hypot(nx, nz) || 1
  const speed = Math.min(SPEED_CAP, Math.max(WALLJUMP_PUSH, carry * WALLJUMP_KEEP))
  s.hvx = (nx / n) * speed; s.hvz = (nz / n) * speed
  s.vy = WALLJUMP_UP
  s.airSpeed = speed
  s.airborne = true
  s.wallStick = 0; s.wallLock = WALLJUMP_LOCK
  s.wallCatchT = 0; s.catchLock = WALL_CATCH_LOCK
  s.justWallJumped = true
  s.airJumps = 0                                           // a kick refills the double jump
}

export function createLoco(px: number, feetY: number, pz: number): LocoState {
  return {
    px, py: feetY, pz, hvx: 0, hvz: 0, vy: 0, eye: EYE_STAND,
    airborne: true, coyoteT: 0, slideT: 0, crouchHeld: false, slideCD: 0, skidding: false, wasAir: true, kickBank: 0, airJumps: 0, justAirJumped: false, sprintT: 0, airSpeed: 0, prevMvX: 0, prevMvZ: 0,
    landGrace: 0, landSpeed: 0, jumpHeld: false, spaceHeldT: 0, jumpGapT: 0, climbRise: 0,
    onWall: false, wallNX: 0, wallNZ: 0, wallCX: 0, wallCZ: 0, wallStick: 0, wallLock: 0,
    wallCatchT: 0, catchSpeed: 0, catchCX: 0, catchCZ: 0, catchLock: 0, catchClimb: false,
    hanging: false, hangT: 0, hangLock: 0, hangLipX: 0, hangLipY: 0, hangLipZ: 0, hangCX: 0, hangCZ: 0,
    grabSpeed: 0, vaultArmed: false, justLedgeVault: false,
    mantleT: 0, mantleDur: MANTLE_TIME, mFromX: 0, mFromY: 0, mFromZ: 0, mToX: 0, mToY: 0, mToZ: 0,
    vaulting: false, carryVX: 0, carryVZ: 0,
    justWallJumped: false, justHopped: false, sliding: false, crouching: false, climbing: false,
    swimming: false, kickArmed: false, speedMult: 1, stepSmooth: 0, drainT: 0,
  }
}

export interface LocoInput {
  /** Normalized wish direction on the ground plane (0,0 = no input). */
  mvX: number; mvZ: number
  /** Camera basis on the ground plane — backpedal detection and climb strafing need it. */
  fwdX: number; fwdZ: number; rightX: number; rightZ: number
  jumpKey: boolean
  crouchKey: boolean
  dt: number
}

/** True when the body (feet at feetY) fits at (x, z). Accepts the raw cell probe: a CELL_HALF
 *  cell blocks only its lower half, so a body standing ON a slab (feet at +0.5) is clear. */
export function bodyFree(probe: CellProbe, x: number, z: number, feetY: number): boolean {
  const y0 = Math.floor(feetY + 0.01)
  const y1 = Math.floor(feetY + BODY_H - 0.01)
  for (let vy = y0; vy <= y1; vy++)
    for (const dx of [-BODY_R, BODY_R]) for (const dz of [-BODY_R, BODY_R]) {
      const v = probe(Math.floor(x + dx), vy, Math.floor(z + dz))
      if (v === true || v === CELL_SOLID) return false
      if (v === CELL_HALF && feetY + 0.01 < vy + 0.5) return false
    }
  return true
}

/** Highest supporting surface under the footprint at or just below the feet, or null. Full cells
 *  support at +1, half cells at +0.5 — the slab's standing height. The capture band above the
 *  feet defaults tiny (FLOOR_CAPTURE); the GROUNDED pass widens it to STEP_CAPTURE so a half-rise
 *  is a step, not a wall — while a full block's +1 stays out of reach and stays a vault. */
export function floorProbe(probe: CellProbe, x: number, z: number, feetY: number, capture = FLOOR_CAPTURE): number | null {
  const top = Math.floor(feetY + capture)
  const bottom = Math.floor(feetY - 1.4)
  for (let vy = top; vy >= bottom; vy--) {
    let best: number | null = null
    for (const dx of [-BODY_R, BODY_R]) for (const dz of [-BODY_R, BODY_R]) {
      const v = probe(Math.floor(x + dx), vy, Math.floor(z + dz))
      const t = (v === true || v === CELL_SOLID) ? vy + 1 : v === CELL_HALF ? vy + 0.5 : null
      if (t !== null && t <= feetY + capture && (best === null || t > best)) best = t
    }
    if (best !== null) return best
  }
  return null
}

/**
 * A vaultable 1-block step directly ahead: its face within reach, its top standable, and NOT a
 * taller wall (a 2-high face is climb country, never a vault). Returns the landing, or null.
 */
function vaultTarget(solid: Solid, px: number, pz: number, feetY: number, cardX: number, cardZ: number):
  { x: number; y: number; z: number } | null {
  if (cardX === 0 && cardZ === 0) return null
  const bx = Math.floor(px + cardX * (BODY_R + VAULT_REACH))
  const bz = Math.floor(pz + cardZ * (BODY_R + VAULT_REACH))
  if (bx === Math.floor(px) && bz === Math.floor(pz)) return null   // no new column in reach
  const fy = Math.floor(feetY + 0.01)
  if (!solid(bx, fy, bz)) return null                               // nothing to step onto
  if (solid(bx, fy + 1, bz) || solid(bx, fy + 2, bz)) return null   // taller than one block
  const to = { x: px + cardX * 0.85, y: fy + 1, z: pz + cardZ * 0.85 }
  return bodyFree(solid, to.x, to.z, to.y) ? to : null
}

/** A standable lip on the column (bx, bz): solid below, two clear above, within grab reach. */
function lipAt(solid: Solid, bx: number, bz: number, feetY: number): number | null {
  const lo = Math.floor(feetY + 1.05)          // must be a REAL rise — a walkable step never grabs
  const hi = Math.floor(feetY + MANTLE_REACH)
  for (let vy = lo; vy <= hi; vy++) {
    if (solid(bx, vy - 1, bz) && !solid(bx, vy, bz) && !solid(bx, vy + 1, bz)) return vy
  }
  return null
}

/**
 * ── ★ THE WORLD THE WALKER ASKS (2026-11-13, the open-world pivot) ─────────────────────────────
 * Every question the tick puts to the world, and nothing else. The state machine above never reads
 * a cell again: it asks these six, so the same verbs (and the same 202 feel asserts) can stand on
 * the voxel grid today and on terrain + primitives tomorrow. `cellWorld` is the voxel answer and
 * must stay byte-for-byte the old behaviour — the oracle is the proof.
 * Directions are CARDINAL here (−1/0/1 per axis) because the state still stores walls that way;
 * a terrain world answers for the nearest face along that direction.
 */
export interface LocoWorld {
  /** The body's box (BODY_R, BODY_H) at these feet is clear. */
  bodyFree(x: number, z: number, feetY: number): boolean
  /** Highest supporting surface at/below feet + capture, or null. */
  floorAt(x: number, z: number, feetY: number, capture: number): number | null
  waterAt(x: number, y: number, z: number): boolean
  /** A face at least waist-to-head tall right beside the body along (dx, dz): climb country. */
  tallFace(px: number, pz: number, feetY: number, dx: number, dz: number): boolean
  /** A one-step rise ahead to vault onto; the landing, or null. */
  vaultTarget(px: number, pz: number, feetY: number, dx: number, dz: number): { x: number; y: number; z: number } | null
  /** A standable lip within grab reach on the wall along (dx, dz): where the hands go, or null. */
  lipAt(px: number, pz: number, feetY: number, dx: number, dz: number): { x: number; y: number; z: number } | null
  /** M169 s3b (optional: a world without it has no ladders): the ladder the body at these feet touches, or null. (nx, nz) = the
   *  cardinal direction from the body to it; `top` = its top (the feet's highest rung); `over` = how far from the body's centre its
   *  far face is along (nx, nz). */
  ladderAt?(px: number, pz: number, feetY: number): { top: number; nx: number; nz: number; over: number } | null
  /** BETA M440 (optional: a world without it latches nothing): is this POINT inside something solid (land, a box)? Tidal Arms' line
   *  (shared/grapple.ts) marches the aim with it. */
  pointSolid?(x: number, y: number, z: number): boolean
}

/** The voxel grid as a LocoWorld — the walker's original queries, unchanged. */
export function cellWorld(probe: CellProbe): LocoWorld {
  const solid: Solid = (x, y, z) => { const v = probe(x, y, z); return v === true || v === CELL_SOLID || v === CELL_HALF }
  return {
    bodyFree: (x, z, feetY) => bodyFree(probe, x, z, feetY),
    floorAt: (x, z, feetY, capture) => floorProbe(probe, x, z, feetY, capture),
    waterAt: (x, y, z) => probe(Math.floor(x), Math.floor(y), Math.floor(z)) === CELL_WATER,
    tallFace: (px, pz, feetY, dx, dz) => {
      const bx = Math.floor(px) + dx, bz = Math.floor(pz) + dz
      return solid(bx, Math.floor(feetY + 0.5), bz) && solid(bx, Math.floor(feetY + 1.3), bz)
    },
    vaultTarget: (px, pz, feetY, dx, dz) => vaultTarget(solid, px, pz, feetY, dx, dz),
    lipAt: (px, pz, feetY, dx, dz) => {
      const bx = Math.floor(px) + dx, bz = Math.floor(pz) + dz
      const y = lipAt(solid, bx, bz, feetY)
      return y === null ? null : { x: bx + 0.5, y, z: bz + 0.5 }
    },
  }
}

/**
 * ── ★ SYSTEM 4: A CAST MOVES THE KEEPER — THE LAUNCH (2026-08-15) ───────────────────────────────
 * Overcharge and Updraft. Canon calls both a LAUNCH ("the body as the projectile", "high ground on
 * demand"), so this hands the walker velocity and lets the existing ballistics finish the sentence.
 *
 * ★★ IT LIVES HERE, NOT IN THE HOST, AND `airSpeed` IS THE ENTIRE REASON. Setting `hvx/hvz` alone
 * looks like it works and is erased on the very next tick: the airborne branch RENORMALISES
 * horizontal velocity to `s.airSpeed` whenever the player is holding a movement key, so a keeper who
 * launches and then touches W is instantly back at walking pace. The symptom is "Overcharge does
 * nothing, sometimes" — nothing throws, and it depends on whether a finger is on a key.
 *
 * Both places in this file that already launch a body (the wall jump and the coyote jump) set
 * `airSpeed` in the same breath as `hvx/hvz`. A host-side impulse would be the THIRD copy of that
 * coupling and the first one written by someone who had not read this paragraph. So the coupling
 * never leaves the file that owns it.
 *
 * ⚠ IT ALSO CLEARS THE STICKY WALL STATE. A keeper launching off a face she is clinging to must
 * actually leave — `wallStick`/`hanging`/`climbing` all re-grab within a frame or two otherwise, and
 * the cast reads as being eaten by the wall.
 */
export function launchKeeper(s: LocoState, dirX: number, dirZ: number, fwd: number, up: number): void {
  const len = Math.hypot(dirX, dirZ) || 1
  s.hvx = (dirX / len) * fwd
  s.hvz = (dirZ / len) * fwd
  // ★ A FLOOR ON VERTICAL SPEED — NOT ADDITIVE, AND NOT A PLAIN ASSIGNMENT. Both alternatives are
  // wrong in a way that only shows up mid-air:
  //   · `s.vy = up` fires correctly from the ground and CUTS a keeper who is already rising faster
  //     (Updraft off the top of an Overcharge would brake her), which reads as the cast misfiring.
  //   · `s.vy += up` stacks, so two mobility casts chained send you to the skybox.
  // `max` gives the honest reading of both canon lines at once: a fall is fully cancelled (fire it
  // while dropping and you get the whole lift, not lift-minus-your-fall), and an existing climb is
  // never reduced or compounded.
  //
  // ⚠ THIS REPLACED `Math.max(up, s.vy + up)`, WHICH WAS A COMMENT DESCRIBING CODE IT DID NOT HAVE.
  // That form claimed to be "additive so a mid-fall cast still lifts you" — but when falling, `s.vy`
  // is negative, so `s.vy + up < up` and the `max` picked `up` every time. It was a plain assignment
  // wearing an addition, and the only case where the addition actually bit was chaining upward,
  // which is the one case it should NOT have. Found by mutation: swapping it for `s.vy = up` changed
  // nothing any assert could see.
  s.vy = up > 0 ? Math.max(up, s.vy) : s.vy
  s.airborne = true
  s.airSpeed = fwd
  s.coyoteT = 0
  s.wallStick = 0; s.wallLock = 0
  s.hanging = false; s.hangT = 0
  s.climbing = false; s.mantleT = 0
  s.slideT = 0
}

/**
 * ── ★ SYSTEM 4: THE BLINK (2026-08-15) — Thunder Step ───────────────────────────────────────────
 * Canon: *"vanish into vapor, return on a crack of lightning."* The distance between is never
 * crossed, so this is a position write and not a fast launch — no ballistics, nothing to clip.
 *
 * ★ IT PASSES THROUGH TERRAIN, AND THAT IS A RULING NOT AN OVERSIGHT. There is no line-of-sight
 * check here on purpose: canon's *"vanish into vapor"* means the distance between is never crossed,
 * so there is nothing for a wall to block, and *"masters… strike from behind the fog"* only reads if
 * you can get behind things. A blink a wall stops is a dash that costs more mana. (The oracle
 * originally asserted the opposite, failed, and the assert was the thing that was wrong.)
 *
 * ★ IT WALKS BACK ALONG THE LINE RATHER THAN REFUSING. Landing INSIDE a hillside must not happen, and
 * the naive fix (refuse if the destination is solid) makes the cast fail silently exactly where a
 * player most wants it — at a wall. So it samples from the aim point BACKWARD toward the caster and
 * takes the furthest free spot. The search always terminates: the caster's own cell is free by
 * definition, so the worst case is "you did not move" rather than a throw or a keeper in rock.
 *
 * ⚠ VELOCITY IS ZEROED, and that is the difference between a blink and a teleporting launch. Arriving
 * with your running speed intact would slide you off the ledge you just aimed at.
 *
 * Returns the distance actually travelled, so the host can tell the player it was short.
 */
export function blinkKeeper(
  s: LocoState, toX: number, toZ: number, groundY: (x: number, z: number) => number,
  probe: CellProbe, steps = 8,
): number {
  const fromX = s.px, fromZ = s.pz
  const dx = toX - fromX, dz = toZ - fromZ
  for (let i = steps; i >= 1; i--) {
    const t = i / steps
    const x = fromX + dx * t, z = fromZ + dz * t
    const y = groundY(x, z)
    if (!bodyFree(probe, x, z, y)) continue
    s.px = x; s.pz = z; s.py = y
    s.hvx = 0; s.hvz = 0; s.vy = 0
    s.airSpeed = 0
    s.airborne = true            // let the next tick settle her onto the surface she arrived above
    s.wallStick = 0; s.wallLock = 0
    s.hanging = false; s.hangT = 0
    s.climbing = false; s.mantleT = 0
    s.slideT = 0; s.sprintT = 0     // the blink zeroes hvel, so it must zero what hvel had earned
    return Math.hypot(x - fromX, z - fromZ)
  }
  return 0
}

export function tickLocomotion(s: LocoState, input: LocoInput, world: CellProbe | LocoWorld): void {
  const w = typeof world === 'function' ? cellWorld(world) : world
  const dt = Math.min(input.dt, 0.05)          // a stutter frame must not launch a huge step
  const { mvX, mvZ, crouchKey, jumpKey } = input
  const hasInput = (mvX !== 0 || mvZ !== 0)
  s.justWallJumped = false; s.justHopped = false; s.justLedgeVault = false; s.justAirJumped = false
  // Landing resolves late in a tick (the vertical pass), after the crouch block has run — so "just landed"
  // is read across tick STARTS: airborne when the last tick began, grounded now.
  const landedLastTick = s.wasAir && !s.airborne
  s.wasAir = s.airborne

  // Normalise at the boundary: booleans stay valid (every feel test, unchanged), codes add water.
  // CELL_HALF collides as full until the half-slab pass teaches ground height fractions.

  // ── swimming ────────────────────────────────────────────────────────────────────────────────
  // Submerged = chest AND feet in water: the swim physics own the whole tick, and every ground/
  // wall/ledge verb stands down (you cannot slide, vault or bhop through a pond). Feet-only =
  // TREADING: normal physics with two amendments below — the water caps a fall, and it counts as
  // perpetual coyote ground, which is what makes "swim to the bank and hop out" a plain jump.
  const chestIn = w.waterAt(s.px, s.py + 1.0, s.pz)
  const feetIn = w.waterAt(s.px, s.py + 0.2, s.pz)
  // ── ★ THE SWIMMER (BETA M273 s4): a picked water Mana'mal has her. Deep water takes her (chest + feet in); once held she stays
  // held while there is water under her feet, at the swimmer's hold off the top, at its pace. Space lets go with a jump; pushing
  // into a bank lets go too, so the walk takes her out as it always did. No swimmer = the bob below, untouched.
  if (s.swimHoldLock) s.swimHoldLock = Math.max(0, s.swimHoldLock - dt)
  if (s.swimHold != null && !s.swimHoldLock && ((chestIn && feetIn) || (s.swimHeld && (feetIn || w.waterAt(s.px, s.py - 0.3, s.pz))))) {
    s.swimHeld = true; s.swimming = true
    s.sliding = false; s.crouching = false; s.climbing = false; s.onWall = false
    s.hanging = false; s.mantleT = 0; s.vaulting = false; s.slideT = 0; s.sprintT = 0
    s.airborne = true; s.airJumps = 0; s.landGrace = 0; s.kickArmed = false
    if (jumpKey && !s.jumpHeld) {   // let go: a jump off its back / out of the tow
      s.swimHeld = false; s.swimHoldLock = 0.5; s.vy = JUMP_V0; s.jumpHeld = true; s.coyoteT = 0; return
    }
    let top = feetIn ? s.py + 0.2 : s.py - 0.3   // the water's top over her: climb the wet column
    for (let i = 0; i < 40 && w.waterAt(s.px, top + 0.1, s.pz); i++) top += 0.1
    s.swimTop = top
    const v = SWIM_SPEED * (s.swimMult ?? 1), k = Math.min(1, dt * SWIM_ACCEL)
    s.hvx += (mvX * v - s.hvx) * k
    s.hvz += (mvZ * v - s.hvz) * k
    s.vy = Math.max(-SWIM_SINK, Math.min(SWIM_UP, (top + s.swimHold - s.py) * 6))
    let blocked = false
    const nx = s.px + s.hvx * dt
    if (w.bodyFree(nx, s.pz, s.py)) s.px = nx; else { s.hvx = 0; blocked = true }
    const nz = s.pz + s.hvz * dt
    if (w.bodyFree(s.px, nz, s.py)) s.pz = nz; else { s.hvz = 0; blocked = true }
    const ny = s.py + s.vy * dt
    if (w.bodyFree(s.px, s.pz, ny)) s.py = ny; else s.vy = 0
    if (blocked && hasInput) { s.swimHeld = false; s.swimHoldLock = 0.4 }   // the bank: she lets go and walks out
    s.jumpHeld = jumpKey; s.coyoteT = 0
    s.eye += (EYE_STAND - s.eye) * 0.25
    return
  }
  s.swimHeld = false
  s.swimming = chestIn && feetIn
  if (s.swimming) {
    s.sliding = false; s.crouching = false; s.climbing = false; s.onWall = false
    s.hanging = false; s.mantleT = 0; s.vaulting = false; s.slideT = 0; s.sprintT = 0
    s.airborne = true                      // leaving the water without a jump is a fall, correctly
    s.airJumps = 0
    const k = Math.min(1, dt * SWIM_ACCEL)
    s.hvx += (mvX * SWIM_SPEED - s.hvx) * k
    s.hvz += (mvZ * SWIM_SPEED - s.hvz) * k
    const vTarget = jumpKey ? SWIM_UP : crouchKey ? -SWIM_SINK : -SWIM_IDLE_SINK
    s.vy += (vTarget - s.vy) * Math.min(1, dt * SWIM_DRAG)
    // M446 s8 (12-07): on the bottom of a SHELVING bed (the v2 Wilds' sea) her footprint's uphill corners stand above her feet, so a
    // flat bodyFree refused every step and she lay frozen on the bed with W held. A swimmer glides up over the bed: lift the feet
    // just enough (<= SWIM_BED_LIFT) for the step to clear; a real underwater wall still stops her.
    const glide = (x: number, z: number) => {
      if (w.bodyFree(x, z, s.py)) return true
      for (const d of SWIM_BED_LIFTS) if (w.bodyFree(x, z, s.py + d) && w.bodyFree(s.px, s.pz, s.py + d)) { s.py += d; return true }
      return false
    }
    const nx = s.px + s.hvx * dt
    if (glide(nx, s.pz)) s.px = nx; else s.hvx = 0
    const nz = s.pz + s.hvz * dt
    if (glide(s.px, nz)) s.pz = nz; else s.hvz = 0
    const ny = s.py + s.vy * dt
    if (w.bodyFree(s.px, s.pz, ny)) s.py = ny; else s.vy = 0
    s.jumpHeld = jumpKey; s.landGrace = 0; s.coyoteT = 0
    s.kickArmed = true
    s.eye += (EYE_STAND - s.eye) * 0.25
    return
  }
  if (feetIn) {
    if (s.vy < -TREAD_SINK_CAP) s.vy = -TREAD_SINK_CAP        // the water catches the fall
    if (s.vy <= 0) s.coyoteT = COYOTE_TIME                    // water is jumpable ground, always
    // ── ★ THE SURFACE KICK (2026-09-15, Alex dug a pond bed and could not get back out) ─────────
    // Underwater, Space is a HOLD verb (swim up). The moment the chest clears the surface the body
    // is treading, where Space is an EDGE verb (jump) — and a key held through that boundary is
    // `jumpHeld`, so it fires nothing. The result: hold Space in a pit under a pond and you bob at
    // the rim forever, every frame either swimming (rise) or treading (sink), never jumping. Read
    // as "stuck in place". The rule: the swim-up that brought you to the surface is spent as ONE
    // kick there — the held key is forgotten for this tick so the coyote jump below sees an edge.
    // Armed only by a swimming tick, so wading feet-deep with Space held does not pogo. ⚠ Not
    // gated on `vy <= 0`: the body arrives at the surface RISING (the swim-up's own velocity), and
    // a kick that waits for the fall never comes — the fall re-submerges the chest, which is a
    // swim tick again. The kick takes the coyote it would have earned a frame later.
    if (s.kickArmed && jumpKey) { s.jumpHeld = false; s.coyoteT = COYOTE_TIME }
  }
  s.kickArmed = false

  // ── ★ LADDERS (M169 s3b; the rule is written at LADDER_SPEED above) ───────────────────────────
  if (s.ladderLock) s.ladderLock = Math.max(0, s.ladderLock - dt)
  const lad = w.ladderAt && !s.ladderLock ? w.ladderAt(s.px, s.pz, s.py) : null
  if (!lad) s.onLadder = false
  else {
    const push = mvX * lad.nx + mvZ * lad.nz
    const off = (feet: number) => {   // let go, standing
      s.onLadder = false; s.climbing = false; s.airborne = false; s.py = feet; s.vy = 0; s.hvx = 0; s.hvz = 0
      s.coyoteT = COYOTE_TIME; s.airJumps = 0; s.jumpHeld = jumpKey; s.eye += (EYE_STAND - s.eye) * 0.25
    }
    if (!s.onLadder && push > LADDER_PUSH) {
      if (s.py >= lad.top - 0.1) {   // on what it leans on, at the top, walking toward it: swing over onto it, just under the top rung
        const tx = s.px + lad.nx * (lad.over + BODY_R + 0.05), tz = s.pz + lad.nz * (lad.over + BODY_R + 0.05)
        if (!s.airborne && w.bodyFree(tx, tz, lad.top - 0.05)) { s.px = tx; s.pz = tz; s.py = lad.top - 0.05; s.onLadder = true }
      } else s.onLadder = true       // walked (or fell) into it below the top: take hold
    }
    if (s.onLadder) {
      s.sliding = false; s.slideT = 0; s.crouching = false; s.skidding = false; s.onWall = false; s.wallStick = 0; s.wallCatchT = 0
      s.hanging = false; s.mantleT = 0; s.vaulting = false; s.sprintT = 0; s.airSpeed = 0
      if (jumpKey && !s.jumpHeld) {   // Space: let go with a small kick back off it
        s.onLadder = false; s.climbing = false; s.ladderLock = LADDER_LOCK; s.airborne = true
        s.hvx = -lad.nx * WALK_SPEED * 0.5; s.hvz = -lad.nz * WALK_SPEED * 0.5; s.vy = JUMP_V0 * 0.5; s.airSpeed = WALK_SPEED * 0.5
        s.jumpHeld = true; return
      }
      s.jumpHeld = jumpKey; s.climbing = true; s.airborne = false; s.vy = 0; s.hvx = 0; s.hvz = 0; s.coyoteT = 0
      s.eye += (EYE_STAND - s.eye) * 0.25
      const v = push > LADDER_PUSH ? LADDER_SPEED : push < -LADDER_PUSH ? -LADDER_SPEED : 0
      let ny = Math.min(lad.top, s.py + v * dt)
      if (v > 0 && ny >= lad.top) {   // the top: walking on steps over it onto what it leans on (nothing there: she waits on the top rung)
        for (const extra of [0.05, 0.3, 0.6]) {
          const tx = s.px + lad.nx * (lad.over + BODY_R + extra), tz = s.pz + lad.nz * (lad.over + BODY_R + extra)
          const f = w.floorAt(tx, tz, lad.top + 0.05, 0.3)
          if (f !== null && f >= lad.top - 0.3 && w.bodyFree(tx, tz, f)) { s.px = tx; s.pz = tz; off(f); return }
        }
      }
      if (v < 0) {   // the bottom: the floor under her takes her feet and she walks off
        const f = w.floorAt(s.px, s.pz, s.py, 0.05)
        if (f !== null && ny <= f + 0.02) { off(f); return }
      }
      if (v > 0 && !w.bodyFree(s.px, s.pz, ny)) ny = s.py   // a roof over the ladder
      s.py = ny
      return
    }
  }

  // ── crouch / slide ──────────────────────────────────────────────────────────────────────────
  const curSpeed = Math.hypot(s.hvx, s.hvz)
  if (s.slideCD > 0) s.slideCD -= dt
  // ★ A LANDING WITH CROUCH HELD IS A SLIDE (2026-11-15). It used to need a fresh press, so crouch held
  // through a jump landed into the crouch WALK, whose target is 2.6 — every chain died on touchdown.
  const landedCrouched = crouchKey && landedLastTick
  // A skid at speed re-pressed is a slide too: the gate is speed, not the edge, once you are gliding.
  if (crouchKey && (!s.crouchHeld || landedCrouched) && !s.airborne && curSpeed > SLIDE_MIN_SPEED && s.slideT <= 0) {
    s.slideT = SLIDE_TIME
    // No floor under this. SPEED_CAP is the only ceiling, so a chained entry scales and a
    // barely-qualifying one is not handed the top of the curve. (The gate above is ~5.98, so
    // curSpeed cannot be near zero here; the guard is kept so lowering the gate cannot NaN.)
    // ★ Only a CHARGED slide bursts; inside SLIDE_RECHARGE it carries what you have (see the constant).
    if (s.slideCD <= 0) {
      const burst = Math.min(SPEED_CAP, curSpeed * SLIDE_BOOST) / Math.max(1e-6, curSpeed)
      s.hvx *= burst; s.hvz *= burst
      s.slideCD = SLIDE_RECHARGE
    }
  }
  s.crouchHeld = crouchKey
  const wasSliding = s.sliding
  s.sliding = s.slideT > 0 && !s.airborne
  if (s.sliding) s.slideT -= dt
  // The skid latches as a slide runs out under a held crouch, and lets go on release, takeoff, or once
  // it has bled down to crouch pace. Never latched from a plain run: the early "dead slide" press below
  // the gate stays a crouch that wipes the ramp (that lesson is intact).
  if (!crouchKey || s.airborne || curSpeed <= CROUCH_SPEED + 0.1) s.skidding = false
  else if (wasSliding && !s.sliding) s.skidding = true
  s.crouching = crouchKey && !s.sliding && !s.airborne

  // ── ★ THE SPRINT RAMP ───────────────────────────────────────────────────────────────────────
  // THE RAMP LIVES IN THE TARGET, NEVER IN GROUND_ACCEL. Slowing the accel would build speed too,
  // and it would do it by making the first step mushy — which reads as input LAG, not as momentum,
  // and players feel that as a broken control rather than as a heavy one. The 0.14s lag constant
  // stays exactly where it is so a standing start is still crisp; all that changes is where that
  // crisp acceleration is heading.
  //
  // ⚠ FROZEN IN THE AIR, NOT DECAYED. A bhop chain is the reward for having earned the sprint, and
  // draining the charge over a jump would land you at a walk with your air speed intact — the
  // ground immediately fighting the momentum the air had just kept, which is the opposite of the
  // chain this movement system is built around. Held through a slide for the same reason (you
  // cannot enter one below the gate, so it is full by construction).
  //
  // ★ AND THE EARLY SLIDE PRESS COSTS SOMETHING RATHER THAN DOING NOTHING. Below the gate a crouch
  // press falls through to `s.crouching`, which is not `sprinting`, which zeroes the bank AND caps
  // the target at CROUCH_SPEED. A "dead slide" that is a literal no-op reads as a dropped input —
  // a bug, not a lesson; one that dumps you to a crouch and wipes the ramp reads as *too early*.
  const backpedal = hasInput && (mvX * input.fwdX + mvZ * input.fwdZ) < -0.2
  const sprinting = hasInput && !backpedal && !s.crouching
  // A skid holds the bank like a slide does: letting go of crouch at speed must not drop you to a walk.
  if (!s.airborne && !s.sliding && !s.skidding) s.sprintT = sprinting ? Math.min(SPRINT_RAMP, s.sprintT + dt) : 0
  // Linear in the target; GROUND_ACCEL's first-order lag is what smooths it.
  const ramped = (WALK_SPEED + (RUN_SPEED - WALK_SPEED) * (s.sprintT / SPRINT_RAMP)) * s.speedMult
  // ── ★ THE HOLLOW'S DRAIN (2026-08-11) — a CAP, not a multiplier ─────────────────────────
  // Applied with `min` so it can only ever take speed away. A multiplier would silently SPEED
  // UP a crouch (2.6 x anything < 1 is still a slow-down, but the sliding branch below runs at
  // 10 and a drained slide must not read as a normal one), and it would compound with a future
  // second source of slow into something neither of them meant. A cap composes; a factor does
  // not. Above the Hollow's own glide by ruling — see DRAINED_SPEED above.
  const free = s.crouching ? CROUCH_SPEED : backpedal ? BACK_SPEED : ramped
  const groundTarget = s.drainT > 0 ? Math.min(free, DRAINED_SPEED) : free

  // ── wall contact (climb + wall-jump) ────────────────────────────────────────────────────────
  if (s.wallLock > 0) s.wallLock -= dt
  s.onWall = false
  if (hasInput && s.wallLock <= 0) {
    const sx = Math.sign(mvX), sz = Math.sign(mvZ)
    const face = (dx: number, dz: number) => w.tallFace(s.px, s.pz, s.py, dx, dz)
    const xWall = sx !== 0 && face(sx, 0)
    const zWall = sz !== 0 && face(0, sz)
    let cx = 0, cz = 0
    if (xWall && (!zWall || Math.abs(mvX) >= Math.abs(mvZ))) cx = sx
    else if (zWall) cz = sz
    if (cx || cz) {
      s.onWall = true
      s.wallCX = cx; s.wallCZ = cz
      s.wallNX = -cx; s.wallNZ = -cz
    }
  }
  if (s.onWall) s.wallStick = WALL_COYOTE
  else if (s.wallStick > 0) s.wallStick -= dt

  // Tap vs hold: a jump tap never climbs and never mantles; a held Space does both.
  // See CLIMB_REGRIP: an engaged climb survives a brief release, a tap still cannot accumulate.
  if (jumpKey) { s.spaceHeldT += dt; s.jumpGapT = 0 }
  else {
    s.jumpGapT += dt
    if (s.spaceHeldT < CLIMB_HOLD_MIN || s.jumpGapT > CLIMB_REGRIP) s.spaceHeldT = 0
  }
  // ★ EITHER a held Space (the original contract) OR a catch that resolved into a climb. The
  // tap-never-mantles ruling is untouched: `catchClimb` can only be armed by an actual catch, so a
  // tap still cannot accumulate its way into a mantle, which is the 08-07 bug that gate exists for.
  const climbActive = s.spaceHeldT >= CLIMB_HOLD_MIN || s.catchClimb
  // Facing gates the climb exactly as it gates the grab: you scramble up what you LOOK at. A wall
  // you are merely strafe-pressed against is collision, not a ladder.
  const wallFaced = s.onWall && (input.fwdX * s.wallCX + input.fwdZ * s.wallCZ) > WALL_FACING
  s.climbing = s.airborne && wallFaced && climbActive && s.climbRise < CLIMB_MAX_RISE

  // ── horizontal velocity ─────────────────────────────────────────────────────────────────────
  if (s.wallCatchT > 0) {
    // Pinned against the face. The beat is the feature: nothing moves horizontally until the
    // keeper says what this collision was FOR.
    s.hvx = 0; s.hvz = 0
  } else if (s.hanging || s.mantleT > 0) {
    s.hvx = 0; s.hvz = 0
  } else if (s.climbing) {
    const strafe = Math.max(-1, Math.min(1, mvX * input.rightX + mvZ * input.rightZ))
    s.hvx = input.rightX * strafe * CLIMB_STRAFE
    s.hvz = input.rightZ * strafe * CLIMB_STRAFE
  } else if (s.airborne) {
    if (hasInput && s.airSpeed > 0.01) {
      const len = Math.hypot(s.hvx, s.hvz)
      let dx = len > 1e-3 ? s.hvx / len : mvX
      let dz = len > 1e-3 ? s.hvz / len : mvZ
      if ((s.prevMvX !== 0 || s.prevMvZ !== 0) && s.prevMvX * mvX + s.prevMvZ * mvZ < LURCH_TURN) {
        dx += (mvX - dx) * LURCH_STRENGTH; dz += (mvZ - dz) * LURCH_STRENGTH
        const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n
        s.airSpeed *= LURCH_KEEP
      }
      const t = Math.min(1, AIR_CONTROL * dt * 12)
      dx += (mvX - dx) * t; dz += (mvZ - dz) * t
      const n = Math.hypot(dx, dz) || 1
      s.hvx = (dx / n) * s.airSpeed; s.hvz = (dz / n) * s.airSpeed
    } else if (hasInput) {
      s.airSpeed = RUN_SPEED * 0.5
      s.hvx = mvX * s.airSpeed; s.hvz = mvZ * s.airSpeed
    }
  } else if (s.sliding) {
    // Live speed, not the pre-entry sample — the entry tick multiplied hvel into the burst, and
    // bleeding from the stale number would cancel the burst on the very frame it fired.
    const cs = Math.hypot(s.hvx, s.hvz)
    // Floors on the LIVE ground target rather than a bare RUN_SPEED — more honest (the floor
    // should be whatever you would be running at) and, measured, ALMOST NEVER OBSERVABLE: the
    // bleed rate is sized so a slide expires just as it reaches RUN_SPEED, so neither floor binds
    // inside SLIDE_TIME. ⚠ SAYING SO BECAUSE A MUTATION SWEEP FOUND IT AND NO ASSERT CAN: putting
    // RUN_SPEED back here survives the whole oracle. It is not guarded, it is not load-bearing,
    // and it is written down instead of being left to look like a tested improvement.
    const speed = Math.max(groundTarget, cs - (SLIDE_SPEED - RUN_SPEED) * (dt / SLIDE_TIME))
    if (hasInput && cs > 1e-3) {
      let dx = s.hvx / cs, dz = s.hvz / cs
      dx += (mvX - dx) * 0.05; dz += (mvZ - dz) * 0.05
      const n = Math.hypot(dx, dz) || 1
      s.hvx = (dx / n) * speed; s.hvz = (dz / n) * speed
    } else if (cs > 1e-6) {
      const f = speed / cs; s.hvx *= f; s.hvz *= f
    }
  } else if (s.skidding) {
    // ★ THE SKID: low friction, a little steer. Bleeds at SKID_DECEL toward crouch pace, never below it.
    const cs = Math.hypot(s.hvx, s.hvz)
    const speed = Math.max(CROUCH_SPEED, cs - SKID_DECEL * dt)
    let dx = cs > 1e-3 ? s.hvx / cs : mvX, dz = cs > 1e-3 ? s.hvz / cs : mvZ
    if (hasInput) { dx += (mvX - dx) * SKID_STEER; dz += (mvZ - dz) * SKID_STEER }
    const n = Math.hypot(dx, dz) || 1
    s.hvx = (dx / n) * speed; s.hvz = (dz / n) * speed
  } else {
    const rate = Math.min(1, (hasInput ? GROUND_ACCEL : GROUND_FRICTION) * dt)
    s.hvx += ((hasInput ? mvX * groundTarget : 0) - s.hvx) * rate
    s.hvz += ((hasInput ? mvZ * groundTarget : 0) - s.hvz) * rate
  }

  // ── horizontal apply, axis-separated. A 1-block rise BLOCKS — going up it is the vault. ─────
  // A HALF rise is a step (2026-08-08): a blocked grounded move retries with the feet lifted
  // onto a ≤0.5 surface at the target. Full blocks fail the rise check by a whole half-block,
  // so the vault ruling cannot be re-armed from here.
  const stepped = (tx: number, tz: number): boolean => {
    // ★ A FALLING keeper LANDS on the rise ahead instead of hitting it (Alex 11-18, after the Wilds relief: "when I try
    // to slide jump ... I'm catching something on the jump and it's canceling out the momentum"). Coming down on an
    // uphill slope, the land reaches the feet a frame before the vertical step lands them, and that read as a WALL: the
    // axis zeroed and the air bank collapsed. floorAt only offers WALKABLE land above the feet, so a cliff still stops a
    // hop. (Rising keepers were held to a no-step rule here until M222, below.)
    // ⚠ Only the sliver a SLOPE rises in one frame (AIR_STEP_RISE): a real lip is still the ledge grab's, and a falling
    // keeper must hang from it, not pop up onto it (voxel3d locomotion.test 'a held Space still grabs').
    // ★ M222 (Alex 11-26: "it cancels momentum instead of pushing you forward, you stop and hop up"): the RISING half had
    // the same defect. The jump tick sets vy but does not move the feet, so on the first airborne tick the body still
    // stands at take-off height; on ANY upslope the land a frame ahead is a sliver above the feet, the guard below read it
    // as a wall, the axis zeroed, the air bank collapsed to 0 and the air branch fell back to RUN_SPEED * 0.5: a running
    // jump in the Wilds left the ground at half speed (and a jump up a steep bank stopped dead when the bank caught it on
    // the way up). Now a rising keeper rides a sliver no taller than walkable LAND can rise over this step (the step's
    // length x MAX_WALK_GRADIENT) plus THIS tick's own lift (vy * dt): a slope under or overtaking the jump never stops it,
    // while a lip (a vertical face: a big rise over a tiny step, the hang's, voxel3d locomotion.test 'a held Space still
    // grabs') still blocks exactly as before. tests: open/jump-momentum.test.ts.
    const ft = w.floorAt(tx, tz, s.py, STEP_CAPTURE)
    const airRise = s.vy > 0
      ? Math.min(AIR_STEP_RISE, s.vy * dt + MAX_WALK_GRADIENT * Math.hypot(tx - s.px, tz - s.pz))
      : AIR_STEP_RISE
    if (ft === null || ft <= s.py || ft - s.py > (s.airborne ? airRise : 0.5) + 1e-6) return false
    if (!w.bodyFree(tx, tz, ft)) return false
    // The feet snap (see STEP_SMOOTH_HALF_LIFE) and the eye owes the difference.
    stepDebt(s, ft - s.py)
    s.py = ft
    return true
  }
  const preVX = s.hvx, preVZ = s.hvz
  const preSpeed = Math.hypot(preVX, preVZ)
  let blockedX = 0, blockedZ = 0
  if ((s.hvx !== 0 || s.hvz !== 0) && s.mantleT <= 0 && !s.hanging) {
    const nx = s.px + s.hvx * dt
    if (w.bodyFree(nx, s.pz, s.py) || stepped(nx, s.pz)) s.px = nx; else { blockedX = Math.sign(s.hvx); s.hvx = 0 }
    const nz = s.pz + s.hvz * dt
    if (w.bodyFree(s.px, nz, s.py) || stepped(s.px, nz)) s.pz = nz; else { blockedZ = Math.sign(s.hvz); s.hvz = 0 }
    // ── ★ A WALL EATS THE AIR SPEED IT STOPPED (2026-11-15, Alex: "the slide jump glitches to the left") ──
    // The air branch steers by NORMALISING hvel and rescaling it to `airSpeed`. When a collision zeroes
    // one axis mid-air, what is left is the OTHER axis's sliver — and the next tick blew that sliver back
    // up to the full bank. Slide-hop at 11 m/s into rising ground: hvz blocked to 0, hvx 0.35 left over,
    // next frame hvx = 11.13 — a 3 m sideways throw, left or right by which side of the grid line you
    // ran. Measured on the Wilds: 1077 of 2216 slide-jumps jolted. The bank now keeps only what moved.
    // ⚠ The wall-kick still pays out the APPROACH speed: kickOffWall reads `kickBank`, set here from
    // preSpeed, so hitting a wall at speed and kicking off it is exactly as strong as before.
    if (s.airborne && (blockedX !== 0 || blockedZ !== 0)) {
      s.kickBank = Math.max(s.kickBank, s.airSpeed)
      s.airSpeed = Math.min(s.airSpeed, Math.hypot(s.hvx, s.hvz))
    }
  }

  // ── ★★★ WALL-CATCH ENTRY — THE COLLISION IS THE TRIGGER, NOT YOUR INPUT DIRECTION ───────────
  // The old `onWall` required `hasInput` AND the wall to lie along that input, which is what made
  // the kick a press-in-then-reverse dance. A wall you hit at speed is a wall you hit at speed;
  // the keeper does not stop being against it because they let go of the stick.
  if (s.catchLock > 0) s.catchLock -= dt
  if (s.wallCatchT <= 0 && s.catchLock <= 0 && (blockedX !== 0 || blockedZ !== 0)
      && preSpeed >= WALL_CATCH_SPEED && !s.hanging && !s.climbing && !s.vaulting && s.mantleT <= 0 && !s.swimming) {
    let cx = 0, cz = 0
    if (blockedX !== 0 && (blockedZ === 0 || Math.abs(preVX) >= Math.abs(preVZ))) cx = blockedX
    else if (blockedZ !== 0) cz = blockedZ
    // ⚠ A REAL WALL ONLY. The same 2-high test the climb uses: a 1-block rise belongs to the vault
    // ("going up a block is always a deliberate press", 07-08-07) and a half-slab is a STEP. If the
    // catch took those it would eat both verbs at exactly the speed they are most used.
    const tall = w.tallFace(s.px, s.pz, s.py, cx, cz)
    if (tall) {
      s.wallCatchT = WALL_CATCH_TIME
      s.catchSpeed = preSpeed
      s.catchCX = cx; s.catchCZ = cz
      s.hvx = 0; s.hvz = 0
    }
  }

  // ── vertical ────────────────────────────────────────────────────────────────────────────────
  const jumpEdge = jumpKey && !s.jumpHeld
  // Grounded widens the capture so half-surfaces are steps; airborne keeps it tiny (no lip-pop).
  const floorTop = w.floorAt(s.px, s.pz, s.py, s.airborne ? FLOOR_CAPTURE : STEP_CAPTURE)

  // Mantle target: over the wall's own cardinal when we have one, else the dominant input axis.
  const useWallCard = (s.onWall || s.wallStick > 0) && (s.wallCX !== 0 || s.wallCZ !== 0)
  const gx = hasInput ? mvX : input.fwdX, gz = hasInput ? mvZ : input.fwdZ
  const cardX = useWallCard ? s.wallCX : Math.abs(gx) >= Math.abs(gz) ? (Math.sign(gx) || 1) : 0
  const cardZ = useWallCard ? s.wallCZ : Math.abs(gx) >= Math.abs(gz) ? 0 : (Math.sign(gz) || 1)

  if (s.hangLock > 0) s.hangLock -= dt
  // ★ A GRAB NEEDS THE WALL, NOT A DIRECTION. The first cut probed whatever column the input's
  // dominant axis (or the camera, with no input) pointed at — so a jump beside any block that
  // happened to be 2-high could snatch a hang out of the air. Now a hang can only target the wall
  // being CLIMBED: real contact (or the breath of coyote after it), that wall's own cardinal, and
  // the camera facing it. Off-wall jumps never grab; that is what the vault and the jump are for.
  // ★ `climbActive` IS GONE FROM THIS CONDITION — that is change (1). Contact, the wall's own
  // cardinal and the camera facing it all still gate the grab; only the held key left.
  if (!s.hanging && s.mantleT <= 0 && s.hangLock <= 0 && s.airborne) {
    const hasCard = (s.onWall || s.wallStick > 0) && (s.wallCX !== 0 || s.wallCZ !== 0)
    const faced = hasCard && (input.fwdX * s.wallCX + input.fwdZ * s.wallCZ) > WALL_FACING
    if (faced) {
      const lip = w.lipAt(s.px, s.pz, s.py, s.wallCX, s.wallCZ)
      if (lip !== null) {
        s.hanging = true; s.hangT = 0; s.airJumps = 0
        // What the keeper brought to the ledge. `airSpeed` is the airborne momentum the walker
        // actually renormalises to, so it survives the frame the wall zeroed hvel — reading hvel
        // here would bank a 0 for every grab that follows a contact, which is most of them.
        s.grabSpeed = Math.max(s.airSpeed, s.kickBank, Math.hypot(s.hvx, s.hvz))
        s.vaultArmed = false
        s.hangLipX = lip.x; s.hangLipY = lip.y; s.hangLipZ = lip.z
        s.hangCX = s.wallCX; s.hangCZ = s.wallCZ
        s.climbRise = 0
      }
    }
  }
  const intoLedge = hasInput ? (mvX * s.hangCX + mvZ * s.hangCZ) : 0

  /**
   * ── ★★★ A WALL-JUMP YOU DID NOT AIM IS NOT A WALL-JUMP (2026-08-28, Alex's report) ───────────
   * This was the ONLY wall verb with no facing condition at all. The climb and the grab each
   * require the wall within `WALL_FACING` (60°) of where you look; the wall-jump required nothing,
   * so it was the fallback that caught every case the climb refused — and it throws you along the
   * wall's GRID CARDINAL at WALLJUMP_PUSH while "sideways" is measured in the CAMERA's frame.
   * Measured across the approach angle: at 65° off the normal the climb refuses and the launch is
   * already 5.44 of its 6.0 sideways; by 85° it is 5.98. The sign follows which side you came from,
   * which is exactly *"jumps to the left (sometimes to the right)"*.
   *
   * ⚠ THE TEST IS THE MOVE INPUT, NOT THE CAMERA. Where you LOOK is a poor statement of intent
   * here — you look at the ledge you are climbing toward — while pushing INTO a face is
   * unambiguous: you are asking to go up it, not off it. Holding along the wall (dot ≈ 0) or away
   * (dot < 0) still kicks, so the parkour verb is untouched; no input at all still kicks.
   *
   * ⚠⚠ THE EPSILON IS NOT A FEEL DEADZONE, IT IS A FLOAT GUARD, AND `> 0` WAS WRONG. My first cut
   * tested `> 0` and argued in this comment that any threshold left a sideways band near 90°.
   * It then KILLED the wall-kick for a strafe: `Math.cos(Math.PI/2)` is **6.1e-17**, not zero, so
   * moving exactly along a face read as pushing into it. That is not a rounding curiosity — a
   * keyboard strafe against an axis-aligned wall produces exactly-perpendicular input, which is
   * the single most common way anyone sets up a kick. The band the old comment feared is 0.05
   * wide (about 3° of approach, where the player is strafing rather than climbing); the bug the
   * comment created was the whole strafe case. Measured both, kept the one that costs 3°.
   */
  const pushingIntoWall = hasInput && (mvX * s.wallCX + mvZ * s.wallCZ) > WALLJUMP_INTO
  const wallJumping = s.airborne && jumpEdge && !s.hanging && s.mantleT <= 0 && !s.climbing && s.wallStick > 0 && !pushingIntoWall
  if (wallJumping) {
    // ★ THROUGH THE SAME KICK AS THE CATCH, and carrying `airSpeed` rather than discarding it.
    // This line used to be three assignments that pinned the launch at exactly WALLJUMP_PUSH from
    // any approach; two call sites with two momentum rules is the drift this file keeps re-learning.
    kickOffWall(s, s.wallCX, s.wallCZ, Math.max(s.airSpeed, s.kickBank, Math.hypot(s.hvx, s.hvz)), mvX, mvZ)
    s.kickBank = 0
  } else if (s.airborne && jumpEdge && s.coyoteT > 0 && !s.hanging && s.mantleT <= 0 && !s.climbing) {
    // Coyote jump: the ground JUST left (a downhill micro-fall, a ledge a frame ago) — honour the
    // press as the ground jump it was meant to be. The wall jump wins when both are live.
    s.vy = JUMP_V0
    // ⚠ WALK_SPEED, NOT RUN_SPEED — this floor is the ramp's back door. At RUN_SPEED a press-and-
    // jump handed you the full sprint in the air 0.1s after the first input, so the cheapest way
    // to skip the entire ramp was to hop. A jump may FLOOR at what a press gives you and CARRY
    // whatever you actually earned; it may not mint the top of the ramp for free.
    s.airSpeed = Math.max(Math.hypot(s.hvx, s.hvz), hasInput ? WALK_SPEED : 0)
    s.coyoteT = 0
  } else if (s.airborne && jumpEdge && s.airJumps < AIR_JUMPS && !s.hanging && s.mantleT <= 0 && !s.climbing
             && !s.onWall && s.wallCatchT <= 0 && !s.swimming) {
    // ★ THE DOUBLE JUMP. Last in the chain on purpose: a wall in reach kicks, a ground you JUST left
    // jumps from the ground, and only a press with neither live spends the air jump. ⚠ `!s.onWall`:
    // pressed INTO a face the press belongs to the climb (hold) — spending the air jump there would
    // eat the very input the climb is about to read.
    s.airJumps++
    s.justAirJumped = true
    s.vy = Math.max(s.vy, AIR_JUMP_V)
    const sp = Math.max(s.airSpeed, Math.hypot(s.hvx, s.hvz))
    if (hasInput) {
      const len = Math.hypot(s.hvx, s.hvz)
      let dx = len > 1e-3 ? s.hvx / len : mvX, dz = len > 1e-3 ? s.hvz / len : mvZ
      dx += (mvX - dx) * AIR_JUMP_STEER; dz += (mvZ - dz) * AIR_JUMP_STEER
      const n = Math.hypot(dx, dz) || 1
      const out = Math.max(sp, WALK_SPEED)
      s.hvx = (dx / n) * out; s.hvz = (dz / n) * out
      s.airSpeed = out
    }
    s.prevMvX = mvX; s.prevMvZ = mvZ                        // the re-aim is the turn; no lurch tax on top
  }
  if (s.coyoteT > 0) s.coyoteT -= dt

  if (s.mantleT > 0) {
    // Commit pull-up: eased, up-biased so it reads up-then-forward. Never a snap.
    // ⚠ Divide by the duration THIS lerp was started with. The vault sets a shorter timer than the
    // climb-mantle, and dividing by the constant meant a vault began its ease ~47% complete — ~70%
    // of the height applied on frame one. That was the "sometimes it just blinks up": the full
    // mantle (0.30s) divided correctly and read as a hop; every vault (0.16s) snapped.
    // ★ CHANGE (3): a jump tapped in the TAIL of the mantle arms a vault-out. Buffered rather
    // than read at the instant of completion — completion lands between frames, so requiring the
    // press on that exact frame would make the combo a coin flip at any framerate. This is the
    // same reasoning as BHOP_WINDOW and COYOTE_TIME: the input is judged over a window, not a tick.
    // ⚠ Armed only during a LEDGE mantle, never a vault: `s.vaulting` already owns its own chain
    // (jump HELD + another faced step) and two combos on one press would fight.
    if (jumpEdge && !s.vaulting && s.mantleT <= MANTLE_VAULT_WINDOW) s.vaultArmed = true
    s.mantleT -= dt
    const t = 1 - Math.max(0, s.mantleT) / s.mantleDur
    const e = t * t * (3 - 2 * t)
    const eUp = Math.min(1, e * 1.5)
    s.px = s.mFromX + (s.mToX - s.mFromX) * e
    s.pz = s.mFromZ + (s.mToZ - s.mFromZ) * e
    s.py = s.mFromY + (s.mToY - s.mFromY) * eUp
    s.vy = 0
    if (s.mantleT <= 0) {
      s.px = s.mToX; s.py = s.mToY; s.pz = s.mToZ
      s.airborne = false; s.climbRise = 0; s.airJumps = 0
      if (s.vaulting) {
        // A vault is part of the RUN — the speed you brought to the step leaves with you.
        s.hvx = s.carryVX; s.hvz = s.carryVZ; s.vaulting = false
        // ★ THE COMBO (Alex, 07-08-07): jump still HELD + another faced single directly ahead =
        // chain straight into the next vault, so a staircase is one held flow instead of a press
        // per block. Tap still climbs exactly one; releasing the key ends the chain wherever it
        // is. Terminates by construction — every link needs its own 1-block step to exist.
        if (jumpKey && hasInput && (input.fwdX * cardX + input.fwdZ * cardZ) > VAULT_FACING) {
          const next = w.vaultTarget(s.px, s.pz, s.py, cardX, cardZ)
          if (next) {
            s.mFromX = s.px; s.mFromY = s.py; s.mFromZ = s.pz
            s.mToX = next.x; s.mToY = next.y; s.mToZ = next.z
            s.mantleT = VAULT_TIME; s.mantleDur = VAULT_TIME; s.vaulting = true
            const carry = Math.max(Math.hypot(s.carryVX, s.carryVZ), RUN_SPEED * 0.6)
            s.carryVX = mvX * carry; s.carryVZ = mvZ * carry
            s.hangCX = cardX; s.hangCZ = cardZ
          }
        }
      } else if (s.vaultArmed) {
        // Leave the lip carrying what you brought to it. Floored at RUN_SPEED so a grab taken at
        // a crawl still flows, and capped so a slide into a ledge cannot launch past SPEED_CAP.
        const out = Math.min(SPEED_CAP, Math.max(RUN_SPEED, s.grabSpeed))
        s.hvx = s.hangCX * out; s.hvz = s.hangCZ * out
        s.vy = JUMP_V0 * 0.8
        s.airborne = true; s.airSpeed = out
        s.vaultArmed = false; s.justLedgeVault = true
      } else {
        const settle = RUN_SPEED * 0.4
        s.hvx = s.hangCX * settle; s.hvz = s.hangCZ * settle
      }
    }
  } else if (s.wallCatchT > 0) {
    /**
     * ── ★★★ THE CATCH: THE GAME WAITS, AND THE KEEPER SAYS WHAT THE COLLISION WAS FOR ─────────
     * Alex's three branches, in his own order: no input → fall · forward → climb · jump → kick.
     * Deliberately modelled on the `hanging` block below, which is the same idea at a ledge and
     * which already reads "a guaranteed beat, THEN input decides".
     *
     * ⚠⚠ MY FIRST CUT HAD NO MINIMUM AND THE BEAT NEVER HAPPENED. I argued in this very comment
     * that the hang's HANG_MIN existed only because a hang is entered mid-climb with a direction
     * already under the thumb, and that a catch was different. It is not different — IT IS THE
     * SAME CASE AND MORE SO. You arrive at the wall by holding forward, so on the frame the catch
     * fires, forward is still held, the climb branch resolves instantly and the keeper never
     * pauses. Measured: caught and resolved on the SAME FRAME (f178), pinned for 0.00s.
     * ⚠ AND IT LOOKED CORRECT — a keeper who runs at a wall and climbs it is a perfectly sensible
     * thing to watch, so nothing on screen said the feature was missing. Only a frame dump did.
     *
     * So the DIRECTIONAL branches wait out WALL_CATCH_MIN, exactly as the hang does. JUMP does
     * not: `jumpEdge` is already an edge, so it cannot be a leftover from the approach the way a
     * held axis can, and an instant kick is the skilled play rather than an accident.
     */
    // Grip and slip, never glue — but CLAMPED TO THE FLOOR. A catch taken at the foot of a wall
    // is grounded, and this branch runs ahead of the airborne one, so an unclamped slip would sink
    // the keeper 0.54 blocks THROUGH the ground over one beat with nothing to catch them.
    s.vy = -WALL_CATCH_SLIDE
    const nyC = s.py + s.vy * dt
    if (floorTop !== null && nyC <= floorTop) { s.py = floorTop; s.vy = 0 }
    else s.py = nyC
    const intoWall = hasInput ? (mvX * s.catchCX + mvZ * s.catchCZ) : 0
    s.wallCatchT -= dt
    const pinned = WALL_CATCH_TIME - s.wallCatchT      // how long the keeper has been held
    if (jumpEdge) {
      kickOffWall(s, s.catchCX, s.catchCZ, s.catchSpeed, mvX, mvZ)
    } else if (pinned >= WALL_CATCH_MIN && intoWall > WALLJUMP_INTO) {
      // Forward into the face = climb it. Hand off to the real climb rather than growing a second
      // one: arm `catchClimb`, publish the wall refs the climb reads, and let next frame's
      // predicate take it. CLIMB_MAX_RISE still budgets it, so this is not an infinite ladder.
      s.wallCatchT = 0; s.catchClimb = true; s.airborne = true
      s.onWall = true; s.wallCX = s.catchCX; s.wallCZ = s.catchCZ
      s.wallNX = -s.catchCX; s.wallNZ = -s.catchCZ
      s.wallStick = WALL_COYOTE
    } else if (s.wallCatchT <= 0) {
      s.catchLock = WALL_CATCH_LOCK; s.airborne = true                              // nobody spoke: fall
    }
  } else if (s.hanging) {
    // Hang: gripped at the lip. A guaranteed beat, THEN input decides — in = pull up, away = drop.
    s.vy = 0
    s.py = s.hangLipY - HANG_DROP
    s.hangT += dt
    // ★ CHANGE (2): after the beat this pulls up ON ITS OWN. It used to require a fresh push past
    // HANG_COMMIT, so a keeper who grabbed a ledge and did nothing hung there indefinitely — the
    // ledge was a stop, which is exactly what Alex asked to remove. Away still drops, and it is
    // checked FIRST so the drop can never be lost to the auto-commit on the same frame.
    if (s.hangT >= HANG_MIN && intoLedge < -HANG_COMMIT) {
      s.hanging = false; s.hangLock = 0.35
      s.airborne = true; s.vy = 0
      s.hvx = -s.hangCX * 2.2; s.hvz = -s.hangCZ * 2.2
    } else if (s.hangT >= HANG_MIN) {
      s.mFromX = s.px; s.mFromY = s.py; s.mFromZ = s.pz
      s.mToX = s.hangLipX; s.mToY = s.hangLipY; s.mToZ = s.hangLipZ
      s.mantleT = MANTLE_TIME; s.mantleDur = MANTLE_TIME; s.hanging = false
    }
  } else if (s.airborne) {
    if (wallJumping) { s.py += s.vy * dt }
    else if (s.climbing) { s.vy = CLIMB_SPEED; s.climbRise += CLIMB_SPEED * dt; s.py += s.vy * dt }
    else {
      s.vy -= GRAVITY * dt
      const ny = s.py + s.vy * dt
      if (s.vy > 0 && !w.bodyFree(s.px, s.pz, ny)) s.vy = 0   // head into a ceiling
      else s.py = ny
    }
    if (s.vy <= 0 && floorTop !== null && s.py <= floorTop) {
      s.py = floorTop; s.vy = 0; s.airborne = false; s.climbRise = 0; s.catchClimb = false
      s.landGrace = BHOP_WINDOW; s.landSpeed = Math.hypot(s.hvx, s.hvz); s.kickBank = 0; s.airJumps = 0
    }
  } else if (jumpEdge) {
    // ★ THE VAULT COMES FIRST (Alex, playtest 2026-08-07: "if you have a 1 block, the jump does a
    // mantle"). Pressing jump INTO a 1-block step climbs it — one press per block, so a staircase
    // ladders and a slope of steps is a rhythm, not a pogo. No step in reach (or moving away from
    // it, or sliding — a slide-hop must stay a hop) = the ballistic jump, unchanged.
    const facing = input.fwdX * cardX + input.fwdZ * cardZ > VAULT_FACING
    const vt = !s.sliding && hasInput && facing ? w.vaultTarget(s.px, s.pz, s.py, cardX, cardZ) : null
    if (vt) {
      s.mFromX = s.px; s.mFromY = s.py; s.mFromZ = s.pz
      s.mToX = vt.x; s.mToY = vt.y; s.mToZ = vt.z
      s.mantleT = VAULT_TIME; s.mantleDur = VAULT_TIME; s.vaulting = true
      // Carry along the INPUT direction, floored at a brisk walk: by the time you vault you are
      // usually pressed against the face and the wall has already zeroed hvel — carrying THAT
      // would end every stair at a dead stop, which un-does the rhythm the vault exists for.
      const carry = Math.max(Math.hypot(s.hvx, s.hvz), RUN_SPEED * 0.6)
      s.carryVX = mvX * carry; s.carryVZ = mvZ * carry
      s.hangCX = cardX; s.hangCZ = cardZ         // mantle lerp reads these on completion
    } else {
      s.airborne = true; s.vy = JUMP_V0
      let takeoff = Math.max(Math.hypot(s.hvx, s.hvz), hasInput ? WALK_SPEED : 0)  // see the coyote floor: RUN_SPEED here is the ramp's back door
      if (s.sliding) { takeoff = Math.min(SPEED_CAP, Math.hypot(s.hvx, s.hvz) * SLIDEHOP_BOOST); s.justHopped = true }
      else if (s.landGrace > 0) takeoff = Math.min(SPEED_CAP, Math.max(takeoff, s.landSpeed * BHOP_KEEP))
      s.airSpeed = takeoff
      if (s.sliding) s.slideT = 0
    }
  } else if (floorTop === null || floorTop < s.py - FALL_OFF) {
    s.airborne = true; s.vy = 0; s.airSpeed = Math.hypot(s.hvx, s.hvz)   // walked off a ledge
    s.coyoteT = COYOTE_TIME     // ...and the jump you press a hair late still belongs to the ground
  } else {
    // ★ GROUNDED: THE FEET ARE ALWAYS EXACTLY ON THE FLOOR — the eye owes any difference, up or
    // down. This used to ease the BODY (`py += (floorTop - py) * 0.25`), which meant the feet
    // spent a few frames hovering above the ground they were standing on, and at a per-frame
    // factor a 144Hz machine settled 2.4× faster than a 60Hz one — the same frame-rate bug the
    // step-up smoothing was written to avoid, sitting three lines below it. Now the descent is
    // the mirror of the climb: py snaps, stepSmooth goes NEGATIVE (eye above the body) and drains
    // through the same half-life.
    if (floorTop !== s.py) { stepDebt(s, floorTop - s.py); s.py = floorTop }
    s.climbRise = 0; s.airJumps = 0
  }
  s.jumpHeld = jumpKey

  // Eye dips through slide/crouch, springs back standing. Derived, never part of collision.
  s.eye += (((s.sliding || s.crouching) ? EYE_SLIDE : EYE_STAND) - s.eye) * 0.25

  // The step-up debt drains here — outside the grounded branch on purpose, so stepping and then
  // immediately jumping still resolves the eye instead of freezing it mid-rise. Clamped to zero
  // rather than left with an exponential tail: a hair of permanent offset is a camera that never
  // quite sits where the body is.
  if (s.stepSmooth !== 0) {
    s.stepSmooth *= Math.pow(0.5, dt / STEP_SMOOTH_HALF_LIFE)
    if (Math.abs(s.stepSmooth) < 1e-3) s.stepSmooth = 0
  }

  if (s.airborne && hasInput) { s.prevMvX = mvX; s.prevMvZ = mvZ } else { s.prevMvX = 0; s.prevMvZ = 0 }
  if (s.landGrace > 0) s.landGrace -= dt
  if (s.drainT > 0) s.drainT = Math.max(0, s.drainT - dt)
}
