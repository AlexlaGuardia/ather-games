// BETA M247 s2: the Dash tent's PUBLISHED course for every keeper (public read; only the World Builder's publish / roll back on
// map 'dash' writes it: /shimmer/save-builder, owner only). Only the layer's `course` goes out ({ v: 1 } = none published);
// M260 s1: plus `ground` (the floor sculpt, the layer's tiles.dash dm deltas) when there is one.
// the race (dash-panel -> dash-view) reads it with dash-course cleanCourse and falls back to the fixed course without one.
// Read from disk on each request (never imported, never cached), so a publish races on the next sign-up with no build.
import { NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { cleanCourse } from '../ather/dash-course'
import { cleanDashGround } from '../../world/dash-builder'   // M260 s1: the floor sculpt rides with the course

export const dynamic = 'force-dynamic'
const FILE = join(process.cwd(), 'src/app/shimmer/world/dash-edits.json')

export async function GET() {
  let course = null, ground = null
  try { const j = JSON.parse(await readFile(FILE, 'utf-8')); course = cleanCourse(j); ground = cleanDashGround(j) } catch { /* nothing published yet */ }
  return NextResponse.json({ v: 1, ...(course ? { course } : {}), ...(ground ? { ground } : {}) }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}
