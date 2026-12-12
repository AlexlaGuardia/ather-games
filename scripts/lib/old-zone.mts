// M446 s17: the World Builder's OLD building-zone tool, reached the way an owner reaches it since M455 s2 (c7ab26fc2, Alex 12-06):
// key 9 picks BORDERS (the old Zone slot), and the Borders panel offers 'Old zone tool' only on a map whose draft already holds a
// zone (borders-tool.tsx › zones > 0). The builder-zone checks seed one such zone into the draft (far from the spot they test, no
// build, no ground of its own: prev {}), as m455-borders-check mocks one; each check restores the draft exactly in its finally.
import type { Page } from 'puppeteer-core'

/** an old building zone, tile-local, ~400 m from Greg's garden (the checks' test spot, local 100..124, -114..-90) */
export const SEED_ZONE = { id: 'zm446seed', x0: -300, z0: 300, x1: -288, z1: 312, h: 1, tag: { kind: 'other' }, prev: {} }

/** the draft with the seed zone added (any zones it holds are kept) */
export const withSeedZone = (draft: Record<string, unknown>) => ({ ...draft, zones: [...((draft.zones as unknown[] | undefined) ?? []), SEED_ZONE] })

/** key 9 (Borders), then the panel's 'Old zone tool': the brush it lands on ('zone' when it worked) */
export async function pickZoneTool(p: Page): Promise<string> {
  await p.keyboard.press('9')
  await p.waitForFunction('window.__terrain?.brush === "borders"', { timeout: 10000, polling: 100 }).catch(() => null)
  const b = await p.waitForSelector('[data-testid="borders-old-zone-tool"]', { timeout: 10000 }).catch(() => null)
  // M446 tail: since M563 s2 (b6c953a11, 12-11) Save/Publish stick to the panel's foot and can sit over this button (box probe: the
  // centre hit DIV.stale-draft). Scroll it to the middle of the panel first, as an owner would, then click it where it shows.
  if (b) {
    const hit = await b.evaluate(el => { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e === el || el.contains(e) ? '' : `${e?.tagName}.${e?.getAttribute('data-testid') ?? ''}` })
    if (hit) { console.log(`     (Old zone tool still under ${hit} after scrolling: DOM click)`); await b.evaluate(el => (el as HTMLElement).click()) } else await b.click()
    await p.waitForFunction('window.__terrain?.brush === "zone"', { timeout: 10000, polling: 100 }).catch(() => null) }
  return await p.evaluate('window.__terrain?.brush') as string
}

/** the zones a page holds, without the seed */
export const notSeed = <T extends { id: string }>(zs: T[]) => zs.filter(z => z.id !== SEED_ZONE.id)
