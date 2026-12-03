// BETA M400: the scale avatar's rules (pure). Run: npx tsx src/app/shimmer/dev/editors/scale-avatar-core.test.ts
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { spawnSpot, segDist, hitsAvatar, clickCarry, escCarry, IDLE, SPAWN_OFF, HIT_SLOP_PX, type Carry } from './scale-avatar-core'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// ── where he first stands ──
const flat = () => 10
const s0 = spawnSpot({ x: 100, z: -50 }, flat)!
ok(s0.x === 100 + SPAWN_OFF && s0.z === -50 + SPAWN_OFF, `on open ground: ${SPAWN_OFF} m off the focus`)
// the focus ringed by void (the Glade's centre): the nearest finite ground on the spiral
const island = (x: number, z: number) => (Math.hypot(x - 40, z) < 10 ? 5 : NaN)
const s1 = spawnSpot({ x: 0, z: 0 }, island)!
ok(!!s1 && Number.isFinite(island(s1.x, s1.z)), `void at the focus: stands on the nearest ground (${s1?.x.toFixed(1)}, ${s1?.z.toFixed(1)})`)
// sea at the focus, dry land further out: the dry land; all sea: the first wet spot rather than nothing
const coast = (x: number) => (x > 60 ? 4 : -3)
const s2 = spawnSpot({ x: 0, z: 0 }, coast, 0)!
ok(coast(s2.x) > 0, `sea at the focus: walks out to dry land (x ${s2.x.toFixed(1)})`)
ok(spawnSpot({ x: 0, z: 0 }, () => -5, 0) !== null, 'all sea: still stands somewhere (on the sea floor) rather than nowhere')
ok(spawnSpot({ x: 0, z: 0 }, () => NaN) === null, 'no ground anywhere: nowhere (hidden)')

// ── did the click land on him ──
ok(Math.abs(segDist(5, 0, 0, -10, 0, 10) - 5) < 1e-9 && Math.abs(segDist(0, 13, 0, -10, 0, 10) - 3) < 1e-9, 'segment distance: side and past the end')
const feet = { x: 400, y: 300, behind: false }, crown = { x: 400, y: 260, behind: false }
ok(hitsAvatar(402, 280, feet, crown, 6), 'a click on his body hits')
ok(hitsAvatar(400 + HIT_SLOP_PX - 1, 300, feet, crown, 2), `a tiny far figure: within ${HIT_SLOP_PX} px still hits`)
ok(!hitsAvatar(400 + HIT_SLOP_PX + 2, 280, feet, crown, 2), 'a click beside him misses')
ok(hitsAvatar(430, 280, feet, crown, 40) && !hitsAvatar(430, 280, feet, crown, 10), 'close up: his on-screen width is the reach')
ok(!hitsAvatar(400, 280, { ...feet, behind: true }, crown, 6), 'behind the camera: never a hit')

// ── the carry ──
const at = { x: 1, z: 2 }
let r = clickCarry(IDLE, false, at, true)
ok(!r.mine && !r.next.carrying, 'a click off him while idle is not his (the brush / lock get it)')
r = clickCarry(IDLE, true, at, true)
ok(r.mine && r.next.carrying && (r.next as Extract<Carry, { carrying: true }>).from.x === 1, 'a click on him picks him up, remembering where from')
const held = r.next
const moved = { x: 50, z: 60 }
r = clickCarry(held, false, moved, true)
ok(r.mine && !r.next.carrying, 'carried: the next click sets him down (and is his: no stroke)')
r = clickCarry(held, false, moved, false)
ok(r.mine && r.next.carrying, 'carried over no ground: the click is his but he stays in hand')
const e = escCarry(held)
ok(!!e && !e.next.carrying && e.back.x === 1 && e.back.z === 2, 'Esc while carried: back where he was picked up')
ok(escCarry(IDLE) === null, 'Esc while idle is not his')

// ── mounted where it should be, and nowhere in the game ──
const fly = readFileSync('src/app/shimmer/dev/editors/BuilderFly.tsx', 'utf8')   // run from the repo root
ok(/<ScaleAvatar heightAt=\{p\.heightAt\} focus=\{p\.focus\}/.test(fly), 'BuilderFly (every World Builder map) mounts the avatar')
ok(fly.includes("'glade-places', 'scale-avatar'"), "BuilderFly's scene() count skips him (he is not terrain)")
const users = execSync("grep -rl \"from './scale-avatar'\\|editors/scale-avatar'\" src/app || true", { cwd: process.cwd() }).toString().trim().split('\n').filter(f => f && !f.endsWith('.test.ts'))
ok(users.length === 1 && users[0].endsWith('dev/editors/BuilderFly.tsx'), `only the editor imports him (${users.join(', ')})`)

console.log(fails ? `\n${fails} FAILED` : '\nall pass'); process.exit(fails ? 1 : 0)
