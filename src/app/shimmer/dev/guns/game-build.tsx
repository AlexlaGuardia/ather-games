'use client'
// M150 s6: "Send my dials to the game". The bench's BUILD dials save to this browser (open:gun-build.v1); the live game draws the six
// family guns on gun-build.json (gun-build.ts gameBuild). This strip compares the two and, on the owner's click, posts this browser's
// dials to /shimmer/save-gun-build. The route never overwrites a gun the file already holds with other dials unless the click says
// replace, and this strip asks first (window.confirm) when it would. Live in the game at the next deploy.
import { useEffect, useState } from 'react'
import { cleanBuildFile, mergeBuildFile, type BenchKitId, type GunBuild } from '../../open/shared/gun-build'

type Builds = Partial<Record<BenchKitId, GunBuild>>
const chip: React.CSSProperties = { font: '600 11px system-ui', padding: '5px 9px', borderRadius: 6, border: '1px solid #4a4358', background: '#231f2b', color: '#e8e2f0', cursor: 'pointer' }

export function GameBuildSync({ local }: { local: Builds }) {
  const [server, setServer] = useState<Builds | null>(null), [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => {
    fetch('/shimmer/save-gun-build', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => setServer(j ? cleanBuildFile(j.builds) : null)).catch(() => setServer(null))
  }, [])
  const diff = server ? mergeBuildFile(server, local).changed : []
  const post = async (replace: boolean): Promise<void> => {
    const r = await fetch('/shimmer/save-gun-build', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ builds: local, replace }) })
    const j = await r.json().catch(() => ({}))
    if (r.status === 409 && !replace) {
      if (window.confirm(`The game already holds other dials for: ${(j.conflicts ?? []).join(', ')}. Replace them with this browser's?`)) return post(true)
      setMsg('Not sent'); return
    }
    if (!r.ok) { setMsg(j.error ?? `Failed (${r.status})`); return }
    setServer(cleanBuildFile(j.builds)); setMsg(`Sent ${j.changed?.length ?? 0} gun(s): live in the game at the next deploy`)
  }
  return (
    <div data-game-build style={{ fontSize: 10, color: '#8b8598', marginTop: 6, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      <span data-game-build-state={server === null ? 'unknown' : diff.length ? 'differs' : 'same'}>
        {server === null ? 'Game dials: owner only' : diff.length ? `This browser differs from the game on ${diff.length} gun(s)` : 'The game has this browser\'s dials'}
      </span>
      {server !== null && diff.length > 0 && (
        <button data-game-build-send disabled={busy} style={chip} onClick={() => { setBusy(true); post(false).finally(() => setBusy(false)) }}>Send my dials to the game</button>
      )}
      {msg && <span data-game-build-msg>{msg}</span>}
    </div>
  )
}
