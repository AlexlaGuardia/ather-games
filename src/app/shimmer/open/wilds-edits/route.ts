// BETA M62 (engine from M38): the Wilds edit layer for EVERY keeper (public read; saving is /shimmer/save-wilds-edit, owner only).
// Read from disk on each request (never imported, never cached), so the owner's last save shows on the next load.
// M396 s1: `?map=wilds2` = the v2 map's own layer (world/wilds2-edits.json, published by the World Builder's 'wilds2' map; absent =
// the bare plane). No query = the v1 file exactly as before.
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'

export const dynamic = 'force-dynamic'
const FILE = join(process.cwd(), 'src/app/shimmer/world/wilds-edits.json')
const FILE2 = join(process.cwd(), 'src/app/shimmer/world/wilds2-edits.json')

export async function GET(req: NextRequest) {
  let body = '{"v":1,"tiles":{}}'
  const v2 = req.nextUrl.searchParams.get('map') === 'wilds2'
  try { body = await readFile(v2 ? FILE2 : FILE, 'utf-8') } catch { /* no edits yet */ }
  return new NextResponse(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, max-age=0' } })
}
