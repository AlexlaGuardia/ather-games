// BETA M393 s1: Magi as a store app. Run: npx tsx src/lib/magi-app.test.ts
//   - the Capacitor shell (mobile/magi) and the PWA manifest carry ONE identity (src/lib/magi-app.ts)
//   - the M305 desktop-only card can never catch the app (an Android WebView UA on /magi passes the gate)
//   - Magi's offline worker keeps the page + static assets and never answers /api or an Ather page
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MAGI_APP_ID, MAGI_APP_NAME, MAGI_LIVE_URL, MAGI_START_URL, magiManifest } from './magi-app'
import { desktopOnlyGate } from './desktop-only'
import { isMagiAsset, isMagiPage, magiSwSource, MAGI_SW_SCOPE, MAGI_PRECACHE_DIRS, MAGI_PRECACHE_FILES } from './magi-sw-source'
import { readdirSync, existsSync } from 'node:fs'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log('ok', name) }
const root = join(__dirname, '..', '..')
const cap = JSON.parse(readFileSync(join(root, 'mobile/magi/capacitor.config.json'), 'utf8'))
const gradle = readFileSync(join(root, 'mobile/magi/android/app/build.gradle'), 'utf8')
const vars = readFileSync(join(root, 'mobile/magi/android/variables.gradle'), 'utf8')

// a Capacitor app's WebView: Android System WebView ("; wv)") on a phone
const WEBVIEW = 'Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36'

t('capacitor config = the one identity', () => {
  assert.equal(cap.appId, MAGI_APP_ID)
  assert.equal(cap.appName, MAGI_APP_NAME)
  assert.equal(cap.server.url, MAGI_LIVE_URL)
  assert.equal(cap.server.cleartext, false)
  assert.ok(MAGI_LIVE_URL.endsWith(MAGI_START_URL))
  assert.match(gradle, new RegExp(`applicationId "${MAGI_APP_ID.replace(/\./g, '\\.')}"`))
})
t('targets a current Android API (Play requires the latest-but-one or newer)', () => {
  const target = Number(/targetSdkVersion\s*=\s*(\d+)/.exec(vars)?.[1])
  assert.ok(target >= 36, `targetSdkVersion ${target}`)
})
t('PWA manifest opens /magi and stays in /magi', () => {
  const m = magiManifest()
  assert.equal(m.start_url, MAGI_START_URL)
  assert.equal(m.scope, MAGI_START_URL)
  assert.equal(m.id, MAGI_START_URL)
  assert.equal(m.display, 'standalone')
  assert.ok(m.icons.some(i => i.sizes === '512x512'))
})
t('the M305 desktop-only card never catches the app', () => {
  for (const path of ['/magi', '/magi/', '/magi/sw.js', '/magi/manifest.webmanifest'])
    assert.equal(desktopOnlyGate({ path, ua: WEBVIEW, bypassParam: null, bypassCookie: false, fineCookie: false }), 'pass', path)
  // (and the gate is live: the same UA on the main game gets the card)
  assert.equal(desktopOnlyGate({ path: '/shimmer', ua: WEBVIEW, bypassParam: null, bypassCookie: false, fineCookie: false }), 'card')
})
t('worker keeps the static assets the table needs', () => {
  for (const p of ['/_next/static/chunks/app/magi/page-abc.js', '/_next/static/css/x.css', '/magii/spirits/sol_fire.png', '/magii/runes-sm/a.png',
    '/magii/tavern-bg.webp', '/magii/audio/draw.mp3', '/icon-512.png']) assert.equal(isMagiAsset(p, ''), true, p)
})
t('worker never answers data, a query, or an Ather asset', () => {
  for (const p of ['/api/magi/deck', '/api/auth/session', '/magi', '/shimmer', '/open/ather/x.glb', '/magii/data.json', '/_next/image', '/sw.js'])
    assert.equal(isMagiAsset(p, ''), false, p)
  assert.equal(isMagiAsset('/magii/card.webp', '?t=1'), false)
})
t('only the Magi page is kept for offline navigation', () => {
  assert.equal(isMagiPage('/magi'), true)
  assert.equal(isMagiPage('/magi/'), true)
  for (const p of ['/', '/shimmer', '/magii', '/magi/home-mock', '/magic']) assert.equal(isMagiPage(p), false, p)
})
t('worker scope is /magi (narrower than the site worker, so it never controls an Ather page)', () => {
  assert.equal(MAGI_SW_SCOPE, '/magi')
})
t('worker source parses, carries the build, and the OFF worker unregisters', () => {
  const s = magiSwSource('BUILD123')
  assert.doesNotThrow(() => new Function(s))
  assert.match(s, /const BUILD = "BUILD123"/)
  assert.match(s, /respondWith\(page\(req\)\)/)
  const off = magiSwSource('B', true)
  assert.doesNotThrow(() => new Function(off))
  assert.match(off, /unregister\(\)/)
})
t('install precache: the table art exists, is small, and only assets get in', () => {
  for (const d of MAGI_PRECACHE_DIRS) assert.ok(readdirSync(join(root, 'public/magii', d)).length > 0, d)
  for (const f of MAGI_PRECACHE_FILES) assert.ok(existsSync(join(root, 'public', f)), f)
  const s = magiSwSource('B', false, ['/magii/c/owl_storm.webp', '/api/magi/deck', '/shimmer'])
  assert.match(s, /const PRECACHE = \["\/magii\/c\/owl_storm.webp"\];/)
})
t('M393 G2: page metadata + manifest carry lark 12-07a G2 (SIGNED) word for word, the retired runes line is gone', () => {
  const batch = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-07a.md', 'utf8')
  assert.match(batch, /^\*\*SIGNED/)
  const line = batch.match(/\*\*G2 \(stale copy[^\n]*Suggested replacement for the same slot: `([^`]+)`/)?.[1]
  assert.ok(line, 'G2 line found in the batch')
  const layout = readFileSync(join(root, 'src/app/magii/layout.tsx'), 'utf8')
  assert.ok(layout.includes(`"${line}"`), 'layout.tsx description')
  assert.equal(magiManifest().description, line)
  assert.ok(!/seven runes|twenty truths/.test(layout + JSON.stringify(magiManifest())), 'retired 12-01')
})
console.log(`\nmagi-app: ${n} ok`)
