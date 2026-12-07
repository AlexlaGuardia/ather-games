import { servedBuildId } from "@/lib/build-id";
import { magiSwSource, MAGI_SW_SCOPE } from "@/lib/magi-sw-source";

// BETA M393 s1: Magi's offline worker, served at /magi/sw.js with this build's BUILD_ID baked in (a deploy = a new
// worker). Service-Worker-Allowed lets it take the scope "/magi" (the page itself, not only /magi/...). Never
// HTTP-cached. MAGI_SW_OFF=1 = the self-removing worker.
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(magiSwSource(servedBuildId(), process.env.MAGI_SW_OFF === "1"), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": MAGI_SW_SCOPE,
    },
  });
}
