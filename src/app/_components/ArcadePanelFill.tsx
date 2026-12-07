'use client'

// M482 SIDE PANEL FILL — the DEFAULT since s2 (Alex 12-06: "FILLED panel wins"; the ?panel=fill preview gate is gone). The M473 desktop side panel
// leaves most of its column empty under the page's own header / score row / key plate; this fills it with words and
// numbers that already exist: the cabinet's best (per mode, as its card shows), today's daily top 3 (the shared
// board), and the game's tagline from games.ts. The key legend is the page's own plate, already in the panel above.
// Its CSS is in ArcadeCabinet's DESKTOP_MEDIA_CSS (one block; s2). It only shows inside the side-panel media block (desktop, >= SIDE_MIN_W): it sits in the housing grid's last
// (1fr) row and that row becomes minmax(0, 1fr), so the fill can never grow the cabinet past the screen.

import { useEffect, useState } from 'react'
import { gameById } from '@/lib/games'
import { dailyNumber } from '@/lib/arcade/daily'
import { fetchDailyBoard, type LbEntry } from '@/lib/arcade/leaderboard'
import { PANEL_BEST, loadPanelBest, previewTop3, type BestRow } from '@/lib/arcade/panel-best'
import { fmtScore } from '@/lib/arcade/format'
import { onBest } from '@/lib/arcade/best-event'

const plate = (rgb: string): React.CSSProperties => ({
  background: 'linear-gradient(to bottom, #15151d 0%, #0c0c12 55%, #08080d 100%)',
  boxShadow: `inset 0 2px 10px rgba(0,0,0,0.65), inset 0 0 24px rgba(${rgb},0.04), 0 6px 22px rgba(0,0,0,0.5)`,
})

export default function ArcadePanelFill({ gameId, rgb, accent }: { gameId: string; rgb: string; accent: string }) {
  const game = gameById(gameId)
  const spec = PANEL_BEST[gameId]
  const [best, setBest] = useState<BestRow[]>([])
  const [top, setTop] = useState<LbEntry[] | null>(null)
  const [num, setNum] = useState(0)

  useEffect(() => {
    let live = true
    const n = dailyNumber()
    setNum(n)
    // best changes when a run ends; a localStorage read every 2 s is free and needs no hook into each game
    const readBest = () => { loadPanelBest(gameId, n).then((r) => { if (live) setBest(r) }) }
    readBest()
    const t = setInterval(readBest, 2000)
    // M495 s3: a run's end saves its best and announces it; re-read at once so the panel matches the over card
    const offBest = onBest(readBest)
    const readBoard = () => { if (spec?.board) fetchDailyBoard(gameId).then((b) => { if (live) setTop(previewTop3(b?.top ?? [])) }) }
    readBoard()
    const tb = setInterval(readBoard, 60000)
    return () => { live = false; clearInterval(t); clearInterval(tb); offBest() }
  }, [gameId, spec?.board])

  if (!game) return null
  const dim = 'rgba(127,216,230,0.55)'
  return (
    <div data-ac-fill className="flex-col gap-2 pt-2">
      {best.length > 0 && (
        <div data-ac-fill-best className="rounded-xl border border-[#d4a843]/30 px-3 py-2" style={plate(rgb)}>
          {best.map((b) => (
            <div key={b.label} className="flex items-baseline justify-between gap-2 py-[1px]">
              <span className="gx-label text-[10px] tracking-[0.15em] uppercase text-[#d4a843]/80">{b.label}</span>
              <span className="font-mono text-[13px] tabular-nums text-[#e8feff]">
                {fmtScore(b.value)}{b.unit ? <span className="text-[10px] text-[#d4a843]/80"> {b.unit}</span> : null}
              </span>
            </div>
          ))}
        </div>
      )}
      {spec?.board && (
        <div data-ac-fill-board className="rounded-xl border border-[#d4a843]/30 px-3 py-2" style={plate(rgb)}>
          <div className="gx-label text-[10px] mb-1" style={{ color: accent }}>daily board{num ? ` · #${num}` : ''}</div>
          {top === null ? (
            <div className="text-[10px] font-mono py-1 text-center" style={{ color: dim }}>loading…</div>
          ) : top.length === 0 ? (
            <div className="text-[10px] font-mono py-1 text-center" style={{ color: dim }}>no runs yet today · set the pace</div>
          ) : (
            top.map((e, i) => (
              <div key={e.id} data-ac-fill-row className="flex items-center gap-2 text-[11px] font-mono py-[1px]">
                <span className="w-4 text-right tabular-nums" style={{ color: i === 0 ? accent : dim }}>{i + 1}</span>
                <span className="flex-1 min-w-0 truncate text-[#e8feff]/85">{e.name}</span>
                <span className="tabular-nums text-[#e8feff]">{fmtScore(e.score)}</span>
              </div>
            ))
          )}
        </div>
      )}
      <p data-ac-fill-tagline className="px-1 text-[11px] leading-[16px] text-[#7fd8e6]/75">{game.tagline}</p>
    </div>
  )
}
