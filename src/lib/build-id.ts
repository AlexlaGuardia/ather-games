import { readFileSync } from "node:fs";
import { join } from "node:path";

// BETA M313 s1: the BUILD_ID of the build THIS server process is serving. Read once per process: the server reads
// the live slot (`.next-active`, see next.config.ts) at startup and `coord build` restarts it right after flipping the
// slot, so the first read after a start is the build being served. NEXT_DIST_DIR wins (devwin satellites, coord build).
let memo: string | null = null;
export function servedBuildId(): string {
  if (memo) return memo;
  const cwd = process.cwd();
  let dir = process.env.NEXT_DIST_DIR || "";
  if (!dir) {
    try { dir = readFileSync(join(cwd, ".next-active"), "utf8").trim(); } catch { dir = ""; }
    if (dir !== ".next" && dir !== ".next_b") dir = ".next";
  }
  try { memo = readFileSync(join(cwd, dir, "BUILD_ID"), "utf8").trim() || "dev"; } catch { memo = "dev"; }
  return memo;
}
