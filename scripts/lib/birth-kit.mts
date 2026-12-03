// M407 (12-03): after the newborn's look ("Looks good", [data-creator-done]) the gate opens THE KIT (open/birth-kit.tsx,
// [data-panel="birth-kit"]): pick the body-held tactical (Q) + the glove word (X). Both rows start on a pick, so Ready
// always works. Older checks that click through the creator call this right after their creator-done click to accept the
// defaults, the way a player who just presses Ready would.
//   import { passBirthKit } from './lib/birth-kit.mts'   ...   await (await p.$('[data-creator-done]'))?.click(); await passBirthKit(p)
// Waits up to `appearMs` for the kit (it mounts the frame after the look closes); no kit by then = returns false (an old
// save, a reborn without the gate, or the creator was not actually closed). With appearMs=0 it checks ONCE, for poll loops.
// Throws if the kit is up and Ready will not close it.
export async function passBirthKit(p: any, appearMs = 6000): Promise<boolean> {
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
  const up = async (): Promise<boolean> => p.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')).catch(() => false)
  const t0 = Date.now()
  while (!(await up())) {
    if (Date.now() - t0 >= appearMs) return false
    await sleep(250)
  }
  for (let t = 0; t < 10000; t += 300) {
    await p.evaluate(() => (document.querySelector('[data-kit-done]') as HTMLElement | null)?.click()).catch(() => {})
    await sleep(300)
    if (!(await up())) return true
  }
  throw new Error('passBirthKit: the kit is still up 10 s after Ready')
}
