import registry from '@/app/shimmer/open/shared/sounds.json'
import { slimRows, type ArcadeRow } from '@/lib/arcade/sfx-takes'

// BETA M494 s2: the arcade cabinets read their SFX rows (status + take files) from here, lazily, on the first gesture. Static: built
// from the committed sounds.json, so Alex's yay/nay lands with the next build. The cabinets never bundle the whole registry.
export const dynamic = 'force-static'

export function GET() {
  return Response.json(slimRows(registry as unknown as (ArcadeRow & Record<string, unknown>)[]))
}
