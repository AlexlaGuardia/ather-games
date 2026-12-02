// M315 (11-30): the planning bar is Catalog / Erase / House. A tool is picked from a Catalog card and shows as one "on" chip
// ([data-tool=<t>][data-act=tool-on]); walls-down, roof and foundation sit behind House. These helpers do it with real mouse clicks
// (desktop only, M305), the way scripts/m315-plan-menu-check.mts does. Old checks that tapped the removed bar buttons call these.
//   import { pickCard, openHouse } from './lib/plan-menu.mts'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const clickSel = async (p: any, sel: string) => {
  const b = await p.evaluate((s: string) => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel)
  if (b) await p.mouse.click(b.x, b.y); await sleep(350); return !!b
}
const catOpen = (p: any) => p.evaluate(() => !!document.querySelector('[data-catalog]'))
// pick a Catalog card by its data-cat ('column', 'walls:goldwood', 'paint:*' = the first paint card); true when the card was there and lit
export async function pickCard(p: any, key: string): Promise<boolean> {
  if (!(await catOpen(p))) { await clickSel(p, '[data-act="wall-catalog"]'); await sleep(500) }
  const sel = key.endsWith('*') ? await p.evaluate((k: string) => { const e = document.querySelector(`[data-catalog] [data-cat^="${k.slice(0, -1)}"]`); return e ? `[data-catalog] [data-cat="${e.getAttribute('data-cat')}"]` : null }, key) : `[data-catalog] [data-cat="${key}"]`
  if (sel) await showTab(p, sel)   // M210 s2
  const r = sel ? await clickSel(p, sel) : false; await sleep(400); return r
}
// open the House panel (walls down, roof, foundation); idempotent
export async function openHouse(p: any): Promise<boolean> {
  if (await p.evaluate(() => document.querySelector('[data-act="house-settings"]')?.getAttribute('aria-pressed') !== 'true')) await clickSel(p, '[data-act="house-settings"]')
  await sleep(400); return p.evaluate(() => !!document.querySelector('[data-house-options]'))
}
// M210 s2: the Catalog is ONE panel with Homes / Rooms / Exterior tabs; every card stays in the DOM, only the shown tab's can be
// clicked. Show the tab that holds `sel` (no-op when it is shown or not in the Catalog). Call it before a mouse click on a card.
export async function showTab(p: any, sel: string): Promise<true> {
  const hit = await p.evaluate((s: string) => {
    const t = document.querySelector(s)?.closest('[data-in-tab]')?.getAttribute('data-in-tab'); if (!t) return false
    const b = document.querySelector<HTMLElement>(`[data-cat-tab="${t}"]`); if (!b || b.getAttribute('aria-pressed') === 'true') return false
    b.click(); return true
  }, sel)
  if (hit) await sleep(400); return true
}
