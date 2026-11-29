'use client'
// BETA M292 s1: THE MOVE WORKBENCH, full screen (collection | twin play panel + timeline | generated sliders). Owner only (proxy
// gates /shimmer/dev; the save route checks the cookie). The editor: ../editors/moves-bench/MoveBench.tsx.
import dynamic from 'next/dynamic'
const MoveBench = dynamic(() => import('../editors/moves-bench/MoveBench'), { ssr: false })

export default function MovesPage() {
  return (
    <div style={{ minHeight: '100dvh', background: '#14131a', padding: '10px 12px', boxSizing: 'border-box' }}>
      <h1 className="gx-title" style={{ margin: '0 0 6px', fontSize: 14, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8e3d8' }}>The Move Workbench</h1>
      <MoveBench />
    </div>
  )
}
