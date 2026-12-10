// BETA M534 (b): the 90-keeper Crucible RENDER SPIKE. Throwaway, linked from nowhere, OWNER ONLY (the ather_owner cookie, checked
// here on the server: anyone else gets a 404). See run.ts for what it draws and measures.
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import Spike from './spike'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false } }

export default async function M534SpikePage() {
  const c = (await cookies()).get('ather_owner')?.value
  if (!c || !process.env.OWNER_KEY || c !== process.env.OWNER_KEY) notFound()
  return <Spike />
}
