'use client'

// THE SKILLS tab (BETA M64, Alex 11-22 playtest: "i dont have a way to view them"). Every open-world skill, its level and
// how far to the next one, read straight off the one open-world skill set (ather/forestry.ts › openSkills). READ-ONLY:
// nothing here writes the save; it re-renders when XP lands (subscribeForestry). Names are the code's own (SKILL_META).
// ★ M501 (Alex 12-07: "make them interactive and give them purpose"): click a skill and its LADDER opens in the same tab:
// the level bar on top, then every unlock by level (shared/skill-ladder.ts, read off the game's own gates). Opened = lit
// (icon + name + kind); still to come = greyed, with the level it opens at (the bench's own `Opens at {skill} {level}`).
// ★ M501 s2 (Alex 12-07, Rinning's 32 rungs): the rungs are GROUPED by level (shared/skill-ladder.ts › ladderGroups): a
// `Level N` header, its unlocks under it; a group still to come says `Opens at {Skill} N` once, on its header.
// ★ M501 s3 (Alex 12-07 16:5x): the groups became a vertical RULER (Ruler below, shared/skill-ladder.ts › rulerTicks).

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { H, hearthDisplay } from '../ui/hearth'
import { SKILL_IDS, SKILL_META, xpForSkillLevel, type Skill, type SkillId } from '../engine/skills'
import { openSkills, subscribeForestry, forestryRev } from './ather/forestry'
import { metCompanions, subscribeCompanion, companionRev } from './shared/companion'
import { skillLadder, rungLit, rungName, rulerTicks, RULER_RUNWAY, RUNG_KIND_LABEL, type Rung, type TickKind } from './shared/skill-ladder'

function SkillBar({ id, sk }: { id: SkillId; sk: Skill }) {
  const need = Math.max(1, xpForSkillLevel(sk.level)), pct = Math.min(1, Math.max(0, sk.xp / need))
  return (
    <>
      <div className="flex items-baseline gap-2">
        <span className="text-[16px] font-bold" style={{ ...hearthDisplay, color: H.ink }}>{SKILL_META[id].name}</span>
        <span className="ml-auto text-[14px] font-bold tabular-nums" style={{ ...hearthDisplay, color: H.emberLo }}>Lv {sk.level}</span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full" style={{ background: H.paperLo, boxShadow: `inset 0 0 0 1px ${H.rule}` }}>
        <div className="h-full rounded-full" style={{ width: `${(pct * 100).toFixed(1)}%`, background: H.ember }} />
      </div>
      <div className="mt-0.5 text-[12px] tabular-nums" style={{ color: H.inkSoft }}>{sk.xp.toLocaleString()} / {need.toLocaleString()} xp</div>
    </>
  )
}

/** a rung's glyph when its item has no icon: code-drawn, ink on the parchment */
function KindGlyph({ kind }: { kind: Rung['kind'] }) {
  const s = { fill: 'none', stroke: H.ink, strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (kind === 'note') return <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden><path d="M7 4h11l4 4v16H7z" {...s} fill="#efe2c4" /><path d="M10 12h9M10 16h9M10 20h6" {...s} strokeWidth={1.2} /></svg>   // M501 s4: a field note
  if (kind === 'swimmer') return <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden><path d="M4 17c3-3 5-3 8 0s5 3 8 0 4-2 4-2" {...s} /><path d="M4 22c3-3 5-3 8 0s5 3 8 0 4-2 4-2" {...s} strokeWidth={1.3} /><circle cx="17" cy="9" r="3" {...s} fill="#8fd6c4" /></svg>
  return <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden><path d="M7 22 18.5 10.5" {...s} strokeWidth={2.4} stroke="#8a5a32" /><path d="M16 6.5c3-1 5.5.5 6 3.5l-4.5 1-2-2.5z" {...s} fill="#c9a86b" /></svg>
}

function Ladder({ id, sk, onBack }: { id: SkillId; sk: Skill; onBack: () => void }) {
  useSyncExternalStore(subscribeCompanion, companionRev, () => 0)
  const rungs = skillLadder(id, metCompanions().map(c => c.id))
  return (
    <div className="flex flex-col gap-2 px-4 py-1" data-ladder={id} data-level={sk.level}>
      <button type="button" onClick={onBack} data-ladder-back className="self-start rounded-full px-2.5 py-0.5 text-[12px] font-bold"
        style={{ ...hearthDisplay, color: H.inkSoft, background: H.tabIdle, boxShadow: `inset 0 0 0 1px ${H.rule}` }}>‹ Skills</button>
      <div data-skill={id} data-level={sk.level}><SkillBar id={id} sk={sk} /></div>
      <Ruler id={id} level={sk.level} rungs={rungs} />
    </div>
  )
}

/** tick length (px) out from the ruler's spine, per kind: milestones are the long marks, an unlock level reads notable */
const TICK_LEN: Record<TickKind, number> = { longest: 30, long: 20, unlock: 13, short: 7 }
/** px from an unlock row's top to its first card's middle (row py-1 + half a card) */
const CARD_MID = 23

/** ★ M501 s3: the vertical RULER. Level 1 at the bottom, climbing; every level a tick, milestones long (MILESTONE_RULE,
 *  a placeholder), unlocks hang off their level's tick; the spine is ember up to the keeper's level, which is marked; the
 *  panel opens scrolled to it. */
function Ruler({ id, level, rungs }: { id: SkillId; level: number; rungs: Rung[] }) {
  const ticks = rulerTicks(level, rungs), top = ticks.length, solid = Math.max(100, level)
  const scroll = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const s = scroll.current, here = s?.querySelector<HTMLElement>('[data-ruler-here]')
    if (!s || !here) return
    s.scrollTop += here.getBoundingClientRect().top - s.getBoundingClientRect().top - s.clientHeight / 2
  }, [id])
  return (
    <div ref={scroll} className="mt-1 overflow-y-auto pr-1" style={{ maxHeight: 360 }} data-ruler={id} data-top={top}
      data-ladder-rungs={rungs.length} data-ladder-groups={ticks.filter(t => t.rungs.length).length}>
      <div className="flex flex-col py-3">
        {[...ticks].reverse().map(t => {
          const lit = level >= t.level, here = t.level === level, len = TICK_LEN[t.kind], card = t.rungs.length > 0
          const mid = card ? CARD_MID : '50%'   // on an unlock level the tick points at its FIRST card
          const label = here || t.kind === 'longest' || t.kind === 'long' || t.rungs.length > 0
          const fade = t.level > solid ? Math.max(0.15, 1 - (t.level - solid) / (RULER_RUNWAY + 1)) : 1
          return (
            <div key={t.level} data-tick={t.level} data-tick-kind={t.kind} data-tick-lit={lit ? '1' : '0'} {...(here ? { 'data-ruler-here': '' } : {})}
              className="relative flex items-center" style={{ minHeight: t.rungs.length ? 0 : t.kind === 'short' ? 7 : 12, opacity: fade }}>
              <span className="w-10 shrink-0 pr-2.5 text-right tabular-nums leading-none" style={{ ...hearthDisplay, ...(card ? { alignSelf: 'flex-start', marginTop: CARD_MID - 6 } : {}),
                fontSize: here ? 13 : t.kind === 'longest' ? 12.5 : 11, fontWeight: here || t.kind === 'longest' ? 800 : 600,
                color: here ? H.ember : lit ? H.emberLo : H.inkSoft, visibility: label ? 'visible' : 'hidden' }}>{t.level}</span>
              <span className="relative w-9 shrink-0 self-stretch">
                <span className="absolute inset-y-0 left-0 w-[2px]" style={{ background: lit ? H.ember : H.rule }} />
                <span data-tick-bar className="absolute left-0 -translate-y-1/2" style={{ top: mid, width: len, height: t.kind === 'longest' ? 3 : 2,
                  background: lit ? H.ember : t.kind === 'short' ? H.rule : H.inkSoft }} />
                {here && <span className="absolute left-[1px] h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{ top: mid, background: H.ember, boxShadow: `0 0 0 2px ${H.paper}, 0 0 0 3px ${H.ember}` }} />}
              </span>
              {t.rungs.length > 0 && <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">{t.rungs.map(r => <RungCard key={`${r.kind}:${r.id}`} id={id} r={r} level={level} />)}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function RungCard({ id, r, level }: { id: SkillId; r: Rung; level: number }) {
  const rl = rungLit(r, level)
  return (
    <div data-rung={r.id} data-rung-kind={r.kind} data-need={r.level} data-lit={rl ? '1' : '0'}
      className="flex items-center gap-2 rounded-lg px-1.5 py-1"
      style={{ background: rl ? H.paperHi : 'transparent', boxShadow: `inset 0 0 0 1px ${rl ? H.ember : H.rule}`, opacity: rl ? 1 : 0.5, filter: rl ? undefined : 'grayscale(1)' }}>
      <span className="grid place-items-center w-7 h-7 shrink-0">{r.icon ? <img src={r.icon} alt="" width={24} height={24} /> : <KindGlyph kind={r.kind} />}</span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[13px] font-bold truncate leading-tight" style={{ color: H.ink }}>{rungName(r, level)}</span>
        <span className="text-[11px] leading-tight" style={{ color: H.inkSoft }}>{rl ? RUNG_KIND_LABEL[r.kind] : `Opens at ${SKILL_META[id].name} ${r.level}`}</span>
      </span>
    </div>
  )
}

export function SkillsBody() {
  useSyncExternalStore(subscribeForestry, forestryRev, () => 0)
  const [open, setOpen] = useState<SkillId | null>(null)
  const skills = openSkills()
  if (open) return <Ladder id={open} sk={skills[open]} onBack={() => setOpen(null)} />
  return (
    <div className="flex flex-col gap-2.5 px-4 py-1" data-skills>
      {SKILL_IDS.map(id => {
        const sk = skills[id], need = Math.max(1, xpForSkillLevel(sk.level))
        return (
          <button type="button" key={id} onClick={() => setOpen(id)} data-skill={id} data-level={sk.level} data-xp={sk.xp} data-need={need}
            className="rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[rgba(214,191,149,.35)]">
            <SkillBar id={id} sk={sk} />
          </button>
        )
      })}
    </div>
  )
}
