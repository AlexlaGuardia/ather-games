// M352 s1b (Alex 12-01): E / prune / mine on a RED node (it takes more mana than the bar holds now) opens the 'nodeask' confirm
// (HearthFrame dataPanel="nodeask", lark 12-01b) instead of starting; 'Start anyway' starts it and is remembered per node id
// for the page's life. A check that DELIBERATELY starts a red node calls this right after the press.
//   'asked' = the confirm came up and 'Start anyway' was clicked · 'went' = the work began with no confirm · '' = neither
import type { Page } from 'puppeteer-core'
import { NODE_ASK_GO } from '../../src/app/shimmer/open/ather/lines-01b'

export async function startAnyway(p: Page, frame: () => Promise<unknown>, tries = 16): Promise<'asked' | 'went' | ''> {
  for (let i = 0; i < tries; i++) {
    const r = await p.evaluate((go: string) => {
      const b = [...document.querySelectorAll('[data-panel="nodeask"] button')].find(x => (x as HTMLElement).innerText.trim() === go) as HTMLElement | undefined
      if (b) { b.click(); return 'asked' }
      return (window as any).__ather?.chan?.() ? 'went' : ''
    }, NODE_ASK_GO)
    if (r === 'asked') { await frame(); await frame(); return 'asked' }
    if (r === 'went') return 'went'
    await frame()
  }
  return ''
}
