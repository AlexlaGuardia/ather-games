// BETA M529 + M530: the flying planner's keys. Run: npx tsx src/app/shimmer/open/ather/build-keys.test.ts
import { buildKeyAction, PAGE_KEYS, PAN_KEYS, claimBuildEsc, runEscClaim, escClaimed } from './build-keys'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// M529: every page key but E is swallowed in planning, a piece on the pointer or not
for (const code of PAGE_KEYS.filter(k => k !== 'KeyE')) for (const placing of [false, true]) {
  ok(buildKeyAction(code, { placing }) === 'swallow', `${code} swallowed (placing=${placing})`)
  ok(buildKeyAction(code, { placing, repeat: true }) === 'swallow', `${code} held swallowed (placing=${placing})`)
}
for (const code of ['KeyM', 'KeyI', 'Tab', 'KeyJ', 'KeyP', 'KeyU', 'KeyC', 'KeyO', 'Space']) ok(PAGE_KEYS.includes(code), `${code} is a page key`)
// E: the catalog with nothing on the pointer; workshop's set while placing
ok(buildKeyAction('KeyE', { placing: false, hasCatalog: true }) === 'catalog', 'E opens the catalog')
ok(buildKeyAction('KeyE', { placing: true, hasCatalog: true }) === 'pass', 'E while placing goes to the placing keys (sets)')
ok(buildKeyAction('KeyE', { placing: false, hasCatalog: true, repeat: true }) === 'swallow', 'a held E does not flap the catalog')
ok(buildKeyAction('KeyE', { placing: false, hasCatalog: true, typing: true }) === 'swallow', 'E in a text box: no catalog')
ok(buildKeyAction('KeyE', { placing: false }) === 'swallow', 'no catalog registered: E still never reaches the page')
// the placing keys still reach workshop while placing
for (const code of ['KeyR', 'KeyG', 'KeyT', 'Enter']) ok(buildKeyAction(code, { placing: true }) === 'pass', `${code} passes to the placing keys`)
for (const code of PAN_KEYS) for (const placing of [false, true]) ok(buildKeyAction(code, { placing }) === 'pan', `${code} pans (placing=${placing})`)
// Esc: the ghost first, then planning
ok(buildKeyAction('Escape', { placing: true }) === 'pass', 'Esc while placing: workshop cancels the ghost')
ok(buildKeyAction('Escape', { placing: false }) === 'exit', 'Esc with nothing on the pointer leaves planning')

// M530: an open ask takes Esc (closes it, planning stays), placing or not
ok(buildKeyAction('Escape', { placing: false, claimed: true }) === 'claim', 'Esc on the ask = the ask, not exit')
ok(buildKeyAction('Escape', { placing: true, claimed: true }) === 'claim', 'Esc on the ask while placing = the ask')
ok(!escClaimed(), 'no ask: no claim')
let open = true
const off = claimBuildEsc(() => { open = false; return true })
ok(escClaimed(), 'the ask claims Esc')
ok(runEscClaim() && !open, 'Esc closes the ask')
off()
ok(!escClaimed() && !runEscClaim(), 'the ask gone: Esc is planning\'s again')

if (fails.length) { console.log(`FAIL ${fails.length}/${pass + fails.length}`); for (const f of fails) console.log('  x', f); process.exit(1) }
console.log(`build-keys: ${pass} passed`)
