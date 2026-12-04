// ★ BETA M244 RULE s1 (world, 2026-11-28): THE AWAKENING ENGINE. A second-form spirit awakens into one of four branches.
// Canon (read-only law): athernyx world/spirits-species.md › Awakened Form + Magii rulings 9082537 (the rule), 0c84895 (feats
// kept in reserve), a5ad0b0 (Croakara's Champion = eat 99 meals), 91a9756 (Cragowl pure Champion = the full 10 Earth), be0f937.
//   Branch = element: Champion = Earth · Virtuoso = Water · Ace = Storm · Enigma = Mana.
//   The keys, in canon's order: (1) her STEEP (pot.meals, the 10 slots, set for life):
//        PURE branch (her OWN second-form element) = PURE_NEED of it (7-10, per spirit; ours: 8, Cragowl 10);
//        the other three = MIX_OWN of her element + MIX_BRANCH of the branch's (Vulnara > Champion = 4 Mana + 3 Earth);
//     (2) the SAME stat gate as her first evolution (second-form-gate.ts formBar on her own element);
//     (3) her bond MAXED (spirit-dishes.ts BOND_MAX);
//     (+) a FEAT on a handful of awakenings only (AWAKEN_FEATS; Alex picks which; ONE today).
//   Counts are AT LEAST (her other slots are free). A Steep that opens two branches: awakeningDue takes the branch whose element
//   she holds most of, a tie goes to the pure branch, then canon branch order (Jin's tie-break; flag to Alex if it fights a sheet).
// PUBLIC LINES (M244 public, Alex 11-28 "turn on the finished"): AWAKEN_PUBLIC_LINES holds the 26 passed lines (21 + sheets 25-28, 30 on 11-28); a player's spirit
// on one of them awakens by herself (autoAwaken) and draws her awakened model. Vulnara stays OFF (Alex's NAY on the v3 sheet; one line
// to turn on), Tidari + Lepnix too (redo) and so does every unmodelled line. The owner still sees all and drives them from her panel's owner dev block
// (spirit-talk.tsx AwakenDev). Numbers = the hub's (Jin's), not canon.
// ★ PURE: no React, no storage. Run: npx tsx src/app/shimmer/open/ather/spirit-awaken.test.ts
import { AWAKENED_BRANCHES, AWAKENED_NAMES, SECOND_FORM_NAMES, spiritFormName, type AwakenedBranch, type Species } from '../../spirits/spirit'
import { formBar, type FormElement, type GateStat, type StatOf } from '../../spirits/second-form-gate'
import { mealCounts, mealsOf } from './infusions'
import { bondOf, mealsEatenOf, BOND_MAX } from './spirit-dishes'
import { AWAKENED_FORMS, type SpiritLook } from './spirit-models'
import { speciesOf, type Pot } from './spirit-seeds'

/** each branch's element (canon 9082537) */
export const BRANCH_ELEMENT: Readonly<Record<AwakenedBranch, FormElement>> = { champion: 'earth', virtuoso: 'water', ace: 'storm', enigma: 'mana' }
export const branchOf = (el: FormElement): AwakenedBranch => AWAKENED_BRANCHES.find(b => BRANCH_ELEMENT[b] === el)!

/** the pure branch's Steep need when her line has no number of its own (canon: 7-10 per spirit; ours: 8) */
export const PURE_NEED_DEFAULT = 8
/** per second form (lowercase name): canon 91a9756 Cragowl's pure Champion = the full 10. Others: Jin's dial. */
export const PURE_NEED: Readonly<Record<string, number>> = { cragowl: 10 }
/** a mixed branch: this many of her own element + this many of the branch's (canon 9082537) */
export const MIX_OWN = 4
export const MIX_BRANCH = 3

/** a feat = the optional EXTRA key on a handful of awakenings (canon 0c84895). Data-driven: Alex assigns the rest. */
export type Feat = { kind: 'mealsEaten'; need: number }
/** keyed `${second form lowercase}:${branch}`. Canon a5ad0b0: Croakara's Champion = eat 99 meals (Pot.mealsEaten, hidden). */
export const AWAKEN_FEATS: Readonly<Record<string, Feat>> = { 'croakara:champion': { kind: 'mealsEaten', need: 99 } }

/** the LINES held back from players although modelled: Vulnara (Alex's NAY on v3 stands; delete her here to turn her on) */
export const AWAKEN_HELD_LINES: ReadonlySet<string> = new Set<string>(['vulnara', 'tidari'])   // + Tidari: Alex 11-28 'redo' (Lepnix public 11-29, sheet 29 OK)
/** the LINES (second form lowercase, AWAKENED_NAMES keys) whose awakenings every keeper may take + see (M244 public, 11-28).
 *  Explicit on purpose: a new sheet does not go public by landing. spirit-awaken.test.ts proves each has its four models + glbs. */
export const AWAKEN_PUBLIC_LINES: ReadonlySet<string> = new Set<string>([
  'vulnarc', 'vulnore', 'vulnix',
  'luminel', 'luminarc', 'luminore', 'luminix',
  'mystowl', 'tideowl', 'voltowl',
  'croakarc', 'croakara', 'croakore', 'croakrill',
  'mesamere', 'aurmere', 'voltmere', 'tidemere',
  'arclotl', 'craglotl', 'marlotl',
  'noctore', 'noctix', 'lumebear', 'aurlotl', 'leparc', 'lepnix',   // M244 sheets 25 26 27 28 30 (Alex 11-28 'Public now')
  'cragowl',   // M244 sheet 32 (11-30: art locked by Alex 'yes x 24'; ships public like the passed lines, hub passes the look)
  'tidebear',   // M244 sheet 31 (11-30: art locked by Alex 'yes x 24'; ships public like the passed lines, hub passes the look)
  'cragbear',   // M244 sheet 34 (11-30: art locked by Alex 'yes x 24'; ships public like the passed lines, hub passes the look)
  'lepaura',   // M244 sheet 35 (11-30: art locked by Alex 'yes x 24'; ships public like the passed lines, hub passes the look)
  'lepore',   // M244 sheet 36 (11-30: art locked by Alex 'yes x 24'; ships public like the passed lines, hub passes the look)
  'voltbear',   // M244 sheet 33 (11-30: art locked by Alex 'yes x 24'; ships public like the passed lines, hub passes the look)
].filter(l => !AWAKEN_HELD_LINES.has(l)))

/** her second form's name, lowercase ('vulnara'), or null = she has not taken it */
export const lineOf = (sp: Species, p: Pick<Pot, 'element'> | undefined): string | null =>
  p?.element ? SECOND_FORM_NAMES[sp]?.[p.element]?.toLowerCase() ?? null : null
/** the awakened form's canon name for this branch (AWAKENED_NAMES), or null = that line's sheet is not named yet */
export const awakenedName = (sp: Species, p: Pick<Pot, 'element'> | undefined, b: AwakenedBranch): string | null => {
  const line = lineOf(sp, p)
  return line ? AWAKENED_NAMES[line]?.[b] ?? null : null
}
/** M203 s4: a keeper's spirit's NAME as she is now: awakened name > second-form name > species name (roster + fair panels) */
export const potFormName = (sp: Species, p: Pick<Pot, 'element' | 'awakened'> | undefined): string =>
  (p?.awakened ? awakenedName(sp, p, p.awakened) : null) ?? spiritFormName(sp, p?.element)
export const pureNeed = (line: string | null) => (line && PURE_NEED[line]) || PURE_NEED_DEFAULT
export const featOf = (line: string | null, b: AwakenedBranch): Feat | null => (line ? AWAKEN_FEATS[`${line}:${b}`] ?? null : null)

/** what her Steep must hold for branch `b`: { element: at least n } */
export function steepNeed(own: FormElement, b: AwakenedBranch, line: string | null): Partial<Record<FormElement, number>> {
  const el = BRANCH_ELEMENT[b]
  return el === own ? { [own]: pureNeed(line) } : { [own]: MIX_OWN, [el]: MIX_BRANCH }
}

export type AwakenKeyId = 'form' | 'steep' | 'stat' | 'bond' | 'feat'
export type AwakenKey = { key: AwakenKeyId; met: boolean; have: number; need: number; /** steep: per element; stat: which stat */ detail?: string }
export type AwakenCheck = { branch: AwakenedBranch; element: FormElement; pure: boolean; name: string | null; keys: AwakenKey[]; met: boolean }

/** Every key for branch `b`, met or not (the owner readout shows all of them). `form` = she is a bloomed second form, not yet
 *  awakened. `met` = every key met AND the branch is named (no model, no awakening). */
export function awakenCheck(p: Pot | undefined, sp: Species, b: AwakenedBranch, statOf: StatOf): AwakenCheck {
  const own = p?.element ?? null, line = lineOf(sp, p), el = BRANCH_ELEMENT[b], name = awakenedName(sp, p, b)
  const keys: AwakenKey[] = [{ key: 'form', met: !!p?.bloomed && !!own && !p.awakened, have: own ? 1 : 0, need: 1, detail: p?.awakened ?? own ?? 'base' }]
  if (own) {
    const c = mealCounts(mealsOf(p)), need = steepNeed(own, b, line)
    const parts = (Object.entries(need) as [FormElement, number][])
    keys.push({ key: 'steep', met: parts.every(([e, n]) => c[e] >= n), have: parts.reduce((s, [e, n]) => s + Math.min(c[e], n), 0), need: parts.reduce((s, [, n]) => s + n, 0),
      detail: parts.map(([e, n]) => `${e} ${c[e]}/${n}`).join(' + ') })
    const bar = formBar(sp, own, statOf)
    keys.push({ key: 'stat', met: bar.met, have: Math.floor(bar.have), need: bar.need, detail: bar.stat as GateStat })
  }
  const bond = bondOf(p)
  keys.push({ key: 'bond', met: bond >= BOND_MAX, have: bond, need: BOND_MAX })
  const feat = featOf(line, b)
  if (feat) { const n = mealsEatenOf(p); keys.push({ key: 'feat', met: n >= feat.need, have: n, need: feat.need, detail: feat.kind }) }
  return { branch: b, element: el, pure: el === own, name, keys, met: !!name && keys.length > 1 && keys.every(k => k.met) }
}
/** all four branches, canon order */
export const awakenChecks = (p: Pot | undefined, sp: Species, statOf: StatOf): AwakenCheck[] => AWAKENED_BRANCHES.map(b => awakenCheck(p, sp, b, statOf))

/** the branch she awakens into now, or null. Several open: most of the branch's element in her Steep, then pure, then canon order. */
export function awakeningDue(p: Pot | undefined, sp: Species, statOf: StatOf): AwakenedBranch | null {
  const open = awakenChecks(p, sp, statOf).filter(c => c.met)
  if (!open.length) return null
  const c = mealCounts(mealsOf(p))
  return open.slice().sort((a, b) => (c[b.element] - c[a.element]) || (Number(b.pure) - Number(a.pure)) || (AWAKENED_BRANCHES.indexOf(a.branch) - AWAKENED_BRANCHES.indexOf(b.branch)))[0].branch
}

/** Which branch her Steep points at NOW (the owner readout): the branch awakeningDue takes when one is open; else the named branch
 *  whose Steep key is nearest done (met first, then share filled), with awakeningDue's own tie-break (most branch element, pure, canon order). */
export function awakeningLean(p: Pot | undefined, sp: Species, statOf: StatOf): AwakenCheck | null {
  if (!p?.bloomed || !p.element || p.awakened) return null
  const due = awakeningDue(p, sp, statOf), all = awakenChecks(p, sp, statOf)
  if (due) return all.find(c => c.branch === due)!
  const c = mealCounts(mealsOf(p)), frac = (k: AwakenCheck) => { const s = k.keys.find(x => x.key === 'steep'); return !s ? 0 : s.met ? 2 : s.have / s.need }
  const named = all.filter(k => k.name)
  return named.slice().sort((a, b) => (frac(b) - frac(a)) || (c[b.element] - c[a.element]) || (Number(b.pure) - Number(a.pure)) || (AWAKENED_BRANCHES.indexOf(a.branch) - AWAKENED_BRANCHES.indexOf(b.branch)))[0] ?? null
}
/** what is still missing for a check: every unmet key (not `form`) with its numbers */
export const awakenMissing = (ck: AwakenCheck): AwakenKey[] => ck.keys.filter(k => !k.met && k.key !== 'form')

/** THE HOOK (M244 RULE s2): she awakens by herself when awakeningDue names a branch AND her line's flag is ON (`lines`, default
 *  AWAKEN_PUBLIC_LINES). Returns the new pot, or null (nothing changes). Called after a dish, after training, after a Steep change. */
export function autoAwaken(p: Pot | undefined, sp: Species, statOf: StatOf, lines: ReadonlySet<string> = AWAKEN_PUBLIC_LINES): Pot | null {
  const line = lineOf(sp, p)
  if (!p?.bloomed || p.awakened || !line || !lines.has(line)) return null
  const b = awakeningDue(p, sp, statOf)
  return b ? awaken(p, sp, b, statOf) : null
}

/** She awakens: `awakened` set for good. Null = she may not (a key unmet). `force` = the OWNER DEV trigger: skips the keys but
 *  still needs a bloomed second form whose branch is named (a model to draw). */
export function awaken(p: Pot | undefined, sp: Species, b: AwakenedBranch, statOf: StatOf, force = false): Pot | null {
  if (!p) return null
  const ck = awakenCheck(p, sp, b, statOf)
  if (force ? !(ck.keys[0].met && ck.name) : !ck.met) return null
  return { ...p, awakened: b }
}
/** M264: the awakening caption (player-facing). SIGNED canon, word for word: athernyx CANON/game/shimmer-lines-batch-2026-11-28b.md
 *  (Alex 11-28, MAIN). awaken-moment.test.ts reads the canon file. */
export const AWAKEN_WORDS = {
  awakened: (name: string) => `She awakens as ${name}.`,
}
/** M264: did this save write just awaken her? Her branch's element (the moment's colour) + her awakened name, or null. */
export function awakenedNow(prev: Pick<Pot, 'awakened'> | undefined, next: Pot | null | undefined, sp: Species): { branch: AwakenedBranch; el: FormElement; name: string } | null {
  if (!next?.awakened || prev?.awakened) return null
  const name = awakenedName(sp, next, next.awakened)
  return name ? { branch: next.awakened, el: BRANCH_ELEMENT[next.awakened], name } : null
}
/** a player's line is public only when its flag is on; the owner sees every one */
export const awakenOpen = (sp: Species, p: Pick<Pot, 'element'> | undefined, owner: boolean) => { const l = lineOf(sp, p); return !!l && (owner || AWAKEN_PUBLIC_LINES.has(l)) }

/** her awakened model for this keeper, or null (not awakened, not modelled, or her line not public and not the owner) */
export function keeperAwakenedLook(sp: Species | null | undefined, p: Pot | undefined, owner: boolean): SpiritLook | null {
  if (!sp || !p?.bloomed || !p.awakened || !awakenOpen(sp, p, owner)) return null
  const n = awakenedName(sp, p, p.awakened)
  return n ? AWAKENED_FORMS[n.toLowerCase()] ?? null : null
}
/** her species from a pot (the panel has the pot key, not the species) */
export const potSpecies = (p: Pot | undefined): Species | null => (p?.bloomed ? speciesOf(p.seed) : null)

/** owner dev labels (plain, functional; owner-only, never a player's) */
export const AWAKEN_DEV_UI = {
  header: 'Awakening (owner dev)',
  key: { form: 'Second form', steep: 'Steep', stat: 'Stat gate', bond: 'Bond', feat: 'Feat' } as Record<AwakenKeyId, string>,
  force: (name: string) => `Force: ${name}`,
  unnamed: 'not named yet',
  done: (name: string) => `Awakened: ${name}`,
  reset: 'Undo awakening',
  points: 'Points at',
  missing: 'Missing',
  allMet: 'all keys met',
}
