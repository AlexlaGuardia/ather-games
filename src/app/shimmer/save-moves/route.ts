// BETA M292 s1: save Alex's MOVE LOOKS (open/shared/move-fx.json), one move at a time, from the Move Workbench /shimmer/dev/move-bench.
//
// ★ NAMED `save-moves` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too, so it holds without the proxy.
// ⚠ A SAVED MOVE IS LIVE IN THE GAME AT THE NEXT DEPLOY: open-hands' cast listener (move-fx-view.ts) plays a saved keeper move's
//   burst through the shared FX pool; a move with no entry plays what it always did.
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { cleanEntry, cleanMoves, isMoveKey } from '../open/shared/move-fx'
import { shapeKindsFor } from '../open/shared/move-shape-core'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/move-fx.json')
const NOSTORE = { 'cache-control': 'no-store' }
const err = (error: string, status: number) => NextResponse.json({ error }, { status, headers: NOSTORE })
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
async function all() {
  try { return cleanMoves(JSON.parse(await readFile(FILE, 'utf-8'))) } catch { return {} }
}

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  return NextResponse.json({ moves: await all() }, { headers: NOSTORE })
}

/** POST { key: 'keeper:<id>' | 'spirit:<id>', entry: {...} } saves one move; { key, remove: true } deletes it */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return err('Owner only', 403)
  if (!sameOriginPost(req)) return err('Cross-site request refused', 403)
  let body: Record<string, unknown>
  try { const b = await req.json(); if (!b || typeof b !== 'object' || Array.isArray(b)) throw 0; body = b } catch { return err('Body must be JSON', 400) }
  if (!isMoveKey(body.key)) return err('Unknown move key', 400)
  // M409 s2 (Alex 12-04): a spirit move never hinders the player in a fight, so it takes the RING only: a cloud on one is refused
  const kind = (body.entry as { shape?: { kind?: unknown } } | null)?.shape?.kind
  if (body.remove !== true && typeof kind === 'string' && !shapeKindsFor(body.key).includes(kind as 'ring')) return err(`A ${body.key.split(':')[0]} move cannot carry a ${kind} shape`, 400)
  const cur = await all()
  if (body.remove === true) delete cur[body.key]
  else cur[body.key] = cleanEntry(body.entry, body.key)
  const sorted = Object.fromEntries(Object.keys(cur).sort().map(k => [k, cur[k]]))
  try { await writeFile(FILE, JSON.stringify(sorted, null, 1) + '\n') } catch (e) { return err(e instanceof Error ? e.message : 'Write failed', 500) }
  return NextResponse.json({ ok: true, key: body.key, entry: cur[body.key] ?? null, file: 'src/app/shimmer/open/shared/move-fx.json', live: 'bench now; game at the next deploy' }, { headers: NOSTORE })
}
