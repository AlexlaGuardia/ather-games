import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { clusterLedger } from '@/lib/accounts/clusters'
import { parseLedger, LEDGER_MAX_BYTES } from '@/app/shimmer/open/ather/cluster-ledger'

// BETA M161 — the cluster's one Wilds ledger (canon 4bdec6b: one clear = one step for all; Alex 11-28: join = union, leave = keep
// everything). Same rule as /api/cluster: WHO YOU ARE comes from the session cookie and nothing in the body names a cluster or a
// keeper. POST = "here is what my save holds; give me the cluster's", GET = just read it. Members only.

function me(req: NextRequest): string | null {
  return readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id ?? null
}
const noStore = { headers: { 'cache-control': 'no-store' } }
const reply = (user_id: string, mine: Parameters<typeof clusterLedger>[1]) => {
  const r = clusterLedger(user_id, mine)
  return r.ok ? NextResponse.json({ ledger: r.value }, noStore) : NextResponse.json({ ledger: null, error: r.error }, { status: 409, ...noStore })
}

export function GET(req: NextRequest) {
  const user_id = me(req)
  if (!user_id) return NextResponse.json({ ledger: null }, noStore)
  return reply(user_id, null)
}

export async function POST(req: NextRequest) {
  const user_id = me(req)
  if (!user_id) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const text = await req.text().catch(() => '')
  if (text.length > LEDGER_MAX_BYTES) return NextResponse.json({ error: 'Ledger too large' }, { status: 413 })
  let v: unknown = null
  try { v = JSON.parse(text) } catch { /* below */ }
  const mine = parseLedger(v)
  if (!mine) return NextResponse.json({ error: 'Not a ledger' }, { status: 400 })
  return reply(user_id, mine)
}
