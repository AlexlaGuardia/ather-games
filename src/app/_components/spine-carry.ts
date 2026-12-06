// BETA M402 (12-04): the spine's URL params ride from the front door into the game. ather.games/?spine=1 (and ?spinejump=N)
// used to stop at the root: Play links to /shimmer/open/ather bare, so a newborn landed at Greg's garden, not act 1.
// carrySpine adds the root's spine params to a game href (/shimmer/...); every other href and param is left as is.
export const SPINE_PARAMS = ['spine', 'spinejump'] as const

export function carrySpine(href: string, search: string): string {
  const from = new URLSearchParams(search), hit = SPINE_PARAMS.filter(k => from.has(k))
  if (!hit.length || !href.startsWith('/shimmer/')) return href
  const [pathq, hash = ''] = href.split('#'), [path, q = ''] = pathq.split('?'), to = new URLSearchParams(q)
  for (const k of hit) if (!to.has(k)) to.set(k, from.get(k)!)
  return `${path}?${to.toString()}${hash ? `#${hash}` : ''}`
}

// The spine's device flag (spine-store.ts spineFlagOn reads it). The root REMEMBERS ?spine=1 / ?spine=0 on load, the same way the
// game does, so the flag survives any way off the front door (a nav jump, a typed URL, the back button), not only the Play click.
// ?spinejump is NOT remembered: it is the owner's one-shot jump and rides only on the click (carrySpine).
export const SPINE_FLAG_KEY = 'open.spine.flag'
export function rememberSpineFlag(search: string, store: Pick<Storage, 'setItem' | 'removeItem'>): void {
  const q = new URLSearchParams(search).get('spine')
  if (q === '1' || q === '0') store.setItem(SPINE_FLAG_KEY, q)   // M457: '0' is KEPT (an explicit off); no key = auto (every newborn is on the spine)
}
