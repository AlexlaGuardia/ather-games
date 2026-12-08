'use client'
// ── BETA M455 s2: the World Builder's BORDERS panel (the district-border paint, district-paint.ts). Pick an area (each city its own
// colour, the Wilds yellow, a lone village brown) or the Eraser, then brush the map like Paint. The Borders toggle (beside POIs)
// shows / hides the paint. Labels are plain functional placeholders (owner-only UI, listed for @lark in the M455 s2 report).
import { dpTargets, dpCounts, shadesOf, DP_CITY0, type DistrictPaint } from '../../open/ather/district-paint'
import { CITIES, type City } from '../../open/ather/districts'

export const BORDERS_LABEL = {
  toggle: 'Borders', toggleTip: 'District borders you painted (Borders tool): show or hide',
  hint: 'Pick an area, then brush the map to paint its border. Each city has its own colour (each district a shade of it), Wilds zones are yellow, lone villages brown. Eraser clears. Saved with the map; the game does not use it yet.',
  districtShade: 'district shade',
  eraser: 'Eraser', cells: 'cells', oldZones: 'Old building zones on this map', oldTool: 'Old zone tool',
}

export function BordersPanel({ cities = CITIES, code, setCode, cells, zones, onOldZones, btn, on, off }: {
  cities?: readonly City[]; code: number; setCode: (c: number) => void; cells: DistrictPaint | undefined; zones: number; onOldZones: () => void; btn: string; on: string; off: string
}) {
  const n = dpCounts(cells)
  return (
    <div className="flex flex-col gap-1 mt-2" data-testid="borders-panel">
      <div className="text-[11px] text-white/55">{BORDERS_LABEL.hint}</div>
      {dpTargets().map(t => (
        <button key={t.id} className={`${btn} ${code === t.code ? on : off} text-left`} onClick={() => setCode(t.code)} data-testid={`border-${t.id}`} data-code={t.code}>
          <span className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 align-middle" style={{ background: `rgb(${t.rgb.join(',')})` }} />{t.label}
          {n[t.code] ? <span className="text-white/40"> · {n[t.code]} {BORDERS_LABEL.cells}</span> : null}
          {/* M455 s3: the city's district shades (each district draws its own shade of the city colour), keys as tooltips */}
          {(() => { const c = t.code >= DP_CITY0 ? cities[t.code - DP_CITY0] : undefined
            return c && c.districts.length > 1 ? <span className="flex gap-0.5 mt-0.5" data-testid={`border-shades-${c.id}`}>
              {shadesOf(c, t.rgb).map((rgb, k) => <span key={c.districts[k].key} title={`${c.districts[k].key} · ${BORDERS_LABEL.districtShade}`} data-key={c.districts[k].key} data-rgb={rgb.join(',')}
                className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: `rgb(${rgb.join(',')})` }} />)}
            </span> : null })()}
        </button>))}
      <button className={`${btn} ${code === 0 ? on : off} text-left`} onClick={() => setCode(0)} data-testid="border-erase">{BORDERS_LABEL.eraser}</button>
      {zones > 0 && <div className="text-[11px] text-white/45 mt-1 flex items-center gap-1" data-testid="borders-old-zones">
        {BORDERS_LABEL.oldZones}: {zones}
        <button className={`${btn} ${off} !py-0.5`} onClick={onOldZones} data-testid="borders-old-zone-tool">{BORDERS_LABEL.oldTool}</button>
      </div>}
    </div>
  )
}
