// BETA M424: the spine sandbox's guard. Run: npx tsx src/lib/spine-sandbox.test.ts
// The rules that keep the owner's live keeper untouched: the owner swap, the server write guard, the seed (read-only on
// the real keeper) and the wipe (only the sandbox's keys).
export {}
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

class Mem implements Storage {
  m = new Map<string, string>()
  get length() { return this.m.size }
  clear() { this.m.clear() }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null }
  key(i: number) { return [...this.m.keys()][i] ?? null }
  removeItem(k: string) { this.m.delete(k) }
  setItem(k: string, v: string) { this.m.set(k, String(v)) }
}
const g = globalThis as unknown as Record<string, unknown>
const session = new Mem(), local = new Mem()
g.window = { location: { origin: 'https://ather.games', pathname: '/', search: '' }, dispatchEvent: () => true }
g.sessionStorage = session
g.localStorage = local

async function main() {
  const S = await import('./save-slot')
  const X = await import('./spine-sandbox')
  const { keeperKeyFor } = await import('./keeper-local')

  // ── the owner swap ──
  S.setSaveOwner('u_alex')
  ok(S.saveOwner() === 'u_alex', 'no sandbox record: the boot answer stands')
  session.setItem(S.SANDBOX_SESSION_KEY, JSON.stringify({ v: 1, act: 2, stage: 'jump', back: '/' }))
  S.setSaveOwner('u_alex')
  ok(S.saveOwner() === X.SANDBOX_OWNER, `★ sandbox record: every boot answer is the sandbox owner (got ${S.saveOwner()})`)
  S.setSaveOwner(null)
  ok(S.saveOwner() === X.SANDBOX_OWNER, 'sandbox: an anonymous boot is the sandbox too')
  ok(!X.SANDBOX_OWNER.includes(':'), 'the sandbox owner has no colon (key scans split u:<owner>:<base>)')
  session.removeItem(S.SANDBOX_SESSION_KEY)
  S.setSaveOwner('u_alex')
  ok(S.saveOwner() === 'u_alex', 'record gone: the real owner is back')

  // ── the server write guard ──
  const o = 'https://ather.games', B = (m: string, u: string) => X.sandboxBlocks(m, u, o)
  ok(B('POST', '/api/saves/open') && B('POST', '/api/saves/open/lease') && B('POST', '/api/saves'), '★ cloud saves refused')
  ok(B('POST', '/api/purse') && B('POST', '/api/cluster/garden') && B('POST', '/api/exchange') && B('PUT', `${o}/api/brewing`), 'purse / cluster / exchange / brewing refused')
  ok(B('post', '/api/fair/dash'), 'method case does not matter')
  ok(!B('GET', '/api/saves/open') && !B('HEAD', '/api/purse'), 'reads pass')
  ok(!B('POST', '/api/owner') && !B('POST', '/api/auth/logout'), 'owner + auth routes pass')
  ok(!B('POST', '/some/page') && !B('POST', 'https://other.example/api/x'), 'off /api or off-site: not the account')

  // ── the record ──
  ok(X.parseSandbox(JSON.stringify({ v: 1, act: 6, stage: 'play', back: '/x' }))?.act === 6, 'a record parses')
  ok(X.parseSandbox(JSON.stringify({ v: 1, act: 8, stage: 'play', back: '/x' })) === null && X.parseSandbox('{') === null, 'bad act / corrupt: null')
  ok(X.landFor(1) === '/shimmer/open/continent' && X.landFor(4) === '/shimmer/open/continent' && X.landFor(5) === '/shimmer/open/ather' && X.landFor(7) === '/shimmer/open/ather', 'acts 1-4 continent, 5-7 Ather')
  ok(X.jumpUrl(6) === '/shimmer/open/ather?spinejump=6' && !X.jumpUrl(6).includes('spine=1'), 'the jump never writes the device spine flag')

  // ── seed + wipe ──
  const real = new Map([[keeperKeyFor('ather:shimmer:birthRune', 'u_alex'), 'ember'], [keeperKeyFor('open.keeper.name.v1', 'u_alex'), 'Alex'],
    [keeperKeyFor('open.spine.v1', 'u_alex'), '{"act":3}'], [keeperKeyFor('open.tutorial.v1', 'u_alex'), '{"x":1}'], ['open.spine.flag', '1']])
  local.clear(); for (const [k, v] of real) local.setItem(k, v)
  local.setItem(keeperKeyFor('open.inv.v1', X.SANDBOX_OWNER), 'old')
  X.wipeSandbox(local)
  X.seedSandbox(local, 'u_alex')
  ok(local.getItem(keeperKeyFor('open.inv.v1', X.SANDBOX_OWNER)) === null, 'wipe: an old sandbox key is gone')
  ok(local.getItem(keeperKeyFor('ather:shimmer:birthRune', X.SANDBOX_OWNER)) === 'ember', 'seed: the birth rune is copied')
  ok(local.getItem(keeperKeyFor('open.spine.v1', X.SANDBOX_OWNER)) === null, 'seed: progress is NOT copied')
  ok([...real].every(([k, v]) => local.getItem(k) === v), '★ seed + wipe: every real key byte-identical')
  X.wipeSandbox(local)
  ok([...real].every(([k, v]) => local.getItem(k) === v) && X.sandboxKeys(local).length === 0, '★ wipe touches only the sandbox')
  // an anonymous real keeper (bare keys) seeds the same way
  local.clear(); local.setItem('ather:shimmer:birthRune', 'tide')
  X.seedSandbox(local, null)
  ok(local.getItem(keeperKeyFor('ather:shimmer:birthRune', X.SANDBOX_OWNER)) === 'tide' && local.getItem('ather:shimmer:birthRune') === 'tide', 'anonymous keeper: seeded, untouched')

  console.log(`spine-sandbox: ${pass} pass, ${fails.length} fail`)
  for (const f of fails) console.log('  FAIL ' + f)
  process.exit(fails.length ? 1 : 0)
}
void main()
