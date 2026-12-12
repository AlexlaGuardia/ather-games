// BETA M544 s6b: the Voranyx Capacitor shell. Run: npx tsx src/lib/voranyx-app.test.ts
//   - mobile/voranyx carries ONE identity (src/lib/voranyx-app.ts), debug-only (no release signing in git), portrait
//   - the M305 desktop-only card never catches the app (an Android WebView UA on /voranyx passes the gate)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { VORANYX_APP_ID, VORANYX_APP_NAME, VORANYX_LIVE_URL, VORANYX_START_URL, ANDROID_WEBVIEW_UA } from './voranyx-app'
import { desktopOnlyGate } from './desktop-only'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log('ok', name) }
const root = join(__dirname, '..', '..')
const rd = (p: string) => readFileSync(join(root, 'mobile/voranyx', p), 'utf8')
const cap = JSON.parse(rd('capacitor.config.json'))
const gradle = rd('android/app/build.gradle')

t('capacitor config = the one identity, opens the life game over https', () => {
  assert.equal(cap.appId, VORANYX_APP_ID)
  assert.equal(cap.appName, VORANYX_APP_NAME)
  assert.equal(cap.server.url, VORANYX_LIVE_URL)
  assert.equal(cap.server.cleartext, false)
  assert.ok(VORANYX_LIVE_URL.endsWith(VORANYX_START_URL) && VORANYX_START_URL.includes('lives=1'))
  assert.match(gradle, /applicationId "games\.ather\.voranyx"/)
  assert.match(gradle, /namespace = "games\.ather\.voranyx"/)
  assert.match(rd('android/app/src/main/res/values/strings.xml'), /<string name="app_name">Voranyx<\/string>/)
  assert.match(rd('android/app/src/main/java/games/ather/voranyx/MainActivity.java'), /^package games\.ather\.voranyx;/)
})
t('no Magi identity or Magi upload key leaks into the Voranyx shell', () => {
  assert.doesNotMatch(gradle, /MAGI_UPLOAD|signingConfigs/)
  assert.doesNotMatch(JSON.stringify(cap) + rd('android/app/src/main/res/values/strings.xml'), /magi/i)
})
t('portrait only (plan §5)', () => {
  assert.match(rd('android/app/src/main/AndroidManifest.xml'), /android:screenOrientation="portrait"/)
})
t('targets a current Android API', () => {
  const target = Number(/targetSdkVersion\s*=\s*(\d+)/.exec(rd('android/variables.gradle'))?.[1])
  assert.ok(target >= 36, `targetSdkVersion ${target}`)
})
t('the M305 desktop-only card never catches the app', () => {
  for (const path of ['/voranyx', '/voranyx/'])
    assert.equal(desktopOnlyGate({ path, ua: ANDROID_WEBVIEW_UA, bypassParam: null, bypassCookie: false, fineCookie: false }), 'pass', path)
  assert.equal(desktopOnlyGate({ path: '/shimmer', ua: ANDROID_WEBVIEW_UA, bypassParam: null, bypassCookie: false, fineCookie: false }), 'card')
})
console.log(`\nvoranyx-app: ${n} ok`)
