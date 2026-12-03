// M401: a fresh phone visit to /magi now opens the tutorial OFFER card over the lobby (first visit only). Checks that are
// about something else mark the lesson done before the page loads, exactly as a returning player's browser would be.
import type { Page } from 'puppeteer-core'
export async function skipMagiTutorial(p: Page): Promise<void> {
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:magi:tutorial', 'done') } catch { /* no storage */ } })
}
