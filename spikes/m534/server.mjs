// M534 (a) THROWAWAY SPIKE: a 90-keeper Crucible room server. Never imported by the app, never deployed.
// Binds 127.0.0.1 only. Usage: node spikes/m534/server.mjs --variant A|B|C --port 47534 --secs 90
//   A = today's breach-server shape: JSON, full state of every keeper to everyone, 10 Hz snapshots
//   B = binary (DataView), per-client interest (keepers within 150 m), quantized + delta vs last sent, 10 Hz
//   C = B at 20 Hz snapshots
// Server-authoritative: clients send INPUTS (move dir, yaw, fire bit); the server moves keepers, resolves
// hitscan shots and runs a shrinking zone. Prints one JSON line of metrics on exit.
import { WebSocketServer } from 'ws'
import { performance } from 'node:perf_hooks'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const VARIANT = arg('variant', 'A')
const PORT = +arg('port', 47534)
const SECS = +arg('secs', 90)
const N = +arg('n', 90)
const TICK_HZ = 20
const SNAP_HZ = VARIANT === 'C' ? 20 : 10
const SNAP_EVERY = TICK_HZ / SNAP_HZ
const ARENA = 1000, INTEREST = 150, SPEED = 6, RANGE = 150, FIRE_GAP = 0.2, DMG = 12
const Q = 65535 / ARENA                // 1.53 cm per unit
const Z0 = 700, Z1 = 50                // zone radius shrinks Z0 -> Z1 over the run (sparse -> dense)
const zone = { x: 500, z: 500, r: Z0 }

const keepers = []                     // slot index = id (0..N-1)
let tick = 0, started = 0
const tickMs = [], tickPhase = [] // per-tick wall time, and phase (0 early, 1 mid, 2 late)

function spawnPos(k) {
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * zone.r * 0.9
  k.x = Math.min(ARENA - 1, Math.max(1, zone.x + Math.cos(a) * r)); k.z = Math.min(ARENA - 1, Math.max(1, zone.z + Math.sin(a) * r))
  k.y = 0; k.hp = 100; k.down = 0
}

function step(dt, now) {
  const el = (now - started) / 1000
  zone.r = Math.max(Z1, Z0 - (Z0 - Z1) * Math.min(1, el / (SECS * 0.85)))
  for (const k of keepers) {
    if (!k.ws) continue
    if (k.down) { k.down -= dt; if (k.down <= 0) spawnPos(k); continue } // respawn keeps 90 alive: worst case load
    const m = Math.hypot(k.mx, k.mz) || 1, s = Math.min(1, m)
    k.x = Math.min(ARENA - 1, Math.max(1, k.x + (k.mx / m) * s * SPEED * dt))
    k.z = Math.min(ARENA - 1, Math.max(1, k.z + (k.mz / m) * s * SPEED * dt))
    k.y = Math.sin((k.x + k.z) * 0.02) * 2 // terrain stand-in
    if (Math.hypot(k.x - zone.x, k.z - zone.z) > zone.r) hurt(k, 5 * dt, -1)
    k.cool -= dt
    if (k.fire && k.cool <= 0) { k.cool = FIRE_GAP; shoot(k) }
    k.fire = 0
  }
}

function hurt(k, d, by) { k.hp -= d; if (k.hp <= 0) { k.hp = 0; k.down = 3; k.deaths++; if (by >= 0) keepers[by].kills++ } }

function shoot(k) {
  const dx = Math.sin(k.yaw), dz = Math.cos(k.yaw)
  let best = -1, bestT = RANGE
  for (const o of keepers) {
    if (o === k || !o.ws || o.down) continue
    const rx = o.x - k.x, rz = o.z - k.z, t = rx * dx + rz * dz
    if (t <= 0 || t >= bestT) continue
    if (Math.abs(rx * dz - rz * dx) < 0.6) { best = o.id; bestT = t }
  }
  if (best >= 0) hurt(keepers[best], DMG, k.id)
  shots++; if (best >= 0) hits++
  const ev = { s: k.id, x: k.x, z: k.z, yaw: k.yaw, h: best }
  for (const o of keepers) {
    if (!o.ws) continue
    if (VARIANT === 'A' || Math.hypot(o.x - k.x, o.z - k.z) < INTEREST + RANGE) o.events.push(ev)
  }
}
let shots = 0, hits = 0

// ---------- A: today's shape (JSON, full state, like breach-server snapshotFor's `party`) ----------
function snapA(k) {
  return JSON.stringify({
    t: 'snap', tick, zone: { x: +zone.x.toFixed(2), z: +zone.z.toFixed(2), r: +zone.r.toFixed(2) },
    you: { hp: Math.round(k.hp), kills: k.kills, deaths: k.deaths },
    party: keepers.filter(o => o.ws).map(o => ({ id: o.id, name: o.name, down: o.down > 0, x: +o.x.toFixed(2), z: +o.z.toFixed(2), y: +o.y.toFixed(2), yaw: +o.yaw.toFixed(2), hp: Math.round(o.hp), here: true })),
    events: k.events.splice(0).map(e => ({ t: 'shot', by: e.s, x: +e.x.toFixed(2), z: +e.z.toFixed(2), yaw: +e.yaw.toFixed(2), hit: e.h })),
  })
}

// ---------- B/C: binary, interest-managed, quantized, delta vs what THIS client was last sent ----------
// TCP is reliable and ordered, so "last sent" == "last received": no acks needed (over UDP it would need acks).
const buf = new ArrayBuffer(16384), dv = new DataView(buf)
const qyaw = y => ((Math.round(((y % (2 * Math.PI)) + 2 * Math.PI) / (2 * Math.PI) * 256)) & 255)
function snapB(k) {
  let p = 0
  dv.setUint8(p++, 1); dv.setUint16(p, tick & 0xffff); p += 2
  dv.setUint16(p, Math.round(zone.x * Q)); p += 2; dv.setUint16(p, Math.round(zone.z * Q)); p += 2; dv.setUint16(p, Math.round(zone.r * 10)); p += 2
  dv.setUint8(p++, Math.round(k.hp)); dv.setUint8(p++, keepers.filter(o => o.ws && !o.down).length)
  const cntAt = p++; let cnt = 0
  const seen = new Set()
  for (const o of keepers) {
    if (!o.ws) continue
    if (o !== k && Math.hypot(o.x - k.x, o.z - k.z) > INTEREST) continue
    seen.add(o.id)
    const cur = [Math.round(o.x * Q), Math.round(o.z * Q), Math.round(o.y * 100), qyaw(o.yaw), Math.round(o.hp), o.down > 0 ? 1 : 0]
    const last = k.sent.get(o.id)
    let mask = 0
    if (!last) mask = 0x3f
    else {
      const dx = cur[0] - last[0], dz = cur[1] - last[1]
      if (dx !== 0 || dz !== 0) mask |= (Math.abs(dx) < 128 && Math.abs(dz) < 128) ? 0x40 : 0x03
      if (cur[2] !== last[2]) mask |= 0x04
      if (cur[3] !== last[3]) mask |= 0x08
      if (cur[4] !== last[4]) mask |= 0x10
      if (cur[5] !== last[5]) mask |= 0x20
    }
    if (!mask) continue // unchanged: nothing on the wire at all
    dv.setUint8(p++, o.id); dv.setUint8(p++, mask)
    if (mask & 0x40) { dv.setInt8(p++, cur[0] - last[0]); dv.setInt8(p++, cur[1] - last[1]) }
    if (mask & 0x03) { dv.setUint16(p, cur[0]); p += 2; dv.setUint16(p, cur[1]); p += 2 }
    if (mask & 0x04) { dv.setInt16(p, cur[2]); p += 2 }
    if (mask & 0x08) dv.setUint8(p++, cur[3])
    if (mask & 0x10) dv.setUint8(p++, cur[4])
    if (mask & 0x20) dv.setUint8(p++, cur[5])
    k.sent.set(o.id, cur); cnt++
  }
  dv.setUint8(cntAt, cnt)
  const goneAt = p++; let gone = 0
  for (const id of k.sent.keys()) if (!seen.has(id)) { k.sent.delete(id); dv.setUint8(p++, id); gone++ }
  dv.setUint8(goneAt, gone)
  const ev = k.events.splice(0, 255)
  dv.setUint8(p++, ev.length)
  for (const e of ev) { dv.setUint8(p++, e.s); dv.setUint16(p, Math.round(e.x * Q)); p += 2; dv.setUint16(p, Math.round(e.z * Q)); p += 2; dv.setUint8(p++, qyaw(e.yaw)); dv.setUint8(p++, e.h < 0 ? 255 : e.h) }
  return Buffer.from(buf.slice(0, p))
}

function onInput(k, data, isBinary) {
  k.inMsgs++
  if (isBinary) { // u8 type, u16 seq, i8 mx, i8 mz, u8 yaw, u8 buttons
    const v = new DataView(data.buffer, data.byteOffset, data.byteLength)
    k.mx = v.getInt8(3) / 127; k.mz = v.getInt8(4) / 127; k.yaw = v.getUint8(5) / 256 * 2 * Math.PI; if (v.getUint8(6) & 1) k.fire = 1
  } else {
    const m = JSON.parse(data.toString())
    if (m.t === 'in') { k.mx = Math.max(-1, Math.min(1, +m.mx || 0)); k.mz = Math.max(-1, Math.min(1, +m.mz || 0)); k.yaw = +m.yaw || 0; if (m.fire) k.fire = 1 }
  }
}

const wss = new WebSocketServer({ port: PORT, host: '127.0.0.1', perMessageDeflate: false })
wss.on('connection', ws => {
  const id = keepers.findIndex(k => !k.ws)
  const k = id >= 0 ? keepers[id] : { id: keepers.length }
  if (id < 0) keepers.push(k)
  Object.assign(k, { ws, name: 'Keeper' + (k.id + 1), mx: 0, mz: 0, yaw: 0, fire: 0, cool: 0, kills: 0, deaths: 0, events: [], sent: new Map(), inMsgs: 0 })
  spawnPos(k)
  ws.send(VARIANT === 'A' ? JSON.stringify({ t: 'welcome', you: k.id, variant: VARIANT }) : Buffer.from([0, k.id]))
  ws.on('message', (d, bin) => onInput(k, d, bin))
  ws.on('close', () => { k.ws = null })
})

// measurement window: from the moment all N are in, for SECS seconds
let cpu0, wall0, bytesOut0 = 0, bytesIn0 = 0, measuring = false
const sockBytes = () => { let o = 0, i = 0, pk = 0; for (const k of keepers) if (k.ws?._socket) { o += k.ws._socket.bytesWritten; i += k.ws._socket.bytesRead } return { o, i } }
let snapMsgs = 0, snapPkts = 0, snapPayload = 0
const phaseBytes = [0, 0, 0], phaseSecs = [0, 0, 0]
function loop() {
  const t0 = performance.now()
  const here = keepers.filter(k => k.ws).length
  if (!measuring && here >= N) { measuring = true; started = Date.now(); cpu0 = process.cpuUsage(); wall0 = performance.now(); const b = sockBytes(); bytesOut0 = b.o; bytesIn0 = b.i; tick = 0 }
  if (measuring) {
    step(1 / TICK_HZ, Date.now())
    const el0 = (Date.now() - started) / 1000
    if (tick % SNAP_EVERY === 0) for (const k of keepers) {
      if (!k.ws) continue
      const msg = VARIANT === 'A' ? snapA(k) : snapB(k)
      const len = typeof msg === 'string' ? Buffer.byteLength(msg) : msg.length
      snapMsgs++; snapPayload += len; phaseBytes[el0 < SECS / 3 ? 0 : el0 < 2 * SECS / 3 ? 1 : 2] += len; snapPkts += Math.ceil((len + 4) / 1448)
      k.ws.send(msg)
    }
    const el = (Date.now() - started) / 1000
    tickMs.push(performance.now() - t0); tickPhase.push(el < SECS / 3 ? 0 : el < 2 * SECS / 3 ? 1 : 2)
    tick++
    if (el >= SECS) return finish()
  }
  const next = (wall0 ?? t0) + tick * 1000 / TICK_HZ
  setTimeout(loop, Math.max(0, measuring ? next - performance.now() : 50))
}
const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))] }
function finish() {
  const wall = (performance.now() - wall0) / 1000, cu = process.cpuUsage(cpu0), b = sockBytes()
  const byPhase = ph => tickMs.filter((_, i) => tickPhase[i] === ph)
  const out = {
    variant: VARIANT, n: N, tickHz: TICK_HZ, snapHz: SNAP_HZ, secs: +wall.toFixed(1), ticks: tick,
    cpuPctOneCore: +((cu.user + cu.system) / 1e3 / (wall * 1000) * 100).toFixed(1),
    tickP50: +pct(tickMs, 0.5).toFixed(3), tickP99: +pct(tickMs, 0.99).toFixed(3), tickMax: +Math.max(...tickMs).toFixed(3),
    tickP99byPhase: [0, 1, 2].map(ph => +pct(byPhase(ph), 0.99).toFixed(3)),
    egressBps: Math.round((b.o - bytesOut0) / wall), ingressBps: Math.round((b.i - bytesIn0) / wall),
    perClientDownBps: Math.round((b.o - bytesOut0) / wall / N), perClientUpBps: Math.round((b.i - bytesIn0) / wall / N),
    avgSnapBytes: Math.round(snapPayload / snapMsgs), tcpSegsPerSnap: +(snapPkts / snapMsgs).toFixed(2),
    // wire estimate: + ~52 B IPv4/TCP(ts) header per segment on top of the socket bytes
    perClientDownWireBps: Math.round(((b.o - bytesOut0) + snapPkts * 52) / wall / N),
    // snapshot payload per client per second in each third of the run (zone r 700 -> ~470 -> ~240 -> 50 m)
    perClientDownBpsByPhase: phaseBytes.map(b => Math.round(b / (wall / 3) / N)),
    shots, hits, rssMB: Math.round(process.memoryUsage().rss / 1048576),
  }
  console.log('RESULT ' + JSON.stringify(out))
  for (const k of keepers) k.ws?.close()
  wss.close(); setTimeout(() => process.exit(0), 300)
}
console.log(`[m534] variant ${VARIANT} on 127.0.0.1:${PORT}, waiting for ${N}`)
loop()
