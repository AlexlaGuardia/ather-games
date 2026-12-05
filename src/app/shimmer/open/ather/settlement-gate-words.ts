// BETA M399: the gates' player-facing labels. SIGNED lark 12-05b (athernyx 9c7a5f3, CANON/game/shimmer-lines-batch-2026-12-05b.md,
// all MAIN), pinned word for word by lines-batch-05b.test.ts: gate.name, gate.shut, gate.refused.
export const gateName = (place: string): string => `${place} gate`
export const GATE_SHUT = 'Shut until cleared'
export const GATE_REFUSED = "That gate is shut. Clear the settlement's Hollows to open it."
