'use client'
// BETA M332: the courser radio on the HUD (radio-player.ts drives it): station (E1) + host, the host's line, now playing (E2), the
// tuning / off / static states (E3, E4, E6) and the key hint (E5). Drawn only in the courser, only with the radio gate on.
import { useSyncExternalStore } from 'react'
import { radioOn, radioState, subscribeRadio, RADIO_KEY } from './radio-player'
import { HINT_TUNE, NO_TAKE, ONLY_STATIC, RADIO_OFF, TUNING, nowPlaying } from './radio-lines'

const OFF = { driving: false } as ReturnType<typeof radioState>
export function RadioHud() {
  const s = useSyncExternalStore(subscribeRadio, radioState, () => OFF)
  if (!s.driving || !radioOn()) return null
  const off = s.tune < 0
  return (
    <div data-radio="" data-radio-station={s.station ?? ''} data-radio-static={s.static ? '1' : '0'} data-radio-block={s.block}
      className="pointer-events-none fixed left-1/2 top-3 z-30 w-[min(92vw,460px)] -translate-x-1/2 rounded-lg border border-white/15 bg-black/55 px-3 py-2 text-center text-white shadow-lg backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 text-[11px] text-white/60">
        <span>{s.host && !off && !s.tuning ? s.host : ''}</span>
        <span><kbd className="rounded border border-white/30 px-1 font-mono">{RADIO_KEY.replace('Key', '')}</kbd> {HINT_TUNE}</span>
      </div>
      <div data-radio-name="" className="text-base font-semibold tracking-wide">{s.tuning ? TUNING : off ? RADIO_OFF : s.station}</div>
      {!off && !s.tuning && s.blurb && <div data-radio-blurb="" className="text-xs italic text-white/75">{s.blurb}</div>}
      {!off && !s.tuning && s.static && <div data-radio-lost="" className="mt-1 text-sm text-white/80">{ONLY_STATIC}</div>}
      {!off && !s.tuning && !s.static && s.line && (
        <div data-radio-line={s.line.kind} className={`mt-1 text-sm ${s.talk ? 'text-white' : 'text-white/55'}`}>{s.line.text}</div>
      )}
      {!off && !s.tuning && s.track && (
        <div data-radio-now="" className="mt-1 text-xs text-amber-200/90">
          <span data-radio-np="">{nowPlaying(s.track.title, s.track.actName)}</span>{!s.track.file && <span data-radio-placeholder="" className="ml-1 text-white/45">{NO_TAKE}</span>}
        </div>
      )}
    </div>
  )
}
