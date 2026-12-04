'use client'
// BETA M413 s1: mounts the 3D table (table-3d.tsx) only with ?table3d=1 at a desktop width. On a phone (or without the flag) this
// renders nothing and the three.js chunk is never fetched: the phone table stays as it is.
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { table3dMounts, TABLE3D_MIN_WIDTH } from './lib/table3d'

const Table3d = dynamic(() => import('./table-3d'), { ssr: false })

export function Table3dGate() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${TABLE3D_MIN_WIDTH}px)`)
    const upd = () => setOn(table3dMounts(window.location.search, window.innerWidth))
    upd(); mq.addEventListener('change', upd)
    return () => mq.removeEventListener('change', upd)
  }, [])
  return on ? <Table3d /> : null
}
