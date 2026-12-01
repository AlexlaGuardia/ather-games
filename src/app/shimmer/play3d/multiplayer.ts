'use client'
// Presence netcode for play3d — see other players moving in the same world.
//
// Server: /root/shimmer-server (FastAPI + WS, PM2 `shimmer-server`, :8400), reached at
// wss://<host>/shimmer-ws/ws via a cloudflared ingress rule on ather.games. That rule lives in
// the tunnel's REMOTE config (Cloudflare API), not ~/.cloudflared/config.yml — the local file is
// fetched-over and ignored, so editing it does nothing.
//
// SCOPE: presence only. Position and facing, nothing else. The game stays fully
// client-authoritative — saves are localStorage — so nothing here can be trusted for combat,
// economy or building, and none of that is synced. Adding those means server-side state first.
//
// The 2D game (archived) uses the same server with `direction` 0-7 + a sprite key. play3d sends
// x/y/z + a continuous yaw, and prefixes its zone with `play3d:` so the two never share an
// instance — they don't share a coordinate space and would render as garbage in each other.
import { useEffect, useRef } from 'react'
import { keeperKey } from '@/lib/keeper-local'

export interface RemotePlayer {
  id: string
  name: string
  // where the server last said they are
  tx: number; ty: number; tz: number; tyaw: number
  // where we're drawing them — lerped toward the target so 12Hz doesn't look like 12Hz
  x: number; y: number; z: number; yaw: number
  moving: boolean
  lastSeen: number
  /** the sender's `sprite` (server PlayerState.sprite, sent whole on join): the open world puts a packed look here ('lk1:...', M29) */
  sprite?: string
  /** the sender's `direction` (BETA M248: the open world's state code, open/shared/mp-state.ts; 0 / missing = an old client) */
  dir?: number
}

const SEND_HZ = 12          // position updates/sec. 2D shipped 5Hz on a grid; a first-person
                            // player who slides and bhops needs more or remote motion strobes.
const SEND_MIN_DELTA = 0.02 // don't spend a packet on standing still...
const KEEPALIVE_MS = 4000   // ...but never fall SILENT: peers hide who they stop hearing from.
                            // Background tabs matter here — Chrome throttles timers to ~1/min
                            // after a while, so the renderer's stale window must sit well above
                            // that, not above this number (see STALE_MS in RemotePlayers).
const ZONE_PREFIX = 'play3d:'

/**
 * ★ PER-KEEPER, NOT PER-BROWSER (#692 follow-on). It said "stable per-browser identity" and was —
 * which meant two accounts on one machine were ONE peer, and worse, `MP_NAME` is a MIRROR of the
 * signed-in username (Shimmer3D writes it so the next boot can show a name before the session
 * resolves). Shared, account B's first frames announced account A's name to everyone in the zone.
 *
 * ⚠ SAFE TO SCOPE ONLY BECAUSE `Shimmer3D` IS THE SOLE CONSUMER and does not mount until play3d's
 * boot gate has resolved the session. A page that read this without that gate would mint an id
 * under the anonymous key and give one account two identities depending on where they walked in.
 * Check that before adding a second consumer.
 */
export const MP_ID = 'ather:mp:id'
export const MP_NAME = 'ather:mp:name'

/** This keeper's identity. Incognito gets its own — which is exactly how you test this. */
function identity(): { id: string; name: string } {
  let id = ''
  let name = ''
  try {
    id = localStorage.getItem(keeperKey(MP_ID)) || ''
    name = localStorage.getItem(keeperKey(MP_NAME)) || ''
    if (!id) {
      id = 'p_' + Math.random().toString(36).slice(2, 10)
      localStorage.setItem(keeperKey(MP_ID), id)
    }
    if (!name) {
      name = 'Traveler-' + id.slice(2, 6)
      localStorage.setItem(keeperKey(MP_NAME), name)
    }
  } catch {
    // private-mode storage refusal — still playable, just a new identity each load
    id = 'p_' + Math.random().toString(36).slice(2, 10)
    name = 'Traveler'
  }
  return { id, name }
}

// ── Party lives at SITE level now ─────────────────────────────────────────────
//
// The party code, its storage and the invite link moved to `@/lib/party` when the party
// stopped being a Shimmer concept and became the group you carry between games (the card
// table reads the same one). This module keeps only what is genuinely play3d's: the
// per-browser identity and the position netcode.
//
// Membership is still possession of the code — friends-grade trust, not proof, until the WS
// trust bridge lands.

export function storedName(): string {
  return identity().name
}

export function storeName(name: string): string {
  const clean = name.trim().slice(0, 24)
  if (!clean) return identity().name
  try { localStorage.setItem(keeperKey(MP_NAME), clean) } catch { /* session-only then */ }
  return clean
}

export function selfPlayerId(): string {
  return identity().id
}

/** BETA M349: the name to draw a KNOWN peer by. A player_joined / instance_state names them (a keeper who signed up or claimed
 *  a name reconnects under the SAME player_id with the new one); a move carries no name and keeps what we had. Pure. */
export function peerName(cur: string, sent: unknown): string {
  return typeof sent === 'string' && sent.trim() ? sent : cur
}

export function wsUrl(zoneId: string, party: string | null, playerName: string, sprite?: string): string | null {
  if (typeof window === 'undefined') return null
  const { protocol, host } = window.location
  const scheme = protocol === 'https:' ? 'wss:' : 'ws:'
  const { id, name } = identity()
  const q = new URLSearchParams({
    player_id: id, name: playerName || name,
    // a zone that already names its world ('voxel:wilds', 09-29) is sent as-is; play3d's bare ids get the prefix
    zone: zoneId.includes(':') ? zoneId : ZONE_PREFIX + zoneId,
    instance_type: 'zone',
  })
  if (sprite) q.set('sprite', sprite)   // M29: the server keeps it in PlayerState and sends it whole on join (docs/M29-look-sync.md)
  if (party) q.set('party', party)
  return `${scheme}//${host}/shimmer-ws/ws?${q}`
}

/**
 * Connects, streams this player's position, and keeps a live map of everyone else.
 *
 * Returns a REF, deliberately: remote positions change ~12x/sec and re-rendering the scene
 * graph at that rate would be worse than the feature. The renderer reads the ref each frame.
 */
export function useMultiplayer(opts: {
  enabled: boolean
  zoneId: string
  posRef: React.RefObject<{ x: number; y: number; z: number } | null>
  yawRef: React.RefObject<number>
  /** shared party code — a change reconnects into the party's instance */
  party?: string | null
  /** display name — a change reconnects so the roster shows the new name */
  playerName?: string
  /** a per-player look key sent on connect (the open world's packed look, M29); a change reconnects (looks change rarely) */
  sprite?: string
  /** BETA M248: a small state code sent as the move's `direction` (the server forwards it whole); null / absent = none sent */
  stateRef?: React.RefObject<number | null>
  /** BETA M262 s2: turns a peer's sent pose into this page's frame (a cluster room: every member sees the cluster turned round
   *  herself). Read at each message; null / absent = as sent. */
  mapIn?: React.RefObject<((p: { x: number; z: number; yaw: number }) => { x: number; z: number; yaw: number }) | null>
}) {
  const { enabled, zoneId, posRef, yawRef, party = null, playerName = '', sprite, stateRef, mapIn } = opts
  const peers = useRef<Map<string, RemotePlayer>>(new Map())
  /** M262 s2: the server's instance id for this socket (instance_state), '' until it says */
  const instance = useRef<string>('')
  const selfId = useRef<string>('')
  const status = useRef<'off' | 'connecting' | 'live' | 'error'>('off')
  // ── RELAY (ather.games BETA M28 shared fights, server afc1d34): an opaque party message to the rest of the instance (or
  // one player with `to`). Additive: a page that never calls relay() / onRelay() behaves exactly as before.
  const wsBox = useRef<WebSocket | null>(null)
  const relaySubs = useRef(new Set<(m: { from: string; kind: string; data: unknown }) => void>())
  const relay = useRef((kind: string, data: unknown, to?: string) => {
    const w = wsBox.current
    if (!w || w.readyState !== WebSocket.OPEN) return false
    w.send(JSON.stringify({ type: 'relay', kind, data, ...(to ? { to } : {}) })); return true
  }).current
  const onRelay = useRef((f: (m: { from: string; kind: string; data: unknown }) => void) => { relaySubs.current.add(f); return () => { relaySubs.current.delete(f) } }).current

  useEffect(() => {
    if (!enabled || !zoneId) return
    const url = wsUrl(zoneId, party, playerName, sprite)
    if (!url) return
    selfId.current = identity().id

    let ws: WebSocket | null = null
    let sendTimer: ReturnType<typeof setInterval> | null = null
    let retry: ReturnType<typeof setTimeout> | null = null
    let closed = false
    let attempt = 0
    const last = { x: NaN, y: NaN, z: NaN, yaw: NaN, st: null as number | null }

    const upsert = (p: Record<string, unknown>) => {
      const id = String(p.player_id ?? '')
      if (!id || id === selfId.current) return
      let x = Number(p.x ?? 0), z = Number(p.z ?? 0), yaw = Number(p.yaw ?? 0)
      const y = Number(p.y ?? 0)
      const mi = mapIn?.current
      if (mi) { const m = mi({ x, z, yaw }); x = m.x; z = m.z; yaw = m.yaw }
      const cur = peers.current.get(id)
      const dir = typeof p.direction === 'number' ? p.direction : undefined   // M248
      if (cur) {
        cur.dir = dir
        cur.tx = x; cur.ty = y; cur.tz = z; cur.tyaw = yaw
        cur.moving = Boolean(p.moving)
        cur.lastSeen = performance.now()
        if (typeof p.sprite === 'string') cur.sprite = p.sprite
        cur.name = peerName(cur.name, p.name)   // M349: a join / snapshot carries the name; a renamed keeper rejoins under the same id
      } else {
        // first sighting snaps rather than lerps in from wherever the last player stood
        peers.current.set(id, {
          id, name: String(p.name ?? 'Traveler'),
          tx: x, ty: y, tz: z, tyaw: yaw,
          x, y, z, yaw,
          moving: Boolean(p.moving), lastSeen: performance.now(), dir,
          ...(typeof p.sprite === 'string' ? { sprite: p.sprite } : {}),
        })
      }
    }

    const connect = () => {
      if (closed) return
      status.current = 'connecting'
      try { ws = new WebSocket(url) } catch { status.current = 'error'; return }
      wsBox.current = ws

      ws.onopen = () => {
        attempt = 0
        status.current = 'live'
        let lastSent = 0
        sendTimer = setInterval(() => {
          const p = posRef.current
          if (!p || !ws || ws.readyState !== WebSocket.OPEN) return
          const yaw = yawRef.current ?? 0
          const st = stateRef?.current ?? null
          const moved = st !== last.st || Math.abs(p.x - last.x) > SEND_MIN_DELTA
            || Math.abs(p.y - last.y) > SEND_MIN_DELTA
            || Math.abs(p.z - last.z) > SEND_MIN_DELTA
            || Math.abs(yaw - last.yaw) > 0.03
          // KEEPALIVE: a standing player must not fall silent. Peers hide anyone they haven't
          // heard from in STALE_MS (the only way to notice a killed tab), so before this, standing
          // still for 12s made you INVISIBLE to everyone — "made a party, can't see each other",
          // because making the party is exactly when both players are standing still.
          const now = performance.now()
          if (!moved && now - lastSent < KEEPALIVE_MS) return
          lastSent = now
          last.x = p.x; last.y = p.y; last.z = p.z; last.yaw = yaw; last.st = st
          ws.send(JSON.stringify({ type: 'move', x: p.x, y: p.y, z: p.z, yaw, moving: moved, ...(st !== null ? { direction: st } : {}) }))
        }, 1000 / SEND_HZ)
      }

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>
        try { msg = JSON.parse(ev.data as string) } catch { return }
        switch (msg.type) {
          case 'instance_state': {
            instance.current = typeof msg.instance_id === 'string' ? msg.instance_id : ''
            peers.current.clear()
            for (const p of (msg.players as Record<string, unknown>[]) ?? []) upsert(p)
            break
          }
          case 'player_joined':
          case 'player_moved':
            upsert((msg.player as Record<string, unknown>) ?? msg)
            break
          case 'player_left': {
            const id = String((msg.player_id as string) ?? '')
            if (id) peers.current.delete(id)
            break
          }
          case 'relayed': {
            const from = String((msg.player_id as string) ?? '')
            if (from && from !== selfId.current && typeof msg.kind === 'string') for (const f of relaySubs.current) f({ from, kind: msg.kind, data: msg.data })
            break
          }
        }
      }

      const reconnect = () => {
        if (sendTimer) { clearInterval(sendTimer); sendTimer = null }
        peers.current.clear()
        instance.current = ''
        if (closed) return
        status.current = 'error'
        // backoff — a dropped tunnel shouldn't turn into a reconnect storm
        const delay = Math.min(15000, 1000 * 2 ** attempt++)
        retry = setTimeout(connect, delay)
      }
      ws.onclose = reconnect
      ws.onerror = () => { try { ws?.close() } catch { /* already gone */ } }
    }

    connect()
    // ★ M27 slice 3 (11-19): leaving the page (a travel, a tab close) closes the socket CLEANLY, so the server tells the
    // instance at once (player_left) instead of peers holding a ghost until they stop hearing from us
    const leave = () => { closed = true; try { ws?.close(1000, 'leave') } catch { /* gone already */ } }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      closed = true
      if (sendTimer) clearInterval(sendTimer)
      if (retry) clearTimeout(retry)
      try { ws?.close() } catch { /* nothing to close */ }
      peers.current.clear()
      instance.current = ''
      status.current = 'off'
    }
  }, [enabled, zoneId, posRef, yawRef, party, playerName, sprite, stateRef])

  return { peers, status, selfId, relay, onRelay, instance }
}
