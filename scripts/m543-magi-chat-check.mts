// ── M543 s2 MAGI TABLE CHAT (2026-12-11, Jin magi lane) ─────────────────────────────────────────────────────────────
// A player at the card table sends a SET phrase (lark 12-10d sec G, signed) or an emoji; a bubble shows by their seat and
// fades. Mute (per device) hides everyone else's bubbles and survives a reload. The regulars stay silent.
//   SOLO leg:   chat button clear of the hand + draw pile · tray opens · phrase G1 -> bubble at MY seat (my discard), gone
//               after the bubble time · emoji em:happy -> bubble · mute -> localStorage + reload -> still muted
//   TABLE leg:  two browser contexts quick-match to the SAME table; A says G4 -> B sees it at A's seat; B mutes; A sends
//               em:wow -> it reaches B (live) but B shows nothing; A still sees its own
//   M560 s4 (12-12): the emoji row is now the 8 SPIRIT EMOTES (strips, no visible words); an emote bubble plays its
//               loop (the strip's background-position moves) and Alex's picked sound (the levelled mp3 answers 200,
//               the probe lists it); an unpicked slot (gg) shows silent; at a table, B muted hears nothing from A.
//   M560 s5 (12-12): each chip shows its PEAK frame + its signed word (lark 12-11n MAIN), tooltip/aria = ALT; the
//               bubble carries a tan backing disc + a soft dark rim (pale spirits off the cream) + the word. EVERY emote
//               is sent once: its bubble shows at my seat and is shot at its peak frame (<leg>-bubble-<slot>.png),
//               the tray row too (<leg>-chips.png) -> tools/art/magii/m560_s5_contact.py makes the one contact sheet.
//   M560 s6 (Alex 12-12): the bubble is the spirit art ONLY (no word text in it); the chip keeps its signed word and
//               the bubble keeps the ALT aria.
//   0 page errors.   npx tsx scripts/m543-magi-chat-check.mts [--leg phone|desktop] [--part solo|table|both] [--url ..] [--out dir]
// Signed-out guests in fresh contexts: nothing saved but those contexts' local purse; no Marks spent.
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m560-s6-2026-12-12')
// lark 12-11n, signed by Alex (Magii e4a8bc0): slot -> [MAIN chip word, ALT tooltip/aria], and the s5 peak frame
const EM: Record<string, [string, string, number]> = {
  happy: ['happy', 'Manalotl is happy', 3], laugh: ['haha', 'Croakling laughs', 3], sad: ['aw', 'Lepara is sad', 6],
  angry: ['hmph', 'Noctyx is cross', 6], wow: ['wow', 'Athowl is amazed', 2], gg: ['good game', 'Vulnyx says well played', 7],
  thanks: ['thank you', 'Shellmere says thanks', 6], oops: ['oops', 'Dewbear says oops', 4],
}
const leg = flag('--leg', 'phone'), phone = leg === 'phone', part = flag('--part', 'both')
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br: Browser = await puppeteer.launch({ executablePath: exe, protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
let fail = 0
const errs: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} [${leg}] ${m}`); if (!c) fail++ }
const W = phone ? 390 : 1280, H = phone ? 844 : 800
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (fn: () => Promise<unknown>, ms = 15000, step = 200) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const shot = async (p: Page, n: string) => { const f = `${out}/${leg}-${n}.png`; await p.screenshot({ path: f }); console.log(`shot ${f}`) }
type Chat = { muted: boolean; mySeat: number; sounds: string[]; shown: { seat: number; id: string }[]; live: { seat: number; id: string }[] }
const chat = (p: Page) => p.evaluate(() => (window as unknown as { __magiChat?: Chat }).__magiChat ?? null)
const tap = async (p: Page, sel: string) => {
  const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 })
  if (phone) await el!.tap(); else { await el!.click(); await p.mouse.move(4, 4) }
}
const rect = (p: Page, sel: string) => p.$$eval(sel, els => els.map(e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }))
const overlap = (a: { l: number; t: number; r: number; b: number }, b: { l: number; t: number; r: number; b: number }) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b

async function open(tag: string) {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  await skipMagiTutorial(p)
  p.on('pageerror', e => errs.push(`${tag}: ${e}`))
  const got = new Map<string, number>()
  p.on('response', r => { const u = new URL(r.url()); if (u.pathname.startsWith('/open/spirits/emotes/')) got.set(u.pathname, r.status()) })
  ;(p as unknown as { got: Map<string, number> }).got = got
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: W, height: H, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: W, height: H })
  return { ctx, p }
}
async function sitSolo(p: Page) {
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  await p.waitForSelector('[data-home-play]', { timeout: 30000 }).catch(() => {})
  await sleep(800)
  if (await p.$('[data-stake="0"]')) await p.click('[data-stake="0"]')
  const play = await p.$('[data-home-play]')
  if (play) { await play.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await play.tap() : await play.click() }
  return poll(async () => !!(await p.$('[data-testid="m543-chat"]')) && !!(await p.$('[data-testid="magii-hand-card"]')), 30000) && anchored(p)
}
// The chat button follows the table's corner on a 200 ms tick (table-chat.tsx), so right after a (re)load it can still sit
// where the table WAS while the layout settles: a tap aimed there lands on empty table (the 1-in-2 phone flake after the
// reload, 12-12). Seated = the draw pile is live AND the button sits at the table's corner on two ticks running.
const anchored = (p: Page) => p.waitForFunction(() => {
  const w = window as unknown as { __m543a?: string }
  const d = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null
  const b = document.querySelector('[data-testid="m543-chat"]'), t = document.querySelector('.magii-table')
  if (!d || d.disabled || !b || !t) { w.__m543a = ''; return false }
  const br = b.getBoundingClientRect(), tr = t.getBoundingClientRect(), ph = innerWidth < 768
  const at = Math.abs(br.left - (tr.right - (ph ? 100 : 54))) < 1 && Math.abs(br.top - (tr.top + (ph ? 12 : 14))) < 1
  const k = at ? `${Math.round(br.left)},${Math.round(br.top)}` : ''
  const same = !!k && w.__m543a === k
  w.__m543a = k
  return same
}, { timeout: 90000, polling: 250 }).then(() => true, () => false)
// open the tray and wait for it (the tap's render is not synchronous with the tap's promise)
const openTray = async (p: Page) => { await tap(p, '[data-testid="m543-chat"]'); return p.waitForSelector('[data-testid="m543-chat-tray"]', { visible: true, timeout: 5000 }).then(() => true, () => false) }

try {
  if (part !== 'table') {
    console.log(`── ${leg} solo`)
    const { ctx, p } = await open('solo')
    ok(await sitSolo(p), 'seated at a solo table, chat button up')
    // the button does not cover the hand or the draw pile
    const [btn] = await rect(p, '[data-testid="m543-chat"]')
    const hand = await rect(p, '[data-testid="magii-hand-card"]'), deck = await rect(p, '[data-testid="magii-draw"]')
    ok(btn && btn.l >= 0 && btn.r <= W && btn.t >= 0 && btn.b <= H, `chat button on screen (${btn && [btn.l, btn.t, btn.r, btn.b].map(Math.round).join(',')})`)
    ok(btn && hand.length >= 8 && !hand.some(h => overlap(btn, h)), `chat button clear of all ${hand.length} hand cards`)
    ok(btn && deck.length === 1 && !overlap(btn, deck[0]), 'chat button clear of the draw pile')
    const menu = await rect(p, '[data-testid="m376-menu"]')
    if (phone) ok(btn && menu[0] && !overlap(btn, menu[0]), 'chat button clear of the menu button')

    ok(await openTray(p), 'tray opens')
    const phrases = await p.$$eval('[data-chat-say^="G"]', els => els.map(e => e.textContent))
    ok(phrases.length === 10 && phrases[0] === 'Evening. Deal me in.' && phrases[9] === "Thanks for the game. I'll go now.", `tray holds the 10 signed phrases (${phrases.length})`)
    // M560 s4: the emote row = the 8 approved spirits; s5: each shows its signed word + its peak frame
    const emotes = await p.$$eval('[data-chat-say^="em:"]', els => els.map(e => { const a = e.querySelector('[data-emote-art]') as HTMLElement; const c = getComputedStyle(a); return { id: e.getAttribute('data-chat-say'), aria: e.getAttribute('aria-label'), tip: e.getAttribute('title'), text: (e.textContent ?? '').trim(), bg: c.backgroundImage, pos: c.backgroundPosition, w: a.getBoundingClientRect().width, frame: a.getAttribute('data-frame'), wordFits: (() => { const w = e.querySelector('[data-emote-word]')!.getBoundingClientRect(), r = e.getBoundingClientRect(); return w.left >= r.left - 0.5 && w.right <= r.right + 0.5 })() } }))
    ok(emotes.map(e => e.id).join() === 'em:happy,em:laugh,em:sad,em:angry,em:wow,em:gg,em:thanks,em:oops', `tray holds the 8 spirit emotes (${emotes.map(e => e.id).join(' ')})`)
    ok(emotes.length === 8 && emotes.every(e => e.text === EM[e.id!.slice(3)][0]), `each chip shows its signed word (${emotes.map(e => e.text).join(' / ')})`)
    ok(emotes.length === 8 && emotes.every(e => e.aria === EM[e.id!.slice(3)][1] && e.tip === e.aria), `tooltip + aria = the signed ALT (${emotes.map(e => e.aria).join(' / ')})`)
    ok(emotes.length === 8 && emotes.every(e => e.wordFits), 'every chip word fits inside its chip')
    ok(emotes.length === 8 && emotes.every(e => { const f = EM[e.id!.slice(3)][2]; return e.frame === String(f) && Math.round(parseFloat(e.pos)) === -Math.round(e.w * f) }),
      `each chip shows its peak frame, not the rest pose (${emotes.map(e => `${e.id!.slice(3)}:${e.frame}@${e.pos.split(' ')[0]}`).join(' ')})`)
    ok(emotes.length === 8 && emotes.every(e => e.bg.includes(`/open/spirits/emotes/${e.id!.slice(3)}-80.png`)), 'each emote draws its own strip')
    ok(await poll(async () => ['happy', 'laugh', 'sad', 'angry', 'wow', 'gg', 'thanks', 'oops'].every(s => (p as unknown as { got: Map<string, number> }).got.get(`/open/spirits/emotes/${s}-80.png`) === 200), 8000), 'all 8 strips answer 200')
    ok((await p.$$('[data-chat-say^="e"]:not([data-chat-say^="em:"])')).length === 0, 'no phone emoji left')
    const [tray] = await rect(p, '[data-testid="m543-chat-tray"]')
    ok(tray && tray.l >= 0 && tray.r <= W && tray.b <= H, 'tray inside the screen')
    await shot(p, 'a-chat-open')
    await (await p.$('[data-testid="m560-emote-row"]'))!.screenshot({ path: `${out}/${leg}-chips.png` })
    // hover / press plays the chip's loop
    if (!phone) {
      await p.hover('[data-chat-say="em:laugh"]')
      await sleep(150)
      const hv = await p.$eval('[data-chat-say="em:laugh"] [data-emote-art]', e => getComputedStyle(e).animationName)
      ok(hv === 'm560-emote', `hovered chip plays its loop (${hv})`)
      await p.mouse.move(4, 4)
    }

    // phrase -> bubble by MY seat, then gone
    await tap(p, '[data-chat-say="G1"]')
    ok(await poll(async () => { const c = await chat(p); return c?.shown.some(b => b.id === 'G1' && b.seat === c.mySeat) }, 3000), 'G1 bubble raised at my seat')
    const bub = await rect(p, '[data-testid="m543-chat-bubble"][data-say="G1"]'), mine = await rect(p, '[data-testid="magii-my-discard"]')
    const bt = await p.$eval('[data-testid="m543-chat-bubble"][data-say="G1"]', e => e.textContent).catch(() => '')
    ok(bt === 'Evening. Deal me in.', `bubble reads the signed line ("${bt}")`)
    ok(bub[0] && mine[0] && bub[0].b <= mine[0].t + 2 && bub[0].b >= mine[0].t - 40 && bub[0].l < mine[0].r && bub[0].r > mine[0].l,
      `bubble sits just above my seat (bubble bottom ${Math.round(bub[0]?.b)}, my discard top ${Math.round(mine[0]?.t)})`)
    await sleep(500)
    await shot(p, 'b-bubble-at-seat')
    const t0 = Date.now()
    ok(await poll(async () => !(await p.$('[data-testid="m543-chat-bubble"][data-say="G1"]')), 8000), 'bubble fades and goes')
    const life = (Date.now() - t0) / 1000 + 0.5
    ok(life >= 2 && life <= 6, `bubble lived ~${life.toFixed(1)} s`)

    // M560 s4 spirit emote: the loop plays in the bubble + the picked sound plays
    await tap(p, '[data-testid="m543-chat"]')
    await tap(p, '[data-chat-say="em:happy"]')
    const art = '[data-testid="m543-chat-bubble"][data-say="em:happy"] [data-emote-art="happy"][data-playing]'
    ok(await poll(async () => !!(await p.$(art)), 3000), 'happy emote bubble at my seat, loop on')
    const anim = await p.$eval(art, e => { const c = getComputedStyle(e); return { name: c.animationName, w: e.getBoundingClientRect().width } }).catch(() => null)
    ok(anim?.name === 'm560-emote' && Math.round(anim.w) === 40, `bubble runs the strip loop at 40 px (${anim?.name}, ${anim?.w})`)
    const look = await p.$eval('[data-testid="m543-chat-bubble"][data-say="em:happy"]', e => ({ aria: e.getAttribute('aria-label'), word: e.querySelector('[data-emote-word]')?.textContent ?? null, text: (e.textContent ?? '').trim(), disc: !!e.querySelector('[data-emote-disc]') && getComputedStyle(e.querySelector('[data-emote-disc]')!).backgroundImage.includes('radial-gradient'), rim: getComputedStyle(e.querySelector('[data-emote-art]')!).filter }))
    ok(look.aria === 'Manalotl is happy', `bubble aria names the feeling ("${look.aria}")`)
    ok(look.word === null && look.text === '', `s6: bubble carries NO word (word el ${look.word}, text "${look.text}")`)
    ok(look.disc && look.rim.includes('drop-shadow'), `bubble art sits on the tan disc with a soft rim (${look.rim.slice(0, 40)})`)
    const frames = new Set<string>()
    for (let i = 0; i < 8; i++) { frames.add(await p.$eval(art, e => getComputedStyle(e).backgroundPosition).catch(() => '')); await sleep(110) }
    ok(frames.size >= 3, `the loop advances frames (${frames.size} distinct positions)`)
    const happyUrl = '/open/spirits/emotes/sfx/level/happy-2.mp3'
    ok(await poll(async () => (await chat(p))?.sounds.includes(happyUrl), 3000), 'the picked sound played (happy-2, levelled)')
    ok(await poll(async () => (p as unknown as { got: Map<string, number> }).got.get(happyUrl) === 200, 5000), `sound file answers 200 (${(p as unknown as { got: Map<string, number> }).got.get(happyUrl)})`)
    await sleep(300)
    await shot(p, 'c-emote-at-seat')
    await sleep(1600)
    const before = (await chat(p))?.sounds.length ?? 0
    await tap(p, '[data-testid="m543-chat"]')
    await tap(p, '[data-chat-say="em:gg"]')
    ok(await poll(async () => !!(await p.$('[data-testid="m543-chat-bubble"][data-say="em:gg"] [data-emote-art="gg"][data-playing]')), 3000), 'gg emote bubble (not picked yet)')
    await sleep(600)
    ok(((await chat(p))?.sounds.length ?? 0) === before, 'unpicked gg plays silent')
    // the regulars stay silent: after a few of their moves, no bubble from any other seat ever raised
    await sleep(6000)
    const cs = await chat(p)
    ok(cs && !cs.live.some(b => b.seat !== cs.mySeat), 'the regulars raised no bubble')

    // M560 s5: EVERY emote's bubble, each shot at its peak frame (loop frozen there for the still)
    let shotN = 0
    for (const slot of Object.keys(EM)) {
      await sleep(1700)   // the send cooldown
      await tap(p, '[data-testid="m543-chat"]')
      await tap(p, `[data-chat-say="em:${slot}"]`)
      const sel = `[data-testid="m543-chat-bubble"][data-say="em:${slot}"]`
      const up = await poll(async () => !!(await p.$(`${sel} [data-emote-art="${slot}"][data-playing]`)), 3000)
      const w = up ? await p.$eval(sel, e => ({ word: e.querySelector('[data-emote-word]')?.textContent ?? null, text: (e.textContent ?? '').trim(), aria: e.getAttribute('aria-label'), disc: !!e.querySelector('[data-emote-disc]') })) : null
      ok(up && w?.word === null && w?.text === '' && w?.aria === EM[slot][1] && w?.disc, `${slot} bubble at my seat: disc, no word (text "${w?.text}") / aria "${w?.aria}"`)
      if (!up) continue
      await p.$eval(`${sel} [data-emote-art]`, (e, f) => { const el = e as HTMLElement; el.style.animation = 'none'; el.style.backgroundPosition = `-${el.getBoundingClientRect().width * (f as number)}px 0` }, EM[slot][2])
      await p.$eval(sel, e => { (e as HTMLElement).style.transition = 'none'; (e as HTMLElement).style.opacity = '1' })
      await (await p.$(sel))!.screenshot({ path: `${out}/${leg}-bubble-${slot}.png` }); shotN++
    }
    ok(shotN === 8, `all 8 bubbles shot at peak (${shotN})`)

    // mute persists across a reload
    ok(await openTray(p), 'tray opens for the mute')
    await tap(p, '[data-testid="m543-chat-mute"]')
    ok(await p.$eval('[data-testid="m543-chat-mute"]', e => e.getAttribute('aria-pressed')) === 'true', 'mute on')
    const note = await p.$eval('[data-testid="m543-chat-muted-note"]', e => e.textContent).catch(() => '')
    ok(note === 'Chat muted.', `muted note reads the signed line ("${note}")`)
    ok(await p.evaluate(() => localStorage.getItem('ather:magii:chat-muted')) === '1', 'mute stored on this device')
    await shot(p, 'd-muted-toggle')
    ok(await sitSolo(p), 'reloaded and seated again')
    ok(await poll(async () => (await chat(p))?.muted === true, 5000), 'still muted after the reload')
    ok(await openTray(p), 'tray opens after the reload')
    ok(await p.$eval('[data-testid="m543-chat-mute"]', e => e.getAttribute('aria-pressed')) === 'true', 'toggle shows muted after the reload')
    await tap(p, '[data-chat-say="G4"]')
    ok(await poll(async () => !!(await p.$('[data-testid="m543-chat-bubble"][data-say="G4"]')), 3000), 'muted: your OWN bubble still shows')
    await ctx.close()
  }

  if (part !== 'solo') {
    console.log(`── ${leg} two players`)
    const A = await open('A'), B = await open('B')
    await Promise.all([A, B].map(x => x.p.goto(`${url}/magii?home=0`, { waitUntil: 'networkidle2', timeout: 90000 })))
    for (const x of [A, B]) {
      const el = await x.p.waitForSelector('[data-home-quick],[data-magi-quick]', { visible: true, timeout: 45000 })
      await el!.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150)
      if (phone) await el!.tap(); else await el!.click()
    }
    type Probe = { code: string; seat: number | null; players: number } | null
    const probe = (p: Page) => p.evaluate(() => (window as unknown as { __magiTable?: unknown }).__magiTable ?? null) as Promise<Probe>
    ok(await poll(async () => (await probe(A.p))?.players === 2 && (await probe(B.p))?.players === 2, 60000, 400), 'A and B seated at one table')
    const pa = await probe(A.p), pb = await probe(B.p)
    ok(pa && pb && pa.code === pb.code && pa.seat !== pb.seat, `same table ${pa?.code}, chairs ${pa?.seat}/${pb?.seat}`)
    ok(await poll(async () => !!(await A.p.$('[data-testid="m543-chat"]')) && !!(await B.p.$('[data-testid="m543-chat"]')), 30000), 'both have the chat button')
    await sleep(1500)
    await tap(A.p, '[data-testid="m543-chat"]'); await tap(A.p, '[data-chat-say="G4"]')
    ok(await poll(async () => (await chat(B.p))?.shown.some(b => b.seat === pa!.seat && b.id === 'G4'), 8000), `B sees A's "Good game." at A's seat ${pa?.seat}`)
    ok(await poll(async () => !!(await B.p.$(`[data-testid="m543-chat-bubble"][data-seat="${pa!.seat}"]`)), 3000), "the bubble is drawn by A's seat on B's screen")
    await shot(B.p, 'e-other-player-bubble')
    ok(await poll(async () => (await chat(A.p))?.shown.some(b => b.seat === pa!.seat && b.id === 'G4'), 3000), 'A sees its own line on the echo')
    // B mutes; A speaks again; it reaches B but B shows nothing
    await tap(B.p, '[data-testid="m543-chat"]'); await tap(B.p, '[data-testid="m543-chat-mute"]'); await tap(B.p, '[data-testid="m543-chat"]')
    await sleep(1800)
    await tap(A.p, '[data-testid="m543-chat"]'); await tap(A.p, '[data-chat-say="em:wow"]')
    ok(await poll(async () => (await chat(B.p))?.live.some(b => b.seat === pa!.seat && b.id === 'em:wow'), 8000), "A's emote reached B")
    const cb = await chat(B.p)
    ok(cb?.muted && !cb.shown.some(b => b.seat !== cb.mySeat) && !(await B.p.$(`[data-testid="m543-chat-bubble"][data-seat="${pa!.seat}"]`)), 'B muted: no bubble from A on screen')
    await shot(B.p, 'f-muted-other-hidden')
    ok(await poll(async () => (await chat(A.p))?.shown.some(b => b.id === 'em:wow'), 3000), 'A (not muted) sees its emote')
    ok(await poll(async () => (await chat(A.p))?.sounds.includes('/open/spirits/emotes/sfx/level/wow-2.mp3'), 3000), 'A hears its own wow')
    ok(!((await chat(B.p))?.sounds ?? []).some(u => u.includes('wow')), 'B (muted) hears nothing from A')
    await A.ctx.close(); await B.ctx.close()
  }
} catch (e) { ok(false, `threw: ${e}`) }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fail ? `RESULT FAIL ${fail}` : 'RESULT PASS')
process.exit(fail ? 1 : 0)
