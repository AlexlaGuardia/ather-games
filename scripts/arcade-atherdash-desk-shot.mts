// atherdash audit: the REAL desktop cabinet (hover:hover + pointer:fine emulated, the media query ArcadeCabinet keys on).
import puppeteer from 'puppeteer-core'
const out = process.argv[2] ?? '/tmp/atherdash-audit'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
await (await p.createCDPSession()).send('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: 'hover' }, { name: 'pointer', value: 'fine' }] })
await p.goto('https://ather.games/atherdash', { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
// headless Chromium will not emulate hover/pointer: apply the media block's own body directly (same values as ArcadeCabinet)
await p.addStyleTag({ content: ':root{--ac-reserve:116px;--ac-wscale:2.2;--ac-vwcap:94vw}.ac-deck.ac-has-keys{display:none}.ac-keys{display:flex !important}' }); await sleep(500)
console.log('fine?', await p.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches))
const c = await p.evaluate(() => { const r = document.querySelector('canvas')!.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] })
console.log('canvas', JSON.stringify(c), 'share of screen', Math.round(c[2] * c[3] / (1280 * 800) * 100) + '%')
await p.screenshot({ path: `${out}/b2-ready-desktop-mouse.jpg`, type: 'jpeg', quality: 82 })
await p.keyboard.press('Enter'); await sleep(4000)
await p.screenshot({ path: `${out}/d2-playing-desktop-mouse.jpg`, type: 'jpeg', quality: 82 })
await br.close()
