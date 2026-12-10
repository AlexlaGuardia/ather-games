'use client'
// ── BETA M345 s2 / M359: THE LANTERN WELL (Alex 12-02 picked room A, docs/looks/m359-2026-12-02/room.jpg), behind ?mugroom=1.
// E at a placed card table opens the QUEUE PANEL (four chairs, JOIN -> LEAVE, HOW TO PLAY, buy-in, the 5:00 fill clock, a private PLAY).
// When the table starts, a code-built GRAYBOX room: small and dark, lit only by the table (an emissive mana top), a light rim at each
// seat, conduits from the table into the walls, all on a constant-tempo pulse (no music hook yet). First person from your seat, the
// other three chairs held by hooded stand-ins. s4: the table deals its OWN match (mug-match.ts, the shared Magi engine) in its own
// graybox interface: a name over each seat, one prompt line, your hand + the deck along the near edge. No /magi frame, no second picker.
// NOT this slice: lobbies, links to other Mugs, NPC fill, a real buy-in (no Marks move).
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useInterior } from '../shared/interior-mode'
import { useIsOwner } from '../../../_components/useIsOwner'
import { dealMugMatch, isMyTurn, myDraw, myDiscard, myCall, canICall, rigMadeHand, rigHookAllowed, npcStep, promptOf, MUG_PROMPT, MUG_RULES, type MugMatch } from './mug-match'
import { TUTORIAL_COPY } from '../../../magii/lib/tutorial'
import { ELEMENTS } from '../../../magii/lib/data'
import { cardArt, chipSrc } from '../../../magii/lib/card-face2'
import { MUG_LABELS as L, MUG_SEATS, BUYIN_MIN, BUYIN_MAX, clampBuyIn, emptyQueue, joinQueue, leaveQueue, remainingMs, queueStarts, fillsLine, pulseAt } from './mug-queue'

const MANA = 0x8a5cff, RIM = 0x7fe3ff, CONDUIT = 0xb48cff

export function MugTable({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<'queue' | 'room'>('queue')
  const [q, setQ] = useState(emptyQueue)
  const [now, setNow] = useState(() => Date.now())
  const [buyIn, setBuyIn] = useState(String(BUYIN_MIN))
  const [rules, setRules] = useState(false)
  const [slide, setSlide] = useState(0)
  const close = useRef(onClose); close.current = onClose
  const rulesRef = useRef(rules); rulesRef.current = rules
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code !== 'Escape') return; if (rulesRef.current) setRules(false); else close.current() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  // the fill clock ticks only while you are seated in the queue
  useEffect(() => {
    if (phase !== 'queue' || q.me === null) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [phase, q.me])
  useEffect(() => { if (phase === 'queue' && queueStarts(q, now)) setPhase('room') }, [phase, q, now])
  useInterior('card-queue', phase === 'queue')   // s3: the world sleeps under the queue panel too (it drifted on behind it)
  if (phase === 'room') return <LanternWell buyIn={clampBuyIn(Number(buyIn))} onClose={() => close.current()} />
  const seated = q.me !== null, left = remainingMs(q, now)
  return (
    <div data-panel="card-table" data-mug="queue" className="fixed inset-0 z-[130] flex items-center justify-center bg-[#05030a]/90 backdrop-blur-sm">
      <div className="relative w-[560px] rounded-2xl border border-violet-300/30 bg-[#0d0a18]/95 px-8 pb-8 pt-6 text-violet-50 shadow-[0_0_60px_rgba(138,92,255,0.35)]">
        <button type="button" aria-label="close" data-testid="mug-close" onClick={() => close.current()}
          className="absolute right-3 top-2 text-xl text-violet-200/70 hover:text-white">×</button>
        <h2 className="text-center text-2xl font-semibold tracking-wide">{L.title}</h2>
        <div data-testid="mug-chairs" className="mt-6 flex justify-center gap-6">
          {Array.from({ length: MUG_SEATS }, (_, i) => {
            const who = q.seats[i], mine = q.me === i
            return (
              <div key={i} data-testid="mug-chair" data-seated={who ? '1' : '0'}
                className={`flex h-16 w-16 items-center justify-center rounded-full border-2 ${who ? 'border-cyan-300 bg-cyan-300/15 shadow-[0_0_18px_rgba(127,227,255,0.6)]' : 'border-violet-300/30 bg-white/5'}`}>
                {who && <svg viewBox="0 0 24 24" className={`h-9 w-9 ${mine ? 'fill-cyan-200' : 'fill-violet-200'}`}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8z" /></svg>}
              </div>
            )
          })}
        </div>
        <div className="mt-7 flex flex-col items-center">
          <button type="button" data-testid={seated ? 'mug-leave' : 'mug-join'} onClick={() => { const t = Date.now(); setNow(t); setQ(seated ? leaveQueue(q) : joinQueue(q, 'you', t)) }}
            className={`flex h-28 w-28 items-center justify-center rounded-full text-xl font-bold tracking-wider text-white shadow-lg transition ${seated ? 'bg-red-600 hover:bg-red-500 shadow-red-900/60' : 'bg-green-600 hover:bg-green-500 shadow-green-900/60'}`}>
            {seated ? L.leave : L.join}
          </button>
          <div data-testid="mug-timer" className="mt-3 h-6 font-mono text-sm text-cyan-100">{seated && left !== null ? fillsLine(left) : ''}</div>
        </div>
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <label htmlFor="mug-buyin" className="text-violet-200">{L.buyIn}</label>
          <input id="mug-buyin" data-testid="mug-buyin" type="number" min={BUYIN_MIN} max={BUYIN_MAX} step={50} value={buyIn} disabled={seated}
            onChange={e => setBuyIn(e.target.value)} onBlur={() => setBuyIn(String(clampBuyIn(Number(buyIn))))}
            className="w-28 rounded border border-violet-300/30 bg-black/50 px-2 py-1 text-right text-white" />
          <span className="text-violet-200">{L.marks}</span>
        </div>
        <div className="mt-1 text-center text-xs text-violet-200/70">{L.payout}</div>
        <div className="mt-6 flex items-end justify-between">
          <button type="button" data-testid="mug-rules" onClick={() => { setSlide(0); setRules(true) }}
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold tracking-wide text-black hover:bg-amber-400">{L.rules}</button>
          <div className="flex flex-col items-end">
            <button type="button" data-testid="mug-play" onClick={() => setPhase('room')}
              className="rounded-lg border border-violet-300/50 bg-violet-600 px-6 py-2 font-bold tracking-wider text-white hover:bg-violet-500">{L.play}</button>
            <div className="mt-1 text-xs text-violet-200/70">{L.playSub}</div>
          </div>
        </div>
        {rules && (
          <div data-testid="mug-rules-slides" className="absolute inset-0 flex flex-col rounded-2xl bg-[#0d0a18] p-6">
            <div className="flex items-center justify-between"><span className="font-semibold text-amber-300">{L.rules}</span>
              <button type="button" aria-label="close" onClick={() => setRules(false)} className="text-xl text-violet-200/70 hover:text-white">×</button></div>
            {/* s5: the five signed rules slides (lark 12-10b rules.1-5); Next / Done = signed hint.next / hint.done */}
            <div data-testid="mug-rules-slide" data-slide={MUG_RULES[slide].id} className="mt-4 flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-violet-300/30 bg-white/5 px-8 text-center">
              <div data-testid="mug-rules-title" className="text-2xl font-bold text-amber-300">{MUG_RULES[slide].title}</div>
              <div data-testid="mug-rules-body" className="max-w-md text-base leading-relaxed text-violet-100">{MUG_RULES[slide].body}</div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span data-testid="mug-rules-count" className="font-mono text-xs text-violet-200/60">{slide + 1} / {MUG_RULES.length}</span>
              <button type="button" data-testid="mug-rules-next"
                onClick={() => { if (slide + 1 < MUG_RULES.length) setSlide(slide + 1); else setRules(false) }}
                className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-black hover:bg-amber-400">
                {slide + 1 < MUG_RULES.length ? TUTORIAL_COPY['hint.next'] : TUTORIAL_COPY['hint.done']}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** the Lantern Well graybox: three.js primitives + emissive, no model art */
function LanternWell({ onClose, buyIn }: { onClose: () => void; buyIn: number }) {
  const host = useRef<HTMLDivElement>(null)
  useInterior('lantern-well')   // M359 perf: the world under the room sleeps (no sim, no draw)
  // s4: the table deals its OWN match on the shared Magi engine at the panel's buy-in (no second deck / stake picker, no /magi frame)
  const [match, setMatch] = useState<MugMatch>(() => dealMugMatch(buyIn))
  const [seatPx, setSeatPx] = useState<{ x: number; y: number }[]>([])
  const matchRef = useRef(match); matchRef.current = match
  const st = match.state
  // the regulars play their turns one step at a time, a beat apart, so each draw and discard reads
  useEffect(() => {
    if (st.phase !== 'playing' || isMyTurn(st)) return
    const id = window.setTimeout(() => setMatch(m => ({ ...m, state: npcStep(m.state) })), 750)
    return () => window.clearTimeout(id)
  }, [st])
  useEffect(() => {
    const el = host.current; if (!el) return
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })   // graybox: lets a check read the canvas
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); r.setSize(el.clientWidth, el.clientHeight)
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.domElement.dataset.testid = 'mug-room-canvas'
    el.appendChild(r.domElement)
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05030a); scene.fog = new THREE.Fog(0x05030a, 4, 11)
    const cam = new THREE.PerspectiveCamera(62, el.clientWidth / el.clientHeight, 0.05, 40)
    const SEAT_R = 2.1, TABLE_R = 1.35, TABLE_Y = 0.82, WALL_R = 5.2, WALL_H = 3.6
    // you sit at seat 0 (+z), looking over the table
    // s3: sat back a little and looking up the table, so all three other seats (heads + shoulders) are in view above the cards
    cam.position.set(0, 1.5, SEAT_R + 0.4); cam.lookAt(0, TABLE_Y + 0.2, -0.6)
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1426, roughness: 0.9 })
    // s3: the stand-ins read against the dark (they were black on black): a lighter robe, a faint self-glow, a light over each seat
    const robe = new THREE.MeshStandardMaterial({ color: 0x5a4a82, emissive: 0x1c1236, roughness: 0.75 })
    // the well: a round room, floor + wall + low ceiling, all dark
    const floor = new THREE.Mesh(new THREE.CircleGeometry(WALL_R, 48), dark); floor.rotation.x = -Math.PI / 2; scene.add(floor)
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(WALL_R, WALL_R, WALL_H, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x150f22, roughness: 0.95, side: THREE.BackSide }))
    wall.position.y = WALL_H / 2; scene.add(wall)
    // the table: a pedestal + the emissive mana top + a ring of light at its edge
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, TABLE_Y, 16), dark); ped.position.y = TABLE_Y / 2; scene.add(ped)
    const topMat = new THREE.MeshStandardMaterial({ color: 0x1b1033, emissive: MANA, emissiveIntensity: 1.2, roughness: 0.4 })
    const top = new THREE.Mesh(new THREE.CylinderGeometry(TABLE_R, TABLE_R, 0.08, 48), topMat); top.position.y = TABLE_Y; scene.add(top)
    const edgeMat = new THREE.MeshBasicMaterial({ color: RIM })
    const edge = new THREE.Mesh(new THREE.TorusGeometry(TABLE_R, 0.025, 8, 64), edgeMat); edge.rotation.x = Math.PI / 2; edge.position.y = TABLE_Y + 0.045; scene.add(edge)
    const glow = new THREE.PointLight(MANA, 6, 9, 1.6); glow.position.set(0, TABLE_Y + 0.6, 0); scene.add(glow)
    scene.add(new THREE.AmbientLight(0x2a1f44, 0.25))
    // four seats: a stool + a light rim on the floor; three hooded stand-ins
    const rimMats: THREE.MeshBasicMaterial[] = [], heads: THREE.Mesh[] = []
    for (let i = 0; i < MUG_SEATS; i++) {
      const a = Math.PI / 2 + i * Math.PI / 2, x = Math.cos(a) * SEAT_R, z = Math.sin(a) * SEAT_R
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.5, 12), dark); stool.position.set(x, 0.25, z); scene.add(stool)
      const rm = new THREE.MeshBasicMaterial({ color: RIM, transparent: true, opacity: 0.8 }); rimMats.push(rm)
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 6, 40), rm); rim.rotation.x = Math.PI / 2; rim.position.set(x, 0.02, z); scene.add(rim)
      if (i === 0) continue   // your seat: you are the camera
      const seatLight = new THREE.PointLight(RIM, 2.2, 3.2, 1.5); seatLight.position.set(x * 0.8, 2.3, z * 0.8); scene.add(seatLight)
      const fig = new THREE.Group(); fig.position.set(x, 0.5, z); fig.lookAt(0, 0.5, 0)
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.0, 14), robe); body.position.y = 0.45; fig.add(body)
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshStandardMaterial({ color: 0x0a0710 })); head.position.set(0, 1.02, 0.02); fig.add(head)
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 14, 1, true), robe); hood.position.set(0, 1.12, -0.03); fig.add(hood)
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 28), rm); collar.rotation.x = Math.PI / 2; collar.position.y = 0.9; fig.add(collar)   // the seat's light at the throat
      scene.add(fig); heads.push(head)
    }
    // conduits: eight lines from the table's foot across the floor and up into the wall
    const condMats: THREE.MeshBasicMaterial[] = []
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), len = WALL_R - 0.6
      const m = new THREE.MeshBasicMaterial({ color: CONDUIT, transparent: true, opacity: 0.6 }); condMats.push(m)
      const run = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, len), m)
      run.position.set(c * (0.6 + len / 2), 0.006, s * (0.6 + len / 2)); run.rotation.y = Math.atan2(c, s); scene.add(run)
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.04, WALL_H * 0.8, 0.01), m)
      up.position.set(c * (WALL_R - 0.03), WALL_H * 0.4, s * (WALL_R - 0.03)); up.rotation.y = Math.atan2(c, s); scene.add(up)
    }
    let raf = 0, frames = 0, last = performance.now(), fps = 0
    const t0 = performance.now()
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const t = (performance.now() - t0) / 1000, p = pulseAt(t)
      topMat.emissiveIntensity = 0.9 + 0.6 * p
      glow.intensity = 5 + 3 * p
      rimMats.forEach(m => { m.opacity = 0.45 + 0.5 * p })
      condMats.forEach((m, i) => { m.opacity = 0.25 + 0.6 * pulseAt(t - i * 0.04) })
      r.render(scene, cam)
      frames++; const n = performance.now(); if (n - last >= 1000) { fps = frames * 1000 / (n - last); frames = 0; last = n }
    }
    tick()
    const headPx = () => heads.map(h => { const v = h.getWorldPosition(new THREE.Vector3()).project(cam); return { x: (v.x + 1) / 2 * el.clientWidth, y: (1 - v.y) / 2 * el.clientHeight, z: v.z } })
    scene.updateMatrixWorld(); setSeatPx(headPx())
    const onResize = () => { r.setSize(el.clientWidth, el.clientHeight); cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix(); setSeatPx(headPx()) }
    window.addEventListener('resize', onResize)
    ;(window as unknown as { __mugRoom?: unknown }).__mugRoom = {
      fps: () => fps, calls: () => r.info.render.calls, tris: () => r.info.render.triangles,
      table: () => ({ emissive: topMat.emissive.getHex(), intensity: topMat.emissiveIntensity }), seats: MUG_SEATS, standIns: MUG_SEATS - 1,
      /** s3: each stand-in's head on screen, css px (a check reads that every seated player is in view and not under the cards) */
      heads: headPx,
      /** s4: the table's own match (shared engine): a check reads the deal, the turn and the buy-in */
      /** s6 rigMade (the check's made hand) is added below only for the owner / a dev server (s7) */
      match: () => { const m = matchRef.current, g = m.state; return { buyIn: m.buyIn, phase: g.phase, turn: g.turn, current: g.currentPlayer, turnPhase: g.turnPhase, hand: g.players[0].hand.length, handRunes: g.players[0].hand.map(c => c.rune), runes: [...new Set([...g.deck, ...g.players.flatMap(p => [...p.hand, ...p.discardPile])].map(c => c.rune))], names: g.players.map(p => p.name), deck: g.deck.length, winner: g.winner, canCall: canICall(g) } },
    }
    return () => {
      cancelAnimationFrame(raf); window.removeEventListener('resize', onResize)
      delete (window as unknown as { __mugRoom?: unknown }).__mugRoom
      scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mm = m.material; (Array.isArray(mm) ? mm : [mm]).forEach(x => x.dispose()) } })
      r.dispose(); r.domElement.remove()
    }
  }, [])
  // s6/s7: a CHECK hook: on your discard step, rig a made hand so the Call Magi button can be proved (nothing saved, no Marks).
  // The owner's / a dev server's only (s7, 12-10 review): a prod visitor with ?mugroom=1 has no rigMade.
  const rigOk = rigHookAllowed(useIsOwner())
  useEffect(() => {
    const h = (window as unknown as { __mugRoom?: Record<string, unknown> }).__mugRoom; if (!h) return
    if (rigOk) h.rigMade = () => setMatch(m => ({ ...m, state: rigMadeHand(m.state) })); else delete h.rigMade
  }, [rigOk])
  const me = st.players[0], mine = isMyTurn(st)
  return (
    <div data-panel="card-table" data-mug="room" className="fixed inset-0 z-[130] bg-black">
      <div ref={host} className="absolute inset-0" />
      {/* s4: a name over each seat, lit while that player is on their turn */}
      {seatPx.map((h, i) => (
        <div key={i} data-testid="mug-seat-label" data-seat={i + 1} data-turn={st.phase === 'playing' && st.currentPlayer === i + 1 ? '1' : '0'}
          className={`pointer-events-none absolute -translate-x-1/2 rounded-full border px-3 py-0.5 text-sm font-semibold tracking-wide ${st.phase === 'playing' && st.currentPlayer === i + 1 ? 'border-cyan-200 bg-cyan-300/25 text-white shadow-[0_0_14px_rgba(127,227,255,0.7)]' : 'border-violet-300/40 bg-black/55 text-violet-100'}`}
          style={{ left: h.x, top: h.y - 64 }}>
          {st.players[i + 1]?.name}
          <span className="ml-2 font-mono text-xs text-violet-200/70">{st.players[i + 1]?.discardPile.length ? '▮'.repeat(Math.min(3, st.players[i + 1].discardPile.length)) : ''}</span>
        </div>
      ))}
      <div data-testid="mug-buyin-room" className="absolute left-3 top-3 rounded border border-violet-300/30 bg-black/60 px-3 py-1 text-sm text-violet-100">
        {L.buyIn} <span className="font-mono text-white">{match.buyIn}</span> {L.marks}
      </div>
      {/* the one prompt line: what to do now */}
      <div data-testid="mug-prompt" className="pointer-events-none absolute inset-x-0 top-[47vh] text-center">
        <span className={`rounded-full px-5 py-1.5 text-base font-semibold ${mine ? 'bg-cyan-300/20 text-cyan-50 shadow-[0_0_20px_rgba(127,227,255,0.45)]' : 'bg-black/50 text-violet-100/85'}`}>{promptOf(st)}</span>
      </div>
      {/* the table's own hand: flat mana cards along the table's near edge, the deck beside them (graybox, not the phone Magi's cards) */}
      <div data-testid="mug-hand" className="absolute inset-x-0 bottom-[3vh] flex items-end justify-center gap-2">
        <button type="button" data-testid="mug-deck" aria-label="deck" disabled={!(mine && st.turnPhase === 'draw')}
          onClick={() => setMatch(m => ({ ...m, state: myDraw(m.state) }))}
          className={`mr-6 flex h-[120px] w-[92px] flex-col items-center justify-center rounded-lg border-2 bg-[#1b1033] font-mono text-xs text-violet-200 ${mine && st.turnPhase === 'draw' ? 'border-cyan-200 shadow-[0_0_24px_rgba(127,227,255,0.8)] hover:-translate-y-1' : 'border-violet-400/40 opacity-70'}`}>
          <svg viewBox="0 0 24 24" className="mb-1 h-8 w-8 fill-violet-400/70"><path d="M12 2l3 7h7l-5.5 4.5 2 7.5L12 16.5 5.5 21l2-7.5L2 9h7z" /></svg>{st.deck.length}
        </button>
        {me.hand.map((c, i) => {
          const can = mine && st.turnPhase === 'discard'
          return (
            <button key={c.id} type="button" data-testid="mug-card" disabled={!can} onClick={() => setMatch(m => ({ ...m, state: myDiscard(m.state, i) }))}
              className={`flex h-[120px] w-[92px] flex-col justify-between rounded-lg border-2 bg-[#120c22]/95 p-1.5 text-left transition ${can ? 'hover:-translate-y-2 cursor-pointer' : ''}`}
              style={{ borderColor: ELEMENTS[c.element].color, boxShadow: `0 0 12px ${ELEMENTS[c.element].color}55` }}>
              {/* s6: the corner mark is the rune (the shared R1 chip), the creature is the spirit (the shared C art, in a window:
                  the table's own frame + names, not the phone app's full-bleed face) */}
              {/* s7: the rune name shows in full beside the chip (Lightning / Illuminate / Metallurgy were cut to 'Lightn…'): a wider
                  card + a tighter name, never truncated (the check measures every rune name in the deck in this slot) */}
              <span className="flex items-center gap-[3px]">
                <img src={chipSrc(c.rune)} alt="" data-testid="mug-card-rune" data-rune={c.rune} draggable={false} className="h-[18px] w-[18px] shrink-0 select-none" style={{ filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.85))' }} />
                <span data-testid="mug-card-rune-name" className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-[10px] font-bold leading-tight tracking-tight" style={{ color: ELEMENTS[c.element].color }}>{c.rune}</span>
              </span>
              <span className="relative mx-auto my-0.5 h-[60px] w-[64px] overflow-hidden rounded-md border" style={{ borderColor: `${ELEMENTS[c.element].color}66`, background: `radial-gradient(ellipse at 50% 45%, ${ELEMENTS[c.element].color}40, #120c22 75%)` }}>
                {cardArt(c.spirit, c.element) && <img src={cardArt(c.spirit, c.element)!} alt="" data-testid="mug-card-art" draggable={false} className="h-full w-full select-none object-cover" />}
              </span>
              <span className="text-[11px] capitalize leading-tight text-violet-100/80">{c.spirit}</span>
            </button>
          )
        })}
        {canICall(st) && (
          <button type="button" data-testid="mug-call" onClick={() => setMatch(m => ({ ...m, state: myCall(m.state) }))}
            className="ml-6 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold tracking-wide text-black hover:bg-amber-400">{MUG_PROMPT.call}</button>
        )}
      </div>
      <div className="absolute right-0 top-0 p-2">
        <button type="button" data-testid="card-table-leave" onClick={onClose}
          className="rounded border border-violet-200/40 bg-black/60 px-3 py-1 text-sm text-violet-100 hover:bg-black/80">Leave (Esc)</button>
      </div>
    </div>
  )
}
