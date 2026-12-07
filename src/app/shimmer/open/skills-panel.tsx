'use client'

// THE SKILLS tab (BETA M64, Alex 11-22 playtest: "i dont have a way to view them"). Every open-world skill, its level and
// how far to the next one, read straight off the one open-world skill set (ather/forestry.ts › openSkills). READ-ONLY:
// nothing here writes the save; it re-renders when XP lands (subscribeForestry). Names are the code's own (SKILL_META).
// ★ M501 (Alex 12-07: "make them interactive and give them purpose"): click a skill and its LADDER opens in the same tab:
// the level bar on top, then every unlock by level (shared/skill-ladder.ts, read off the game's own gates). Opened = lit
// (icon + name + kind); still to come = greyed, with the level it opens at (the bench's own `Opens at {skill} {level}`).
// ★ M501 s2 (Alex 12-07, Rinning's 32 rungs): the rungs are GROUPED by level (shared/skill-ladder.ts › ladderGroups): a
// `Level N` header, its unlocks under it; a group still to come says `Opens at {Skill} N` once, on its header.

import { useState, useSyncExternalStore } from 'react'
import { H, hearthDisplay } from '../ui/hearth'
import { SKILL_IDS, SKILL_META, xpForSkillLevel, type Skill, type SkillId } from '../engine/skills'
import { openSkills, subscribeForestry, forestryRev } from './ather/forestry'
import { metCompanions, subscribeCompanion, companionRev } from './shared/companion'
import { skillLadder, rungLit, ladderGroups, groupHeader, RUNG_KIND_LABEL, type Rung } from './shared/skill-ladder'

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
  if (kind === 'swimmer') return <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden><path d="M4 17c3-3 5-3 8 0s5 3 8 0 4-2 4-2" {...s} /><path d="M4 22c3-3 5-3 8 0s5 3 8 0 4-2 4-2" {...s} strokeWidth={1.3} /><circle cx="17" cy="9" r="3" {...s} fill="#8fd6c4" /></svg>
  return <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden><path d="M7 22 18.5 10.5" {...s} strokeWidth={2.4} stroke="#8a5a32" /><path d="M16 6.5c3-1 5.5.5 6 3.5l-4.5 1-2-2.5z" {...s} fill="#c9a86b" /></svg>
}

function Ladder({ id, sk, onBack }: { id: SkillId; sk: Skill; onBack: () => void }) {
  useSyncExternalStore(subscribeCompanion, companionRev, () => 0)
  const rungs = skillLadder(id, metCompanions().map(c => c.id)), groups = ladderGroups(rungs)
  return (
    <div className="flex flex-col gap-2 px-4 py-1" data-ladder={id} data-level={sk.level}>
      <button type="button" onClick={onBack} data-ladder-back className="self-start rounded-full px-2.5 py-0.5 text-[12px] font-bold"
        style={{ ...hearthDisplay, color: H.inkSoft, background: H.tabIdle, boxShadow: `inset 0 0 0 1px ${H.rule}` }}>‹ Skills</button>
      <div data-skill={id} data-level={sk.level}><SkillBar id={id} sk={sk} /></div>
      <div className="mt-1 flex flex-col gap-2.5 overflow-y-auto pr-1" style={{ maxHeight: 340 }} data-ladder-rungs={rungs.length} data-ladder-groups={groups.length}>
        {groups.map(g => {
          const lit = sk.level >= g.level
          return (
            <section key={g.level} data-ladder-group={g.level} data-group-lit={lit ? '1' : '0'} className="flex flex-col gap-1.5">
              <div data-group-head className="sticky top-0 z-[1] flex items-baseline gap-2 border-b pb-0.5 pt-0.5" style={{ borderColor: lit ? H.ember : H.rule, background: H.paper }}>
                <span className="text-[13px] font-bold" style={{ ...hearthDisplay, color: lit ? H.emberLo : H.inkSoft }}>{groupHeader(g.level)}</span>
                {!lit && <span className="ml-auto text-[11.5px] font-bold whitespace-nowrap" style={{ ...hearthDisplay, color: H.inkSoft }}>Opens at {SKILL_META[id].name} {g.level}</span>}
              </div>
              {g.rungs.map(r => {
                const rl = rungLit(r, sk.level)
                return (
                  <div key={`${r.kind}:${r.id}`} data-rung={r.id} data-rung-kind={r.kind} data-need={r.level} data-lit={rl ? '1' : '0'}
                    className="flex items-center gap-2.5 rounded-lg px-2 py-1.5"
                    style={{ background: rl ? H.paperHi : 'transparent', boxShadow: `inset 0 0 0 1px ${rl ? H.ember : H.rule}`, opacity: rl ? 1 : 0.5, filter: rl ? undefined : 'grayscale(1)' }}>
                    <span className="grid place-items-center w-8 h-8 shrink-0">{r.icon ? <img src={r.icon} alt="" width={28} height={28} /> : <KindGlyph kind={r.kind} />}</span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-[14px] font-bold truncate" style={{ color: H.ink }}>{r.name}</span>
                      <span className="text-[11.5px]" style={{ color: H.inkSoft }}>{RUNG_KIND_LABEL[r.kind]}</span>
                    </span>
                  </div>
                )
              })}
            </section>
          )
        })}
      </div>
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
