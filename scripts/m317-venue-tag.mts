// BETA M317/M114 (11-30): ONE-TIME tag of the published Nyx venue zone as kind 'venue' (no door point). Same safety as m317-venue-publish.mts.
// (orig header: publish of the Nyx concert venue (continent/concerts.ts VENUE_ZONE, the seed) through the World Builder,
// so Alex edits it there (zone id m317-venue). Owner only, against prod's save-builder API. Refuses if a check publish is in flight
// (the last version is a 'check:' one with no rollback after it) or if the draft differs from live (Alex's unpublished work would go
// live). Adds the venue to the draft (so Alex's next Publish keeps it), publishes, and prints the new live version.
// ★ Writes version files under world/builder/nyx/ (tracked): commit them after a run.
//   OWNER_KEY=... npx tsx scripts/m317-venue-publish.mts [--url https://ather.games] [--dry]
import { VENUE_ZONE, VENUE_ID } from '../src/app/shimmer/open/continent/concerts'
const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = arg('--url', 'https://ather.games'), dry = process.argv.includes('--dry'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY missing'); process.exit(2) }
const r0 = await fetch(`${url}/owner?key=${encodeURIComponent(KEY)}`, { redirect: 'manual' })
const cookie = (r0.headers.getSetCookie?.() ?? []).map(c => c.split(';')[0]).join('; ')
if (!cookie) { console.error('no owner cookie', r0.status); process.exit(2) }
const H = { cookie, 'Content-Type': 'application/json' }
const get = async () => { const r = await fetch(`${url}/shimmer/save-builder?map=nyx`, { headers: H, cache: 'no-store' }); if (!r.ok) throw new Error(`GET ${r.status}`); return r.json() as Promise<{ draft: Record<string, unknown>; live: Record<string, unknown>; index: { live: number; versions: { v: number; note: string }[] } }> }
const post = async (b: Record<string, unknown>) => { const r = await fetch(`${url}/shimmer/save-builder`, { method: 'POST', headers: H, body: JSON.stringify({ map: 'nyx', ...b }) }); const t = await r.text(); if (!r.ok) throw new Error(`POST ${b.action} ${r.status} ${t.slice(0, 200)}`); return JSON.parse(t) }
const s = await get(), last = s.index.versions[s.index.versions.length - 1]
console.log(`live v${s.index.live}; last version v${last?.v} '${last?.note}'`)
if (last?.note?.startsWith('check:')) { console.error('REFUSED: a check publish is in flight (no rollback after it yet)'); process.exit(3) }
const zonesOf = (l: Record<string, unknown>) => ((l.zones as { id: string; tag?: unknown }[] | undefined) ?? [])
const canon = (l: Record<string, unknown>) => JSON.stringify({ ...l, zones: zonesOf(l).filter(z => z.id !== VENUE_ID) })
if (canon(s.draft) !== canon(s.live)) { console.error('REFUSED: the Nyx draft differs from live (unpublished work)'); process.exit(4) }
const lz = zonesOf(s.live).find(z => z.id === VENUE_ID), dz = zonesOf(s.draft).find(z => z.id === VENUE_ID)
if (!lz || !dz) { console.error('REFUSED: venue zone missing from draft or live'); process.exit(5) }
if (JSON.stringify(lz) !== JSON.stringify(dz)) { console.error('REFUSED: venue draft != live'); process.exit(6) }
if ((lz.tag as { kind?: string } | null)?.kind === 'venue') { console.log('already tagged venue'); process.exit(0) }
const tagIt = (l: Record<string, unknown>) => ({ ...l, zones: zonesOf(l).map(z => z.id === VENUE_ID ? { ...z, tag: { kind: 'venue' } } : z) })
if (dry) { console.log('DRY: would tag venue'); process.exit(0) }
await post({ action: 'draft', layer: tagIt(s.draft) })
const p = await post({ action: 'publish', note: 'M317/M114: tag the venue zone as venue (no door)' })
const live = await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json() as { zones?: { id: string; tag?: { kind?: string }; build?: unknown[] }[] }
const v = live.zones?.find(z => z.id === VENUE_ID)
console.log(`published: live v${p.index?.live}; venue tag ${v?.tag?.kind}; parts ${v?.build?.length}`)
process.exit(v?.tag?.kind === 'venue' && v.build?.length === VENUE_ZONE.build!.length ? 0 : 1)
