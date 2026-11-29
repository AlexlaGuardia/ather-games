// M259 s2 (5a5cbe3c) + M254 fix e7de0a1c: a FOLLOWING spirit keeps her own spot 2.6 m and her body 5-10 m round the keeper, and a tp
// nearer is a walk she steps aside from. So a check that talks to her WALKS up as a player does (1 m steps, re-reading where she
// stands) until she is inside E reach (3 m), then stands still so she holds. Copied from m254-evolve-anim-check.mts.
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
export async function walkUpToSpirit(p: any, sp = 'fox') {
  for (let s = 0; s < 16; s++) {
    const now = await p.evaluate((n: string) => { const g = (window as any).__ather, k = g.state(), r = (window as any).__spiritModel?.trots?.[n]; return r ? { kx: k.px ?? k.x, kz: k.pz ?? k.z, x: r.x, z: r.z } : null }, sp)
    if (!now) return
    const d = Math.hypot(now.x - now.kx, now.z - now.kz); if (d <= 3.0) break
    const st = Math.min(1, d - 2.9), ux = (now.x - now.kx) / d, uz = (now.z - now.kz) / d
    await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, y), now.kx + ux * st, now.kz + uz * st, Math.atan2(-ux, -uz)); await sleep(250)
  }
  await sleep(900)   // stood (no longer walking), so the turn that follows faces her company
}
