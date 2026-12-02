// The arrival veil (page.tsx arrive()): __ather.gladeAt runs a FULL arrival. The veil goes up, the zone remounts and the veil lifts when
// the new zone has warmed, up to 6 s. The page ignores every key under it (`if (fade) return`) and drops a second arrive() while one is
// veiled. On a slow box (edesk ~3 fps at 1280) it outlasts any fixed settle, so an E pressed after `gladeAt; sleep(1500)` goes in under
// the veil and opens nothing. A walking player never meets this veil, so the check waits it out before it jumps and before it presses.
import type { Page } from 'puppeteer-core'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
export const veilDown = async (p: Page, ms = 12000): Promise<boolean> => {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await p.evaluate(() => { const v = document.querySelector('[data-veil="fade"]') as HTMLElement | null; return !v || Number(v.style.opacity || 0) === 0 })) return true
    await sleep(150)
  }
  return false
}
// gladeAt then wait the veil out (before the jump, so it is not dropped; after, so keys land). `settle` = the old fixed wait, kept after the veil.
export async function gladeAtVeil(p: Page, A: (n: string, ...a: any[]) => Promise<any>, x: number, z: number, yaw: number, settle = 1500): Promise<void> {
  await veilDown(p)
  await A('gladeAt', x, z, yaw)
  await sleep(600)
  if (!(await veilDown(p))) console.log(`INFO gladeAt(${x.toFixed(1)}, ${z.toFixed(1)}): the arrival veil was still up after 12 s`)
  await sleep(Math.max(0, settle - 600))
}
