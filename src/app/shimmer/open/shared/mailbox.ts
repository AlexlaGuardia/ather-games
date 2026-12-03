// ── BETA M405 s1: THE MAILBOX (mechanics). Pure half: the per-keeper mail store, no React, no window.
// Canon (athernyx 45a85bc): the mailbox is a STANDING feature on the mortal side; mortal mail is Station post, couriered from
// Veyra's harbor office. Later act slices and systems call deliver (via shared/mailbox-store.ts › deliverMail) to put a letter
// and/or attached items (an item, a gun, a key) in a keeper's box; the keeper takes one or all at a mailbox prop and the
// attachments land in the bag (shared/inventory.ts › give). A letter's text, once taken, is kept in `kept` (the keeper's letters).
//   deliver   idempotent per `key`: a key ever delivered is never delivered again (an act beat that re-runs cannot double a rifle)
//   takeMail  one entry: every attachment into the bag; what does not fit stays in the box (never lost); gone = null (no double-take)
//   takeAll   every entry, in order, the same rule
// Saved per keeper under MAIL_KEY (lib/keeper-key-specs.ts), so the cloud save carries it like the bag.
import { give, type Inv } from './inventory'
import { keeperKeyFor } from '../../../../lib/keeper-local'

export const MAIL_KEY = 'open.mail.v1'

export interface MailAttach { id: string; n: number }
export interface Mail {
  /** unique within this box */ mid: string
  /** the delivery's dedupe key (e.g. 'act2:kael-note'); also the mid's stem */ key: string
  /** a placeholder until @lark writes it: shown as is */ title: string
  body: string
  attach: MailAttach[]
  at: number
  /** true = the title/body are placeholder text owed to @lark (the panel marks it) */ lark?: boolean
}
export interface MailBox { v: 1; box: Mail[]; kept: Mail[]; sent: string[] }

export const emptyMail = (): MailBox => ({ v: 1, box: [], kept: [], sent: [] })

const isAttach = (a: unknown): a is MailAttach => !!a && typeof (a as MailAttach).id === 'string' && Number.isInteger((a as MailAttach).n) && (a as MailAttach).n > 0
const isMail = (m: unknown): m is Mail => !!m && typeof (m as Mail).mid === 'string' && typeof (m as Mail).key === 'string' && typeof (m as Mail).title === 'string'
  && typeof (m as Mail).body === 'string' && Array.isArray((m as Mail).attach) && (m as Mail).attach.every(isAttach)

export function parseMail(raw: unknown): MailBox {
  const r = raw as Partial<MailBox> | null
  if (!r || r.v !== 1) return emptyMail()
  return { v: 1, box: Array.isArray(r.box) ? r.box.filter(isMail) : [], kept: Array.isArray(r.kept) ? r.kept.filter(isMail) : [],
    sent: Array.isArray(r.sent) ? r.sent.filter(s => typeof s === 'string') : [] }
}

export interface Delivery { key: string; title: string; body?: string; attach?: MailAttach[]; lark?: boolean }

/** put one delivery in the box; a key already delivered (even if since taken) changes nothing */
export function deliver(m: MailBox, d: Delivery, now: number): MailBox {
  if (!d.key || m.sent.includes(d.key)) return m
  const attach = (d.attach ?? []).filter(isAttach).map(a => ({ id: a.id, n: a.n }))
  const mail: Mail = { mid: d.key, key: d.key, title: d.title, body: d.body ?? '', attach, at: now, ...(d.lark ? { lark: true } : {}) }
  return { ...m, box: [...m.box, mail], sent: [...m.sent, d.key] }
}

/** the box, oldest first */
export const listMail = (m: MailBox): readonly Mail[] => m.box

/** take one entry: its attachments into the bag. null = not in the box (already taken). A full bag keeps what did not fit in the box. */
export function takeMail(m: MailBox, inv: Inv, mid: string): { mail: MailBox; inv: Inv; took: MailAttach[]; full: boolean } | null {
  const e = m.box.find(x => x.mid === mid); if (!e) return null
  let bag = inv; const took: MailAttach[] = [], left: MailAttach[] = []
  for (const a of e.attach) {
    const g = give(bag, a.id, a.n); bag = g.inv
    if (a.n - g.left > 0) took.push({ id: a.id, n: a.n - g.left })
    if (g.left > 0) left.push({ id: a.id, n: g.left })
  }
  const box = left.length ? m.box.map(x => (x.mid === mid ? { ...x, attach: left } : x)) : m.box.filter(x => x.mid !== mid)
  const kept = left.length ? m.kept : [...m.kept, { ...e, attach: [] }]
  return { mail: { ...m, box, kept }, inv: bag, took, full: left.length > 0 }
}

/** take every entry in the box, oldest first */
export function takeAll(m: MailBox, inv: Inv): { mail: MailBox; inv: Inv; took: MailAttach[]; full: boolean } {
  let cur = { mail: m, inv }, full = false; const took: MailAttach[] = []
  for (const e of m.box) { const r = takeMail(cur.mail, cur.inv, e.mid); if (!r) continue; cur = { mail: r.mail, inv: r.inv }; took.push(...r.took); full ||= r.full }
  return { ...cur, took, full }
}

// ── storage: per keeper (owner = lib/save-slot.ts › saveOwner(); null = the anonymous keeper) ──
type Store = Pick<Storage, 'getItem' | 'setItem'>
export function loadMail(owner: string | null, s: Store): MailBox {
  try { return parseMail(JSON.parse(s.getItem(keeperKeyFor(MAIL_KEY, owner)) ?? 'null')) } catch { return emptyMail() }
}
export function saveMail(owner: string | null, m: MailBox, s: Store) {
  try { s.setItem(keeperKeyFor(MAIL_KEY, owner), JSON.stringify(m)) } catch { /* private window */ }
}
/** deliver straight into a given keeper's saved box (the API later act slices call through mailbox-store.ts › deliverMail) */
export function deliverTo(owner: string | null, d: Delivery, s: Store, now: number): MailBox {
  const m = deliver(loadMail(owner, s), d, now); saveMail(owner, m, s); return m
}

// ── M405 s1 debug (owner only, ?maildebug=1): two placeholder deliveries to prove the mechanics. NOT the act-2 contents. ──
export const MAIL_DEBUG: readonly Delivery[] = [
  { key: 'debug:letter', title: '[placeholder letter: @lark]', body: '[placeholder body: @lark writes the real letter]', attach: [{ id: 'bait', n: 3 }], lark: true },
  { key: 'debug:parcel', title: '[placeholder parcel: @lark]', body: '', attach: [{ id: 'sigil_blank', n: 1 }], lark: true },
]
