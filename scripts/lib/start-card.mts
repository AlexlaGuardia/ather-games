// The phone "Tap to start" intro card (open/ather/page.tsx: isTouch && !introSeen): a full-screen zIndex-30 overlay that closes on CLICK.
// A real player taps it; so do we (touchscreen tap, falling back to mouse click), then wait until no "Tap to start" text is in the DOM.
// No-op when the card is not there (desktop, or already seen). Throws if it will not go.
//   import { dismissStartCard } from './lib/start-card.mts'   ...   await dismissStartCard(p)
//
// The desktop "Click to play" card (!isTouch && !isLocked && !played, pointerEvents none) has NO click handler: it hides when the canvas
// click's requestPointerLock() succeeds (pointerlockchange -> setPlayed). So a real player clicks the canvas; so do we, then wait for the card to go.
// The selectors the desktop card wears (M515 s3: shared/click-to-play.tsx, ather/page.tsx). Matched by element, never by its words alone:
// 12-10 the card became a Hearth frame (title in a plaque span, a subline under it) and every text matcher (here and in ~100 checks' own
// hideCard: they hid only the innermost div, the plaque) went silently blind or half-blind. A bare text node fallback stays for old pages.
export const START_CARD_SEL = '[data-click-play], [data-intro-card], [data-panel="click-to-play"]'
/** is the desktop "Click to play" card up? (by its data attributes, else a bare 'Click to play' text node) */
export async function startCardUp(p: any): Promise<boolean> {
  return p.evaluate((sel: string) => !!document.querySelector(sel) || [...document.querySelectorAll('div,span')].some(d => [...d.childNodes].some(n => n.nodeType === 3 && /^\s*Click to play\s*$/i.test(n.textContent ?? ''))), START_CARD_SEL)
}
export async function dismissStartCard(p: any, timeoutMs = 15000): Promise<boolean> {
  const t0 = Date.now()
  const desktopUp = () => startCardUp(p)
  // the card hydrates in after the page loads (useSyncExternalStore: the server renders no card). While the session has not had its first
  // click (sessionStorage open.clickToPlay !== '1') and the game canvas is up, give it a moment to appear before deciding there is none.
  const pending = (): Promise<boolean> => p.evaluate(() => { try { return sessionStorage.getItem('open.clickToPlay') !== '1' && !!document.querySelector('canvas') } catch { return false } }).catch(() => false)
  for (let i = 0; i < 16 && !(await desktopUp()) && (await pending()); i++) await new Promise(r => setTimeout(r, 250))
  if (await desktopUp()) {
    let clicked = false
    while (Date.now() - t0 < timeoutMs) {
      if (!(await desktopUp())) return clicked
      const vp = p.viewport?.() ?? { width: 1280, height: 720 }
      // click where the GAME CANVAS is the hit target (the card is pointer-events none; a panel over the middle would eat the click)
      const at = await p.evaluate((w: number, h: number) => {
        for (const [fx, fy] of [[0.5, 0.6], [0.5, 0.75], [0.3, 0.6], [0.7, 0.6], [0.5, 0.4], [0.2, 0.8], [0.8, 0.8]]) {
          const x = Math.round(w * fx), y = Math.round(h * fy)
          if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') return { x, y }
        }
        return null
      }, vp.width, vp.height).catch(() => null)
      if (at) await p.mouse.click(at.x, at.y)
      else { await p.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300)); await p.mouse.click(vp.width / 2, vp.height * 0.6) }
      clicked = true
      await new Promise(r => setTimeout(r, 700))
    }
    const what = await p.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; return e ? e.outerHTML.slice(0, 160) : 'a bare "Click to play" text node' }, START_CARD_SEL).catch(() => '?')
    throw new Error(`dismissStartCard: the desktop "Click to play" card is STILL UP after ${timeoutMs}ms of canvas clicks (${what}); a panel over the canvas, or the click never reached the game`)
  }
  let tapped = false
  const present = async (): Promise<boolean> => p.evaluate(() => [...document.querySelectorAll('div')].some(d => d.children.length === 0 && /^Tap to start$/i.test((d.textContent ?? '').trim())))
  // the card mounts after the scene boots: give it a moment to appear before deciding there is none
  for (let i = 0; i < 12 && !(await present()); i++) { if (tapped) break; await new Promise(r => setTimeout(r, 250)) }
  while (Date.now() - t0 < timeoutMs) {
    if (!(await present())) return tapped
    const box = await p.evaluate(() => {
      const el = [...document.querySelectorAll('div')].find(d => d.children.length === 0 && /^Tap to start$/i.test((d.textContent ?? '').trim()))
      const r = el?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
    })
    if (box) { try { await p.touchscreen.tap(box.x, box.y) } catch { await p.mouse.click(box.x, box.y) }; tapped = true }
    await new Promise(r => setTimeout(r, 700))
  }
  throw new Error(`dismissStartCard: the "Tap to start" card is still up after ${timeoutMs}ms`)
}
