// M203 s3 (play, 12-04): the grimoire's FORM pages (second + awakened), the pure half the panel reads (spirit-panels.tsx).
// Canon ather-story.md §5: a page's SEEN face = image, type, physical description; BONDED = the full entry + a ribbon. A form
// page's description and entry are not written yet (lark batch owed), so the slots carry NEUTRAL placeholders, UNSIGNED.
// ★ PURE. Node test: grimoire-form-pages.test.ts.
import type { AwakenedBranch, Species } from '../../spirits/spirit'
import type { FormElement } from '../../spirits/second-form-gate'

/** the art manifest's branch letters (spirit-art.ts keys, stage-3 ledger branch_defs: alpha = Champion ... delta = Enigma) */
export const ART_BRANCH: Readonly<Record<AwakenedBranch, 'alpha' | 'beta' | 'gamma' | 'delta'>> = { champion: 'alpha', virtuoso: 'beta', ace: 'gamma', enigma: 'delta' }
/** the SPIRIT_ART key for a form page: '<species>:<element>' (second form) or '<species>:<element>:<branch>' (awakened) */
export const formPageArtKey = (sp: Species, form: FormElement, aw?: AwakenedBranch) => aw ? `${sp}:${form}:${ART_BRANCH[aw]}` : `${sp}:${form}`

/** player-visible, neutral, UNSIGNED: @lark owes the real lines (the description + entry per form) */
export const FORM_PAGE_UI = {
  /** an awakened page's type line, e.g. 'Awakened Earth form of the Vulnore.' */
  awakenedOf: (element: string, secondForm: string) => `Awakened ${element} form of the ${secondForm}.`,
  /** the Seen description slot */
  description: 'Its description is not written yet.',
  /** the Bonded entry slot */
  entry: 'Its entry is not written yet.',
}
