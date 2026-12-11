'use client'

// VORANYX life game (M544 s3, desktop, behind ?lives=1): the hall over the screen. 3 named slots (an empty one hatches a
// serpent: a name + its niche), a living one dives; the memorial cards of the fallen below, newest first; the legacy pool.
// Every word is Alex-signed lark (lib/lines.ts), the s3b clarity labels + help lines included (12-11e, M544 s3c).
import { useState } from 'react'
import { ELEMENTS, type Element } from './lib/voranyx'
import { ELEM_COLOR } from './lib/serpent'
import { line, shedsLine, type LineKey } from './lib/lines'
import { CAUSE_KEY, legacyGrant, pairKey, validName, type Account, type MemorialCard } from './lib/lives'
import { shedsOf, stageKey } from './lib/wheel'
import { fmtScore } from '@/lib/arcade/format'
import { WHEEL_UI } from './WheelScreen'

const ATHER = '#37e6ff'
const day = (ms: number) => { const d = new Date(ms); return `${d.getMonth() + 1}-${d.getDate()}` }
const dur = (s: number) => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} m` : `${m} m ${Math.floor(s % 60)} s` }

function Pip({ on = true }: { on?: boolean }) {
  return <span aria-hidden="true" className="inline-block w-2 h-2 rotate-45" style={{ background: on ? ATHER : 'transparent', border: `1px solid ${ATHER}`, boxShadow: on ? `0 0 6px ${ATHER}` : 'none' }} />
}
const Chip = ({ children, col = ATHER, title }: { children: React.ReactNode; col?: string; title?: string }) => (
  <span title={title} className="px-1.5 py-[1px] rounded-sm border text-[9px] font-mono cursor-help" style={{ color: col, borderColor: `${col}66` }}>{children}</span>
)
const Dot = ({ el }: { el: Element }) => <span aria-label={el} className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: ELEM_COLOR[el], boxShadow: `0 0 6px ${ELEM_COLOR[el]}` }} />

export function MemorialCardView({ c, fresh = false }: { c: MemorialCard; fresh?: boolean }) {
  const pk = pairKey(c.pair)
  return (
    <div data-vx-card={c.name} data-cause={c.cause} data-sheds={c.sheds} className={`relative z-10 text-left rounded-sm border px-2.5 py-1.5 font-mono text-[10px] text-[#9fd6e0]/85 ${fresh ? 'border-[#c86bff]/70 bg-[#150b20]' : 'border-[#37e6ff]/20 bg-[#070a12]'}`}>
      <div className="flex items-center gap-1.5 flex-wrap">
        <Dot el={c.niche} />
        <span className="text-[#e8feff] text-[12px]">{c.name}</span>
        {c.stage && <Chip title={line('voranyx.help.stage')}>{line(c.stage as LineKey)}</Chip>}
        {pk && <Chip>{line(pk as LineKey)}</Chip>}
        <span title={line('voranyx.help.sheds')} className="ml-auto text-[#7fd8e6]/60 cursor-help">{shedsLine(c.sheds)}</span>
      </div>
      <div className="mt-0.5"><span className="text-[#7fd8e6]/45">{line('voranyx.card.cause')}</span> <span data-vx-cause className="text-[#e8c8ff]">{line(CAUSE_KEY[c.cause] as LineKey)}</span></div>
      <div className="flex gap-x-3 flex-wrap text-[#7fd8e6]/60">
        <span>{line('voranyx.card.peak')} {fmtScore(c.peak)}</span>
        <span>{line('voranyx.card.time')} {dur(c.timeAlive)}</span>
        <span>{line('voranyx.card.runs')} {c.runs}</span>
        <span>{line('voranyx.card.dates')} {day(c.hatched)} / {day(c.fell)}</span>
      </div>
    </div>
  )
}

export default function LifeHall({ acct, onHatch, onDive, onWheel }: {
  acct: Account
  onHatch: (slot: number, name: string, niche: Element) => boolean
  onDive: (slot: number) => void
  onWheel?: (slot: number) => void // M544 s4: the wheel screen for this serpent
}) {
  const [open, setOpen] = useState<number | null>(null) // the empty slot being hatched
  const [name, setName] = useState('')
  const [niche, setNiche] = useState<Element | null>(null)
  const ready = validName(name) && niche !== null
  const hatchNow = (i: number) => { if (ready && onHatch(i, name, niche!)) { setOpen(null); setName(''); setNiche(null) } }
  return (
    <div data-vx-hall className="absolute inset-0 overflow-y-auto rounded-md bg-[#04040a]/88">
      <div className="min-h-full flex flex-col items-center gap-2 px-4 py-3">
        <div className="gx-title text-[#37e6ff] text-xl tracking-[0.3em] uppercase" style={{ textShadow: '0 0 18px #37e6ff' }}>Voranyx</div>
        <div data-vx-legacy={acct.legacy} title={line('voranyx.help.legacy')} className="flex items-center gap-1.5 font-mono text-[10px] text-[#7fd8e6]/70 cursor-help">
          {line('voranyx.legacy.label')} <span className="text-[#e8feff]">{legacyGrant(acct)}</span> <Pip />
        </div>
        <div className="w-full grid grid-cols-3 gap-2">
          {acct.slots.map((l, i) => (
            <div key={i} data-vx-slot={i} data-life={l ? l.name : ''} className="rounded-sm border border-[#37e6ff]/25 bg-white/[0.02] p-2 flex flex-col items-center gap-1.5 min-h-[128px] text-center">
              {l ? (
                <>
                  <div className="flex items-center gap-1.5"><Dot el={l.wheel.niche} /><span className="text-[#e8feff] text-[13px] font-mono">{l.name}</span></div>
                  {stageKey(l.wheel) && <Chip title={line('voranyx.help.stage')}>{line(stageKey(l.wheel) as LineKey)}</Chip>}
                  <div data-vx-points={l.wheel.points} title={line('voranyx.help.points')} className="flex items-center gap-1 font-mono text-[11px] text-[#e8feff] cursor-help"><Pip /> {l.wheel.points} <span data-vx-points-label className="text-[9px] text-[#7fd8e6]/60">{line('voranyx.ui.points')}</span></div>
                  <div className="font-mono text-[9px] text-[#7fd8e6]/55">{line('voranyx.card.runs')} {l.runs}</div>
                  <div title={line('voranyx.help.sheds')} className="font-mono text-[9px] text-[#7fd8e6]/45 cursor-help">{shedsLine(shedsOf(l.wheel))}</div>
                  {onWheel && <button data-vx-wheel-open={i} onClick={() => onWheel(i)} className="mt-auto gx-label !normal-case text-[11px] text-[#ffa94a]/85 border border-[#ffa94a]/40 hover:text-[#ffc27a] hover:border-[#ffc27a] px-4 py-1 rounded-[2px]">{WHEEL_UI.open}</button>}
                  <button data-vx-dive={i} onClick={() => onDive(i)} className={`${onWheel ? '' : 'mt-auto '}gx-label !normal-case text-[11px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-4 py-1.5 rounded-[2px]`} style={{ boxShadow: '0 0 14px #37e6ff80' }}>{line('voranyx.life.dive')}</button>
                </>
              ) : open === i ? (
                <>
                  <input data-vx-name autoFocus value={name} placeholder={line('voranyx.ui.name')} aria-label={line('voranyx.ui.name')} maxLength={14} onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') hatchNow(i) }}
                    className="w-full bg-black/40 border border-[#37e6ff]/30 rounded-sm px-1.5 py-1 text-[12px] font-mono text-[#e8feff] outline-none focus:border-[#37e6ff]" />
                  <div data-vx-niche-label className="font-mono text-[9px] text-[#7fd8e6]/60 -mb-0.5">{line('voranyx.node.niche')}</div>
                  <div className="flex gap-1.5">
                    {ELEMENTS.map((el) => (
                      <button key={el} data-vx-niche={el} aria-label={el} aria-pressed={niche === el} onClick={() => setNiche(el)}
                        className="w-6 h-6 rounded-full border-2 transition-transform" style={{ background: ELEM_COLOR[el], borderColor: niche === el ? '#ffffff' : 'transparent', transform: niche === el ? 'scale(1.15)' : 'none', boxShadow: `0 0 8px ${ELEM_COLOR[el]}` }} />
                    ))}
                  </div>
                  <button data-vx-hatch={i} disabled={!ready} onClick={() => hatchNow(i)} className={`mt-auto gx-label !normal-case text-[11px] px-4 py-1.5 rounded-[2px] ${ready ? 'text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff]' : 'text-[#37e6ff]/35 border border-[#37e6ff]/20 cursor-not-allowed'}`}>{line('voranyx.life.hatch')}</button>
                </>
              ) : (
                <button data-vx-open={i} onClick={() => { setOpen(i); setName(''); setNiche(null) }} className="m-auto gx-label !normal-case text-[11px] text-[#37e6ff]/70 border border-[#37e6ff]/30 hover:text-[#37e6ff] hover:border-[#37e6ff] px-4 py-1.5 rounded-[2px]">+ {line('voranyx.life.hatch')}</button>
              )}
            </div>
          ))}
        </div>
        {/* s3b: the first-time explainer (signed 12-11e; points + points2 stack as two lines) */}
        <div data-vx-help className="w-full mt-1 flex flex-col gap-0.5 font-mono text-[9px] leading-snug text-[#7fd8e6]/55 text-left">
          <div className="flex items-center gap-1.5"><Pip /> {line('voranyx.help.points')}</div>
          <div>{line('voranyx.help.points2')} {line('voranyx.help.return')}</div>
          <div>{line('voranyx.help.sheds')} {line('voranyx.help.stage')}</div>
          <div>{line('voranyx.help.legacy')}</div>
        </div>
        {acct.memorial.length > 0 && (
          <div data-vx-memorial={acct.memorial.length} className="w-full flex flex-col gap-1.5 mt-1">
            {acct.memorial.slice(0, 12).map((c, i) => <MemorialCardView key={`${c.name}-${c.fell}-${i}`} c={c} />)}
          </div>
        )}
      </div>
    </div>
  )
}
