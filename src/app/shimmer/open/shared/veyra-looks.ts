// BETA M421 (Alex 12-04 spine walk: "Veyra reads as a young boy"). Her game look until now was folkLook('veyra'): colours
// drawn from the id (a red shirt, an apron, a cap, short hair), no canon in it. These are the CANDIDATES for Alex's pick,
// on the one folk builder (folk-figure.ts, M303: same body, same rig, same poses), shown on the folk bench
// (/shimmer/dev/folk?veyra=<id>). ★ Alex picked B (12-04): VEYRA_LOOK below is folk-model NAMED_LOOKS.veyra, so
// folkLook('veyra') (door-folk's Station Veyra) wears it. 'current' stays as the record of what she wore before.
//
// CANON, held in every option (athernyx CANON/characters/veyra.md › Visual Design LOCKED + assets/characters/veyra refs):
// golden blonde hair with silver/platinum streaks, falling past the shoulders, wild; glacial blue eyes #A0D2DB; the deep
// crimson scarf #8B0000 at the neck; charcoal #2a2a2a; weathered leather; light shoulder plates; runed bracers; blue
// mana marks #4169E1 shown openly; 5'9", athletic (the folk rig's crown is ~1.75 m, so height 1, girth trimmed).
// NOT SETTLED by canon for 1672 (so these vary): what the harbor-master wears day to day (the Year-600 Hunter kit, a long
// coat, a working vest), whether the plates stay on. The Citadel Hunter badge is left off every option (no 1672 ruling).
import type { FolkLook } from './folk-model'

const HAIR = '#d9a94a', STREAK = '#e4e2da', EYE = '#a0d2db', CRIMSON = '#8b0000', CHARCOAL = '#2a2a2a'
const LEATHER = '#6b4a32', STEEL = '#9aa0a6', MARK = '#4169e1', SKIN = '#f1d2b6', BOOT = '#5a3a24'
const VEYRA: Omit<FolkLook, 'shirt' | 'apron' | 'trouser'> = {
  skin: SKIN, hair: HAIR, streak: STREAK, hairLong: true, eye: EYE, lash: true, mouth: 'small', boot: BOOT, hat: 'none',
  beard: false, scarf: CRIMSON, marks: MARK, build: { girth: 0.9, height: 1 },
}

export interface VeyraOption { id: 'current' | 'a' | 'b' | 'c'; label: string; note: string; look: FolkLook }
export const VEYRA_OPTIONS: readonly VeyraOption[] = [
  { id: 'current', label: 'BEFORE', note: "the pre-M421 folkLook('veyra'): id-drawn colours, short hair, cap, apron", look: { skin: '#a8734f', hair: '#7a4a26', shirt: '#7a2f2f', apron: '#c9a06a', trouser: '#4a3b2a', boot: '#1f1a16', hat: 'cap', hatColor: '#3a4a2a', beard: false } },
  { id: 'a', label: 'A · Hunter kit kept', note: 'the Year-600 kit: charcoal, crimson cloak, steel plates + bracers', look: { ...VEYRA, shirt: CHARCOAL, apron: null, trouser: CHARCOAL, cloak: CRIMSON, plates: STEEL, bracer: STEEL } },
  { id: 'b', label: "B · Harbor-master's coat", note: 'a charcoal coat to the ankle, crimson vest, bracers, no plates', look: { ...VEYRA, shirt: CHARCOAL, apron: null, trouser: CHARCOAL, robe: true, vest: CRIMSON, bracer: STEEL } },
  { id: 'c', label: 'C · Station working kit', note: 'leather vest over charcoal, leather plates + bracers, no cloak', look: { ...VEYRA, shirt: CHARCOAL, apron: null, trouser: '#3a3330', vest: LEATHER, plates: LEATHER, bracer: LEATHER } },
]
export const veyraOption = (id: string) => VEYRA_OPTIONS.find(o => o.id === id) ?? null
/** BETA M421: Alex's pick (12-04), option B. folk-model NAMED_LOOKS.veyra. */
export const VEYRA_LOOK: FolkLook = VEYRA_OPTIONS.find(o => o.id === 'b')!.look
