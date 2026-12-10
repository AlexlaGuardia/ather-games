// BETA M529 + M530 (12-10): what the flying planner (build-mode.tsx) does with a key. PURE, so every key is asserted in both
// states (a piece on the pointer or not). The page's own keys (M map, I bag, Tab, J, P, U, C, O, Space) never reach the page
// while planning: a map or a bag opened over the planner eats its clicks, and Esc can't reach it. E is the one page key the
// planner uses itself (the catalog; while placing, workshop's placing keys set the piece with it).
export const PAN_KEYS: ReadonlySet<string> = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyZ'])
export const PAGE_KEYS: readonly string[] = ['KeyE', 'KeyI', 'KeyJ', 'KeyP', 'KeyU', 'KeyM', 'KeyC', 'KeyO', 'Tab', 'Space']

/** pan = held for the lens · claim = an open ask takes Esc (M530: it closes, planning stays) · exit = leave planning ·
 *  catalog = E opens / shuts the catalog · swallow = nobody sees it · pass = someone else handles it (workshop's placing keys, a text box) */
export type BuildKey = 'pan' | 'claim' | 'exit' | 'catalog' | 'swallow' | 'pass'
export type KeyState = { placing: boolean; claimed?: boolean; typing?: boolean; repeat?: boolean; hasCatalog?: boolean }

export function buildKeyAction(code: string, s: KeyState): BuildKey {
  if (PAN_KEYS.has(code)) return 'pan'
  if (code === 'Escape') return s.claimed ? 'claim' : s.placing ? 'pass' : 'exit'   // while placing, workshop's Esc cancels the ghost
  if (code === 'KeyE') {
    if (s.placing) return 'pass'   // workshop: E sets the piece
    if (!s.repeat && s.hasCatalog && !s.typing) return 'catalog'
    return 'swallow'
  }
  return PAGE_KEYS.includes(code) ? 'swallow' : 'pass'   // M529: placing or not
}

// M530: something open in the planner that Esc should close first (the "Throw the plan away?" ask). Returns true when it took it.
const escClaims = new Set<() => boolean>()
export function claimBuildEsc(f: () => boolean): () => void { escClaims.add(f); return () => { escClaims.delete(f) } }
export function runEscClaim(): boolean { for (const f of [...escClaims].reverse()) if (f()) return true; return false }
export const escClaimed = (): boolean => escClaims.size > 0
