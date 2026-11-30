// BETA M313 s1 debug: the worker registration in a kept profile (no game page). npx tsx scripts/m313-sw-state.mts --profile <dir> [--update]
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const br = await puppeteer.launch({ userDataDir: flag('--profile', '/tmp/m313-prof'), executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const p = (await br.pages())[0] ?? await br.newPage()
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto('https://ather.games/privacy', { waitUntil: 'load' })
const st = () => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('/'); const s = (w: ServiceWorker | null | undefined) => w ? `${w.state}` : '-'
  return { active: s(r?.active), waiting: s(r?.waiting), installing: s(r?.installing), keys: await caches.keys(), head: r?.active ? await (await fetch('/sw.js', { cache: 'no-store' })).text().then(t => t.split('\n')[0]) : null } })
console.log('STATE', JSON.stringify(await st()))
if (process.argv.includes('--update')) {
  console.log('UPDATE', await p.evaluate(async () => { try { const r = await navigator.serviceWorker.getRegistration('/'); await r!.update(); return 'ok' } catch (e) { return 'ERR ' + String(e) } }))
  await new Promise(r => setTimeout(r, 5000)); console.log('STATE', JSON.stringify(await st()))
}
await br.close()
