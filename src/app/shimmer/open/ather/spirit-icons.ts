// M564 s2 (world, 2026-12-11): SPIRIT ICONS FROM THE MODELS. Every spirit rig (public/open/spirits/<id>-rigged.glb) has a
// render of its model as a small transparent icon (Alex 12-11 picked style A SMOOTH): public/open/spirits/icons/<id>-<px>.png,
// px in ICON_SIZES. The id comes from the model URL the game already draws her with (keeperSpiritLook / spiritModelFor),
// so the icon is always the same body she walks around in: her base model, her second form, or her awakened form.
// A spirit with no rig or no render yet returns null, and the caller keeps the concept art it showed before.
// Icons only: concept art stays wherever it is shown as ART (the grimoire's form picture, /grimoire, the card game).
// ★ PURE (no React, no three).
import type { Species } from '../../spirits/spirit'
import { keeperSpiritLook } from './spirit-keeper-look'
import type { SpiritLook } from './spirit-models'
import type { Pot } from './spirit-seeds'
import type { AwakenedBranch } from '../../spirits/spirit'
import type { FormElement } from '../../spirits/second-form-gate'
import { keeperFormLook } from './spirit-public'
import { keeperAwakenedLook } from './spirit-awaken'
import { SPIRIT_ICON_IDS } from './spirit-icon-ids'

export const ICON_SIZES = [36, 48, 64, 96] as const   // M564 s3: + 96 (the open form page's picture)
const HAVE = new Set(SPIRIT_ICON_IDS)
/** cache key for the batch (the files are replaced in place when a batch is re-rendered) */
const V = 'm564s3'

/** the model id behind a model URL: '/open/spirits/vulnara-rigged.glb' -> 'vulnara'. A base spirit's static body
 *  ('/open/spirits/vulnyx.glb', what spiritModelFor gives a player) is the same spirit as her rig ('vulnyx-rigged.glb'), so
 *  it maps to the same id. Anything outside /open/spirits -> null. */
export const rigIdOf = (url: string | undefined): string | null => url?.match(/^\/open\/spirits\/([a-z0-9-]+?)(?:-rigged)?\.glb$/)?.[1] ?? null

/** the smallest icon at least `px` wide (the box it is drawn in), so the browser only ever scales down */
export const iconPx = (px: number): number => ICON_SIZES.find(s => s >= px) ?? ICON_SIZES[ICON_SIZES.length - 1]

/** the icon of a rig id at a box size, or null when that rig has no render */
export const spiritIconById = (id: string | null, px: number): string | null =>
  id && HAVE.has(id) ? `/open/spirits/icons/${id}-${iconPx(px)}.png?v=${V}` : null

/** the icon of a look (the model the game draws), or null */
export const spiritIconOfLook = (look: SpiritLook | null | undefined, px: number): string | null => spiritIconById(rigIdOf(look?.url), px)

/** a keeper's own spirit: the model she is drawn with for this keeper (awakened ?? form ?? base; the owner gates hold) */
export const keeperSpiritIcon = (sp: Species | null | undefined, pot: Pot | undefined, owner: boolean, px: number): string | null =>
  spiritIconOfLook(keeperSpiritLook(sp, pot, owner), px)

/** a species' base form (a grimoire base page: her species, not a particular keeper's spirit) */
export const speciesIcon = (sp: Species | null | undefined, px: number): string | null => keeperSpiritIcon(sp, undefined, false, px)

/** M564 s3 (Alex 12-12): a grimoire FORM page (second form, or awakened when `aw`): the model of that form. The owner gates
 *  hold exactly as for the spirit herself (PUBLIC_FORMS, the awakened lines' flags): a form a player cannot see drawn returns
 *  null and the page keeps its 2D form art. The page draws it GREY (M203 s5: a form page is Seen only). */
export const formPageIcon = (sp: Species, form: FormElement, aw: AwakenedBranch | undefined, owner: boolean, px: number): string | null =>
  spiritIconOfLook(aw ? keeperAwakenedLook(sp, { seed: '', at: 0, bloomed: true, element: form, awakened: aw } as unknown as Pot, owner) : keeperFormLook(sp, form, owner), px)
