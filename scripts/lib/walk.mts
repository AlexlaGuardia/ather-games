// M351 s3 (Alex 12-01: KEEP THE LOCK, Esc no longer ends a walkthrough block): a check that only needs to get PAST a block completes
// it with each step's own key / click, read off the page (window.__walk().need, from walk-layer.tsx), never Esc. Returns the
// steps it drove. A dial block (W6) opens the tool panel with its click; `closeAfter` shuts what the last step opened (Escape is
// the page's again once the block is over).
import type { Page } from 'puppeteer-core'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
export async function completeWalk(p: Page, o: { max?: number; closeAfter?: boolean } = {}): Promise<string[]> {
  const done: string[] = []
  for (let i = 0; i < (o.max ?? 10); i++) {
    const w = await p.evaluate(() => (window as any).__walk?.() ?? null) as { step: string | null; need: { key: string | null; click: string | null } | null } | null
    if (!w?.step || !w.need) break
    // the click first when a step takes one: W5's is the quest line itself (following it lights the trail; E only reads on). m251
    // 152157: E at W5 left 07-bonn's trail undrawn
    if (w.need.click && await p.evaluate((sel: string) => !!document.querySelector(sel), w.need.click)) await p.evaluate((sel: string) => document.querySelector<HTMLElement>(sel)?.click(), w.need.click)
    else if (w.need.key) { await p.keyboard.down(w.need.key as any); await sleep(120); await p.keyboard.up(w.need.key as any) }
    done.push(w.step); await sleep(700)
  }
  // W6's click opens the tool panel (the pack / skills / map blocks shut their own panels on the way out)
  if (o.closeAfter && done.includes('W6') && !(await p.evaluate(() => !!document.querySelector('[data-walk]')))) { await p.keyboard.press('Escape'); await sleep(500) }
  return done
}
/** waitForFunction(fn) that also lets go while a walkthrough card is up (W11 PAUSES the fight, so a fight-state wait would hang under
 *  it): the card is finished with its own key and the wait goes on. */
export async function pastWalk(p: Page, fn: () => unknown, timeout = 90000): Promise<void> {
  const until = Date.now() + timeout
  for (;;) {
    await p.waitForFunction(`(() => !!window.__walk?.()?.step || !!(${fn.toString()})())()`, { timeout: Math.max(1000, until - Date.now()) })
    if (!(await p.evaluate(() => (window as any).__walk?.()?.step))) return
    await completeWalk(p)
  }
}
