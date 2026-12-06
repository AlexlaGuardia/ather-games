'use client'
// MAGI SLEEVES on the client (BETA M491 s1). The equipped back lives on the SERVER (magi_profile, /api/magi/store); this is
// a tiny in-memory store every CardBack2 reads, so the whole table redraws when the store panel equips one.
// Loaded once per page from /api/magi/store (signed out = classic). No localStorage key.
import { useEffect, useSyncExternalStore } from 'react'
import { DEFAULT_SLEEVE, isSleeve } from './store'

let current = DEFAULT_SLEEVE
let loaded = false
const subs = new Set<() => void>()
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export function setEquippedSleeve(id: string) {
  const next = isSleeve(id) ? id : DEFAULT_SLEEVE
  loaded = true
  if (next === current) return
  current = next
  if (typeof window !== 'undefined') (window as unknown as { __magiSleeve?: string }).__magiSleeve = current
  subs.forEach(f => f())
}

function loadOnce() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  fetch('/api/magi/store', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
    .then(j => { if (j && typeof j.equipped === 'string') setEquippedSleeve(j.equipped) }).catch(() => {})
}

/** the equipped sleeve id (classic during SSR, so hydration matches) */
export function useSleeve(): string {
  useEffect(loadOnce, [])
  return useSyncExternalStore(subscribe, () => current, () => DEFAULT_SLEEVE)
}
