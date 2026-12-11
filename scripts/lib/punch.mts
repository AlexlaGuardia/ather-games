// M541: break a placed thing the way a keeper does (melee.ts): look at it, then __melee.swing() (the same call the right-click
// and the phone button make) until it is off the plot. The planter cards have no 'Pick up' since M541, so checks that lifted a
// planter through the card punch it here. Needs empty hands (stowed): MeleeAim only aims while stowed.
//   import { punchOff } from './lib/punch.mts'   ...   const r = await punchOff(p, x, z, id)   // r.broke, r.target
import { aimAt } from './aim.mts'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
export async function punchOff(p: any, x: number, z: number, id: string, ty = 0.3): Promise<{ target: string | null; broke: boolean }> {
  await p.keyboard.press('Escape').catch(() => {}); await sleep(500)   // no card open: MeleeAim never aims through a panel
  await aimAt(p, x, z, ty)
  const t0 = Date.now(); let target: string | null = null
  while (Date.now() - t0 < 12000) { target = await p.evaluate(() => (window as any).__melee?.target()?.id ?? null); if (target === id) break; await sleep(250) }
  if (target !== id) return { target, broke: false }
  const need = await p.evaluate(() => (window as any).__melee.need as number)
  const standing = () => p.evaluate((pid: string) => (JSON.parse(localStorage.getItem('open.works.v1') ?? 'null')?.pieces ?? []).some((q: { id: string }) => q.id === pid), id)
  for (let i = 0; i < need; i++) { await p.evaluate(() => (window as any).__melee.swing()); await sleep(700) }
  const t1 = Date.now(); while (Date.now() - t1 < 5000) { if (!(await standing())) return { target, broke: true }; await sleep(250) }
  return { target, broke: false }
}
