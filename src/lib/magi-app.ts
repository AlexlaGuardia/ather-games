// BETA M393 s1: Magi as an installable app. ONE place for the app identity the PWA manifest (/magi/manifest.webmanifest)
// and the store wrapper (mobile/magi/capacitor.config.json, checked by magi-app.test.ts) both use.
// The name "Magi" is a PLACEHOLDER until Alex/Magii settle the store name (see docs/plans/m393-play-store-checklist.md).

export const MAGI_APP_ID = 'games.ather.magi'          // Android applicationId proposal (reverse of ather.games)
export const MAGI_APP_NAME = 'Magi'
export const MAGI_START_URL = '/magi'
export const MAGI_LIVE_URL = 'https://ather.games/magi'
export const MAGI_THEME = '#0a0704'                     // the tavern's dark (layout.tsx overlay)

export function magiManifest() {
  return {
    id: MAGI_START_URL,
    name: MAGI_APP_NAME,
    short_name: MAGI_APP_NAME,
    description: 'Play Magi, a tavern card game of sets and stakes. Four elements, seven runes, twenty truths, one winner.',
    start_url: MAGI_START_URL,
    scope: MAGI_START_URL,
    display: 'standalone',
    orientation: 'portrait',
    background_color: MAGI_THEME,
    theme_color: MAGI_THEME,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  }
}
