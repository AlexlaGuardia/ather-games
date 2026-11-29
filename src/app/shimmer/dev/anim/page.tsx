'use client'
// BETA M296 s1: THE ANIMATION EDITOR, full screen (the dev hub's column is too narrow for two panels + a timeline on a phone).
// The hub's Spirits > Animate tab and ?mode=anim land here. Owner only (proxy gates /shimmer/dev; the save route checks the cookie).
import dynamic from 'next/dynamic'
const AnimEditor = dynamic(() => import('../editors/anim/AnimEditor'), { ssr: false })

export default function AnimPage() {
  return (
    <div style={{ minHeight: '100dvh', background: '#14131a', padding: '10px 12px', boxSizing: 'border-box' }}>
      <h1 className="gx-title" style={{ margin: '0 0 6px', fontSize: 14, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8e3d8' }}>The Animation Editor</h1>
      <AnimEditor />
    </div>
  )
}
