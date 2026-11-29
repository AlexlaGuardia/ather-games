// Flip one asset's status in open/shared/assets-ledger.json (BETA M304 s1, the asset ledger).
//
// ★ NAMED `save-asset-status` TO INHERIT THE OWNER GATE: `proxy.ts` hard-403s `/shimmer/save-*` without the owner cookie. The route
//   checks the cookie itself too.
// Listed in tools/dev-written.txt (data): `coord build` refuses while a save sits uncommitted; the hub commits Alex's saves by pathspec.
// The dev page reads THIS route's GET, so a flip shows at once on reload (the bundled copy only updates at the next deploy).
import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { safeWriteFile as writeFile } from '../lib/backup'
import { isStatus, ledgerText, setStatus, type AssetEntry } from '../open/shared/assets-ledger'

const FILE = join(process.cwd(), 'src/app/shimmer/open/shared/assets-ledger.json')

const NOSTORE = { 'cache-control': 'no-store' }
const isOwner = (req: NextRequest) => {
  const c = req.cookies.get('ather_owner')?.value
  return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY
}
const denied = () => NextResponse.json({ error: 'owner only' }, { status: 403, headers: NOSTORE })

async function rows(): Promise<AssetEntry[]> { return JSON.parse(await readFile(FILE, 'utf-8')) as AssetEntry[] }

export async function GET(req: NextRequest) {
  if (!isOwner(req)) return denied()
  try { return NextResponse.json({ assets: await rows() }, { headers: NOSTORE }) }
  catch (e: unknown) { return NextResponse.json({ error: e instanceof Error ? e.message : 'Unknown error' }, { status: 500 }) }
}

/** POST {id, status, note?}: set one asset's status. Refuses an unknown id or status. */
export async function POST(req: NextRequest) {
  if (!isOwner(req)) return denied()
  try {
    const body = await req.json() as { id?: unknown; status?: unknown; note?: unknown }
    if (typeof body.id !== 'string' || !isStatus(body.status))
      return NextResponse.json({ error: 'need id and status (needed | placeholder | art-locked | review | done)' }, { status: 400 })
    const next = setStatus(await rows(), body.id, body.status, typeof body.note === 'string' ? body.note : undefined)
    if (!next) return NextResponse.json({ error: `unknown asset id: ${body.id.slice(0, 60)}` }, { status: 400 })
    await writeFile(FILE, ledgerText(next))
    return NextResponse.json({ ok: true, id: body.id, status: body.status }, { headers: NOSTORE })
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Unknown error' }, { status: 500 })
  }
}
