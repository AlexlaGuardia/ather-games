// npx tsx scripts/lib/game-time.test.mts : the M487 game-time waits (game-time.mts) on a fake page clock, fast (60 fps) and slow (1 fps)
import { frameGameS, waitGameSeconds, waitFor, walkUntilNoProgress, PAGE_GAME_CLOCK, type Clock } from './game-time.mts'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol

/** A fake page: real time moves only by sleep; the page draws `fps` frames a second, each adding frameGameS(its dt) of game time.
 *  restartAtMs: the page navigates then (its clock starts again from 0). fps 0 = a hung / hidden page (no frames). */
function fake(fps: number, o: { restartAtMs?: number; noProbeUntilMs?: number; noProbeFromMs?: number; ahead?: number } = {}) {
  let real = 0
  const gameAt = (ms: number) => { const f = fps > 0 ? Math.floor(ms * fps / 1000) : 0; return { t: f * frameGameS(1000 / fps) * (o.ahead ?? 1), frames: f } }
  const c: Clock & { gameT: () => number; real: () => number } = {
    game: async () => {
      if (o.noProbeUntilMs !== undefined && real < o.noProbeUntilMs) return null
      if (o.noProbeFromMs !== undefined && o.restartAtMs !== undefined && real >= o.noProbeFromMs && real < o.restartAtMs + 10000) return null
      if (o.restartAtMs !== undefined && real >= o.restartAtMs) return gameAt(real - o.restartAtMs)
      return gameAt(real)
    },
    realMs: () => real,
    sleep: async (ms: number) => { real += ms },
    gameT: () => gameAt(real).t, real: () => real / 1000,
  }
  return c
}

// the frame: capped like the game's walker
ok(frameGameS(16.7) > 0.0166 && frameGameS(16.7) < 0.0168, 'a 60 fps frame adds its own dt')
ok(frameGameS(1000) === 0.1 && frameGameS(333) === 0.1, 'a 1 fps / 3 fps frame adds the 0.1 s cap, not its dt')
ok(frameGameS(-5) === 0 && frameGameS(NaN) === 0 && frameGameS(0) === 0, 'a bad / zero dt adds nothing')

// the page probe itself: runs in a bare page scope (no esbuild __name helper: the 12-06 first cut threw there), counts capped frames
{ const q: ((t: number) => void)[] = []
  const win: any = {}
  const run = new Function('window', 'requestAnimationFrame', PAGE_GAME_CLOCK)
  let threw = ''
  try { run(win, (f: (t: number) => void) => q.push(f)) } catch (e) { threw = String(e) }
  ok(!threw && typeof win.__gameClock === 'function', `the page probe installs in a bare scope (${threw || 'ok'})`)
  let now = 1000; const frame = (ms: number) => { now += ms; const f = q.shift(); f?.(now) }
  frame(0); for (let i = 0; i < 60; i++) frame(1000 / 60); for (let i = 0; i < 10; i++) frame(1000)
  const g = win.__gameClock?.() ?? { t: -1, frames: -1 }
  ok(Math.abs(g.t - 2) < 1e-6 && g.frames === 71, `page probe: 60 frames at 60 fps + 10 at 1 fps = 2.0 game s (${g.t.toFixed(3)}, ${g.frames} frames)`)
  run(win, (f: (t: number) => void) => q.push(f))
  ok(q.length === 1, 'a second install keeps the one running clock (no second loop)') }

// waitGameSeconds
{ const c = fake(60); const r = await waitGameSeconds(c, 4)
  ok(r.ok && near(r.realS, 4, 0.3), `60 fps: 4 game s is ~4 real s (${r.realS.toFixed(2)} real, ${r.gameS.toFixed(2)} game)`) }
{ const c = fake(1); const r = await waitGameSeconds(c, 4)
  ok(r.ok && r.gameS >= 4 && r.realS >= 39, `1 fps: 4 game s waits ~40 real s (${r.realS.toFixed(1)} real, ${r.gameS.toFixed(2)} game)`) }
{ const c = fake(200); const r = await waitGameSeconds(c, 4)
  ok(r.realS >= 4, `200 fps: never SHORTER than the old sleep (${r.realS.toFixed(2)} real s)`) }
{ const c = fake(0); const r = await waitGameSeconds(c, 4, { capRealS: 30 })
  ok(!r.ok && near(r.realS, 30, 0.3), `0 fps (hung page): ends at the real cap, says not ok (${r.realS.toFixed(1)} s)`) }
{ const c = fake(1, { restartAtMs: 20000 }); const r = await waitGameSeconds(c, 4)
  ok(r.ok && r.gameS >= 4 && r.realS >= 39 && r.realS < 50, `1 fps across a navigation at 20 s: still ~40 real s (${r.realS.toFixed(1)})`) }

{ const c = fake(1, { restartAtMs: 18000 }); const r = await waitGameSeconds(c, 3.6, { pollMs: 5000 })
  ok(r.ok && near(r.realS, 40, 0.1), `1 fps, a navigation at 18 s read 2 s later: the new page's first 0.2 s counts (${r.realS.toFixed(1)} real s, want 40 not 45)`) }
{ const c = fake(60, { ahead: 3 }); const r = await waitGameSeconds(c, 4)
  ok(r.ok && r.realS >= 4, `a page clock running AHEAD of real time still never waits less than the old sleep (${r.realS.toFixed(2)} real s)`) }
{ const c = fake(60, { ahead: 3 }); const r = await waitFor(c, () => false, { gameS: 6 })
  ok(!r.ok && r.realS >= 6, `waitFor: nor gives up sooner than the old poll (${r.realS.toFixed(2)} real s)`) }

// waitFor: a thing that turns true after 6 s of GAME time (a cooldown, a spawn timer)
{ const c = fake(1); const r = await waitFor(c, () => c.gameT() >= 6, { gameS: 8 })
  ok(r.ok, `1 fps: a 6-game-s timer is seen inside an 8 s wait (${r.realS.toFixed(1)} real s)`) }
{ const c = fake(60); const r = await waitFor(c, () => c.gameT() >= 6, { gameS: 8 })
  ok(r.ok && near(r.realS, 6, 0.6), `60 fps: seen at ~6 real s (${r.realS.toFixed(2)})`) }
{ const c = fake(60); const r = await waitFor(c, () => c.gameT() >= 9, { gameS: 8 })
  ok(!r.ok && r.gameS >= 8 && r.realS >= 8 && r.realS < 9, `60 fps: a 9 s timer is NOT seen inside 8 s (the assert still bites) (${r.realS.toFixed(2)})`) }
{ const c = fake(1); const r = await waitFor(c, () => c.gameT() >= 9, { gameS: 8 })
  ok(!r.ok && r.gameS < 9, `1 fps: nor at 1 fps (${r.gameS.toFixed(2)} game s)`) }
{ const c = fake(60); let n = 0; const r = await waitFor(c, () => { if (++n < 3) throw new Error('mid-nav'); return true }, { gameS: 5 })
  ok(r.ok, 'a throwing predicate (mid-navigation) is a false, not a crash') }

// walkUntilNoProgress: a walker at 4 m/s of game time, 20 m to go
const walker = (c: ReturnType<typeof fake>, D: number, speed: number, wallAt = -1) => {
  const dist = async () => Math.max(wallAt >= 0 ? D - wallAt : 0, D - speed * c.gameT())
  return { dist, done: async () => (await dist()) < 2.2 }
}
{ const c = fake(60); const r = await walkUntilNoProgress(c, walker(c, 20, 4))
  ok(r.ok && r.why === 'done' && near(r.realS, 4.5, 0.6), `60 fps: walks 20 m in ~4.5 s (${r.realS.toFixed(2)})`) }
{ const c = fake(1); const r = await walkUntilNoProgress(c, walker(c, 20, 4), { } as any)
  ok(r.ok && r.why === 'done' && r.realS > 40, `1 fps: the same walk arrives (~45 real s, ${r.realS.toFixed(1)}): the M448 s6 false red`) }
{ const c = fake(1); const r = await walkUntilNoProgress(c, { ...walker(c, 20, 4), stallGameS: 3 })
  ok(r.ok, '1 fps, stall 3 game s: frames 1 s apart never read as a stall (each frame is 0.4 m)') }
{ const c = fake(60); const r = await walkUntilNoProgress(c, { ...walker(c, 20, 4, 15), stallGameS: 15 })
  ok(!r.ok && r.why === 'stall' && near(r.best, 5, 0.1) && r.gameS >= 15 + 15 / 4 - 0.6, `60 fps: a walker blocked 5 m short STALLS (best ${r.best.toFixed(2)} m, ${r.gameS.toFixed(1)} game s)`) }
{ const c = fake(1); const r = await walkUntilNoProgress(c, { ...walker(c, 20, 4, 15), stallGameS: 15 })
  ok(!r.ok && r.why === 'stall' && near(r.best, 5, 0.5), `1 fps: blocked 5 m short also stalls, after ${r.realS.toFixed(0)} real s (${r.gameS.toFixed(1)} game s)`) }
{ const c = fake(0); const r = await walkUntilNoProgress(c, { ...walker(c, 20, 4), capRealS: 120, stallGameS: 15 })
  ok(!r.ok && r.why === 'cap' && near(r.realS, 120, 0.6), `0 fps: a hung page ends at the real cap (${r.realS.toFixed(1)} s)`) }
{ const c = fake(1, { noProbeUntilMs: 1e9 }); const r = await waitGameSeconds(c, 4)
  ok(r.ok && near(r.realS, 4, 0.3), `no probe at all: degrades to the old wall-clock wait, not the real cap (${r.realS.toFixed(1)} s)`) }
{ const c = fake(60, { noProbeUntilMs: 3000 }); const r = await walkUntilNoProgress(c, walker(c, 20, 4))
  ok(r.ok, 'no probe for the first 3 s (mid-navigation): the walk still arrives') }

console.log(fails ? `\n${fails} FAIL` : '\nall pass'); process.exit(fails ? 1 : 0)
