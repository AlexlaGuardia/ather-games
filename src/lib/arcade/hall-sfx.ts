// BETA M494 s4: the arcade HALL's sounds (/arcade/all + leaving a cabinet), rows `arcade-hall-*` (area arcade-hall) through the same
// yay gate as the cabinets: a row plays its take only when Alex votes it yay; proposed / nay = silence (the hall never had synth cues).
// Lazy: the manager (and its one fetch of the slim rows) is made on the first hall event, so pages that never touch the hall load
// nothing. Mute is the hall's own saved switch (`hall.sfx.muted`, the cabinets' <game>.sfx pattern), shown on the hall header.
import { SfxManager } from './sfx'
import { HALL } from './sfx-takes'

export type HallId = 'hover' | 'select' | 'back' | 'board'
let mgr: SfxManager<HallId> | null = null
export function hallSfx(): SfxManager<HallId> {
  return (mgr ??= new SfxManager<HallId>({}, { takes: HALL, storageKey: 'hall.sfx', defaultVolume: 0.4, throttle: { hover: 90 } }))
}
/** a hall event from a user gesture: unlock inside it, then play (silent until the row is yay) */
export function hallPlay(id: HallId) {
  const s = hallSfx()
  if (!s.hasTake(id)) return // the hall has no synth: no take = no sound and no AudioContext made
  s.ensure(); s.play(id)
}
