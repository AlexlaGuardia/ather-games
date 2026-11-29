// BETA M303 s1: save Alex's MOGLIN DIALS (open/shared/moglin-dials.json) from the Moglin Bench (dev/moglins): one set for the ONE
// Moglin body, so every Moglin in the game (the Glade's five, every plain coat) takes them.
//
// ★ NAMED `save-moglin-dials` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too. Listed in tools/dev-written.txt (M94): `coord build` refuses while a save sits uncommitted.
// ⚠ A SAVED DIAL IS LIVE IN THE GAME AT THE NEXT DEPLOY: moglin-dials.ts imports the JSON. The bench reads this route's GET.
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { cleanMoglinDials, changedMoglinDials } from '../open/shared/moglin-dials'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/moglin-dials.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
async function load() {
  try { return cleanMoglinDials(JSON.parse(await readFile(FILE, 'utf-8'))) } catch { return cleanMoglinDials({}) }
}

/** GET: the saved dials, clamped (every dial present) */
export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  return NextResponse.json({ dials: await load() }, { headers: NOSTORE })
}

/** POST { dials }: replace the set (clamped; only dials that differ from today's body are stored). { dials: {} } = today's body. */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  if (!body.dials || typeof body.dials !== 'object' || Array.isArray(body.dials)) return err('need dials', 400)
  const dials = cleanMoglinDials(body.dials), stored = changedMoglinDials(dials)
  try { await writeFile(FILE, JSON.stringify(stored, null, 1) + '\n') } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  return NextResponse.json({ ok: true, dials, stored, live: 'bench now; game at the next deploy' }, { headers: NOSTORE })
}
