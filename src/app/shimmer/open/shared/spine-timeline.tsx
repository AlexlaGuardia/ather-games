'use client'
// BETA M424 (Alex 12-04): THE SPINE TIMELINE, in Options › Dev (owner only). Acts 1-7 of the tutorial spine in order; a
// click steps into that act on a THROWAWAY sandbox keeper (lib/spine-sandbox.ts), never the live keeper. Restart / next /
// exit ride the sandbox bar (_components/SpineSandboxBar.tsx) while the tab is in the sandbox.
import { OptionHead, OptionRow } from '../../hud/options-panel'
import { SPINE_ACT_ROWS } from '@/lib/spine-acts'
import { enterSandbox, readSandbox, spineSandboxOn, exitSandbox } from '@/lib/spine-sandbox'
import { saveOwner } from '@/lib/save-slot'

export function SpineTimeline() {
  const inside = spineSandboxOn(), cur = inside ? readSandbox()?.act ?? null : null
  return (<div data-owner-tool="spine-timeline">
    <OptionHead tone="hk-ember">Spine timeline</OptionHead>
    <p className="text-[12px] italic leading-snug hk-faint">Plays on a test keeper. Your keeper is not touched.</p>
    {SPINE_ACT_ROWS.map(r => (
      <div key={r.act} data-spine-act={r.act}>
        <OptionRow onClick={() => enterSandbox(r.act, saveOwner())} label={`${cur === r.act ? '▸ ' : ''}${r.act} · ${r.title}`} tail={r.beats} />
      </div>
    ))}
    {inside && <div data-spine-exit><OptionRow onClick={exitSandbox} label="Exit to my keeper" tail="test keeper" /></div>}
  </div>)
}
