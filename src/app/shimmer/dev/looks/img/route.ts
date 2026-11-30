// BETA M340: serve a board row's look image (docs/looks/**) to the owner. docs/ is NOT public, so this is the only door:
// owner-only (proxy gates /shimmer/dev too), ONLY paths under docs/looks/ with an image extension, no traversal (400 otherwise).
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join, extname } from 'path'
import { IMG_TYPES, safeLook } from '../looks'

export async function GET(req: NextRequest) {
  const c = req.cookies.get('ather_owner')?.value
  if (!c || !process.env.OWNER_KEY || c !== process.env.OWNER_KEY) return NextResponse.json({ error: 'Owner only' }, { status: 403 })
  const p = safeLook(req.nextUrl.searchParams.get('p'))
  if (!p) return NextResponse.json({ error: 'path must be an image under docs/looks/' }, { status: 400 })
  try {
    const buf = await readFile(join(process.cwd(), p))
    return new NextResponse(new Uint8Array(buf), { headers: { 'content-type': IMG_TYPES[extname(p).toLowerCase()], 'cache-control': 'private, max-age=300' } })
  } catch { return NextResponse.json({ error: 'not found' }, { status: 404 }) }
}
