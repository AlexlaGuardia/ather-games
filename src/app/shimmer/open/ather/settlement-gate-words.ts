// BETA M399 s2: the gates' player-facing labels. ★ UNSIGNED PLACEHOLDERS (plain functional UI labels), owed to @lark via the hub:
// "<Place> gate" (a stop / map pin name), "Shut until cleared" (a shut gate's sub line + tip), and the refusal toast.
export const gateName = (place: string): string => `${place} gate`
export const GATE_SHUT = 'Shut until cleared'
export const GATE_REFUSED = 'That gate is shut. Clear the settlement to open it.'
