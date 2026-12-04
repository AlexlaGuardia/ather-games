// M416 s4: a look/shot hook. `?look=specials` on an Endless start puts one of each special on the
// opening board (Surge H + V, Prism, Star, Burst), so a check or a screenshot sees every living mark
// without having to play for a 5-line. Only the KIND changes (colours stay), so no new match appears;
// puffs, collars and existing specials are skipped. The page saves no best for such a run.
import { W, H, idx, isPuff, isCollared, isSpecial, type Cell, type Kind } from './match3'

export const SHOWCASE_KINDS: Kind[] = ['surgeH', 'prism', 'star', 'surgeV', 'burst']
// spread over the middle rows so the marks sit apart in a shot
const SHOWCASE_AT: [number, number][] = [[1, 2], [4, 2], [6, 3], [2, 5], [5, 5]]

export const wantsSpecialsShowcase = (search: string) => new URLSearchParams(search).get('look') === 'specials'

export function showcaseSpecials(b: Cell[]): Cell[] {
  const out = b.map((c) => ({ ...c }))
  SHOWCASE_KINDS.forEach((kind, n) => {
    let i = idx(SHOWCASE_AT[n][0], SHOWCASE_AT[n][1])
    // walk forward to the next plain orb if this one is a puff / collar / special
    for (let g = 0; g < W * H && (isPuff(out[i]) || isCollared(out[i]) || isSpecial(out[i]) || out[i].color < 0); g++) i = (i + 1) % (W * H)
    out[i] = { ...out[i], kind }
  })
  return out
}
