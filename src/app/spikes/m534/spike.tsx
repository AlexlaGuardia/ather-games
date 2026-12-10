'use client'
// BETA M534 (b): mounts the render spike (run.ts, loaded on the client only). Owner-only via page.tsx.
import { useEffect, useRef, useState } from 'react'

export default function Spike() {
  const host = useRef<HTMLDivElement>(null)
  const [msg, setMsg] = useState('loading')
  useEffect(() => {
    let live = true
    import('./run').then(m => m.runSpike(host.current!, s => { if (live) setMsg(s) })).catch(e => { setMsg('error: ' + String(e)); (window as unknown as { __m534: unknown }).__m534 = { done: true, error: String(e).slice(0, 400) } })
    return () => { live = false }
  }, [])
  return <div style={{ position: 'fixed', inset: 0, background: '#25262b' }}>
    <div ref={host} />
    <div id="m534-status" style={{ position: 'fixed', left: 8, top: 8, color: '#ddd', font: '12px monospace' }}>M534 spike: {msg}</div>
  </div>
}
