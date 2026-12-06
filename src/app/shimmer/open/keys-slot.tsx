'use client'

// BETA M422 (Alex 12-04): the Character tab's KEYS slot. The courser keys in the bag drop down; the pair worn picks the courser that
// comes to the keeper (rules: shared/courser-keys.ts; the continent calls it: continent/spine-courser.ts). Shown once any keys are
// carried. Words: the slot reuses the Armory's ('Empty', 'worn', 'Leave this slot empty'); 'Keys' and the item's own name.
// M422 FIX (Alex 12-06): the slot's well shows the courser the worn keys open (its swatch, data-keys-courser) and its name; the
// keys never sit on the hotbar (shared/inventory.ts); Kael's Shipyard lists the coursers and wears keys too (business/shop-panel.tsx).
import { useState } from 'react'
import { H, hearthDisplay, Well } from '../ui/hearth'
import { useLoadout, setLoadout } from './shared/loadout'
import { useInv } from './shared/bag'
import { itemDef } from './shared/inventory'
import { keysCarried, wornKeys, wearKeys, courserOfKeys, courserIcon, keysCourserName } from './shared/courser-keys'
import { play as sfx } from './shared/sfx'

export function KeysSlot() {
  const l = useLoadout(), inv = useInv()
  const [open, setOpen] = useState(false)
  const carried = keysCarried(inv), worn = wornKeys(l, inv)
  if (carried.length === 0) return null
  const pick = (id: string | null) => { setLoadout(wearKeys(l, inv, id)); setOpen(false); sfx('bag-equip') }
  return (
    <div data-slot-id="keys" data-keys-worn={worn ?? ''} className="rounded-[12px]" style={{ background: 'rgba(255,250,235,.5)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}>
      <button type="button" onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left">
        <Well size={52}>{worn ? <span className="relative block" data-keys-courser={courserOfKeys(worn) ?? ''} style={{ width: 40, height: 27 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={courserIcon(courserOfKeys(worn) ?? '')} alt="" width={40} height={27} style={{ display: 'block', borderRadius: 6 }} />
          <span className="absolute -right-1.5 -bottom-1.5 text-[15px] leading-none" style={{ color: H.ink, textShadow: '0 0 3px #fff8e8' }} aria-hidden>⚿</span>
        </span> : null}</Well>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-[.14em]" style={{ color: H.inkFaint }}>Keys</div>
          <div className="text-[17px] font-semibold truncate" style={{ ...hearthDisplay, color: H.ink }}>
            {worn ? keysCourserName(worn) : <span style={{ color: H.inkFaint }}>Empty</span>}
          </div>
          {worn && <div className="text-[12px] truncate" style={{ color: H.inkSoft }}>{itemDef(worn).name}</div>}
        </div>
        <span className="text-[13px]" style={{ color: H.inkFaint }}>{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="px-2 pb-2 flex flex-col gap-1" data-sfx-own>
          {carried.map(id => {
            const on = id === worn
            return (
              <button key={id} type="button" data-option={id} onClick={() => pick(id)}
                className="flex items-center gap-2.5 rounded-[9px] px-2 py-1.5 text-left"
                style={{ background: on ? 'rgba(200,100,42,.14)' : 'transparent', boxShadow: on ? `inset 0 0 0 1.5px ${H.ember}` : undefined }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={courserIcon(courserOfKeys(id) ?? '')} alt="" width={27} height={18} style={{ borderRadius: 4 }} />
                <span className="text-[15px] font-semibold" style={{ ...hearthDisplay, color: H.ink }}>{itemDef(id).name}</span>
                {on && <span className="ml-auto text-[12px] font-bold" style={{ color: H.ember }}>worn</span>}
              </button>
            )
          })}
          {worn && <button type="button" data-keys-off onClick={() => pick(null)} className="rounded-[9px] px-2 py-1.5 text-left text-[13px]" style={{ color: H.inkSoft }}>Leave this slot empty</button>}
        </div>
      )}
    </div>
  )
}
