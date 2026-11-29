'use client'

// THE COMPANION SECTION on the Character tab (shared/companion.ts; BETA M66 s2): an AVATAR card for the keeper's FAV (M273 s2:
// it idles on the centre Green; every met Mana'mal works as a passive, nothing walks with you), then an icon GRID of the whole roster (COMPANIONS, the canon two-tier list, nothing added). Met ones in colour,
// tap to pick the fav (tap the fav again to clear it); not-yet-met ones in GREY with the skill level that brings
// them (canon: 15 lesser, 100 true Mana'mal). The grid scrolls inside its own box if the roster outgrows it.

import { useSyncExternalStore } from 'react'
import { H, hearthDisplay, Well } from '../ui/hearth'
import { COMPANIONS, activeCompanion, metCompanions, setCompanion, perkLine, subscribeCompanion, companionRev, swimmerPick, setSwimmer, type CompanionDef } from './shared/companion'
import { swimmerOptions, isSwimmerId } from './shared/swimmer'
import { useOwnerFlag } from './ather/use-owner-flag'
import { ownedDevLegendaries } from './shared/dev-legendaries'
import { manamalModel } from './shared/manamal-models'

const TINT: Record<string, string> = {
  glowmite: '#b8e04a', dustwhisker: '#b9a8cc', tuskroot: '#c9862c', drifthorn: '#7fbf9c',
  rootback: '#6f8f45', embermole: '#e07a3c', wakepup: '#6f93b8', deepsail: '#5fb9dc', sporeling: '#a983dc', sporehound: '#a88b52',
}
/** code-drawn filler: a coloured paw, a firefly for Glowmite */
function Mark({ c, size = 30, grey = false }: { c: CompanionDef; size?: number; grey?: boolean }) {
  const t = TINT[c.id] ?? '#999'
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden style={grey ? { filter: 'grayscale(1)', opacity: 0.45 } : undefined}>
      {c.id === 'glowmite'
        ? <><circle cx="16" cy="19" r="7" fill={t} opacity=".35" /><ellipse cx="16" cy="19" rx="4" ry="5" fill={t} /><circle cx="16" cy="11" r="3" fill="#3a2a26" /><ellipse cx="11" cy="12" rx="4" ry="2" fill="#dfe9ff" opacity=".8" /><ellipse cx="21" cy="12" rx="4" ry="2" fill="#dfe9ff" opacity=".8" /></>
        : <><ellipse cx="16" cy="20" rx="7" ry="6" fill={t} /><circle cx="9" cy="12" r="3" fill={t} /><circle cx="14" cy="8.5" r="3" fill={t} /><circle cx="19" cy="8.5" r="3" fill={t} /><circle cx="24" cy="12" r="3" fill={t} /></>}
    </svg>
  )
}
const SKILL = (s: string) => s[0].toUpperCase() + s.slice(1)

export function CompanionSlot() {
  useSyncExternalStore(subscribeCompanion, companionRev, () => 0)
  const out = activeCompanion(), met = metCompanions()
  const owner = useOwnerFlag()
  const legends = ownedDevLegendaries({ owner })   // M280: the owner's dev Legendary (the Stillwyrm); nobody else's list has one
  // M273 s4: THE SWIMMER, its own pick under the fav: only the water-able Mana'mals this keeper owns (tap the picked one to clear)
  const swims = swimmerOptions(met.map(m => m.id), { owner }), pickRaw = swimmerPick(), swim = swims.find(s => s.id === pickRaw) ?? null
  const swimName = (id: string) => (isSwimmerId(id) && id === 'stillwyrm' ? legends.find(d => d.id === id)?.name ?? 'Stillwyrm' : COMPANIONS.find(c => c.id === id)?.name ?? id)
  const isMet = (c: CompanionDef) => met.some(m => m.id === c.id)
  const tap = (c: CompanionDef) => { if (isMet(c)) setCompanion(out?.id === c.id ? null : c.id) }
  return (
    <div data-slot-id="companion" className="flex flex-col gap-2.5">
      <div data-companion-avatar={out?.id ?? ''} className="flex items-center gap-3 rounded-[12px] px-3 py-3" style={{ background: 'rgba(255,250,235,.5)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}>
        <Well size={76}>{out ? <Mark c={out} size={60} /> : null}</Well>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-[.14em]" style={{ color: H.inkFaint }}>Fav Mana&apos;mal</div>
          <div className="text-[19px] font-semibold truncate" style={{ ...hearthDisplay, color: H.ink }}>
            {out ? out.name : <span style={{ color: H.inkFaint }}>{met.length ? 'No fav' : 'None yet'}</span>}
          </div>
          <div className="text-[12px]" style={{ color: H.inkSoft }}>{out ? out.kind : met.length ? 'Tap one below to pick your fav' : 'A skill at 15 brings its first companion'}</div>
          {out && <div className="text-[12px] font-semibold" style={{ color: H.ember }}>{perkLine(out)}</div>}
        </div>
      </div>
      {swims.length > 0 && <div data-swimmer={swim?.id ?? ''} className="flex flex-col gap-1.5 rounded-[12px] px-3 py-2.5" style={{ background: 'rgba(255,250,235,.5)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}>
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-bold uppercase tracking-[.14em]" style={{ color: H.inkFaint }}>Swimmer</span>
          <span className="text-[13px] font-semibold" style={{ color: swim ? H.ink : H.inkFaint }}>{swim ? swimName(swim.id) : 'No swimmer'}</span>
        </div>
        <div data-swimmer-list className="flex flex-wrap gap-1.5">
          {swims.map(s => { const on = swim?.id === s.id, icon = owner ? manamalModel(s.id)?.icon : null   // the model icons are owner preview (MANAMAL_PUBLIC)
            return (
              <button key={s.id} type="button" data-swim-cell={s.id} onClick={() => setSwimmer(on ? null : s.id)} aria-label={`${swimName(s.id)}${on ? ', swimmer' : ''}`}
                className="flex items-center gap-1.5 rounded-[10px] px-2 py-1 min-w-0"
                style={{ background: on ? 'rgba(200,100,42,.14)' : 'rgba(255,250,235,.55)', boxShadow: on ? `inset 0 0 0 1.5px ${H.ember}` : `inset 0 0 0 1px ${H.rule}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {icon ? <img src={icon} alt="" width={26} height={26} style={{ objectFit: 'contain' }} /> : null}
                <span className="text-[12px] font-semibold truncate" style={{ color: H.ink }}>{swimName(s.id)}</span>
              </button>
            ) })}
        </div>
      </div>}
      <div className="flex items-baseline justify-between px-1">
        <span className="text-[11px] font-bold uppercase tracking-[.14em]" style={{ color: H.inkFaint }}>Met</span>
        <span data-companion-count className="text-[12px] tabular-nums" style={{ color: H.inkSoft }}>{met.length} / {COMPANIONS.length}</span>
      </div>
      {legends.length > 0 && <div data-dev-legendaries className="flex flex-col gap-1.5">
        <span className="px-1 text-[11px] font-bold uppercase tracking-[.14em]" style={{ color: H.inkFaint }}>Legendary</span>
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
          {legends.map(d => { const icon = manamalModel(d.id)?.icon
            return (
              <div key={d.id} data-dev-legendary={d.id} className="flex flex-col items-center gap-0.5 rounded-[10px] py-1.5 min-w-0" style={{ background: 'rgba(255,250,235,.55)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {icon ? <img src={icon} alt="" width={34} height={34} style={{ objectFit: 'contain' }} /> : null}
                <span className="text-[11px] leading-tight truncate max-w-full px-0.5 font-semibold" style={{ color: H.ink }}>{d.name}</span>
              </div>
            ) })}
        </div>
      </div>}
      <div data-companion-grid className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 overflow-y-auto overscroll-contain" style={{ maxHeight: 260 }}>
        {COMPANIONS.map(c => {
          const unlocked = isMet(c), on = out?.id === c.id
          return (
            <button key={c.id} type="button" data-cell={c.id} data-unlocked={unlocked ? '1' : '0'} disabled={!unlocked} onClick={() => tap(c)}
              aria-label={unlocked ? `${c.name}${on ? ', fav' : ''}` : `${c.name}, locked: ${SKILL(c.skill)} ${c.level}`}
              className="flex flex-col items-center gap-0.5 rounded-[10px] py-1.5 min-w-0"
              style={{ background: on ? 'rgba(200,100,42,.14)' : unlocked ? 'rgba(255,250,235,.55)' : 'rgba(0,0,0,.04)', boxShadow: on ? `inset 0 0 0 1.5px ${H.ember}` : `inset 0 0 0 1px ${H.rule}` }}>
              <Mark c={c} size={34} grey={!unlocked} />
              {unlocked
                ? <span className="text-[11px] leading-tight truncate max-w-full px-0.5 font-semibold" style={{ color: H.ink }}>{c.name}</span>
                : <span className="flex flex-col items-center text-[10px] leading-tight max-w-full px-0.5" style={{ color: H.inkFaint }}>
                    <span className="truncate max-w-full">{SKILL(c.skill)}</span><span className="tabular-nums">Lv {c.level}</span>
                  </span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
