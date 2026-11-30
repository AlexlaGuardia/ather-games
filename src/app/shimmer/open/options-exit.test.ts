// BETA M263: 'Exit game' sits DIRECTLY under Resume in the open world's Options, and it is a FULL document navigation to '/'
// (a plain <a href>), so the browser's pagehide/beforeunload run every save-on-leave the game has and the MP socket closes.
// A router push (next/link, router.push) would skip them. Run: npx tsx src/app/shimmer/open/options-exit.test.ts
import { readFileSync, existsSync } from 'node:fs'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const panel = readFileSync(new URL('../hud/options-panel.tsx', import.meta.url), 'utf8')
const opts = readFileSync(new URL('./options.tsx', import.meta.url), 'utf8')
ok(/label="▶ Resume"[^\n]*\/>\s*\n\s*\{exit\}/.test(panel), 'the exit slot renders on the line right after Resume')
ok(/exit=\{<OptionRow href="\/" label="Exit game"/.test(opts), "the open world passes 'Exit game' as a plain href to '/'")
ok(!/href=\{?["']\/["']\}?[^\n]*(router|Link)/.test(opts) && !/from 'next\/link'/.test(opts), 'no client-side router for the exit')
ok(/<a href=\{href\}/.test(panel), 'OptionRow with href is a plain anchor (full navigation)')
// M298 s3 (SIGNED 449e666): the Sound tab note is the canon Main word for word, and the old 'quiet for now' apology is gone.
const SOUND_CANON = '/root/athernyx/CANON/game/shimmer-lines-sound-tab-m298.md'
if (existsSync(SOUND_CANON)) {
  const raw = readFileSync(SOUND_CANON, 'utf8')
  ok(/SIGNED by Alex/.test(raw.split('\n').slice(0, 4).join('\n')), 'sound tab canon file is signed')
  const main = raw.match(/^- \*\*Main:\*\* (.+?)\s+\(\d+ words/m)?.[1].trim() ?? ''
  ok(main.length > 0 && opts.includes(`>${main}</p>`), 'Options > Sound note = canon Main: ' + main)
} else console.log('skip: sound tab canon file not on this box')
ok(!/quiet for now/.test(opts), "the old 'quiet for now' note is gone")
console.log(`${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
