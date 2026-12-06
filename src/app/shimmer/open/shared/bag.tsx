'use client'
// THE BAG — the store every open-world page shares, the hotbar it feeds, and the menu (I) in the Carved Hearth frame
// with the red close (Alex 11-15). The rules are in inventory.ts (pure, tested); this is the glue and the look.
//
// Moving things, the same with a mouse or a thumb:
//   click a slot = pick it up (it lifts, ember ring) · click another = put it there (merge, else swap)
//   shift-click = send it across, hotbar ↔ bag · right-click = split the stack · drag and drop works too (desktop)

import React, { useState, useSyncExternalStore } from 'react'
import { HearthFrame, HearthLabel, Well, H, hearthDisplay } from '../../ui/hearth'
import type { HotbarEntry } from '../../hud/hotbar'
import { loadWaymarks } from '../ather/waymarks'
import { getLoadout, setLoadout } from './loadout'   // BETA M422 fix: hotbar keys migrate into the Keys slot
import { keysOffHotbar, HOTBAR, BAG, SLOTS, itemDef, loadInv, saveInv, hasSavedInv, startingWaymarks, move, split, quickMove, makeBait, BAIT_FROM, baitYield, readBaitPage, hasGift, BAIT_PAGE, GIFT_BAIT_READ, type Inv } from './inventory'
import { KAEL_INVITE, KAEL_PAGE } from './opening-chain'
import { KAEL_INVITE_TEXT } from './kael-invite-lines'
import { KAEL_PAGE_TEXT } from './kael-page-lines'
import { chainRead, chainReadPage } from './opening-chain-store'
import { gardenKey } from '@/lib/keeper-local'
import { play as sfx } from './sfx'   // M339: the bag's own sounds
import { ui2Icon, GOLD, GOLD_INK_GLOW } from './ui2'   // M362 s3: the pack kit (?ui2=1)

// ── the store ────────────────────────────────────────────────────────────────────────────────────────────────
let inv: Inv | null = null
const subs = new Set<() => void>()
const get = (): Inv => {
  if (!inv) {
    if (typeof window === 'undefined') inv = loadInvServer()
    else if (hasSavedInv()) inv = loadInv()   // ★ M71 s2: a saved bag keeps every waymark it holds
    else {
      // a bag made now: 3 free (M71 s2), or the old 12 for a keeper who already has a garden save; saved at once so the count
      // is fixed here and never re-decided on a later load
      let legacy = false
      try { legacy = localStorage.getItem(gardenKey('ather.garden.v1')) !== null } catch { /* private window */ }
      inv = loadInv(startingWaymarks(loadWaymarks().length, legacy)); saveInv(inv)
    }
    // BETA M422 fix (Alex 12-06 "lets not clutter the hotbar"): keys an older bag kept on the hotbar move to the bag, once, and
    // go into the Character tab's Keys slot when none are worn (never lost: a full bag leaves them where they are)
    if (typeof window !== 'undefined') {
      const k = keysOffHotbar(inv)
      if (k.moved.length) { inv = k.inv; saveInv(inv); const l = getLoadout(); if (!l.keys) setLoadout({ ...l, keys: k.moved[0] }) }
    }
  }
  return inv
}
// ★ ONE object, not a builder: useSyncExternalStore requires getServerSnapshot to return the SAME value every call,
// or React logs "should be cached to avoid an infinite loop" (caught by Jin 1 on prod, 11-15).
const SERVER_INV: Inv = { v: 1, slots: Array(SLOTS).fill(null) }
const loadInvServer = (): Inv => SERVER_INV
export function setInv(next: Inv) { inv = next; saveInv(next); subs.forEach(f => f()) }
export const getInv = get
/** Stable across renders, so React does not resubscribe every frame. */
const subscribeInv = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function useInv(): Inv {
  return useSyncExternalStore(subscribeInv, get, loadInvServer)
}

/** The template's hotbar row from the bag's first eight slots. `count` overrides per item (the gun's clip). */
export function hotbarEntries(i: Inv, count: Record<string, number> = {}): (HotbarEntry | null)[] {
  return i.slots.slice(0, HOTBAR).map(s => s ? { itemId: s.id, count: count[s.id] ?? s.n, icon: itemDef(s.id).icon, name: itemDef(s.id).name } : null)
}
/** What the keeper holds: the item in the selected hotbar slot, or null. */
export const heldItem = (i: Inv, sel: number) => i.slots[sel]?.id ?? null

// ── the menu ─────────────────────────────────────────────────────────────────────────────────────────────────
function Slot({ i, at, sel, picked, onPick, onQuick, onSplit, onDrop, kit }: {
  i: Inv; at: number; sel?: boolean; picked: boolean; kit?: boolean
  onPick: (at: number) => void; onQuick: (at: number) => void; onSplit: (at: number) => void; onDrop: (from: number, to: number) => void
}) {
  const s = i.slots[at], d = s ? itemDef(s.id) : null
  const icon = s && d ? ui2Icon(s.id, d.icon, !!kit) : ''
  if (kit) return (
    // M362 s3: the kit tile (ui2.css: empty / :hover / selected = the gold-lit rim), the same handlers as below
    <button type="button" data-slot={at} data-sfx-own data-ui2-state={picked || sel ? 'selected' : 'empty'} title={d ? `${d.name}${s!.n > 1 ? ` × ${s!.n}` : ''}` : 'empty'}
      draggable={!!s} onDragStart={e => e.dataTransfer.setData('text/slot', String(at))}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = Number(e.dataTransfer.getData('text/slot')); if (Number.isFinite(f)) onDrop(f, at) }}
      onClick={e => (e.shiftKey ? onQuick(at) : onPick(at))}
      onContextMenu={e => { e.preventDefault(); onSplit(at) }}
      className="ui2-slot relative grid place-items-center transition-transform active:scale-95"
      style={{ width: 54, height: 54, transform: picked ? 'translateY(-4px)' : undefined }}>
      {icon ? <img src={icon} alt="" width={38} height={38} draggable={false} /> : s ? <span className="text-[11px] font-bold" style={{ color: H.inkSoft }}>{d!.name.slice(0, 3)}</span> : null}
      {s && s.n > 1 && <span className="absolute bottom-0.5 right-1.5 text-[12px] font-extrabold tabular-nums" style={{ color: '#fff3d6', textShadow: '0 0 2px #2a1708, 0 1px 1px #2a1708' }}>{s.n}</span>}
      {at < HOTBAR && <span className="absolute top-0.5 left-1.5 text-[10px] font-bold" style={{ color: H.inkSoft }}>{at + 1}</span>}
    </button>
  )
  return (
    <button type="button" data-slot={at} data-sfx-own title={d ? `${d.name}${s!.n > 1 ? ` × ${s!.n}` : ''}` : 'empty'}
      draggable={!!s} onDragStart={e => e.dataTransfer.setData('text/slot', String(at))}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = Number(e.dataTransfer.getData('text/slot')); if (Number.isFinite(f)) onDrop(f, at) }}
      onClick={e => (e.shiftKey ? onQuick(at) : onPick(at))}
      onContextMenu={e => { e.preventDefault(); onSplit(at) }}
      className="relative rounded-[11px] transition-transform active:scale-95"
      style={{ transform: picked ? 'translateY(-4px)' : undefined, boxShadow: picked ? `0 0 0 2.5px ${H.ember}, 0 6px 10px rgba(58,39,22,.35)` : sel ? `0 0 0 2px ${H.ember}` : undefined, borderRadius: 11 }}>
      <Well size={54}>{s && d?.icon ? <img src={d.icon} alt="" width={36} height={36} draggable={false} /> : s ? <span className="text-[11px] font-bold" style={{ color: H.inkSoft }}>{d!.name.slice(0, 3)}</span> : null}</Well>
      {s && s.n > 1 && <span className="absolute bottom-0.5 right-1.5 text-[12px] font-extrabold tabular-nums" style={{ color: H.ink, textShadow: '0 1px 0 rgba(255,250,235,.8)' }}>{s.n}</span>}
      {at < HOTBAR && <span className="absolute top-0.5 left-1.5 text-[10px] font-bold" style={{ color: H.inkFaint }}>{at + 1}</span>}
    </button>
  )
}

/** The section label; gold ink with a faint warm halo under the ?ui2=1 kit (M362 s3). */
const Label = ({ kit, children }: { kit?: boolean; children: React.ReactNode }) => kit
  ? <div data-ui2-label className="mb-2 text-[13px] font-bold" style={{ color: GOLD.ink, textShadow: GOLD_INK_GLOW }}>{children}</div>
  : <HearthLabel>{children}</HearthLabel>

/** The bag's footer hint, shared by the standalone menu and the pack's Bag tab. */
export const bagHint = (isTouch?: boolean) => isTouch ? 'Tap to pick up, tap again to place.' : 'Click to pick up, click to place · Shift-click: hotbar ↔ bag · Right-click: split'

export function BagMenu({ sel, onClose, isTouch }: { sel: number; onClose: () => void; isTouch?: boolean }) {
  return (
    <HearthFrame title="Bag" maxWidth={560} onClose={onClose} fixed dataPanel="bag"
      footer={<span className="text-[12px]">{bagHint(isTouch)} · I or Esc closes</span>}>
      <BagBody sel={sel} />
    </HearthFrame>
  )
}

/** The bag's contents without a frame: the pack (shared/pack.tsx) shows it as its Bag tab. */
export function BagBody({ sel, kit }: { sel: number; kit?: boolean }) {
  const i = useInv()
  const [picked, setPicked] = useState<number | null>(null)
  const [look, setLook] = useState<number | null>(null)
  const [note, setNote] = useState(false)   // BETA M73: Kael's invite unfolded under the card
  // M339: lifting a stack = bag-item-pick, setting one down (click, shift-click across, split, drag) = bag-item-drop
  const pick = (at: number) => {
    if (picked === null) { if (i.slots[at]) { setPicked(at); setLook(at); sfx('bag-item-pick') } else setLook(null); return }
    setInv(move(i, picked, at)); setPicked(null); setLook(at); sfx('bag-item-drop')
  }
  const common = { i, kit, onPick: pick, onQuick: (at: number) => { setInv(quickMove(i, at)); setPicked(null); sfx('bag-item-drop') }, onSplit: (at: number) => { setInv(split(i, at)); setPicked(null); sfx('bag-item-drop') }, onDrop: (f: number, t: number) => { setInv(move(i, f, t)); setPicked(null); sfx('bag-item-drop') } }
  const shown = look !== null ? i.slots[look] : i.slots[sel]
  const d = shown ? itemDef(shown.id) : null
  const noteOpen = note && shown?.id === KAEL_INVITE
  const pageOpen = note && shown?.id === KAEL_PAGE   // M73 s3: Kael's journal page, the same unfold
  return (
    <>
      <div className="px-4 pt-7 pb-3">
        <Label kit={kit}>Hotbar · 1–8</Label>
        <div className="grid grid-cols-8 gap-1.5 mt-1.5 justify-items-center">
          {[...Array(HOTBAR).keys()].map(at => <Slot key={at} at={at} sel={at === sel} picked={picked === at} {...common} />)}
        </div>
        <div className="mt-4"><Label kit={kit}>Bag</Label></div>
        <div className="grid grid-cols-8 gap-1.5 mt-1.5 justify-items-center">
          {[...Array(BAG).keys()].map(k => <Slot key={k} at={k + HOTBAR} picked={picked === k + HOTBAR} {...common} />)}
        </div>
        <div className="mt-4 rounded-[12px] px-3 py-2.5 flex items-center gap-3 min-h-[64px]" style={{ background: 'rgba(255,250,235,.45)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}>
          {shown && d ? (
            <>
              <Well size={44}>{ui2Icon(shown.id, d.icon, !!kit) ? <img src={ui2Icon(shown.id, d.icon, !!kit)} alt="" width={30} height={30} /> : null}</Well>
              <div className="min-w-0">
                <div className="text-[16px] font-semibold" style={{ ...hearthDisplay, color: H.ink }}>{d.name}{shown.n > 1 ? <span style={{ color: H.inkSoft }}> × {shown.n}</span> : null}</div>
                <div className="text-[12.5px] leading-snug" style={{ color: H.inkSoft }}>{d.blurb}</div>
              </div>
              {BAIT_FROM[shown.id] ? (
                // BETA M6e: bait is MADE (inventory.ts › makeBait). One per tap; the card stays on the slot.
                <button type="button" data-act="make-bait" className="ml-auto shrink-0 rounded-[10px] px-3 py-2 text-[13px] font-semibold"
                  style={{ ...hearthDisplay, color: H.ink, background: 'rgba(255,250,235,.85)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}
                  onClick={() => { const r = makeBait(i, shown.id); if (r) setInv(r.inv) }}>
                  Make bait +{baitYield(i, shown.id)}
                </button>
              ) : shown.id === BAIT_PAGE ? (
                // Yarrow's page (inventory.ts › readBaitPage): read once, every bait cut after makes one more
                <button type="button" data-act="read-page" disabled={hasGift(i, GIFT_BAIT_READ)} className="ml-auto shrink-0 rounded-[10px] px-3 py-2 text-[13px] font-semibold disabled:opacity-50"
                  style={{ ...hearthDisplay, color: H.ink, background: 'rgba(255,250,235,.85)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}
                  onClick={() => { const r = readBaitPage(i); if (r) setInv(r) }}>
                  {hasGift(i, GIFT_BAIT_READ) ? 'Learned' : 'Read'}
                </button>
              ) : shown.id === KAEL_INVITE ? (
                // BETA M73 (opening-chain.ts): reading Kael's invite starts The Dig
                <button type="button" data-act="read-invite" className="ml-auto shrink-0 rounded-[10px] px-3 py-2 text-[13px] font-semibold"
                  style={{ ...hearthDisplay, color: H.ink, background: 'rgba(255,250,235,.85)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}
                  onClick={() => { if (noteOpen) { setNote(false); return } setNote(true); chainRead() }}>
                  {noteOpen ? 'Fold' : 'Read'}
                </button>
              ) : shown.id === KAEL_PAGE ? (
                // BETA M73 s3 (opening-chain.ts): reading Kael's journal page sends the keeper to Veyra
                <button type="button" data-act="read-kael-page" className="ml-auto shrink-0 rounded-[10px] px-3 py-2 text-[13px] font-semibold"
                  style={{ ...hearthDisplay, color: H.ink, background: 'rgba(255,250,235,.85)', boxShadow: `inset 0 0 0 1px ${H.rule}` }}
                  onClick={() => { if (pageOpen) { setNote(false); return } setNote(true); chainReadPage() }}>
                  {pageOpen ? 'Fold' : 'Read'}
                </button>
              ) : null}
            </>
          ) : <div className="text-[12.5px]" style={{ color: H.inkFaint }}>Nothing picked. Choose a slot to see what is in it.</div>}
        </div>
        {noteOpen && (
          // Kael's hand: one block, no choices (kael-invite-script.md › For Jin)
          <div data-invite-note className="mt-3 rounded-[6px] px-4 py-3" style={{ ...hearthDisplay, color: H.ink, fontStyle: 'italic', fontSize: 15, lineHeight: 1.45, background: '#fbf3df', boxShadow: '0 2px 6px rgba(74,45,24,.25), inset 0 0 0 1px rgba(74,45,24,.15)', transform: 'rotate(-0.6deg)' }}>
            {KAEL_INVITE_TEXT.map((l, k) => <p key={k} data-invite-line style={{ margin: k ? '8px 0 0' : 0 }}>{l}</p>)}
          </div>
        )}
        {pageOpen && (
          // Kael's hand: one block, no choices, not addressed to the keeper (kael-journal-page-script.md › For Jin)
          <div data-kael-page className="mt-3 rounded-[6px] px-4 py-3" style={{ ...hearthDisplay, color: H.ink, fontStyle: 'italic', fontSize: 15, lineHeight: 1.45, background: '#fbf3df', boxShadow: '0 2px 6px rgba(74,45,24,.25), inset 0 0 0 1px rgba(74,45,24,.15)', transform: 'rotate(0.5deg)' }}>
            {KAEL_PAGE_TEXT.map((l, k) => <p key={k} data-kael-page-line style={{ margin: k ? '8px 0 0' : 0 }}>{l}</p>)}
          </div>
        )}
      </div>
    </>
  )
}
