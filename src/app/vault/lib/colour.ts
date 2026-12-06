// Vault theme colour math (M480 moved out of page.tsx so it can be tested).
// hex → rgb() lerp, for the per-area descent theming (bright land/sky → dead grey)
// M480: accepts '#rrggbb' OR the 'rgb(r,g,b)' it returns. The theme nests mix() (landCol/lipCol, and every
// endless accent from sampleAccent), and the old hex-only parse read an rgb() string as 0 → the living
// ground and its lip came out pure BLACK (audit #6's "near-black ground body"), the endless sky too.
export function mix(a: string, b: string, t: number): string {
  const pa = colInt(a), pb = colInt(b)
  const k = Math.max(0, Math.min(1, t))
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * k)
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * k)
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * k)
  return `rgb(${r},${g},${bl})`
}
export function colInt(c: string): number {
  if (c.charCodeAt(0) === 35) return parseInt(c.slice(1), 16) // '#rrggbb'
  const i0 = c.indexOf('('), i1 = c.indexOf(',', i0), i2 = c.indexOf(',', i1 + 1), i3 = c.indexOf(')', i2)
  return (+c.slice(i0 + 1, i1) << 16) | (+c.slice(i1 + 1, i2) << 8) | +c.slice(i2 + 1, i3)
}
