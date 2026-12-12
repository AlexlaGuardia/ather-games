// BETA M576 (Alex 12-12 "a few cards still use the old realistic concept art"): every card face the Magi hub shows on prod
// draws its art from /magii/c (the painterly Living Light set, commercial licence) and NOTHING loads the old flux-dev
// /magii/spirits PNGs (the realistic-concept faces, now only behind ?cards2=0).
// Signed out, default /magi (hub b), per size: open Store (tab 'shop'), then Cards (the picked collection's 24-card preview).
//   1. ★ 0 image requests to /magii/spirits/ the whole visit
//   2. ★ the Store and the Cards preview each show >= 6 card-art imgs, every one /magii/c/<spirit>_<element>.webp, loaded
//   3. 0 page errors. Shots: store-<w>.jpg, cards-<w>.jpg
//   npx tsx scripts/m576-magi-card-art-check.mts [--url https://ather.games] [--out docs/looks/m576-2026-12-12] [--sizes 1280x800,390x844]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m576-2026-12-12')
const SIZES = flag('--sizes', '1280x800,390x844').split(',').map(x => { const [w, h] = x.split('x').map(Number); return { w, h } })
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }

/** card-art imgs inside a tab page: any img whose src is a spirit picture (old or new set) */
async function art(p: Page, k: string) {
  return p.evaluate((k) => {
    const page = document.querySelector(`[data-home-tabpage="${k}"]`)
    if (!page) return []
    return [...page.querySelectorAll('img')].map(i => ({ src: new URL(i.src).pathname, ok: i.complete && i.naturalWidth > 0 }))
      .filter(i => /\/magii\/(c|spirits)\//.test(i.src))
  }, k)
}

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  for (const { w, h } of SIZES) {
    const phone = w < 800, tag = `${w}`
    const ctx = await br.createBrowserContext()
    const p: Page = await ctx.newPage()
    const errs: string[] = [], old: string[] = []
    p.on('pageerror', e => errs.push(String((e as Error).message ?? e).slice(0, 160)))
    p.on('request', r => { if (r.url().includes('/magii/spirits/')) old.push(new URL(r.url()).pathname) })
    await skipMagiTutorial(p)
    await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 })
    const tap = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); if (phone) await el!.tap(); else await el!.click() }
    await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
    ok(await poll(async () => p.evaluate(() => { const b = document.querySelector('[data-home-tab="cards"]'); return !!b && Object.keys(b).some(k => k.startsWith('__reactProps')) }), 60000), `${tag} hub hydrated`)

    for (const k of ['shop', 'cards']) {
      await tap(`[data-home-tab="${k}"]`)
      const loaded = await poll(async () => { const a = await art(p, k); return a.length >= 6 && a.every(i => i.ok) }, 30000)
      const a = await art(p, k)
      const bad = a.filter(i => !/^\/magii\/c\/[a-z]+_(mana|storm|earth|water)\.webp$/.test(i.src))
      ok(loaded && bad.length === 0, `${tag} ★ ${k}: ${a.length} card-art imgs, all /magii/c painterly + loaded (not: ${bad.map(i => i.src).join(',') || '-'})`)
      console.log(`   ${k} art: ${[...new Set(a.map(i => i.src.split('/').pop()))].join(' ')}`)
      await sleep(400)   // UI settle for the shot
      await p.screenshot({ path: `${out}/${k}-${w}.jpg`, type: 'jpeg', quality: 80 })
    }
    ok(old.length === 0, `${tag} ★ 0 requests to the old /magii/spirits art (${old.length}: ${old.slice(0, 4).join(',')})`)
    ok(errs.length === 0, `${tag} 0 page errors ${errs.join(' | ')}`)
    await ctx.close()
  }
} finally { await br.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
