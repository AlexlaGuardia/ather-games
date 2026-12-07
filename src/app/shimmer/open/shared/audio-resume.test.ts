// audio-resume.ts (BETA M257 s8). Run: npx tsx src/app/shimmer/open/shared/audio-resume.test.ts
// Proves: a suspended context is never asked to resume before the player's first gesture (each ask would stay pending forever:
// the per-frame idle leak), is always asked inside a gesture (Chrome's unlock rule), and after one only when no ask is in flight;
// a running context is never asked. And gun-sound.ts audio() (called every frame by ambienceTick) goes through the rule.
import { readFileSync } from 'fs'
import { shouldResume } from './audio-resume'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const before = { isActive: false, hasBeenActive: false }, inside = { isActive: true, hasBeenActive: true }, after = { isActive: false, hasBeenActive: true }

ok(!shouldResume('suspended', before, false), 'before any gesture: no ask (it can only pile up)')
ok(!shouldResume('suspended', before, true), 'before any gesture, one pending: no ask')
ok(shouldResume('suspended', inside, false), 'inside a gesture: ask')
ok(shouldResume('suspended', inside, true), 'inside a gesture even with one pending: ask (the unlock call)')
ok(shouldResume('suspended', after, false), 'after a gesture, none pending: ask')
ok(!shouldResume('suspended', after, true), 'after a gesture, one pending: no second ask')
for (const ua of [before, inside, after, null]) for (const p of [false, true]) {
  ok(!shouldResume('running', ua, p), `running: never ask (${JSON.stringify(ua)} pending ${p})`)
  ok(!shouldResume('closed', ua, p), `closed: never ask (${JSON.stringify(ua)} pending ${p})`)
}
ok(shouldResume('suspended', null, false) && !shouldResume('suspended', null, true), 'no userActivation API: one ask in flight at most')

// a 600-frame idle before any gesture asks zero times; a gesture asks once; frames after it with the ask pending ask zero more
let asks = 0, pending = false
for (let f = 0; f < 600; f++) if (shouldResume('suspended', before, pending)) { asks++; pending = true }
ok(asks === 0, `600 idle frames before a gesture: ${asks} asks (want 0)`)
if (shouldResume('suspended', inside, pending)) { asks++; pending = true }
for (let f = 0; f < 600; f++) if (shouldResume('suspended', after, pending)) { asks++; pending = true }
ok(asks === 1, `gesture + 600 frames with the ask pending: ${asks} asks (want 1)`)

const src = readFileSync(new URL('./gun-sound.ts', import.meta.url), 'utf8')
const fn = src.slice(src.indexOf('export function audio()'), src.indexOf('export const audioState'))
ok(/shouldResume\(ctx\.state/.test(fn), 'gun-sound audio() asks shouldResume before resume()')
ok((fn.match(/\.resume\(/g) ?? []).length === 1 && !/if \(ctx\.state === 'suspended'\) void ctx\.resume\(\)/.test(fn), 'gun-sound audio(): no unconditional resume()')

console.log(`audio-resume: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
