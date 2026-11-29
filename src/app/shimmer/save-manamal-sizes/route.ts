// BETA M277 s2: save Alex's MANA'MAL SIZES (open/shared/manamal-sizes.json: id -> world height m), one Mana'mal at a time.
//
// ★ NAMED `save-manamal-sizes` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too. Same shape as save-shimmers (M294).
// ⚠ A SAVED SIZE IS LIVE IN THE GAME AT THE NEXT DEPLOY: manamalModel() applies it. The gallery reads this route's GET.
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { cleanH, cleanSizes } from '../open/shared/manamal-sizes'
import { MANAMAL_MODELS } from '../open/shared/manamal-models'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/manamal-sizes.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
async function all() {
  try { return cleanSizes(JSON.parse(await readFile(FILE, 'utf-8'))) } catch { return {} }
}

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  return NextResponse.json({ sizes: await all() }, { headers: NOSTORE })
}

/** POST { id, h } saves one Mana'mal's height (m); { id, remove: true } clears it */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  const id = body.id
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(MANAMAL_MODELS, id)) return err('Unknown Mana\'mal', 400)
  const cur = await all()
  if (body.remove === true) delete cur[id]
  else { const h = cleanH(body.h); if (h == null) return err('Bad height', 400); cur[id] = h }
  const sorted = Object.fromEntries(Object.keys(cur).sort().map(k => [k, cur[k]]))
  try { await writeFile(FILE, JSON.stringify(sorted, null, 1) + '\n') } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  return NextResponse.json({ ok: true, id, h: cur[id] ?? null, sizes: sorted, live: 'gallery now; game at the next deploy' }, { headers: NOSTORE })
}
