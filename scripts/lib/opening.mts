// THE GAME OPENING, PLAYED AS A KEEPER (BETA M432 / M516 / M521): a check that walks the spine past act 1 must PLAY the opening,
// not skip it: since 052ddc437 (M521 walk-2) the Station door holds while the opening is due (act 1, intro not heard), so the old
// shortcut (teleport to the door, E, hear 'Three stops on the path.') opens nothing. This drives the opening with real input, as
// m432-opening-check's K leg does (W held to walk, the view turned through __drive.look, X at the glove card, O at Morel's card then
// Options closed), until the spine's intro is heard and the counter's Veyra is back (the door opens again). All waits count GAME
// time (lib/game-time.mts). It asserts nothing: the caller judges the returned record (m432-opening-check owns the opening's asserts).
import type { Page } from 'puppeteer-core'
import { waitFor, type Clock } from './game-time.mts'

export interface OpeningRun { ok: boolean; steps: string[]; last: string | null; intro: boolean; doorBack: boolean; why: string }

export async function playOpening(p: Page, clk: Clock, o: { gameS?: number } = {}): Promise<OpeningRun> {
  const ev = <T,>(f: () => T) => p.evaluate(f) as Promise<T>
  const step = () => ev(() => (window as any).__open?.state?.()?.step ?? null) as Promise<string | null>
  const intro = () => ev(() => (window as any).__spine?.state?.()?.intro === true)
  const steps: string[] = []
  const seen = (s: string | null) => { if (s && steps[steps.length - 1] !== s) steps.push(s) }
  // the opening mounts once the keeper is stood at the course spawn (a reload restarts it)
  if (!(await waitFor(clk, async () => !!(await step()) || await intro(), { gameS: 60, capRealS: 300 })).ok)
    return { ok: false, steps, last: null, intro: false, doorBack: false, why: 'the opening never mounted (__open) and intro not heard' }
  let wDown = false, menuAt = -9, gloveAt = -9
  const r = await waitFor(clk, async () => {
    const s = await step(); seen(s)
    if (s === 'move') { if (!wDown) { await p.keyboard.down('KeyW'); wDown = true } }
    else if (wDown) { await p.keyboard.up('KeyW'); wDown = false }
    if (s === 'look') await ev(() => { const w = window as any; w.__ly = (w.__ly ?? 0) + 0.25; w.__drive.look(w.__ly) })
    // the X / O press counts only once the line has been up MENU_MIN_S (0.8 s): press at t >= 1, again if the card is still up 2 s on
    const t = await ev(() => (window as any).__open?.state?.()?.t ?? 0) as number
    const cardUp = () => ev(() => !!document.querySelector('[data-open-card]'))
    if (s === 'glove' && t >= 1 && t - gloveAt >= 2 && await cardUp()) { await p.keyboard.press('KeyX'); gloveAt = t }
    if (s === 'menu' && t >= 1 && t - menuAt >= 2 && await cardUp()) { await p.keyboard.press('KeyO'); menuAt = t }
    if (await ev(() => !!document.querySelector('[data-panel="options"]'))) {   // O opened Options: close it (Esc, then O if it stays)
      await p.keyboard.press('Escape'); await new Promise(res => setTimeout(res, 300))
      if (await ev(() => !!document.querySelector('[data-panel="options"]'))) await p.keyboard.press('KeyO')
    }
    return (s === null || s === 'done') && await intro()
  }, { gameS: o.gameS ?? 240, capRealS: 900, pollMs: 400 })
  if (wDown) await p.keyboard.up('KeyW')
  const doorBack = (await waitFor(clk, () => ev(() => !!(window as any).__doorFolk?.all?.().some((t: any) => t.key === 'front:station')), { gameS: 90, capRealS: 600 })).ok   // she walks home first
  const it = await intro(), last = await step()
  return { ok: r.ok && it && doorBack, steps, last, intro: it, doorBack, why: r.ok ? (doorBack ? '' : "the counter's Veyra never came back") : `stuck at ${last}` }
}
