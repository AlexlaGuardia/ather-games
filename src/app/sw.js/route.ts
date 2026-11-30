import { servedBuildId } from "@/lib/build-id";
import { swSource } from "@/lib/sw-source";

// BETA M313 s1: the PWA service worker, served at /sw.js (scope "/") with this build's BUILD_ID baked in, so a deploy
// is a new worker script and the browser swaps it in. Never HTTP-cached. ATHER_SW_OFF=1 = the self-removing worker.
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(swSource(servedBuildId(), process.env.ATHER_SW_OFF === "1"), {
    headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-cache, no-store, must-revalidate" },
  });
}
