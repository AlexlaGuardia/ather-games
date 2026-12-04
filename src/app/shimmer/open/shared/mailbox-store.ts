'use client'
// ── BETA M405 s1: THE MAILBOX, live half. The current keeper's box (shared/mailbox.ts is the pure store), a React hook, and
// the API the act slices and systems call:
//   deliverMail({ key, title, body?, attach?, lark? })   into the CURRENT keeper's box (idempotent per key)
//   deliverMail(d, owner)                                  into a given keeper's box on this browser (save-slot owner id)
//   takeMailNow(mid) / takeAllNow()                        what the panel calls: attachments into the bag (shared/bag.tsx)
// Checks READ window.__mail (the box + what has been kept); they never write through it.
import { useSyncExternalStore } from 'react'
import { saveOwner } from '@/lib/save-slot'
import { keeperKey } from '@/lib/keeper-local'
import { getInv, setInv } from './bag'
import { itemDef, type Inv } from './inventory'
import { getLoadout, setLoadout, receiveGun } from './loadout'
import { MAIL_KEY, emptyMail, loadMail, saveMail, deliver, deliverTo, takeMail, takeAll, type Delivery, type MailBox, type MailAttach } from './mailbox'

const EMPTY = emptyMail()
let cur: MailBox | null = null, curKey = ''
const subs = new Set<() => void>()
const ls = () => (typeof window === 'undefined' ? null : window.localStorage)

function get(): MailBox {
  const s = ls(); if (!s) return EMPTY
  const k = keeperKey(MAIL_KEY)
  if (!cur || k !== curKey) { cur = loadMail(saveOwner(), s); curKey = k; installProbe() }
  return cur
}
function put(m: MailBox) { const s = ls(); if (!s) return; cur = m; curKey = keeperKey(MAIL_KEY); saveMail(saveOwner(), m, s); subs.forEach(f => f()) }

export function getMail(): MailBox { return get() }
export function useMail(): MailBox {
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, get, () => EMPTY)
}

/** deliver into a keeper's box (default: the one playing now). Idempotent per d.key. */
export function deliverMail(d: Delivery, owner: string | null = saveOwner()): MailBox {
  const s = ls(); if (!s) return EMPTY
  if (owner === saveOwner()) { const before = get(), m = deliver(before, d, Date.now()); if (m !== before) put(m); return m }
  return deliverTo(owner, d, s, Date.now())
}

/** M402 s2: a gun taken from the box is OWNED (the loadout), never left as a bag stack (guns are equipment, Alex 11-18) */
function armGuns(inv: Inv, took: readonly MailAttach[]): Inv {
  const guns = took.filter(a => itemDef(a.id).kind === 'gun').map(a => a.id); if (!guns.length) return inv
  let l = getLoadout(); for (const g of guns) l = receiveGun(l, g); setLoadout(l)
  return { ...inv, slots: inv.slots.map(x => (x && guns.includes(x.id) ? null : x)) }
}
export function takeMailNow(mid: string): { took: MailAttach[]; full: boolean } | null {
  const r = takeMail(get(), getInv(), mid); if (!r) return null
  setInv(armGuns(r.inv, r.took)); put(r.mail); return { took: r.took, full: r.full }
}
export function takeAllNow(): { took: MailAttach[]; full: boolean } {
  const r = takeAll(get(), getInv()); setInv(armGuns(r.inv, r.took)); put(r.mail); return { took: r.took, full: r.full }
}

function installProbe() {
  if (typeof window === 'undefined') return
  const w = window as unknown as { __mail?: unknown }
  w.__mail = { box: () => get().box.map(m => ({ mid: m.mid, title: m.title, attach: m.attach })), kept: () => get().kept.map(m => m.mid) }
}
