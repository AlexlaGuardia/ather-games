// BETA M193 (12-06): `?seamdebug=1` paints everything that is NOT ground and could show through a gap in it magenta: the clear
// colour, the sky dome and the ground underlay (ather/ground-underlay.tsx). On Alex's GPU (Intel UHD 630, ANGLE D3D11, MSAA),
// magenta lines on the grass = sky/void through a ground seam (now backed by the underlay); lines still pale blue = something
// else (a texture bleed, a shadow edge). A diagnostic only: off unless the query asks for it.
export const SEAM_MAGENTA = 0xff00ff
export function seamDebugOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('seamdebug') === '1'
}
export const SEAM_DEBUG = seamDebugOn()
