// M172 (Alex 11-25): the Glade's gate opens the same fold map as every other Ather gate. It used to go straight to the Wilds on one
// E (M67 s1a), so a check that pressed E there now picks the Wilds' stop on the map it opens, as a player does (a real click / tap).
import type { Page } from 'puppeteer-core'
export const stopsOf = async (p: Page) => {
  const out: string[] = []
  for (const e of await p.$$('[data-panel="fold-map"] button')) { const t = await e.evaluate(n => (n as HTMLElement).innerText.split('\n')[0].trim()); if (t) out.push(t) }
  return out
}
export async function pickStop(p: Page, name: string, phone = false) {
  await p.waitForSelector('[data-panel="fold-map"]', { timeout: 20000 })
  for (const e of await p.$$('[data-panel="fold-map"] button')) {
    if ((await e.evaluate(n => (n as HTMLElement).innerText.split('\n')[0].trim())) !== name) continue
    await e.scrollIntoView(); if (phone) await e.tap(); else await e.click(); return true
  }
  return false
}
// BETA M399 s2: on the v2 Wilds Greg's portal is "Brightstead gate" (it sets down outside Brightstead's gate, not at Greg's stone);
// ?wilds1=1 keeps "Gregory's waymark". Either one takes the keeper into the Wilds.
export const pickWilds = async (p: Page, phone = false) => (await pickStop(p, "Gregory's waymark", phone)) || pickStop(p, 'Brightstead gate', phone)
// M251 s2 (17bccc5c): while First Steps runs, the Glade's gate reads 'E · the gate' and goes STRAIGHT to the Wilds, no map.
// After E at the gate: pick the Wilds on the map if one opens, else ride the straight walk. True when either happened.
export async function gateToWilds(p: Page, phone = false) {
  for (let t = 0; t < 20000; t += 250) {
    if (await p.$('[data-panel="fold-map"]')) return pickWilds(p, phone)
    if (await p.evaluate(() => (window as any).__ather.zone() !== 'glade')) return true
    await new Promise(r => setTimeout(r, 250))
  }
  return false
}
export const GATE_PROMPT = /E · the gate( \(fold map\))?/
