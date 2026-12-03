// ── BETA M359 s2+s3: the new Magii card face (?cards2=1, &cardcoins=1) on PROD, 1280x800 desktop ───────────────────────
// s3 (Alex 12-02): the ELEMENT nameplate is GONE (the old "outlined ELEMENT word" asserts moved: now 0 words on the face),
// every dealt face has C art (0 placeholders; the art map covers all 3 decks and every webp answers on prod), and the
// BACK is a big cursive M (draw pile + opponents' mini cards). Flag off: old cards, old backs, no cursive M.
// 12-03 (Alex): cards2 is the DEFAULT. Legs: default (/magii, no flag = new faces), on (/magii?cards2=1),
// coins (/magii?cards2=1&cardcoins=1), off (/magii?cards2=0 = the old faces). Each leg sits down (Tavern deck, NPCs), waits
// for the dealt hand, then asserts per card in hand:
//   on/coins: the card is the new face (data-cards2), an outlined ELEMENT word (svg text = the card's element, black stroke,
//             no band), 2 rune chips (/open/icons/chip-*.svg, loaded), no state word (the card's only text is the element);
//             coins leg: 2 element coins (/open/icons/emblem-<el>.svg, loaded); on leg: 0 coins. No /magii/spirits art.
//   off:      0 new faces; the old card (spirit art img) is what shows.
// Plus 0 page errors per leg. Shots: hand at the real table size (DPR 1) + a 4x crop of the first cards (chip legibility).
//   npx tsx scripts/m359-cards2-check.mts [--url https://ather.games] [--out dir] [--b64 1]
import puppeteer, { type Page } from 'puppeteer-core'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'  // M401 s5: the lesson offer now shows on desktop too
import sharp from 'sharp'
import { mkdirSync, readFileSync } from 'fs'
import { COLLECTIONS } from '../src/app/magii/lib/data'
import { C_ART, artKey } from '../src/app/magii/lib/card-face2'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m359-cards2')
const B64 = flag('--b64', '0') === '1'
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const br = await puppeteer.launch({ protocolTimeout: 180000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const shots: string[] = []

// s3 art map: every spirit x element any of the 3 decks can deal has C art, and each file answers on prod (a webp).
{
  const keys = new Set<string>()
  for (const c of COLLECTIONS) for (const slot of c.collection.runes) for (const sp of slot.spirits) keys.add(artKey(sp, slot.element))
  const missing = [...keys].filter(k => !C_ART.has(k))
  ok(COLLECTIONS.length === 3 && keys.size === 28 && missing.length === 0, `art map complete: ${keys.size} faces over ${COLLECTIONS.length} decks, missing [${missing.join(' ')}]`)
  const bad: string[] = []
  for (const k of keys) {
    const r = await fetch(`${url}/magii/c/${k}.webp`)
    const b = Buffer.from(await r.arrayBuffer())
    if (!r.ok || b.length < 1000 || b.subarray(8, 12).toString() !== 'WEBP') bad.push(`${k}:${r.status}/${b.length}`)
  }
  ok(bad.length === 0, `all ${keys.size} C art webps served by prod${bad.length ? ' BAD ' + bad.join(' ') : ''}`)
}

async function leg(name: 'off' | 'on' | 'coins', q: string) {
  console.log(`\n== ${name}: ${url}/magii${q}`)
  const p: Page = await br.newPage()
  await skipMagiTutorial(p)  // M401 s5: past the first-visit lesson offer (desktop too)
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  await p.evaluateOnNewDocument('globalThis.__name = (f) => f') // tsx/esbuild keepNames helper inside evaluate()
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  await p.goto(`${url}/magii${q}`, { waitUntil: 'networkidle2', timeout: 90000 })
  const sat = await p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(x => /Sit Down/.test(x.textContent ?? ''))
    if (!b) return false; (b as HTMLButtonElement).click(); return true
  })
  ok(sat, `${name}: Sit Down button found + clicked`)
  // the hand = cards under the "Your Hand" fan
  const handSel = name === 'off' ? 'button img[src*="/magii/spirits/"]' : 'button[data-cards2]'
  const t = Date.now() + 30000
  while (Date.now() < t && (await p.$$(handSel)).length < 7) await sleep(500)
  await sleep(2500) // deal animation settles
  const r = await p.evaluate(() => {
    const label = [...document.querySelectorAll('span')].find(s => /Your Hand/.test(s.textContent ?? ''))
    const fan = label?.nextElementSibling
    const hand = fan ? [...fan.querySelectorAll('button')] : []
    const loaded = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0
    return {
      handN: hand.length,
      newFaces: document.querySelectorAll('button[data-cards2]').length,
      oldArt: hand.filter(b => b.querySelector('img[src*="/magii/spirits/"]')).length,
      cards: hand.map(b => {
        const chips = [...b.querySelectorAll('img[data-m359="chip"]')] as HTMLImageElement[]
        const coins = [...b.querySelectorAll('img[data-m359="coin"]')] as HTMLImageElement[]
        return {
          el: b.getAttribute('data-cards2'), rune: b.getAttribute('data-rune'),
          spirit: (b.getAttribute('aria-label') ?? '').split(' ').pop() ?? '',
          word: !!b.querySelector('svg[data-m359="word"], svg text'),
          text: (b.textContent ?? '').trim(),
          chips: chips.length, chipsOk: chips.every(i => loaded(i) && /\/open\/icons\/chip-[a-z]+\.svg$/.test(i.src)),
          coins: coins.length, coinsOk: coins.every(i => loaded(i) && /\/open\/icons\/emblem-[a-z]+\.svg$/.test(i.src)),
          flux: !!b.querySelector('img[src*="/magii/spirits/"]'),
          art: (b.querySelector('img[src*="/magii/c/"]') as HTMLImageElement | null)?.src.split('/').pop() ?? (b.querySelector('[data-m359="placeholder"]') ? 'placeholder' : null),
        }
      }),
      // card backs on the page: draw pile + opponents' mini cards (cards2 = cursive M svg)
      backs: document.querySelectorAll('[data-m359="back"]').length,
      cursiveM: [...document.querySelectorAll('[data-m359="back"] svg[data-m359="cursive-m"] path')]
        .filter(p => (p.getAttribute('d') ?? '').length > 1000 && (p as SVGPathElement).getBBox().width > 0).length,
      pileM: (() => {
        const sv = [...document.querySelectorAll('[data-m359="back"] svg[data-m359="cursive-m"]')].map(e => e.getBoundingClientRect())
        return sv.length ? Math.max(...sv.map(r => r.width)) : 0
      })(),
    }
  })
  console.log(`  hand ${r.handN}, new faces on page ${r.newFaces}, old-art cards in hand ${r.oldArt}, backs ${r.backs} (cursive M ${r.cursiveM}, widest ${r.pileM.toFixed(0)} px)`)
  ok(r.handN >= 7, `${name}: a hand is dealt (${r.handN} cards)`)
  if (name === 'off') {
    ok(r.newFaces === 0, `off: 0 new faces on the page (${r.newFaces})`)
    ok(r.oldArt === r.handN, `off: every hand card is the old card (${r.oldArt}/${r.handN})`)
    ok(r.backs === 0 && r.cursiveM === 0, `off: old backs, no cursive M (${r.backs}/${r.cursiveM})`)
  } else {
    for (const c of r.cards) console.log(`    ${c.el} ${c.rune}: word=${c.word} text="${c.text}" chips=${c.chips} coins=${c.coins} art=${c.art}`)
    const all = (f: (c: typeof r.cards[0]) => boolean) => r.cards.length > 0 && r.cards.every(f)
    ok(all(c => !!c.el), `${name}: every hand card is the new face`)
    ok(all(c => !c.word && c.text === ''), `${name}: s3 no ELEMENT nameplate, no words at all on the face`)
    ok(all(c => !!c.art && c.art !== 'placeholder' && c.art === `${c.spirit}_${c.el!.toLowerCase()}.webp`), `${name}: s3 every dealt card has its own C art (0 placeholders)`)
    ok(r.backs >= 2 && r.cursiveM === r.backs, `${name}: s3 card backs carry the cursive M (${r.cursiveM}/${r.backs})`)
    ok(r.pileM >= 50, `${name}: s3 the draw pile's M is big (${r.pileM.toFixed(0)} px of a 72 px card)`)
    ok(all(c => c.chips === 2 && c.chipsOk), `${name}: 2 rune chips per card, loaded`)
    ok(all(c => !c.flux), `${name}: no old flux-dev art`)
    if (name === 'coins') ok(all(c => c.coins === 2 && c.coinsOk), 'coins: 2 element coins per card, loaded')
    else ok(all(c => c.coins === 0), `${name}: runes-only corners (0 coins)`)
  }
  ok(errs.length === 0, `${name}: 0 page errors${errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''}`)
  const f = `${name}-table.png`; await p.screenshot({ path: `${out}/${f}` }); shots.push(f)
  if (name !== 'off') {
    const box = await p.evaluate(() => {
      const label = [...document.querySelectorAll('span')].find(s => /Your Hand/.test(s.textContent ?? ''))
      const rr = label?.nextElementSibling?.getBoundingClientRect()
      return rr ? { x: rr.x, y: rr.y, w: rr.width, h: rr.height } : null
    })
    if (box) {
      const hand = `${name}-hand-1x.png`
      await p.screenshot({ path: `${out}/${hand}`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } }); shots.push(hand)
      const zoom = `${name}-hand-4x.png`
      await sharp(`${out}/${hand}`).extract({ left: 0, top: 0, width: Math.min(Math.round(box.w), 300), height: Math.round(box.h) })
        .resize({ width: Math.min(Math.round(box.w), 300) * 4, kernel: 'nearest' }).toFile(`${out}/${zoom}`); shots.push(zoom)
    }
  }
  await p.close()
}

await leg('default', '')
await leg('on', '?cards2=1')
await leg('coins', '?cards2=1&cardcoins=1')
await leg('off', '?cards2=0')
await br.close()
if (B64) for (const f of shots) { try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* missing */ } }
console.log(`\n${fails.length ? 'FAIL' : 'PASS'} m359-cards2: ${pass} ok, ${fails.length} fail${fails.length ? '\n  ' + fails.join('\n  ') : ''}`)
process.exit(fails.length ? 1 : 0)
