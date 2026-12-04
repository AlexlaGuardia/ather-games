'use client'
// BETA M424: while a tab plays the owner's spine sandbox (lib/spine-sandbox.ts), a small bar on every page says so and holds
// the timeline's buttons: restart this act, next act, exit to my keeper. It also finishes a jump (landSandbox: acts walked on
// the continent go there once ?spinejump has reloaded the Ather page). Renders nothing outside the sandbox.
import { useEffect, useState } from 'react'
import { enterSandbox, exitSandbox, landSandbox, readSandbox, spineSandboxOn, type SandboxRec } from '@/lib/spine-sandbox'
import { spineActRow } from '@/lib/spine-acts'
import { saveOwner } from '@/lib/save-slot'

export default function SpineSandboxBar() {
  const [rec, setRec] = useState<SandboxRec | null>(null)
  useEffect(() => { if (!spineSandboxOn()) return; landSandbox(); setRec(readSandbox()) }, [])
  if (!rec) return null
  const row = spineActRow(rec.act)
  const btn = 'rounded-md px-2 py-0.5 text-[12px] font-bold'
  const bs = { background: 'rgba(255,250,238,.85)', color: '#3a2716' }
  // top 72px: under the game HUD's compass strip. stopPropagation on key/mouse: the bar must not feed the game's pointer lock or hotkeys
  return (
    <div data-spine-sandbox={rec.act} onMouseDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}
      className="fixed left-1/2 top-[72px] z-[60] -translate-x-1/2 flex items-center gap-2 rounded-lg px-3 py-1 text-[12px]"
      style={{ background: 'rgba(120,40,20,.88)', color: '#f3e6cf', boxShadow: '0 2px 8px rgba(0,0,0,.4)' }}>
      <span className="font-bold">Test keeper · Act {rec.act}{row ? ` · ${row.title}` : ''}</span>
      <button data-spine-restart className={btn} style={bs} onClick={() => enterSandbox(rec.act, saveOwner())}>Restart act</button>
      {rec.act < 7 && <button data-spine-next className={btn} style={bs} onClick={() => enterSandbox(rec.act + 1, saveOwner())}>Next act</button>}
      <button data-spine-exit className={btn} style={bs} onClick={exitSandbox}>Exit to my keeper</button>
    </div>
  )
}
