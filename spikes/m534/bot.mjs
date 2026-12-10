// M534 (a) THROWAWAY SPIKE: N bot keepers in ONE node process (keeps the server's CPU reading its own).
// Each bot moves toward the zone with wander, turns, and shoots at the nearest keeper it can see, sending
// INPUTS at 20 Hz like a client would. It measures what it receives: payload bytes/s, snapshot rate, and
// snapshot inter-arrival jitter. Usage: node spikes/m534/bot.mjs --variant A|B|C --port 47534 --n 90 --secs 95
import WebSocket from 'ws'
import { performance } from 'node:perf_hooks'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const VARIANT = arg('variant', 'A'), PORT = +arg('port', 47534), N = +arg('n', 90), SECS = +arg('secs', 95)
const BIN = VARIANT !== 'A', Q = 65535 / 1000, INPUT_HZ = 20

const bots = []
for (let i = 0; i < N; i++) {
  const b = { id: -1, x: 500, z: 500, yaw: Math.random() * 6.28, wander: Math.random() * 6.28, zone: { x: 500, z: 500, r: 700 },
    others: new Map(), rx: 0, snaps: 0, gaps: [], last: 0, seq: 0 }
  b.ws = new WebSocket(`ws://127.0.0.1:${PORT}`, { perMessageDeflate: false })
  b.ws.binaryType = 'nodebuffer'
  b.ws.on('message', (d, isBin) => onMsg(b, d, isBin))
  b.ws.on('error', () => {})
  bots.push(b)
}

function onMsg(b, d, isBin) {
  const now = performance.now()
  if (!isBin) {
    const m = JSON.parse(d.toString())
    if (m.t === 'welcome') { b.id = m.you; return }
    if (m.t !== 'snap') return
    note(b, d.length, now)
    b.zone = m.zone
    b.others.clear()
    for (const o of m.party) { if (o.id === b.id) { b.x = o.x; b.z = o.z } else if (!o.down) b.others.set(o.id, o) }
    return
  }
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength)
  if (v.getUint8(0) === 0) { b.id = v.getUint8(1); return }
  note(b, d.length, now)
  let p = 3
  b.zone = { x: v.getUint16(p) / Q, z: v.getUint16(p + 2) / Q, r: v.getUint16(p + 4) / 10 }; p += 6
  p += 2 // hp, alive
  const cnt = v.getUint8(p++)
  for (let i = 0; i < cnt; i++) {
    const id = v.getUint8(p++), mask = v.getUint8(p++)
    const o = b.others.get(id) ?? { id, qx: 0, qz: 0, down: false }
    if (mask & 0x40) { o.qx += v.getInt8(p++); o.qz += v.getInt8(p++) }
    if (mask & 0x03) { o.qx = v.getUint16(p); o.qz = v.getUint16(p + 2); p += 4 }
    if (mask & 0x04) p += 2
    if (mask & 0x08) p += 1
    if (mask & 0x10) p += 1
    if (mask & 0x20) o.down = v.getUint8(p++) === 1
    o.x = o.qx / Q; o.z = o.qz / Q
    b.others.set(id, o)
  }
  const gone = v.getUint8(p++)
  for (let i = 0; i < gone; i++) b.others.delete(v.getUint8(p++))
  const me = b.others.get(b.id); if (me) { b.x = me.x; b.z = me.z }
}

let measuring = false
function note(b, len, now) {
  if (!measuring) return
  b.rx += len; b.snaps++
  if (b.last) b.gaps.push(now - b.last)
  b.last = now
}

function think(b) {
  if (b.ws.readyState !== 1 || b.id < 0) return
  // move: toward the zone centre when near its edge, else wander; strafe a little
  b.wander += (Math.random() - 0.5) * 0.6
  let mx = Math.sin(b.wander), mz = Math.cos(b.wander)
  const dz = Math.hypot(b.zone.x - b.x, b.zone.z - b.z)
  if (dz > b.zone.r * 0.7) { mx = (b.zone.x - b.x) / dz; mz = (b.zone.z - b.z) / dz }
  // aim + shoot at the nearest visible keeper within 100 m (about 2.5 shots/s when one is there)
  let best = null, bd = 100
  for (const o of b.others.values()) { if (o.id === b.id || o.down) continue; const d = Math.hypot(o.x - b.x, o.z - b.z); if (d < bd) { bd = d; best = o } }
  let fire = 0
  if (best) { b.yaw = Math.atan2(best.x - b.x, best.z - b.z) + (Math.random() - 0.5) * 0.02; fire = Math.random() < 0.125 ? 1 : 0 }
  else b.yaw += (Math.random() - 0.5) * 0.3
  if (BIN) {
    const a = Buffer.alloc(7); a[0] = 2; a.writeUInt16BE(b.seq++ & 0xffff, 1); a.writeInt8(Math.round(mx * 127), 3); a.writeInt8(Math.round(mz * 127), 4)
    a[5] = (Math.round(((b.yaw % 6.2832) + 6.2832) / 6.2832 * 256)) & 255; a[6] = fire
    b.ws.send(a)
  } else b.ws.send(JSON.stringify({ t: 'in', seq: b.seq++, mx: +mx.toFixed(3), mz: +mz.toFixed(3), yaw: +b.yaw.toFixed(3), fire }))
}

// stagger the 90 bots' input sends across the 50 ms period, like real clients would be
const t0 = performance.now()
let mStart = 0
setTimeout(() => { measuring = true; mStart = performance.now() }, 1500)
bots.forEach((b, i) => setTimeout(() => setInterval(() => think(b), 1000 / INPUT_HZ), 2000 + (i * 50) / N))

const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))] }
let closed = 0, done = false
bots.forEach(b => b.ws.on('close', () => { if (++closed === N) report() }))
setTimeout(report, SECS * 1000)
function report() {
  if (done) return; done = true
  const el = (bots.reduce((m, b) => b.last > m ? b.last : m, 0) - mStart) / 1000
  const got = bots.filter(b => b.snaps > 0)
  const gaps = got.flatMap(b => b.gaps)
  const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length
  const sd = Math.sqrt(gaps.reduce((s, g) => s + (g - mean) ** 2, 0) / gaps.length)
  const out = {
    variant: VARIANT, bots: N, connected: got.length,
    perClientDownPayloadBps: Math.round(got.reduce((s, b) => s + b.rx, 0) / got.length / el),
    snapsPerSec: +(got.reduce((s, b) => s + b.snaps, 0) / got.length / el).toFixed(2),
    gapMeanMs: +mean.toFixed(1), gapSdMs: +sd.toFixed(1), gapP50Ms: +pct(gaps, 0.5).toFixed(1), gapP99Ms: +pct(gaps, 0.99).toFixed(1), gapMaxMs: +gaps.reduce((m, g) => g > m ? g : m, 0).toFixed(1),
    avgVisible: +(got.reduce((s, b) => s + b.others.size, 0) / got.length).toFixed(1),
    rssMB: Math.round(process.memoryUsage().rss / 1048576),
  }
  console.log('BOTS ' + JSON.stringify(out))
  for (const b of bots) b.ws.terminate()
  setTimeout(() => process.exit(0), 200)
}
