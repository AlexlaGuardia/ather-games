// BETA M317 s2 (11-30): the concert venue is a World Builder zone Alex can edit. Owner, 1280x800: open the Nyx World Builder
// (?mode=builder&map=nyx) and read the zones it loaded (window.__terrain.zones(), the draft): zone m317-venue is there with its parts;
// save-builder GET (what the builder edits): it is in the draft AND the live layer. Read-only: nothing is saved or published. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m317-builder-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY missing'); process.exit(2) }
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (c) pass++; else fails.push(m) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const snap = await p.evaluate(async () => { const r = await fetch('/shimmer/save-builder?map=nyx', { cache: 'no-store' }); return r.ok ? r.json() : null }) as { draft: { zones?: { id: string; build?: unknown[] }[] }; live: { zones?: { id: string; build?: unknown[] }[] }; index: { live: number } } | null
  const dz = snap?.draft.zones?.find(z => z.id === 'm317-venue'), lz = snap?.live.zones?.find(z => z.id === 'm317-venue')
  ok(!!dz && !!lz && (dz.build?.length ?? 0) > 0 && JSON.stringify(dz) === JSON.stringify(lz), `save-builder: zone m317-venue in the Nyx draft and live (v${snap?.index.live}), ${lz?.build?.length ?? 0} parts`)
  await p.goto(`${url}/shimmer/dev?mode=builder&map=nyx`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "nyx"', { timeout: 240000, polling: 500 })
  const zs = await p.evaluate('window.__terrain.zones()') as { id: string; tag: unknown; build: { item: string }[] }[]
  const v = zs.find(z => z.id === 'm317-venue')
  ok((v?.tag as { kind?: string } | null)?.kind === 'venue', `the venue zone is tagged venue (${JSON.stringify(v?.tag)})`)
  ok(!!v && v.build.filter(q => q.item === 'foundation_low').length === 8 && v.build.filter(q => q.item === 'column').length === 4, `the World Builder lists the venue zone for Nyx (${zs.length} zones; venue ${v ? `${v.build.length} parts` : 'MISSING'})`)
  ok(errs.length === 0, `0 page errors (${errs.join(' | ')})`)
} finally { await br.close() }
console.log(fails.length ? `FAIL ${fails.length}` : `ALL PASS (${pass})`)
process.exit(fails.length ? 1 : 0)
