// M203 s3 (play, 12-04): the grimoire's FORM pages (second + awakened), the pure half the panel reads (spirit-panels.tsx).
// Canon ather-story.md §5: a page's SEEN face = image, type, physical description. AMENDED 12-04 (s5): a form page is SEEN
// only, its picture GREY; BONDED is for blooms (base pages) alone.
// ★ PURE. Node test: grimoire-form-pages.test.ts.
import type { AwakenedBranch, Species } from '../../spirits/spirit'
import type { FormElement } from '../../spirits/second-form-gate'

/** the art manifest's branch letters (spirit-art.ts keys, stage-3 ledger branch_defs: alpha = Champion ... delta = Enigma) */
export const ART_BRANCH: Readonly<Record<AwakenedBranch, 'alpha' | 'beta' | 'gamma' | 'delta'>> = { champion: 'alpha', virtuoso: 'beta', ace: 'gamma', enigma: 'delta' }
/** the SPIRIT_ART key for a form page: '<species>:<element>' (second form) or '<species>:<element>:<branch>' (awakened) */
export const formPageArtKey = (sp: Species, form: FormElement, aw?: AwakenedBranch) => aw ? `${sp}:${form}:${ART_BRANCH[aw]}` : `${sp}:${form}`

/** player-visible. M203 s5 (Alex 12-04, CANON_GAPS 3ff08dd): a form page is SEEN only, no Bonded stage, so no entry slot.
 *  Lines = lark 12-04c Part B (UNSIGNED, built on MAIN; grimoire-form-pages.test.ts reads the canon file). */
export const FORM_PAGE_UI = {
  /** an awakened page's type line, e.g. 'Awakened Earth form of the Vulnore.' (form.awakened.type) */
  awakenedOf: (element: string, secondForm: string) => `Awakened ${element} form of the ${secondForm}.`,
  /** a form page whose Seen line is not written yet (every awakened form for now) (form.description.pending) */
  description: 'Only a glimpse so far.',
}
/** form.<second form>.seen: the Seen description under the grey picture, keyed by the second form's name, lower case */
export const FORM_SEEN: Readonly<Record<string, string>> = {
  vulnara: 'A quick, light-footed spirit of violet crystal, gold rune-marks on its coat and a flowing tail.',
  vulnarc: 'A quick, light-footed spirit in indigo-violet, small sparks jumping along its tail.',
  vulnore: 'A quick, light-footed spirit in moss green and amber, with crystal at its brow.',
  vulnix: 'A quick, light-footed spirit in aqua and teal, its tail trailing droplets.',
  aurlotl: 'A smiling, wide-eyed spirit with long frills of warm gold, glowing softly.',
  arclotl: 'A smiling, wide-eyed spirit with indigo frills that crackle with small sparks.',
  craglotl: 'A smiling, wide-eyed spirit with frills of moss and amber, stone-ridged along the back.',
  marlotl: 'A smiling, wide-eyed spirit with full aqua frills, dewy with droplets.',
  lumebear: 'A round little cocoon, drawn in on itself and glowing warm gold at the seams.',
  voltbear: 'A round little cocoon, drawn in on itself, indigo, with sparks along its seams.',
  cragbear: 'A round little cocoon, drawn in on itself, moss growing over it and pale capped growths on top.',
  tidebear: 'A round little cocoon, drawn in on itself, aqua and glistening with dew.',
  aurmere: 'A slow, armored spirit with a gold-lit shell and faint runes glowing through it.',
  voltmere: 'A slow, armored spirit with an indigo shell and faint sparks along its edges.',
  mesamere: 'A slow, armored spirit with a broad shell of moss and amber, rune-light in its patterns.',
  tidemere: 'A slow, armored spirit with an aqua shell, damp and faintly glowing with runes.',
  mystowl: 'A round, silent spirit of amethyst crystal with gold rune-marks and a third eye on its brow.',
  voltowl: 'A round, silent spirit in indigo-violet, sparks flickering across its wings.',
  cragowl: 'A round, silent spirit in moss green and amber, its feathers edged like stone.',
  tideowl: 'A round, silent spirit in aqua and teal, its feathers beaded with droplets.',
  croakara: 'A big-eyed, big-footed spirit in warm gold, with a glowing lure hanging in front of its face.',
  croakarc: 'A slim, crested spirit in indigo-violet, sparks along its back and no lure.',
  croakore: 'A big-eyed, big-footed spirit in moss and amber, with a glowing lure hanging in front of its face.',
  croakrill: 'A big-eyed, big-footed spirit in aqua, with a glowing lure hanging in front of its face.',
  luminel: 'A tiny spirit of living light, soft gold and white, with a bright orb at its tail end.',
  luminarc: 'A tiny spirit of living light in indigo, with a bright orb and sparks in its trail.',
  luminore: 'A round, wingless little spirit in moss and amber, with a warm orb glowing at its tail end.',
  luminix: 'A round, wingless little spirit in aqua, with a cool orb glowing at its tail end.',
  lepaura: 'A soft, round spirit with long ears and a starry gold-white coat, a crescent mark on its brow.',
  leparc: 'A soft, round spirit with long, alert ears, indigo-violet, sparks crackling at their tips.',
  lepore: 'A soft, round spirit with long ears in moss green and amber, calm and comfortable to be near.',
  lepnix: 'A long-legged aqua spirit with a spiral horn, a water-mane, long ears and small hooves.',
  lumari: 'A fast, jewel-bright spirit hovering in gold and white, its wings shifting colour with the light.',
  voltari: 'A fast, jewel-bright spirit hovering in indigo-violet, sparks along its wings.',
  obsidari: 'A fast, jewel-bright spirit hovering on dark glassy wings, edged with green and amber.',
  tidari: 'A fast, jewel-bright spirit hovering in aqua and teal, its wings throwing off droplets.',
  noctara: 'A big-eared, shadow-dwelling spirit with wings of warm gold, wrapped close around it.',
  noctarc: 'A big-eared, shadow-dwelling spirit in indigo-violet, rings of sound rippling from its ears.',
  noctore: 'A big-eared, shadow-dwelling spirit in moss and amber, its wings wrapped close around it.',
  noctix: 'A big-eared, shadow-dwelling spirit in aqua and teal, its wings wrapped close and dewy.',
}
/** the Seen line a form page shows: the second form's own line; an awakened page (no lines yet) and an unwritten one = pending */
export const formSeenLine = (secondForm: string, awakened?: boolean) => (!awakened && FORM_SEEN[secondForm.toLowerCase()]) || FORM_PAGE_UI.description
