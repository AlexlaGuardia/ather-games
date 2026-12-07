import { magiManifest } from "@/lib/magi-app";

// BETA M393 s1: Magi's own install identity (the site manifest is Ather's, start_url /shimmer). Linked from the /magi
// layout's metadata, so installing from /magi gives a Magi app that opens /magi and stays inside /magi.
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(magiManifest()), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
