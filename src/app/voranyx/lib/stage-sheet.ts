// VORANYX stage-look sheet (M544 s4c): the 20 shed looks (4 elements x 5 stages, the blank thread first for scale) +
// the 4 second-colour pairs, each through its 4 layers as it would come out shed by shed. Drawn off the game with
// the SAME draw code as a run (drawSerpentPose -> drawSerpent). The prod probe __vxLookSheet() returns it as a jpeg.
// M544 s4e: drawn at RUN size + spacing (neck r 9 px, beads 0.55 r apart, as page.tsx lays them), so the sheet is
// what a player sees, not a looser picture of it.
import { ELEMENTS } from './voranyx'
import { ELEM_COLOR } from './serpent'
import { drawSerpentPose } from './serpent-draw'
import { previewLook } from './stage-looks'
import { PAIRS, PAIR_KEY, SHEDS, pairElements } from './wheel'
import { line, type LineKey } from './lines'

const BG = '#05060c'
const INK = '#9fd6e0'

export function drawLookSheet(c: HTMLCanvasElement, width = 1600) {
  const cols = SHEDS + 1, padL = 110, padT = 70, cellW = Math.floor((width - padL - 20) / cols), cellH = 128
  const pairTop = padT + 4 * cellH + 70
  c.width = width; c.height = pairTop + 4 * cellH + 30
  const ctx = c.getContext('2d')!
  ctx.fillStyle = BG; ctx.fillRect(0, 0, c.width, c.height)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#e8feff'; ctx.font = '600 22px monospace'
  ctx.fillText('M544 s4e  voranyx shed looks at run size: 4 elements x 5 stages (+ the blank thread)', 20, 28)
  ctx.font = '14px monospace'; ctx.fillStyle = INK
  // stage headers
  for (let s = 0; s <= SHEDS; s++) {
    const label = s ? line(`voranyx.shed.${s}` as LineKey) : '(no shed)'
    ctx.fillText(label, padL + s * cellW + 14, padT - 14)
  }
  const pose = (x: number, y: number, el: (typeof ELEMENTS)[number], look: ReturnType<typeof previewLook>) => {
    ctx.save()
    ctx.beginPath(); ctx.rect(x + 2, y + 2, cellW - 4, cellH - 4); ctx.clip()
    drawSerpentPose(ctx, { hx: x + cellW - 52, hy: y + cellH / 2, angle: 0, r: 9, beads: 44, step: 0.55, element: el, look, t: 0.3, cw: c.width, ch: c.height })
    ctx.restore()
  }
  ELEMENTS.forEach((el, row) => {
    const y = padT + row * cellH
    ctx.fillStyle = ELEM_COLOR[el]; ctx.font = '600 16px monospace'; ctx.fillText(el, 20, y + cellH / 2)
    for (let s = 0; s <= SHEDS; s++) {
      const x = padL + s * cellW
      ctx.strokeStyle = 'rgba(55,230,255,0.12)'; ctx.strokeRect(x + 1, y + 1, cellW - 2, cellH - 2)
      pose(x, y, el, previewLook(el, s))
    }
  })
  // pairs: each from its first element's niche, layers 1..4 at the sheds they could first show at (2..5)
  ctx.fillStyle = '#e8feff'; ctx.font = '600 18px monospace'
  ctx.fillText('second colour: the 4 pairs, layer by layer (shows at the next shed after it is bought)', 20, pairTop - 34)
  ctx.font = '14px monospace'; ctx.fillStyle = INK
  const LAYER = ['1 crest + fins', '2 body bands', '3 head marking', '4 two-colour pattern']
  for (let k = 0; k < 4; k++) ctx.fillText(`${LAYER[k]} (${line(`voranyx.shed.${k + 2}` as LineKey)})`, padL + (k + 1) * cellW + 8, pairTop - 12)
  PAIRS.forEach((p, row) => {
    const y = pairTop + row * cellH
    const [a, b] = pairElements(p)
    ctx.font = '600 15px monospace'; ctx.fillStyle = ELEM_COLOR[a]; ctx.fillText(line(PAIR_KEY[p] as LineKey), 20, y + cellH / 2 - 9)
    ctx.font = '12px monospace'; ctx.fillStyle = ELEM_COLOR[b]; ctx.fillText(`${a} niche`, 20, y + cellH / 2 + 11)
    // the pair's niche before any second colour, at shed 1, for comparison
    pose(padL, y, a, previewLook(a, 1))
    for (let k = 1; k <= 4; k++) {
      const x = padL + k * cellW
      ctx.strokeStyle = 'rgba(55,230,255,0.12)'; ctx.strokeRect(x + 1, y + 1, cellW - 2, cellH - 2)
      pose(x, y, a, previewLook(a, k + 1, p, k))
    }
  })
}
