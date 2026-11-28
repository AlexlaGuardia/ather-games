// Shared pageerror capture for prod checks: keeps the check's short error list EXACTLY as before (String(e) cut to 200 chars,
// so no assert changes), and also prints + keeps the FULL e.stack, the time since capture began and the last action the check
// noted (note('E at the spirit')). Born for the intermittent React #177 hunt: a 200-char message has no stack to chase.
//   const pe = capturePageErrors(page, errs); ... pe.note('walk to the gate'); ... pe.dump(`${out}/page-errors.json`)
import { writeFileSync } from 'fs'
import type { Page } from 'puppeteer-core'

export type PageErrorRecord = { t: number; action: string; url: string; message: string; stack: string }

export function capturePageErrors(page: Page, errs: string[], label = '') {
  const t0 = Date.now()
  let action = 'load'
  const records: PageErrorRecord[] = []
  page.on('pageerror', (e: unknown) => {
    errs.push(String(e).slice(0, 200))
    const err = e as { message?: string; stack?: string }
    const rec: PageErrorRecord = {
      t: Math.round((Date.now() - t0) / 100) / 10, action, url: (() => { try { return page.url() } catch { return '' } })(),
      message: String(err?.message ?? e), stack: String(err?.stack ?? ''),
    }
    records.push(rec)
    console.log(`  [pageerror${label ? ' ' + label : ''} +${rec.t}s after "${action}"] ${rec.url}\n${rec.stack || rec.message}`)
  })
  return {
    records,
    note(a: string) { action = a },
    dump(path: string) { if (records.length) { try { writeFileSync(path, JSON.stringify(records, null, 1)) } catch { /* best effort */ } } },
  }
}
