// M476 CRISP: Atherdash + Seedfall canvases use fit.ts canvasDpr (M473 follow-up).
// 1280x800 desktop (side panel) at DPR 1 + 2, and 1920x1080 / 2560x1440 where the screen scales up past 400 px: backing-store px >= displayed px x DPR, both axes.
// 390x844 phone (DPR 3): backing store exactly the old VW*min(2,dpr) = 800x1200 (unchanged).
// Usage: npx tsx scripts/m476-crisp-check.mts [baseUrl]
import puppeteer from 'puppeteer-core'
const base = process.argv[2] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
// the cabinet's REAL desktop media block, applied unconditionally (headless answers hover:none): copied from m462-cabinet-check
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const VW = 400, VH = 600
for (const id of ['atherdash', 'seedfall']) {
  for (const vp of [{ width: 1280, height: 800, deviceScaleFactor: 1 }, { width: 1280, height: 800, deviceScaleFactor: 2 }, { width: 1920, height: 1080, deviceScaleFactor: 1 }, { width: 2560, height: 1440, deviceScaleFactor: 1 }, { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]) {
    const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport(vp)
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    if (vp.width >= 1000) await p.evaluateOnNewDocument(DESKTOP_CSS)
    await p.goto(`${base}/${id}`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500)
    const desk = await p.evaluate(() => !!document.querySelector('style[data-m473-desktop]'))
    const m = await p.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement | null; return c ? { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight, dpr: window.devicePixelRatio } : null })
    let ok: boolean; let why: string
    if (!m) { ok = vp.width < 400; why = 'no canvas' + (ok ? ' (phone gate: nothing to blur)' : '') }
    else if (vp.width >= 1000) { ok = desk && m.w >= m.cw * m.dpr && m.h >= m.ch * m.dpr; why = `backing ${m.w}x${m.h} vs shown ${m.cw}x${m.ch} x${m.dpr} = ${m.cw * m.dpr}x${m.ch * m.dpr}${desk ? '' : ' (desktop block NOT applied)'}` }
    else { const e = Math.min(2, m.dpr); ok = m.w === VW * e && m.h === VH * e; why = `backing ${m.w}x${m.h} (old min(2,dpr) ${VW * e}x${VH * e}), shown ${m.cw}x${m.ch}` }
    if (!ok) fails++
    console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${vp.width}@${vp.deviceScaleFactor}x ${why}`)
    await ctx.close()
  }
}
await br.close()
console.log(fails ? `RESULT FAIL ${fails}` : 'RESULT ALL PASS')
process.exit(fails ? 1 : 0)
