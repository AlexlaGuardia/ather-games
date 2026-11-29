// M241 s2: the Planter Box's STYLES + CAP, a LEAF module (no imports), so rooms.ts can read them without the planter-box.ts › nodes.ts › wilds cycle.
// planter-box.ts re-exports all of it.
/** The furniture id of the decor box (the PLAIN style; every box placed before M242 is this one). */
export const PLANTER_BOX = 'planter_box'
// ── M242 s1 (Alex 11-27, BETA M242): Planter Boxes come in STYLES. Each style is its own furniture piece (furniture.ts), so the
//    STYLE PICK is the carpentry bench (one job per style) and a style survives the bag the way any piece does. Code-built looks
//    (workshop.tsx PieceBody). Not in s1: grade ladder / S-grade odds, bonsai, Exchange listing (they wait on Alex's cut).
/** Every Planter Box style, the plain one first. */
export const PLANTER_STYLES: readonly string[] = [PLANTER_BOX, 'planter_box_banded', 'planter_box_carved', 'planter_tub_round']
export const isPlanterBox = (item: string) => PLANTER_STYLES.includes(item)
/** M241 s2 (Alex 11-29): regular Planter Boxes a garden holds, by plot stage (rooms.ts plotStageOf): 10 / 20 / 30, so 30 by the
 *  third stage. The spirit bed (a spirit_planter piece) is NOT a Planter Box and never counts. */
export const PLANTER_CAP = [10, 20, 30] as const
export const planterCap = (stage: 0 | 1 | 2) => PLANTER_CAP[stage]
