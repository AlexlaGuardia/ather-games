'use client'
// ★ THE BIRTH KIT (BETA M407, RULED Alex 12-03 via Magii, athernyx 11541a1 + a371c10): the last step of character creation,
// after the rune and the look. The keeper trained at the Station and arrives ready, so they PICK their starting tactical
// (held in the body: the blank bracelet casts it on Q) and the word on their starting glove (X), from the demo pool legal
// for their birth rune (play3d/birth-pick.ts). Later moves are prizes, never offered here.
// ★ Never a gate a new keeper can get stuck in (hub 11-19): both rows start on a pick (the keeper's own one-rune word, the
// pool's first ultimate), so Ready always works.
// WORDS: the title, row labels and button are lark 12-03j SIGNED (KIT_TEXT). Move names + effects are the registry's.
import { useState } from 'react'
import { HearthFrame, HearthButton, H, hearthDisplay } from '../ui/hearth'
import { creationOptions, saveBirthPick, type PickKind } from '../play3d/birth-pick'
import { getLoadout, setLoadout, gloveWith } from './shared/loadout'
import { play as sfx } from './shared/sfx'
import type { KeeperMove } from '../play3d/keeper-moves'
import { moveCardLine } from './shared/move-cards'   // lark 12-10d D5 (Magii): the kit shows the signed dash-free card line

/** lark 12-03j SIGNED (athernyx 2900a91, CANON/game/shimmer-lines-batch-2026-12-03j.md § B, MAIN), word for word */
export const KIT_TEXT = {
  title: 'Your moves',
  tactical: 'Tactical · Q · carried in your body',
  signature: 'Signature · X · worn on your glove',
  ready: 'Ready',
} as const

function Row({ kind, label, opts, on, pick }: { kind: PickKind; label: string; opts: KeeperMove[]; on: string | null; pick: (id: string) => void }) {
  return (
    <div className="mb-3" data-kit-row={kind}>
      <div className="text-[11px] font-bold uppercase tracking-[.14em] mb-1.5" style={{ color: H.inkSoft }}>{label}</div>
      <div className="grid gap-1.5">
        {opts.map(m => (
          <button key={m.id} type="button" aria-pressed={on === m.id} data-kit-move={m.id} onClick={() => pick(m.id)}
            className="text-left rounded-[12px] px-3 py-2 transition-transform active:scale-[.99]"
            style={{ background: on === m.id ? 'rgba(201,120,60,.16)' : 'rgba(255,250,235,.45)', boxShadow: on === m.id ? `inset 0 0 0 2px ${H.ember}` : `inset 0 0 0 1px ${H.rule}` }}>
            <div className="text-[15px] font-semibold" style={{ ...hearthDisplay, color: H.ink }}>{m.name}</div>
            {m.effect ? <div className="text-[12px] leading-snug" style={{ color: H.inkSoft }}>{moveCardLine(m.id, m.effect)}</div> : null}
          </button>
        ))}
      </div>
    </div>
  )
}

export function BirthKit({ birth, onDone }: { birth: string; onDone: () => void }) {
  const tacs = creationOptions(birth, 'tactical'), ults = creationOptions(birth, 'ultimate')
  const [tac, setTac] = useState<string | null>(tacs[0]?.id ?? null)
  const [ult, setUlt] = useState<string | null>(ults[0]?.id ?? null)
  const done = () => {
    if (tac) saveBirthPick(birth, tac)
    const l = getLoadout(), next = gloveWith(l, ults.find(m => m.id === ult))
    if (next !== l) setLoadout(next)
    sfx('creator-confirm'); onDone()
  }
  const choose = (set: (id: string) => void) => (id: string) => { set(id); sfx('creator-pick') }
  return (
    <HearthFrame title={KIT_TEXT.title} maxWidth={560} onClose={done} dataPanel="birth-kit" fixed closable={false}
      footer={<div className="flex items-center justify-end px-4 py-3" data-sfx-own><HearthButton primary onClick={done}><span data-kit-done>{KIT_TEXT.ready}</span></HearthButton></div>}>
      <div className="px-4 pt-3 pb-2 max-h-[64vh] overflow-y-auto">
        <Row kind="tactical" label={KIT_TEXT.tactical} opts={tacs} on={tac} pick={choose(setTac)} />
        <Row kind="ultimate" label={KIT_TEXT.signature} opts={ults} on={ult} pick={choose(setUlt)} />
      </div>
    </HearthFrame>
  )
}
