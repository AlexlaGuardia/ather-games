// BETA M294 s1: save Alex's SHIMMER colours (open/shared/shimmers.json), one gallery slot at a time.
//
// ★ NAMED `save-shimmers` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too, so it holds without the proxy.
// ⚠ A SAVED SHIMMER IS LIVE IN THE GAME AT THE NEXT DEPLOY: shimmers.json is imported by the bundle (shimmerFor). The gallery reads
//   this route's GET, so it shows the saved values at once.
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { cleanShimmer, cleanShimmers, isSlot } from '../open/shared/shimmer'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/shimmers.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
async function all() {
  try { return cleanShimmers(JSON.parse(await readFile(FILE, 'utf-8'))) } catch { return {} }
}

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  return NextResponse.json({ shimmers: await all() }, { headers: NOSTORE })
}

/** POST { id: <slot>, shimmer: {...} } saves one slot; { id, remove: true } clears it */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  if (!isSlot(body.id)) return err('Unknown slot', 400)
  const cur = await all()
  if (body.remove === true) delete cur[body.id]
  else cur[body.id] = cleanShimmer(body.shimmer)
  const sorted = Object.fromEntries(Object.keys(cur).sort().map(k => [k, cur[k]]))
  try { await writeFile(FILE, JSON.stringify(sorted, null, 1) + '\n') } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  return NextResponse.json({ ok: true, id: body.id, shimmer: cur[body.id] ?? null, shimmers: sorted, live: 'gallery now; game at the next deploy' }, { headers: NOSTORE })
}
