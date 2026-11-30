// BETA M313 s2: the Ather desktop wrapper. ONE codebase: this window loads the live site (https://ather.games), talks to the
// same server and WebSockets, and keeps saves on the server exactly as the web does. All it adds is a browser tuned for the game:
// the discrete GPU where there is one, no background throttling, WebGPU on. Not signed, not published (Alex's calls).
const { app, BrowserWindow, shell, Menu } = require('electron')

const SITE = process.env.ATHER_URL || 'https://ather.games'
const START = SITE.replace(/\/$/, '') + '/shimmer'
const ORIGIN = new URL(SITE).origin
// Google sign-in runs in this window (it redirects back to ather.games); everything else opens in the system browser.
const IN_WINDOW = [ORIGIN, 'https://accounts.google.com', 'https://accounts.youtube.com']
const inWindow = (u) => { try { const o = new URL(u).origin; return IN_WINDOW.includes(o) || /^https:\/\/accounts\.google\.[a-z.]+$/.test(o) } catch { return false } }

app.commandLine.appendSwitch('force_high_performance_gpu')          // discrete GPU on hybrid laptops (Windows)
app.commandLine.appendSwitch('enable-unsafe-webgpu')
app.commandLine.appendSwitch('enable-features', 'Vulkan,WebGPU')
app.commandLine.appendSwitch('ignore-gpu-blocklist')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-background-timer-throttling')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
// Google refuses sign-in from "embedded" browsers by user agent; present as the Chrome this is.
app.userAgentFallback = app.userAgentFallback.replace(/ Electron\/\S+/, '').replace(/ ather-desktop\/\S+/i, '').replace(/ Ather\/\S+/, '')

function open() {
  const win = new BrowserWindow({
    width: 1280, height: 800, useContentSize: true, minWidth: 1024, minHeight: 640,
    backgroundColor: '#05060e', title: 'Ather', autoHideMenuBar: true, show: false,
    webPreferences: { backgroundThrottling: false, contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: !app.isPackaged, spellcheck: false },
  })
  win.once('ready-to-show', () => win.show())
  win.webContents.setWindowOpenHandler(({ url }) => { if (!inWindow(url)) void shell.openExternal(url); return { action: inWindow(url) ? 'allow' : 'deny' } })
  win.webContents.on('will-navigate', (e, url) => { if (!inWindow(url)) { e.preventDefault(); void shell.openExternal(url) } })
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault() }
    if (app.isPackaged && i.type === 'keyDown' && (i.key === 'F12' || (i.control && i.shift && /^[ijc]$/i.test(i.key)))) e.preventDefault()
  })
  void win.loadURL(START)
}

Menu.setApplicationMenu(null)
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus() } })
  app.whenReady().then(open)
  app.on('window-all-closed', () => app.quit())
}
