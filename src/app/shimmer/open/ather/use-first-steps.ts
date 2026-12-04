'use client'
// M146: is First Steps still on, for React (the Ather page, the continent). Reads the tutorial's save; saveTut tells it at once,
// and it looks again each second (a sign-in switches keeper).
import { useSyncExternalStore } from 'react'
import { loadTut, peekFirstSteps, TUT_EVENT } from './glade-tutorial'
import { firstStep, firstStepsUnderSpine } from './first-steps'
import { getSpine } from '../shared/spine-store'   // M402 s8: the spine owns the marker
import { tutGuide } from '../shared/tut-guide'   // M251 s2: the Glade points with the '!' only while the script runs

const subscribe = (f: () => void) => {
  window.addEventListener(TUT_EVENT, f); const id = setInterval(f, 1000)
  return () => { window.removeEventListener(TUT_EVENT, f); clearInterval(id) }
}
/** true = nothing but First Steps. Server + first paint: held (a beat late for an old keeper, never early for a new one). */
export const useFirstSteps = () => useSyncExternalStore(subscribe, peekFirstSteps, () => true)
/** M402 s8: never on the tutorial spine (outside Greg's tour): the spine's '!' is the one marker, even where its target is off
 *  this page (act 5's tower after Greg's ask). */
/** M155: does the diamond stand over Greg? Through First Steps only while the step is his own (one marker at a time); after it, as ever. */
const gregStep = () => { if (tutGuide().on) return false; if (!firstStepsUnderSpine(getSpine())) return false; if (!peekFirstSteps()) return true; const s = firstStep(loadTut()); return s === 'greg' || s === 'back' || s === 'home' }
export const useGregMark = () => useSyncExternalStore(subscribe, gregStep, () => true)
