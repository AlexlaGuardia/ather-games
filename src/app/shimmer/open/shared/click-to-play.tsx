'use client'
// BETA M515 (Alex 12-09, M510 walk 1 #8): the first unlocked screen of a session is ONE friendly 'Click to play' card, not the
// paused-game 'Click to resume' pill. The first click on the game (or the first pointer lock, whichever comes first) retires the
// card for the rest of the tab's session (sessionStorage, so the continent hop after the creator and a later reload keep it
// retired); after that an unlocked screen shows the page's own 'Click to resume' pill as before. Pure half: click-to-play-state.ts.
// s2 (review 12-09: 'a bigger dark pill, not a friendly CARD'): the card wears the Carved Hearth (wood frame, parchment, plaque
// title) like every other panel: a short title + one subline saying what to press. Words = SIGNED lark 12-09d MAIN (COPY).
import { useSyncExternalStore } from 'react'
import { H, HearthFrame, hearthDisplay } from '../../ui/hearth'
import { COPY, clickPlayed, subscribeClickPlayed } from './click-to-play-state'
import { CapText } from './key-caps'   // M552 N6: the signed quotes drawn as key caps
export { COPY, CLICK_TO_PLAY, CLICK_PLAYED_KEY, clickPlayed, markClickPlayed, resetClickPlayedForTest, centrePrompt } from './click-to-play-state'

export const useClickPlayed = () => useSyncExternalStore(subscribeClickPlayed, clickPlayed, () => true)   // server: no card (it hydrates in)

export function ClickToPlayCard() {
  // pointerEvents none down the whole tree: the first click must land on the canvas (that click is what retires the card)
  return (
    <div data-click-play style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
      <HearthFrame backdrop={false} closable={false} title={COPY.title} maxWidth={460} onClose={() => {}} dataPanel="click-to-play">
        <div data-click-play-sub className="px-6 pt-8 pb-5 text-center text-[15px] whitespace-nowrap" style={{ ...hearthDisplay, color: H.inkSoft }}><CapText text={COPY.sub} /></div>
      </HearthFrame>
    </div>
  )
}
