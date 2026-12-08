// BETA M446 (12-05): where the checks read the Wilds data. Since M396 s2 (12-04) the live Wilds is v2 (public/open/ather2);
// v1 (public/open/wilds) answers only `?wilds1=1`. Checks that read v1 coords stood in empty v2 land (world-M436proof).
// One source: the game's own wildsBase() (node = no query string = the live default), so the next map swap moves every check.
import { wildsBase } from '../../src/app/shimmer/open/ather/wilds-base'

/** the live Wilds tile root as the page serves it: '/open/ather2' */
export const WILDS_URL = wildsBase('')
/** the same root on disk, with the trailing slash: 'public/open/ather2/' */
export const WILDS_DIR = 'public' + WILDS_URL + '/'

// M446 s26 (12-08): the Wilds' VOID field as the game builds it = the bake's generated voids + the owner's live void-brush layer for
// this map (page.tsx: makeVoids(idx, nw, [], voidEditsLive()); v2 reads world/ather2-edits.json via wildsEditsUrl). A check that
// builds makeVoids from the bake alone sees borders the brush has erased or widened (12-08: the neck nearest Greg had none left).
import { wildsEditsName, wildsEditsUrl } from '../../src/app/shimmer/open/ather/wilds-base'
import { cleanVoids, type VoidEdits } from '../../src/app/shimmer/open/ather/void-edits'
/** the public read of the live map's edit layer: '/shimmer/open/wilds-edits?map=ather2' */
export const WILDS_EDITS_URL = wildsEditsUrl(wildsEditsName(WILDS_URL))
/** the live void-brush cells from `site` (e.g. https://ather.games); {} when the layer cannot be read */
export async function liveVoidEdits(site: string): Promise<VoidEdits> {
  try { const r = await fetch(site + WILDS_EDITS_URL, { cache: 'no-store' } as RequestInit); return r.ok ? cleanVoids(await r.json()) : {} } catch { return {} }
}
