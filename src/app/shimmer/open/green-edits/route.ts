// BETA M272 s1b: the home Green's PUBLISHED scenery for every keeper (public read; only the World Builder's publish / roll back on map
// 'green' writes it: /shimmer/save-builder, owner only). Only the layer's `props` go out, cleaned (green-builder greenPublishedProps:
// what the Green takes, never on the gate / Chordstone / lamps / a landing spot). { v: 1 } = nothing published.
// Read from disk on each request (never imported, never cached), so a publish shows on the next trip home with no build.
import { NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { greenPublishedProps } from '../../world/green-builder'

export const dynamic = 'force-dynamic'
const FILE = join(process.cwd(), 'src/app/shimmer/world/green-edits.json')

export async function GET() {
  let props: ReturnType<typeof greenPublishedProps> = []
  try { props = greenPublishedProps(JSON.parse(await readFile(FILE, 'utf-8'))) } catch { /* nothing published yet */ }
  return NextResponse.json({ v: 1, ...(props.length ? { props } : {}) }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}
