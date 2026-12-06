// Preload: make ANY puppeteer check unable to write a public daily board.
//   npx tsx --import ./scripts/lib/no-arcade-post.mts scripts/<check>.mts ...
// Patches puppeteer-core's launch so every page (browser.newPage, context.newPage) gets an
// evaluateOnNewDocument shim: a POST via fetch / sendBeacon / XHR to /api/arcade/* is refused in-page
// (fetch rejects like a network failure) and logged as "[no-arcade-post] BLOCKED <url> <body>".
// It sits in the page, not in request interception, so it never collides with a check's own
// setRequestInterception handler. A check's "the daily run POSTs" leg then reads as a fail: score it n/r,
// using the BLOCKED line (it proves the game TRIED to post, and with which score).
// Belt and braces: a POST that still reaches the network prints "[no-arcade-post] LEAK".
import puppeteer from 'puppeteer-core'

const SHIM = `(() => {
  const hit = (u, m) => String(m || 'GET').toUpperCase() === 'POST' && /\\/api\\/arcade\\//.test(String(u))
  const say = (u, b) => { try { console.log('[no-arcade-post] BLOCKED ' + u + ' ' + (typeof b === 'string' ? b : '')) } catch {} }
  const of = window.fetch.bind(window)
  window.fetch = (input, init) => {
    const u = typeof input === 'string' ? input : (input && input.url) || String(input)
    const m = (init && init.method) || (input && input.method)
    if (hit(u, m)) { say(u, init && init.body); return Promise.reject(new TypeError('no-arcade-post: blocked')) }
    return of(input, init)
  }
  if (navigator.sendBeacon) { const ob = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = (u, d) => { if (hit(u, 'POST')) { say(u, d); return false } return ob(u, d) } }
  const oo = XMLHttpRequest.prototype.open, os = XMLHttpRequest.prototype.send
  XMLHttpRequest.prototype.open = function (m, u, ...r) { this.__nap = hit(u, m) ? String(u) : ''; return oo.call(this, m, u, ...r) }
  XMLHttpRequest.prototype.send = function (b) { if (this.__nap) { say(this.__nap, b); this.abort(); return } return os.call(this, b) }
})()`

async function guard(p: any) {
  await p.evaluateOnNewDocument(SHIM)
  p.on('console', (m: any) => { const t = m.text(); if (t.startsWith('[no-arcade-post]')) console.log(t) })
  p.on('request', (r: any) => { if (r.method() === 'POST' && r.url().includes('/api/arcade/')) console.log(`[no-arcade-post] LEAK ${r.url()}`) })
  return p
}
function wrapCtx(c: any) {
  const np = c.newPage.bind(c)
  c.newPage = async (...a: any[]) => guard(await np(...a))
  return c
}
const P: any = puppeteer
const launch = P.launch.bind(P)
P.launch = async (...a: any[]) => {
  const br = await launch(...a)
  wrapCtx(br)
  const cbc = br.createBrowserContext.bind(br)
  br.createBrowserContext = async (...x: any[]) => wrapCtx(await cbc(...x))
  for (const pg of await br.pages()) await guard(pg)
  console.log('[no-arcade-post] armed')
  return br
}
