// M305 DESKTOP ONLY: the gate that keeps phones out of the main game (and only the main game).
// Run: npx tsx src/lib/desktop-only.test.ts
import assert from 'node:assert/strict'
import { desktopOnlyGate, isMainGamePath, isTouchUa, hasFinePointer, readCookie, type GateInput } from './desktop-only'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'
const ANDROID_TAB = 'Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1'
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
const CROS = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log('ok', name) }
const g = (o: Partial<GateInput>) => desktopOnlyGate({ path: '/shimmer/open/ather', ua: IPHONE, bypassParam: null, bypassCookie: false, fineCookie: false, ...o })

t('phones + tablets are touch UAs', () => { for (const u of [IPHONE, PIXEL, ANDROID_TAB, IPAD]) assert.equal(isTouchUa(u), true, u) })
t('desktops are not (a touchscreen desktop keeps playing)', () => { for (const u of [WIN, MAC, LINUX, CROS, '', null]) assert.equal(isTouchUa(u), false, String(u)) })
t('main game routes are gated', () => {
  for (const p of ['/shimmer', '/shimmer/open/ather', '/shimmer/open/continent', '/shimmer/open/ather/wilds', '/shimmer/play', '/shimmer/play3d', '/shimmer/voxel3d', '/shimmer/arena', '/shimmer/dev/walker'])
    assert.equal(isMainGamePath(p), true, p)
})
t('the arcade + every cabinet game stay open', () => {
  for (const p of ['/', '/arcade', '/arcade/all', '/manana', '/seedfall', '/dewdrop', '/driftling', '/gravitar', '/lucernyx', '/rekindle', '/atherdash', '/nolmir', '/anima', '/shimmerx', '/desktop-only'])
    assert.equal(isMainGamePath(p), false, p)
})
t('game data endpoints + owner tooling are not pages', () => {
  for (const p of ['/shimmer/world-data', '/shimmer/region-data', '/shimmer/client-log', '/shimmer/save-map', '/shimmer/doctor', '/shimmer/deploy'])
    assert.equal(isMainGamePath(p), false, p)
})
t('phone on the game -> card', () => { assert.equal(g({}), 'card'); assert.equal(g({ ua: PIXEL }), 'card') })
t('phone on the arcade -> pass', () => { assert.equal(g({ path: '/arcade' }), 'pass'); assert.equal(g({ path: '/manana' }), 'pass') })
t('desktop on the game -> pass', () => { assert.equal(g({ ua: WIN }), 'pass'); assert.equal(g({ ua: MAC }), 'pass') })
t('?phone=1 bypasses, anything else does not', () => { assert.equal(g({ bypassParam: '1' }), 'bypass'); assert.equal(g({ bypassParam: '0' }), 'card'); assert.equal(g({ bypassParam: '' }), 'card') })
t('bypass + fine-pointer cookies pass', () => { assert.equal(g({ bypassCookie: true }), 'pass'); assert.equal(g({ fineCookie: true }), 'pass') })
t('fine pointer = pointer:fine OR any-pointer:fine', () => {
  const mm = (fine: string[]) => (q: string) => ({ matches: fine.includes(q) })
  assert.equal(hasFinePointer(mm([])), false)
  assert.equal(hasFinePointer(mm(['(pointer: fine)'])), true)
  assert.equal(hasFinePointer(mm(['(any-pointer: fine)'])), true)
  assert.equal(hasFinePointer(mm(['(pointer: coarse)'])), false)
})
t('readCookie matches the name, not a prefix of another', () => {
  assert.equal(readCookie('a=1; ather_phone_ok=1', 'ather_phone_ok'), true)
  assert.equal(readCookie('ather_phone_ok_x=1', 'ather_phone_ok'), false)
  assert.equal(readCookie('', 'ather_fine_ptr'), false)
})
console.log(`${n} pass`)
