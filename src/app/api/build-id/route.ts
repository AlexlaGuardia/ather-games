import { servedBuildId } from "@/lib/build-id";

// BETA M313 s1: the service worker asks this before it answers an asset from cache (src/lib/sw-source.ts).
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(servedBuildId(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
