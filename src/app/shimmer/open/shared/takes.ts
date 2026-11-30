// BETA M338 (Alex 11-30: "the old sounds can be replaced as well btw.. id kinda perfer to"): a sound row holds several TAKES and Alex
// picks which one the game plays. A take = ONE file of the row (a Kenney variant, a Sonniss take, an ElevenLabs take), or the row's
// code voice (`SYNTH`) when it has one. Pure, so sfx.ts (the game), the review page and the save route share one resolver.
//
// Data (sounds.json, both keys omitted when empty, so an untouched row is byte-identical to before):
//   picks: string[]  the takes Alex picked. One pick = the game plays that take; several = random among them (a variant set such as
//                    footsteps). SYNTH is exclusive: picking it clears the file picks and picking a file clears it.
//   nays:  string[]  takes Alex turned down. Never played while the row has no picks.
// Old meaning kept: the row's status (yay / nay / proposed) still decides IF the game plays the row; picks decide WHICH take.
// A row with no picks plays what it played before M338: a code voice row (source synth, or no files) its code voice, else the
// files of its OWN source not nay'd (random variant per play; M338b: never a mix of sources). So a recorded take added to a row
// never joins or replaces what it played until picked.
export const SYNTH = 'synth'

export type TakeRow = { id: string; source?: string; files?: string[]; licence?: string; picks?: string[]; nays?: string[] }
export type Take = { key: string; source: string; licence: string }
export type Resolved = { synth: true; files?: undefined } | { synth?: false; files: string[] }

/** where a file came from, by its folder */
export function sourceOfFile(f: string): string {
  if (f.startsWith('/sfx/kenney/')) return 'Kenney'
  if (f.startsWith('/sfx/sonniss/')) return 'Sonniss'
  if (f.startsWith('/sfx/el/')) return 'ElevenLabs'
  if (f.startsWith('/open/music/')) return 'Suno'
  return f.split('/').slice(0, -1).pop() ?? '?'
}
/** the row's licence clause for this file (the row joins one clause per source with '; ') */
export function licenceOfFile(f: string, licence = ''): string {
  const parts = licence.split(';').map(s => s.trim()).filter(Boolean), src = sourceOfFile(f).toLowerCase()
  return parts.find(p => p.toLowerCase().includes(src)) ?? (parts.length === 1 ? parts[0] : licence)
}

/** every take of the row, the code voice first when the row has one */
export function takesOf(row: TakeRow, hasVoice: boolean): Take[] {
  hasVoice ||= row.source === 'synth'   // a synth row whose voice lives in its own module (ambience beds, courser, radio) still has one
  const out: Take[] = hasVoice ? [{ key: SYNTH, source: 'code voice', licence: 'ours' }] : []
  for (const f of row.files ?? []) out.push({ key: f, source: sourceOfFile(f), licence: licenceOfFile(f, row.licence) })
  return out
}

/** what the game plays for the row; null = nothing playable. `hasVoice` = the row has a code voice (sfx RECIPES). */
export function resolveTake(row: TakeRow, hasVoice: boolean): Resolved | null {
  hasVoice ||= row.source === 'synth'
  const files = row.files ?? []
  const picks = (row.picks ?? []).filter(k => (k === SYNTH ? hasVoice : files.includes(k)))
  if (picks.includes(SYNTH)) return { synth: true }
  if (picks.length) return { files: picks }
  if (hasVoice && (row.source === 'synth' || !files.length)) return { synth: true }
  // M338b (Alex 11-30: "i can hear our old code sounds mixed in there"): with no picks the row plays ONE source only, its own
  // (row.source: cc0 = the Kenney files, elevenlabs = the EL takes...), never a random draw across Kenney + Sonniss + EL.
  // Takes of another source (folded -el siblings, appended Sonniss takes) sound only once Alex picks them.
  const nays = new Set(row.nays ?? []), left = files.filter(f => !nays.has(f))
  const own = ownSource(row), mine = left.filter(f => sourceOfFile(f) === own)
  if (mine.length) return { files: mine }
  if (own !== null && files.some(f => sourceOfFile(f) === own)) return hasVoice ? { synth: true } : null   // its own takes all nay'd: as pre-M338
  if (left.length) { const first = sourceOfFile(left[0]); return { files: left.filter(f => sourceOfFile(f) === first) } }   // no take of its own source: the first source left, alone
  return hasVoice ? { synth: true } : null
}

/** M338 s2 (Alex picks a take for the courser / radio / ambience rows too): what a BESPOKE voice module plays for its row. Those
 *  modules (open/courser-audio.ts, radio/radio-player.ts static, shared/ambience.ts beds) ARE the row's code voice, so hasVoice is
 *  true: SYNTH = keep the module's synth exactly as before, files = play the recorded take (looped where the synth looped).
 *  `over` = a check's read-only override (takeOverrides) in place of the row's picks. A missing row = its code voice. */
export function bespokeTake(row: TakeRow | undefined, over?: string[]): Resolved {
  if (!row) return { synth: true }
  return resolveTake(over ? { ...row, picks: over, nays: undefined } : row, true) ?? { synth: true }
}
/** `?take=<row id>:<take key>` (repeatable; key = a file of the row, or 'synth'): a CHECK's way to try a take in game without writing
 *  Alex's sounds.json. Read-only and per page load: it changes what this tab plays, nothing else. */
export function takeOverrides(search: string): Map<string, string[]> {
  const m = new Map<string, string[]>()
  for (const v of new URLSearchParams(search).getAll('take')) {
    const i = v.indexOf(':'); if (i <= 0 || i === v.length - 1) continue
    const id = v.slice(0, i), key = v.slice(i + 1)
    m.set(id, [...(m.get(id) ?? []), key])
  }
  return m
}

/** the file source (as sourceOfFile names it) a row's source field means; null = unknown, so the first file's source leads */
export function ownSource(row: TakeRow): string | null {
  switch ((row.source ?? '').toLowerCase()) {
    case 'cc0': case 'kenney': return 'Kenney'
    case 'sonniss': return 'Sonniss'
    case 'elevenlabs': return 'ElevenLabs'
    case 'suno': return 'Suno'
    default: return null
  }
}

const without = (a: string[] | undefined, k: string) => (a ?? []).filter(x => x !== k)
/** Pick toggles: on = the take joins the picks (SYNTH alone), off = it leaves them. A picked take is never also nay'd. */
export function togglePick(row: TakeRow, key: string): { picks: string[]; nays: string[] } {
  const picks = row.picks ?? []
  if (picks.includes(key)) return { picks: without(picks, key), nays: row.nays ?? [] }
  return { picks: key === SYNTH ? [SYNTH] : [...without(picks, SYNTH), key], nays: without(row.nays, key) }
}
/** Nay toggles; a nay'd take leaves the picks */
export function toggleNay(row: TakeRow, key: string): { picks: string[]; nays: string[] } {
  const nays = row.nays ?? []
  return nays.includes(key) ? { picks: row.picks ?? [], nays: without(nays, key) } : { picks: without(row.picks, key), nays: [...nays, key] }
}

/** the save route's guard: every key is SYNTH or one of the row's files, no repeats, at most 64 */
export function validKeys(row: TakeRow, keys: unknown): keys is string[] {
  return Array.isArray(keys) && keys.length <= 64 && new Set(keys).size === keys.length
    && keys.every(k => typeof k === 'string' && (k === SYNTH || (row.files ?? []).includes(k)))
}
/** write picks / nays onto a row, dropping an empty key (an untouched row stays byte-identical) */
export function setTakes<T extends TakeRow>(row: T, picks: string[], nays: string[]): T {
  if (picks.length) row.picks = picks; else delete row.picks
  if (nays.length) row.nays = nays; else delete row.nays
  return row
}

/** M338 migration: fold each `<id>-el` sibling (M337 s4 ElevenLabs takes for rows that already had a sound) into its parent as
 *  takes, so there is ONE place per sound. The parent gains the files + the licence clause; a yay'd sibling becomes the parent's
 *  pick (and the parent turns yay). A sibling with no parent stays. Idempotent. */
export function foldSiblings<T extends TakeRow & { status: string; note?: string }>(rows: T[]): { rows: T[]; folded: string[] } {
  const byId = new Map(rows.map(r => [r.id, r])), folded: string[] = []
  for (const s of rows) {
    if (!s.id.endsWith('-el')) continue
    const p = byId.get(s.id.slice(0, -3)); if (!p) continue
    const add = (s.files ?? []).filter(f => !(p.files ?? []).includes(f))
    // an APPROVED recorded parent keeps playing exactly what Alex approved: its own files become its picks before the new take lands
    if (p.status === 'yay' && add.length && !p.picks?.length && p.source !== 'synth' && p.files?.length) p.picks = [...p.files]
    p.files = [...(p.files ?? []), ...add]
    if (s.licence && !(p.licence ?? '').includes(s.licence)) p.licence = p.licence ? `${p.licence}; ${s.licence}` : s.licence
    if (p.status === 'needed') { p.status = 'proposed'; p.source = s.source }   // a needed row has no source and no files
    const tag = `M338: ElevenLabs take folded in from ${s.id}`
    p.note = p.note ? (p.note.includes(tag) ? p.note : `${p.note} | ${tag}`) : tag
    if (s.status === 'yay' && add.length) { setTakes(p, [...without(p.picks, SYNTH).filter(k => !add.includes(k)), ...add], (p.nays ?? []).filter(k => !add.includes(k))); p.status = 'yay' }
    folded.push(s.id)
  }
  const gone = new Set(folded)
  return { rows: rows.filter(r => !gone.has(r.id)), folded }
}
