import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const O = '/root/ather-games/src/app/shimmer/open'
const { makeRegion } = await import(O + '/region')
const { cachedPlan } = await import(O + '/foot-solids')
const { doorsCached } = await import(O + '/business/doors')
const { marketFor } = await import(O + '/business/market')
const { lotsForSale } = await import(O + '/towns/lots')
const { talkersOf } = await import(O + '/continent/door-folk')
const { SHIPYARD_PLOTS } = await import(O + '/business/shipyard-plots')
const { makeOfTown } = await import(O + '/business/courser-lot')
const meta = JSON.parse(readFileSync('/root/ather-games/public/open/continent.json', 'utf8'))
const raw = gunzipSync(readFileSync('/root/ather-games/public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const talk = talkersOf(R)
const out: any[] = []
R.meta.places.forEach((p: any, i: number) => {
  const pl = cachedPlan(R, i)
  const doors = doorsCached(R, p.id)
  const tk = talk.filter((t: any) => doors.some((d: any) => d.key === t.key)).map((t: any) => `${t.name}@${t.key}`)
  out.push({ id: p.id, name: p.name, kind: p.kind, x: Math.round(p.x), z: Math.round(p.z), r: Math.round(pl.r),
    buildings: pl.buildings.length, core: pl.buildings.filter((b: any) => b.core).length,
    fronts: pl.buildings.filter((b: any) => b.front).map((b: any) => b.front),
    lotsForSale: lotsForSale(R, p.id).length, market: marketFor(R, p.id).map((o: any) => `${o.kind}:${o.lot.id}`),
    doors: doors.map((d: any) => d.key), talkers: tk, station: !!pl.station, temple: !!pl.temple, port: !!pl.port, wall: !!pl.wall,
    walks: pl.walks?.length ?? 0, boards: pl.boards?.length ?? 0,
    plots: SHIPYARD_PLOTS.filter((s: any) => s.town === p.id).map((s: any) => s.key), make: makeOfTown(p.id)?.name ?? null })
})
console.log(JSON.stringify(out))
