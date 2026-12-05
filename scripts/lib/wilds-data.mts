// BETA M446 (12-05): where the checks read the Wilds data. Since M396 s2 (12-04) the live Wilds is v2 (public/open/ather2);
// v1 (public/open/wilds) answers only `?wilds1=1`. Checks that read v1 coords stood in empty v2 land (world-M436proof).
// One source: the game's own wildsBase() (node = no query string = the live default), so the next map swap moves every check.
import { wildsBase } from '../../src/app/shimmer/open/ather/wilds-base'

/** the live Wilds tile root as the page serves it: '/open/ather2' */
export const WILDS_URL = wildsBase('')
/** the same root on disk, with the trailing slash: 'public/open/ather2/' */
export const WILDS_DIR = 'public' + WILDS_URL + '/'
