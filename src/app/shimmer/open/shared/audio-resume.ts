// BETA M257 s8 (sprites-M257s8, 12-06): when may a SUSPENDED AudioContext be asked to resume()?
// ambienceTick runs every frame and calls audio() (gun-sound.ts), which resumed a suspended context on EVERY call. Before the
// player's first click/key Chrome keeps each resume() promise PENDING (never settled, never freed): one Promise +
// ScriptPromiseResolver + LazySourceLocation per frame, ~2 KB native each = the idle Wilds climb (real GPU, 54 fps: +35,507
// unsettled promises in 10 min, s8 heap-snapshot diff). Rule: inside a gesture always ask (Chrome's unlock rule); before any
// gesture never (it cannot succeed, it can only pile up); after one, ask only when no earlier ask is still pending.
export interface UserActivationLike { isActive: boolean; hasBeenActive: boolean }
export function shouldResume(state: AudioContextState | string, ua: UserActivationLike | null | undefined, pending: boolean): boolean {
  if (state !== 'suspended') return false
  if (!ua) return !pending             // no userActivation API: at most one ask in flight
  if (ua.isActive) return true         // inside a real gesture: the unlock call, always
  return ua.hasBeenActive && !pending  // never before a gesture; after one, one ask at a time
}
