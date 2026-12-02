// Run: npx tsx src/app/shimmer/open/shared/tune-gate.test.ts
// M368 follow-up: the ?tune=1 grants (+100k Marks into the real purse, day skips) are owner-only on prod.
import { readFileSync } from 'node:fs'
import { tuneAsked, tuneAllowed } from './tune-gate'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
ok(tuneAsked('?tune=1') && tuneAsked('?tune') && tuneAsked('?x=2&tune=1'), 'tune asked')
ok(!tuneAsked('') && !tuneAsked('?tune=0') && !tuneAsked('?tuner=1'), 'tune not asked')
ok(!tuneAllowed('?tune=1', false, 'production'), 'prod non-owner: ?tune=1 does nothing')
ok(tuneAllowed('?tune=1', true, 'production'), 'prod owner: tune works')
ok(!tuneAllowed('', true, 'production'), 'owner without the param: off')
ok(tuneAllowed('?tune=1', false, 'development'), 'local dev server: open for lane previews')
ok(!tuneAllowed('?tune=1', 'yes' as unknown as boolean, 'production'), 'only a real true counts as owner')
// the pages read the gate, not the raw param (a raw URLSearchParams tune read is how the faucet leaked)
const here = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
for (const p of ['../continent/page.tsx', '../ather/page.tsx']) {
  const src = here(p)
  ok(/tuneAllowed\(/.test(src), `${p} uses tuneAllowed`)
  ok(!/searchParams?\(location\.search\)\.(has|get)\('tune'\)/.test(src.replace(/new URLSearchParams/g, 'searchParams')), `${p} has no raw ?tune read`)
}
const cont = here('../continent/page.tsx')
const m = cont.match(/useEffect\(\(\) => \{\s*if \(!tuneAllowed\(location\.search, isOwner\)\) return[\s\S]{0,400}?100_000/)
ok(m, 'continent: the +100,000 Marks key sits behind tuneAllowed(location.search, isOwner)')
console.log(`tune-gate: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
