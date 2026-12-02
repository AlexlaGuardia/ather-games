'use client'
// ── BETA M345 s2: PROPS AS POI, THE CARD TABLE. E at a placed card table (world/prop-roles.ts 'cards') sits you down at Magii, the tavern
// card game that already lives at /magii (party netplay, the regulars fill the empty chairs). It opens OVER the world in a frame, so the
// keeper stays where they stood: Leave (or Esc) gets up again. The page's deed (MAGII_DEED) holds the pointer free and the keeper still,
// as a shop's panel does.
import { useEffect, useRef, useState } from 'react'
import { MugTable } from './mug-room'
import { mugRoomOn } from './mug-queue'

/** M345 s2 / M359: behind ?mugroom=1 the table opens the Kindled Mug queue panel + the Lantern Well room (mug-room.tsx); off, Magii in a frame */
export function CardTableView({ onClose }: { onClose: () => void }) {
  const [mug] = useState(() => typeof window !== 'undefined' && mugRoomOn(window.location.search))
  return mug ? <MugTable onClose={onClose} /> : <MagiiFrame onClose={onClose} />
}

function MagiiFrame({ onClose }: { onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const close = useRef(onClose); close.current = onClose
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'Escape') close.current() }
    window.addEventListener('keydown', k)
    // the frame is this site (same origin): an Esc pressed inside the game gets up too
    const f = frame.current, inner = () => { try { f?.contentWindow?.addEventListener('keydown', k) } catch { /* */ } }
    f?.addEventListener('load', inner)
    return () => { window.removeEventListener('keydown', k); f?.removeEventListener('load', inner); try { f?.contentWindow?.removeEventListener('keydown', k) } catch { /* */ } }
  }, [])
  return (
    <div data-panel="card-table" className="fixed inset-0 z-[60] flex flex-col bg-black/70">
      <div className="flex justify-end p-2">
        <button type="button" data-testid="card-table-leave" onClick={() => close.current()}
          className="rounded border border-amber-200/40 bg-black/60 px-3 py-1 text-sm text-amber-100 hover:bg-black/80">Leave (Esc)</button>
      </div>
      <iframe ref={frame} src="/magii" title="Magii" data-testid="card-table-frame" className="w-full flex-1 border-0" />
    </div>
  )
}
