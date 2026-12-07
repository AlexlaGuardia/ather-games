import { readdirSync } from "node:fs";
import { join } from "node:path";
import { servedBuildId } from "@/lib/build-id";
import { magiSwSource, MAGI_SW_SCOPE, MAGI_PRECACHE_DIRS, MAGI_PRECACHE_FILES } from "@/lib/magi-sw-source";

// BETA M393 s1: Magi's offline worker, served at /magi/sw.js with this build's BUILD_ID baked in (a deploy = a new
// worker). Service-Worker-Allowed lets it take the scope "/magi" (the page itself, not only /magi/...). Never
// HTTP-cached. MAGI_SW_OFF=1 = the self-removing worker. The small table art is listed from public/magii at request
// time (read once per process) so the first offline deal shows its cards.
export const dynamic = "force-dynamic";

let pre: string[] | null = null;
function precacheList(): string[] {
  if (pre) return pre;
  const out: string[] = [...MAGI_PRECACHE_FILES];
  for (const d of MAGI_PRECACHE_DIRS) {
    try { for (const f of readdirSync(join(process.cwd(), "public", "magii", d))) out.push(`/magii/${d}/${f}`); } catch { /* missing dir: skip */ }
  }
  return (pre = out);
}

export function GET() {
  return new Response(magiSwSource(servedBuildId(), process.env.MAGI_SW_OFF === "1", precacheList()), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": MAGI_SW_SCOPE,
    },
  });
}
