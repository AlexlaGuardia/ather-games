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
  /** a form page whose Seen line is not written yet (awakened forms past #040) (form.description.pending) */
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
/** form.<awakened form>.seen (#001-040): the Seen description under an awakened page's grey picture, keyed by the awakened
 *  name, lower case. Lines = lark 12-04d Part B (UNSIGNED, built on MAIN). An awakened form past #040 keeps the pending line. */
export const AWAKENED_SEEN: Readonly<Record<string, string>> = {
  vulnarok: 'A tall, upright, muscled spirit of violet crystal with gold rune-marks on shoulder and forearm, a gold blaze on its chest, and four gold-lit copies of itself standing behind.',
  vulnalys: 'A big, heavy spirit of violet crystal with a brow gem and a bright gold throat-ruff, violet spiral sigils hanging in the air beside its head.',
  vulnavex: 'A lean spirit of violet crystal with a brow gem and a gold throat-ruff, whole gold copies of itself running behind in the space it just crossed.',
  vulnamyr: 'A spirit of violet crystal under a gold crown-halo, gold chevron marks down its legs and shoulders, and eight separate crystal tails.',
  vulnarkor: 'An upright, heavy-armed spirit with claws, steel to ice blue with cream-white shards, a crystal mantle over neck and shoulders, its brush swept up and bolts round its chest.',
  vulnarcelle: 'A steel-and-ice-blue spirit with its head held high inside a round mane of crystal points, bolts running through the mane and a plume raised behind.',
  arcvex: 'A long, low, ice-blue racer with a jagged crystal crest from crown to spine, a bolt-kinked brush, and two see-through copies running beside it.',
  vulnarceth: 'A steel-blue spirit with huge ears, a full chest ruff, a crest and a curled brush, standing in a storm cloud between two six-sided crystal discs.',
  orethar: 'A hulking spirit in stone-and-crystal armour, orange and green, with cracking claws, a snarl, and a small gold gem on its brow.',
  vulnoraya: 'A moss-and-amber spirit in a mantle of leaves, a crown of crystal flowers on its head.',
  vulnoris: 'A quick moss-and-amber spirit with whole copies of itself bunched at its side.',
  vulnorun: 'A calm moss-and-amber spirit with a small tree growing from its back, flowers on it and vines for legs.',
  vulnitar: 'A teal spirit of liquid, bared teeth and a clear cyan brow gem, ringed by a burst of splash.',
  marelle: 'An aqua spirit with long drooping ears tipped in mist and a tail of trailing mist.',
  vulnisk: 'A teal spirit riding a rolling wave, with three see-through water copies running behind it.',
  vulnixeth: 'An aqua spirit with a single tail, standing in a still pool with water streaming off its body.',
  luminok: 'A winged spirit of living light with violet eyes and a radiant gold ringed disc on its belly.',
  lumilys: 'A gold-banded winged spirit of light with violet eyes, gold constellations woven around it.',
  lumivex: 'A winged spirit of light with violet eyes, dashing forward with a long ribbon of gold light behind it.',
  elhae: 'A violet-eyed spirit around a blazing gold core, rays of light spreading from it like roots.',
  luminthar: 'A broad, armoured spirit of crystal with a fierce grin, thin bolts of lightning around it.',
  lumicelle: 'A grown spirit of storm light, conducting a ring of six bright lightning orbs.',
  arcet: 'A fierce racer seen side-on, with two same-sized fading copies strung out behind it.',
  lumiceth: 'A spirit with its wings folded round its body like a cloak, a storm-lit core glowing inside.',
  croakarkor: 'An armoured, bolt-fisted spirit with bared teeth and a white-cyan bulb lure.',
  croakarielle: 'A spirit juggling glowing lightning orbs in an arc.',
  arcvik: 'A spirit caught in a long diagonal leap, one jagged bolt running down to the flash where it takes off and lands.',
  croakarcun: 'A spirit with its eyes shut beneath a floating white-cyan ball of lightning, tied to it by one thread of current.',
  orebrak: 'A heavy, four-legged spirit in armour, with horns, gold plates down its back, a tuft of amber at its tail and brown hide.',
  lumoraya: 'A two-legged spirit with a big amber frill fanned out behind its head.',
  lumorvex: 'A beaked, two-legged runner with a swept gold crest, vanes on its arms and a finned tail.',
  lumorun: 'A sprawled, four-legged spirit with a long neck hanging low, eyes shut, plates and moss along its back and an amber glow.',
  croakgulp: 'An enormous, heavy-bellied spirit with lilac eyes and a glowing lure, plates and bowls and bones about it.',
  croakalys: 'A tall spirit with arms flung wide, a glowing belly, and small motes of light drifting about it.',
  croakavis: 'A spirit caught mid-leap, a see-through violet copy of itself where it was, a bulb lure on its brow.',
  araeth: 'A spirit with a copper pot and three potion bottles hanging from its lure on chains.',
  oregrak: 'A stone-plated, armoured spirit with its fist slammed into the ground, rings of cracked earth around it, an orange bulb lure.',
  croakorelle: 'A spirit sitting proud on wet mud, glowing lures worn like long hair.',
  croakoris: 'An upright spirit with two glowing lures cracked like whips.',
  croakormyr: 'A round tangle of glowing-tipped lures with a cheeky face peeking out, little teeth, and four long legs curling at the ends.',
}
/** the Seen line a form page shows: a second form's own line; an awakened page = its awakened name's line (#001-040, 12-04d);
 *  an awakened form with no line yet (past #040) and an unwritten one = pending. `awakened` = the awakened NAME (or null when
 *  the page is awakened but the name is unknown); omit it for a second-form page. */
export const formSeenLine = (secondForm: string, awakened?: string | null) =>
  (awakened === undefined ? FORM_SEEN[secondForm.toLowerCase()] : awakened ? AWAKENED_SEEN[awakened.toLowerCase()] : undefined) || FORM_PAGE_UI.description
