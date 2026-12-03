'use client'
// ── BETA M405 s1: THE MAILBOX AT KAEL'S YARD (a reusable world prop + its panel). Canon (athernyx 45a85bc): a STANDING feature on
// the mortal side; mortal mail = Station post, couriered from Veyra's harbor office. One box today, just inside Kael's gate on the
// right (the look board stands on the left). Walk up, E opens the panel (the page's deed MAIL_DEED), walking off closes it. A flag
// stands up while mail waits. The store is shared/mailbox.ts (+ mailbox-store.ts, the deliverMail API act slices call).
// Owner-only debug (?maildebug=1): delivers the two placeholder MAIL_DEBUG entries, so a check can prove take / take all.
// Panel words are plain UI labels; letter titles/bodies are placeholders marked for @lark.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import type { Region } from '../region'
import { shipyardSites, KAEL_SHIPYARD } from '../business/shipyards'
import { plotToWorld, plotRotY, PLOT, PLOT_GATE_W } from '../business/shipyard-plots'
import { HearthFrame, HearthButton, H, hearthDisplay } from '../../ui/hearth'
import { hudSay } from '../shared/game-hud'
import { itemDef } from '../shared/inventory'
import { MAIL_DEBUG } from '../shared/mailbox'
import { useMail, deliverMail, takeMailNow, takeAllNow } from '../shared/mailbox-store'

export const MAIL_DEED = 'mail:kael'
/** the reach: stand this close to the box (metres, flat) */
export const MAIL_REACH = 2.4
/** the open panel closes past this */
const WALK_OFF = 6
export const MAIL_PROMPT = 'E · Mailbox'

/** where the box stands: just inside Kael's gate, on its right */
export function mailboxSpot(R: Region): { x: number; z: number; y: number; ry: number; stand: { x: number; z: number; yaw: number } } | null {
  const s = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD); if (!s) return null
  const f = s.plot.frame, lx = PLOT_GATE_W / 2 + 2, lz = -PLOT / 2 + 1.5, p = plotToWorld(f, lx, lz), q = plotToWorld(f, lx, lz + 1.8)
  // stand: in front of it on the yard side (the probe's walk-up point), facing it (yaw 0 looks -z)
  return { x: p.x, z: p.z, y: s.plot.floor, ry: plotRotY(f), stand: { x: q.x, z: q.z, yaw: Math.atan2(-(p.x - q.x), -(p.z - q.z)) } }
}

export function Mailbox({ R, focus, enabled, open, isOwner, onOpen, onReach, onWalkOff }: {
  R: Region; focus: React.RefObject<THREE.Vector3>; enabled: boolean; open: string | null; isOwner: boolean
  onOpen: (deed: string) => void; onReach: (on: boolean) => void; onWalkOff: () => void
}) {
  const at = useMemo(() => mailboxSpot(R), [R])
  const mail = useMail(), waiting = mail.box.length > 0
  const reach = useRef(false), opened = useRef(false)
  const enabledRef = useRef(enabled); enabledRef.current = enabled
  const openRef = useRef(open); openRef.current = open
  // owner debug: two placeholder deliveries (idempotent per key)
  useEffect(() => {
    if (isOwner && new URLSearchParams(window.location.search).get('maildebug') === '1') for (const d of MAIL_DEBUG) deliverMail(d)
  }, [isOwner])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code !== 'KeyE' || e.repeat || !enabledRef.current || !reach.current) return; opened.current = true; onOpen(MAIL_DEED) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onOpen])
  useEffect(() => {   // probe for scripted checks (scripts/m405-mailbox-check.mts): where it stands, in reach
    const w = window as unknown as { __mailbox?: unknown }
    w.__mailbox = { at: () => at, reach: () => reach.current }
    return () => { delete w.__mailbox }
  }, [at])
  useFrame(() => {
    const c = focus.current; if (!at || !c) return
    const d = Math.hypot(c.x - at.x, c.z - at.z)
    if (opened.current && d > WALK_OFF) { opened.current = false; if (openRef.current === MAIL_DEED) onWalkOff() }
    const hit = enabledRef.current && d < MAIL_REACH && Math.abs(c.y - at.y) < 1.2   // on the yard floor: outside, below the retaining wall, is not in reach
    if (hit !== reach.current) { reach.current = hit; onReach(hit); if (hit) hudSay(MAIL_PROMPT, 'item') }
  })
  if (!at) return null
  return (
    <group position={[at.x, at.y, at.z]} rotation={[0, at.ry, 0]}>
      <mesh position={[0, 0.55, 0]}><boxGeometry args={[0.12, 1.1, 0.12]} /><meshLambertMaterial color="#5b4630" /></mesh>
      <mesh position={[0, 1.22, 0]}><boxGeometry args={[0.36, 0.3, 0.52]} /><meshLambertMaterial color="#3f5a6b" /></mesh>
      <mesh position={[0, 1.37, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.18, 0.18, 0.52, 12, 1, false, Math.PI / 2, Math.PI]} /><meshLambertMaterial color="#3f5a6b" /></mesh>
      {/* the flag: up while mail waits, down when the box is empty */}
      <group position={[0.2, 1.25, 0.1]} rotation={[waiting ? 0 : Math.PI / 2, 0, 0]}>
        <mesh position={[0, 0.18, 0]}><boxGeometry args={[0.03, 0.36, 0.03]} /><meshLambertMaterial color="#8a2f22" /></mesh>
        <mesh position={[0, 0.3, -0.07]}><boxGeometry args={[0.03, 0.12, 0.14]} /><meshLambertMaterial color="#c8402a" /></mesh>
      </group>
    </group>
  )
}

/** the panel: what waits in the box; take one, take all; attachments go to the bag */
export function MailboxPanel({ onClose }: { onClose: () => void }) {
  const mail = useMail()
  const said = (r: { took: { id: string; n: number }[]; full: boolean } | null) => {
    if (!r) return
    if (r.took.length) hudSay(`Took ${r.took.map(a => `${itemDef(a.id).name} × ${a.n}`).join(', ')}`, 'item')
    if (r.full) hudSay('Bag full. The rest stays in the mailbox.', 'info')
  }
  return (
    <HearthFrame title="Mailbox" maxWidth={420} onClose={onClose} fixed dataPanel="mailbox"
      footer={mail.box.length > 1 ? <span data-mail-take-all><HearthButton primary onClick={() => said(takeAllNow())}>Take all</HearthButton></span> : undefined}>
      {mail.box.length === 0
        ? <p data-mail-empty className="text-[13px]" style={{ color: H.inkSoft }}>Nothing in the mailbox.</p>
        : <div className="grid gap-2" data-mail-list>
          {mail.box.map(m => (
            <div key={m.mid} data-mail={m.mid} className="flex items-start gap-3 rounded-[10px] px-3 py-2" style={{ background: 'rgba(255,250,235,.3)', boxShadow: `inset 0 0 0 1px ${H.rule}`, color: H.ink }}>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold" style={hearthDisplay}>{m.title}{m.lark ? <span data-mail-lark className="ml-1 text-[11px]" style={{ color: H.rust }}>(placeholder)</span> : null}</div>
                {m.body ? <p className="text-[12.5px]" style={{ color: H.inkSoft }}>{m.body}</p> : null}
                {m.attach.length ? <div className="mt-1 text-[12px]" data-mail-attach style={{ color: H.ink }}>{m.attach.map(a => `${itemDef(a.id).name} × ${a.n}`).join(' · ')}</div> : null}
              </div>
              <span data-mail-take={m.mid}><HearthButton small onClick={() => said(takeMailNow(m.mid))}>Take</HearthButton></span>
            </div>
          ))}
        </div>}
    </HearthFrame>
  )
}
