'use client'
// BETA M255: the /api/owner flag for the drawers of a keeper's spirit (wilds-spirits.tsx, spirit-talk.tsx). Same gate as the
// planter's (workshop.tsx useOwner) with one difference: only an ANSWER is kept for the page's life. A failed fetch (a deploy
// restarting the server, a dropped phone connection) reads false now and is asked again on the next mount, instead of being
// cached as "not the owner" until a reload.
import { useEffect, useState } from 'react'

let ownerP: Promise<boolean> | null = null
function ownerAnswer(): Promise<boolean> {
  ownerP ??= fetch('/api/owner', { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<{ owner?: boolean }> })
    .then(d => !!d.owner)
    .catch(() => { ownerP = null; return false })
  return ownerP
}

export function useOwnerFlag(): boolean {
  const [o, setO] = useState(false)
  useEffect(() => { let alive = true; void ownerAnswer().then(v => { if (alive) setO(v) }); return () => { alive = false } }, [])
  return o
}
