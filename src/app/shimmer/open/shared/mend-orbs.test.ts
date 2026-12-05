// BETA M434 Mend orbs: the rules (spawn, lifetime, full-health ignore, take-once) + the wire.  npx tsx src/app/shimmer/open/shared/mend-orbs.test.ts
import { MEND_ORBS, freshOrbs, shares, spawnOrbs, liveOrbs, orbAlpha, touched, grant, healOf, encodeOrb, decodeOrb, hearOrb, orbKey, idOf, byOf, needsHealth } from './mend-orbs'
import { castForMove } from '../../play3d/cast'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('✗ ' + m) } }

// the heal total is Mend's own (no new balance) and the shares sum to it
const HEAL = castForMove('mend').heal
ok(HEAL > 0, `mend heals (${HEAL})`)
ok(shares(35, 3).join(',') === '12,12,11', `35 in 3 = 12,12,11 (${shares(35, 3)})`)
ok(shares(HEAL, MEND_ORBS.count).reduce((a, b) => a + b, 0) === HEAL, 'the orbs sum to the cast heal')
ok(shares(2, 3).length === 2 && shares(2, 3).every(a => a === 1), 'a heal smaller than the count drops no empty orb')
ok(shares(0, 3).length === 0, 'no heal, no orbs')

// spawn: count orbs, on a ring around the feet, each standing MEND_ORBS.secs
const st = freshOrbs(), at = { x: 10, y: 2, z: -4 }
const os = spawnOrbs(st, 'A', at, HEAL, 100)
ok(os.length === MEND_ORBS.count, `${MEND_ORBS.count} orbs (${os.length})`)
ok(os.every(o => Math.abs(Math.hypot(o.x - at.x, o.z - at.z) - MEND_ORBS.ring) < 1e-6 && o.y === at.y), 'on the ring at the feet height')
ok(os.every(o => o.expiresAt === 100 + MEND_ORBS.secs) && MEND_ORBS.secs >= 4 && MEND_ORBS.secs <= 6, 'each stands ~5 s')
ok(new Set(os.map(o => o.key)).size === os.length && os.every(o => o.key === orbKey('A', o.i)), 'unique owner-scoped keys')
ok(MEND_ORBS.ring > MEND_ORBS.touchR, 'the caster standing still does not swallow them (ring past the touch reach)')

// lifetime
ok(liveOrbs(st, 104.9).length === 3, 'all standing at 4.9 s')
ok(orbAlpha(os[0], 102) === 1 && orbAlpha(os[0], 104.5) > 0 && orbAlpha(os[0], 104.5) < 1, 'solid, then fading in the last second')
const st2 = freshOrbs(); spawnOrbs(st2, 'A', at, HEAL, 100)
ok(liveOrbs(st2, 105).length === 0 && st2.orbs.size === 0, 'gone at 5 s (and dropped from the state)')

// full health is ignored; below full takes; down takes nothing
const o0 = os[0], on = { x: o0.x, z: o0.z }
ok(touched(st, { ...on, hp: 100, hpMax: 100 }, 101) === null, 'a full-health keeper passes through')
ok(st.orbs.has(o0.key), 'and the orb stays')
ok(touched(st, { ...on, hp: 0, hpMax: 100 }, 101) === null, 'a downed keeper takes nothing')
ok(touched(st, { ...on, hp: 60, hpMax: 100 }, 101)?.key === o0.key, 'a hurt keeper touching it takes it')
ok(touched(st, { x: o0.x + MEND_ORBS.touchR + 0.05, z: o0.z, hp: 60, hpMax: 100 }, 101) === null, 'out of reach: nothing')
ok(touched(st, { ...on, hp: 60, hpMax: 100 }, 106) === null, 'an expired orb is not taken')
ok(needsHealth({ hp: 99, hpMax: 100 }) && !needsHealth({ hp: 100, hpMax: 100 }), 'needsHealth')

// the share it heals: its amount, capped by what is missing
ok(healOf(o0, { hp: 60, hpMax: 100 }) === o0.amount, 'heals its share')
ok(healOf(o0, { hp: 95, hpMax: 100 }) === 5, 'never past full')

// take-once: the owner grants the first ask only
const k = o0.key
const g1 = grant(st, k, 101), g2 = grant(st, k, 101.01)
ok(!!g1 && g1.key === k, 'the first ask wins it')
ok(g2 === null, 'a second ask gets nothing')
ok(!st.orbs.has(k) && touched(st, { ...on, hp: 60, hpMax: 100 }, 101) === null, 'gone for the next toucher')
ok(grant(st, os[1].key, 200) === null, 'a spent orb cannot be granted')

// a pending (asked, not yet answered) orb is not taken twice by the asker
const st3 = freshOrbs(); const [p0] = spawnOrbs(st3, 'B', at, HEAL, 0); p0.pending = true
ok(touched(st3, { x: p0.x, z: p0.z, hp: 10, hpMax: 100 }, 1) === null, 'a pending orb is not asked for again')

// the wire: seconds LEFT, laid on the hearer's own clock; heard twice = laid once; bad records refused
const st4 = freshOrbs(); const [w] = spawnOrbs(st4, 'A', at, HEAL, 50)
const msg = encodeOrb(w, 52)
ok(msg.s === MEND_ORBS.secs - 2, `seconds left on the wire (${msg.s})`)
const heard = decodeOrb(JSON.parse(JSON.stringify(msg)), 'A', 9000)
ok(!!heard && heard.key === w.key && heard.expiresAt === 9000 + msg.s && heard.amount === w.amount && heard.owner === 'A', 'decoded on the hearer clock')
const st5 = freshOrbs(); hearOrb(st5, heard!); hearOrb(st5, { ...heard!, amount: 99 })
ok(st5.orbs.size === 1 && st5.orbs.get(w.key)!.amount === w.amount, 'heard twice = laid once')
ok(decodeOrb({ ...msg, s: 0 }, 'A', 0) === null && decodeOrb({ ...msg, s: 60 }, 'A', 0) === null, 'no spent / overlong orb')
ok(decodeOrb({ ...msg, x: NaN }, 'A', 0) === null && decodeOrb({ ...msg, a: 0 }, 'A', 0) === null && decodeOrb(null, 'A', 0) === null && decodeOrb(msg, '', 0) === null, 'bad records refused')
ok(idOf({ i: 3 }) === 3 && idOf({ i: 'x' }) === null && byOf({ by: 'B' }) === 'B' && byOf({}) === null, 'take / gone payloads')

console.log(`mend-orbs: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
