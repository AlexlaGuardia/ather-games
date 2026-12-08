'use client'

// The daily number / key, HYDRATION-SAFE. Every cabinet page is prerendered at build time, so a
// `daily #${dailyNumber()}` in render bakes the BUILD day into the HTML; after the next UTC midnight
// the browser computes the next day and React throws #418 (text mismatch). Render the date only on the
// client: useSyncExternalStore gives the server snapshot (null) during SSR AND during hydration, then
// re-renders with the real day at once. <DailyNo/> holds a 3ch slot so the label does not jump.
// Rule (daily-ssr.test.tsx): no cabinet calls dailyNumber()/dailyKey() in render; use these.

import { useSyncExternalStore } from 'react'
import { dailyKey, dailyNumber } from './daily'

const noSubscribe = () => () => {}
const serverNull = () => null

export function useDailyNumber(): number | null {
  return useSyncExternalStore(noSubscribe, dailyNumber, serverNull)
}

export function useDailyKey(): string | null {
  return useSyncExternalStore(noSubscribe, dailyKey, serverNull)
}

export function DailyNo() {
  const n = useDailyNumber()
  return (
    <span data-daily-no style={{ display: 'inline-block', minWidth: '3ch' }}>
      {n ?? ''}
    </span>
  )
}
