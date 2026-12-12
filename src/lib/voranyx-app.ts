// BETA M544 s6b: Voranyx as a phone app. ONE place for the identity the Capacitor shell (mobile/voranyx/capacitor.config.json,
// checked by voranyx-app.test.ts) uses. The app opens the live life game (?lives=1), so a web deploy updates the app.
export const VORANYX_APP_ID = 'games.ather.voranyx'
export const VORANYX_APP_NAME = 'Voranyx'
export const VORANYX_START_URL = '/voranyx?lives=1'
export const VORANYX_LIVE_URL = 'https://ather.games/voranyx?lives=1'
// Android System WebView ("; wv)") on a phone: what the shell's page sees (used by the unit test + the prod UA leg)
export const ANDROID_WEBVIEW_UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36'
