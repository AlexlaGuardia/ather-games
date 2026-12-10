'use client'

// THE OPEN WORLD'S OPTIONS (Alex 11-15: "the settings menu is probably still in voxel" → "the full settings move").
// The frame and its tab row are the voxel world's own (hud/options-panel.tsx: Game · Video · Sound · Controls, Dev for
// the owner); this composes the OPEN WORLD's levers into it, read live by every page from shared/settings.ts.
// Opens with O, with Esc once the mouse is already free, from the pack's gear, and from a phone tap.
//
// Keys are listed, not rebindable yet: the open world's keys are written per page, and rebinding means one keymap for
// all of them first (the voxel BindingsPanel is the model for that step).

import { KeepersSection } from './keepers-section'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { escAtKey, escOpensAfterWait } from './shared/esc-options'   // BETA M446 s6
import { OptionsPanel, OptionRow, OptionSlider, OptionHead } from '../hud/options-panel'
import { hearthDisplay } from '../ui/hearth'
import { getBusVolume, setBusVolume } from './shared/sfx'
import { useSettings, setSettings, resetSettings, FOV_RANGE, RENDER_RANGE, SENS_RANGE, MOUSE_SENS_RANGE, AXIS_SENS_RANGE, ADS_SENS_RANGE, PAD_DEAD_IN_RANGE, PAD_DEAD_OUT_RANGE, PAD_RAMP_YAW_RANGE, PAD_RAMP_DELAY_RANGE, PAD_RAMP_TIME_RANGE, AIM_ASSIST_RANGE, PAD_CURVES, type PadCurve } from './shared/settings'
import { QUALITY_PICKS, useQualityTier, type QualityPick } from './shared/quality'
import { qualitySubLine } from './ather/lines-30a'   // SIGNED batch 11-30a, 5
import { keeperKey } from '@/lib/keeper-local'
import { fieldKeys } from './shared/field-keys'   // BETA M459: Esc leaves a typed field and closes Options
import { saveOwner } from '@/lib/save-slot'
import { BIRTH_KEY } from '../play3d/rune-inventory'
import { refreshBirth } from './birth-gate'
import { getInv, setInv } from './shared/bag'
import { oneOfEachSeed, lendAllGuns, takeBackGuns } from './shared/owner-grants'
import { getLoadout, setLoadout, useLoadout } from './shared/loadout'
import { ChordTab } from './shared/play-together'
import { ACTIONS, RESERVED, useKeymap, keyFor, keyName, setBinding, resetKeymap, setCapturing, installKeymap } from './shared/keymap'
import { PAD_ROW_IDS, PAD_FIXED, OPEN_CODE, padBind, padReset } from './shared/pad'
import { padCapture, savePadMap, usePadSeenKind } from './shared/pad-bridge'
import { load as loadBindings } from '@/lib/input/bindings'
import { hintFor, padName } from '@/lib/input/hints'
import type { ActionId } from '@/lib/input/actions'
import { RESET_WILDS_TEXT } from './reset-wilds-text'   // lark 12-04d A4
import { SpineTimeline } from './shared/spine-timeline'   // BETA M424

function Toggle({ label, on, onFlip, sub, id }: { label: string; on: boolean; onFlip: () => void; sub?: string; id: string }) {
  return (
    <button type="button" data-setting={id} onClick={onFlip}
      className="flex w-full min-h-[40px] items-center justify-between gap-3 rounded-[10px] px-3 py-1.5 text-left text-[13px] font-bold hk-ink transition-all hover:-translate-y-px"
      style={{ background: 'rgba(255,250,238,.6)', boxShadow: '0 1px 3px rgba(58,39,22,.18)' }}>
      <span>{label}{sub && <span className="block text-[11.5px] font-medium hk-faint">{sub}</span>}</span>
      <span className="relative w-10 h-[22px] rounded-full shrink-0 transition-colors" style={{ background: on ? '#c8642a' : 'rgba(58,39,22,.25)' }}>
        <span className="absolute top-[2px] w-[18px] h-[18px] rounded-full transition-all" style={{ left: on ? 20 : 2, background: '#fbf4e4', boxShadow: '0 1px 2px rgba(0,0,0,.3)' }} />
      </span>
    </button>
  )
}

/** BETA M459 s1: a 2-decimal look setting: a slider in 0.01 steps beside a typed box (settings.ts holds it to 2 decimals).
 *  Mouse rows: lark 12-06a §1 MAIN, SIGNED 12-10 (athernyx 5e08f0d), asserted by shared/lines-12-06a.test.ts. */
function SensRow({ id, label, value, range, onChange }: { id: string; label: string; value: number; range: readonly [number, number]; onChange: (v: number) => void }) {
  return (
    <label data-setting={id} className="flex items-center gap-2 text-[13px] font-semibold hk-ink">
      <span className="w-24 shrink-0">{label}</span>
      <input type="range" min={range[0]} max={range[1]} step={0.01} value={value} onChange={e => onChange(Number(e.target.value))} className="flex-1 accent-[#c8642a]" />
      <SensBox value={value} range={range} onChange={onChange} />
    </label>
  )
}
/** The typed box: a draft while typing (so '0.' is not clamped mid-word), set on Enter or leaving the box. */
function SensBox({ value, range, onChange }: { value: number; range: readonly [number, number]; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => { if (draft !== null) { const v = Number(draft); if (draft.trim() !== '' && Number.isFinite(v)) onChange(v); setDraft(null) } }
  return (
      // a TEXT box on purpose: a controlled type=number reads '1.' as '' mid-typing and React wipes the field (1.37 became 37)
      <input type="text" inputMode="decimal" data-sens-box aria-label={`${range[0]} to ${range[1]}`} value={draft ?? value.toFixed(2)}
        onChange={e => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={e => fieldKeys(e, commit)}
        className="w-16 shrink-0 rounded px-1 py-0.5 text-right tabular-nums text-[12px] hk-ink" style={{ background: 'rgba(0,0,0,0.08)', border: '1px solid rgba(58,39,22,.25)' }} />
  )
}

/** BETA M459 s2: the stick's response curve. Words for @lark (placeholders): 'stick curve', 'Classic', 'Linear', 'Steady'. */
const CURVE_LABEL: Record<PadCurve, string> = { classic: 'Classic', linear: 'Linear', steady: 'Steady' }
function PadCurvePicker() {
  const s = useSettings()
  return (
    <div data-setting="padCurve" className="flex items-center gap-2 text-[13px] font-semibold hk-ink">
      <span className="w-24 shrink-0">stick curve</span>
      <span className="flex flex-1 gap-1">
        {PAD_CURVES.map(c => (
          <button key={c} type="button" data-curve={c} aria-pressed={s.padCurve === c} onClick={() => setSettings({ padCurve: c })}
            className="flex-1 rounded-[8px] px-2 py-1 text-[12.5px] font-bold transition-colors"
            style={s.padCurve === c ? { background: '#c8642a', color: '#fbf4e4' } : { background: 'rgba(58,39,22,.12)' }}>{CURVE_LABEL[c]}</button>
        ))}
      </span>
    </div>
  )
}

/** BETA M310: the quality pick, Auto · Low · High (shared/quality.ts). Words for @lark: 'Quality', 'Auto', 'Low', 'High', the sub line. */
const QUALITY_LABEL: Record<QualityPick, string> = { auto: 'Auto', low: 'Low', high: 'High' }
function QualityPicker() {
  const s = useSettings(), tier = useQualityTier()
  return (
    <div data-setting="quality" data-quality-tier={tier} className="rounded-[10px] px-3 py-2" style={{ background: 'rgba(255,250,238,.6)', boxShadow: '0 1px 3px rgba(58,39,22,.18)' }}>
      <div className="flex items-center justify-between gap-3 text-[13px] font-bold hk-ink">
        <span>Quality<span className="block text-[11.5px] font-medium hk-faint">{qualitySubLine(s.quality === 'auto' ? QUALITY_LABEL[tier] : null)}</span></span>
        <span className="flex shrink-0 gap-1">
          {QUALITY_PICKS.map(q => (
            <button key={q} type="button" data-quality={q} aria-pressed={s.quality === q} onClick={() => setSettings({ quality: q })}
              className="min-w-[52px] rounded-[8px] px-2 py-1 text-[12.5px] font-bold transition-colors"
              style={s.quality === q ? { background: '#c8642a', color: '#fbf4e4' } : { background: 'rgba(58,39,22,.12)' }}>{QUALITY_LABEL[q]}</button>
          ))}
        </span>
      </div>
    </div>
  )
}

/** ★ REBINDING: click an action, press a key. A key already driving another action swaps with it. Esc cancels. */
function Bindings() {
  const k = useKeymap()
  const [listen, setListen] = useState<string | null>(null)
  useEffect(() => {
    if (!listen) return
    setCapturing(true)
    const grab = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopImmediatePropagation()
      if (e.code === 'Escape') { setListen(null); return }
      if (RESERVED.has(e.code)) return
      setBinding(listen, e.code); setListen(null)
    }
    window.addEventListener('keydown', grab, true)
    return () => { window.removeEventListener('keydown', grab, true); setCapturing(false) }
  }, [listen])
  return (
    <div className="grid gap-1" data-bindings>
      {ACTIONS.map(a => {
        const on = listen === a.code, moved = keyFor(k, a.code) !== a.code
        return (
          <button key={a.code} type="button" data-bind={a.code} onClick={() => setListen(on ? null : a.code)}
            className="flex items-center justify-between gap-3 rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px] transition-all"
            style={{ background: on ? 'rgba(200,100,42,.16)' : 'rgba(255,250,238,.55)', boxShadow: on ? 'inset 0 0 0 1.5px #c8642a' : '0 1px 2px rgba(58,39,22,.14)' }}>
            <span className="hk-soft">{a.label}</span>
            <span className="min-w-[64px] text-center rounded-[6px] px-2 py-0.5 font-bold tabular-nums"
              style={{ background: on ? '#c8642a' : 'rgba(58,39,22,.10)', color: on ? '#fbf4e4' : moved ? '#8d4119' : '#3a2716' }}>
              {on ? 'press a key' : keyName(keyFor(k, a.code))}
            </span>
          </button>
        )
      })}
      <p className="text-[11.5px] italic leading-snug hk-faint" style={hearthDisplay}>A key already in use swaps over. Esc cancels. Esc, Tab, the arrows and the mouse stay where they are.</p>
      <OptionRow onClick={resetKeymap} label="Reset keys" tail="defaults" />
    </div>
  )
}

/** M189 the controller's buttons, in the words the keys use (keymap ACTIONS); the three with no key say it plainly.
 *  Placeholder words (for @lark): 'fire', 'aim', 'close', the notes under the list. */
const PAD_EXTRA: Partial<Record<ActionId, string>> = { 'world.mine': 'fire', 'world.place': 'aim · sights', 'ui.close': 'close · back' }
const padLabel = (id: ActionId) => PAD_EXTRA[id] ?? ACTIONS.find(a => a.code === OPEN_CODE[id])?.label ?? id

/** ★ M189 REBINDING THE CONTROLLER: pick an action, press a pad button. A button already in use swaps over. */
function PadBindings() {
  const kind = usePadSeenKind() ?? 'generic'
  const [map, setMap] = useState(() => loadBindings())
  const [listen, setListen] = useState<ActionId | null>(null)
  const [said, setSaid] = useState('')
  useEffect(() => {
    if (!listen) return
    padCapture(b => {
      const r = padBind(loadBindings(), listen, b)
      if (!r) setSaid(`${padName(b, kind)} stays on the hotbar`)
      else { savePadMap(r.map); setMap(r.map); setSaid(r.swapped ? `swapped: ${padLabel(r.swapped)} is now on ${hintFor(r.map, r.swapped, 'pad', kind) ?? 'nothing'}` : '') }
      setListen(null)
    })
    const esc = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setListen(null) } }
    window.addEventListener('keydown', esc, true)
    return () => { padCapture(null); window.removeEventListener('keydown', esc, true) }
  }, [listen, kind])
  return (
    <div className="grid gap-1" data-padbinds>
      {PAD_ROW_IDS.map(id => {
        const on = listen === id
        return (
          <button key={id} type="button" data-padbind={id} onClick={() => { setSaid(''); setListen(on ? null : id) }}
            className="flex items-center justify-between gap-3 rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px] transition-all"
            style={{ background: on ? 'rgba(200,100,42,.16)' : 'rgba(255,250,238,.55)', boxShadow: on ? 'inset 0 0 0 1.5px #c8642a' : '0 1px 2px rgba(58,39,22,.14)' }}>
            <span className="hk-soft">{padLabel(id)}</span>
            <span data-padglyph className="min-w-[64px] text-center rounded-[6px] px-2 py-0.5 font-bold tabular-nums"
              style={{ background: on ? '#c8642a' : 'rgba(58,39,22,.10)', color: on ? '#fbf4e4' : '#3a2716' }}>
              {on ? 'press a button' : hintFor(map, id, 'pad', kind) ?? '—'}
            </span>
          </button>
        )
      })}
      {said && <p data-padsaid className="text-[12px] font-bold leading-snug hk-ember">{said}</p>}
      <p className="text-[11.5px] italic leading-snug hk-faint" style={hearthDisplay}>
        A button already in use swaps over. {PAD_FIXED.map(b => padName(b, kind)).join(' and ')} step the hotbar. In a menu, {padName('A', kind)} picks and {padName('B', kind)} closes whatever you bound.
      </p>
      <OptionRow onClick={() => { const m = padReset(loadBindings()); savePadMap(m); setMap(m); setSaid(''); setListen(null) }} label="Reset controller" tail="defaults" />
    </div>
  )
}

/** Owner test lever (Alex 11-15: "clear my save for now to test that"): forget ONLY the birth rune, so the first-entry
 *  ritual shows again. Two taps, and nothing else in the save is touched (bag, Marks, loadout, garden stay). */
function ForgetBirth({ onDone }: { onDone: () => void }) {
  const [armed, setArmed] = useState(false)
  return (
    <OptionRow onClick={() => {
      if (!armed) { setArmed(true); return }
      try { const birthKey = keeperKey(BIRTH_KEY); localStorage.removeItem(birthKey) } catch { /* private */ }
      refreshBirth(); setArmed(false); onDone()
    }} label={armed ? '⚠ Tap again: forget my birth rune' : '↺ Forget my birth rune'} tail={armed ? 'sure?' : 'see the ritual'} />
  )
}

/** Owner test lever (Alex 11-22): one of every Mana Seed into this keeper's bag, to look at the icons. Idempotent. */
function SeedGrant() {
  const [said, setSaid] = useState('')
  return (
    <OptionRow onClick={() => {
      const r = oneOfEachSeed(getInv()); if (r.added) setInv(r.inv)
      setSaid(r.added ? `+${r.added} in your bag${r.missed ? `, ${r.missed} no room` : ''}` : r.missed ? `bag full (${r.missed})` : 'you hold them all')
    }} label="✿ One of each Mana Seed" tail={said || 'into my bag'} />
  )
}

/** Owner test lever (M140, Alex 11-24): every gun into the owned set, and a second row that takes back only those. */
function GunGrant() {
  const l = useLoadout(), [said, setSaid] = useState('')
  return (<>
    <OptionRow onClick={() => { const r = lendAllGuns(getLoadout()); if (r.added) setLoadout(r.loadout); setSaid(r.added ? `+${r.added} owned` : 'you own them all') }} label="➶ All guns" tail={said || 'owned, not worn'} />
    {!!l.lent?.length && <OptionRow onClick={() => { const r = takeBackGuns(getLoadout()); setLoadout(r.loadout); setSaid(`${r.taken} taken back`) }} label="↺ Take back the added guns" tail={`${l.lent.length}`} />}
  </>)
}

/** Owner tool (BETA M180, Alex 11-25): reset the Wilds of the keeper NAMED here (an account username) to a newborn's: infection,
 *  spread and node timers go; fog, waymarks, bag, garden and the rest stay (lib/accounts/reset-wilds.ts). First tap = a dry
 *  run that says what would go, second tap = the reset. Resetting your own: this page reloads and adopts it (cloud-sync). */
function ResetWilds() {
  const [name, setName] = useState(''), [armed, setArmed] = useState<string | null>(null), [said, setSaid] = useState('')
  const call = async (dry: boolean) => {
    const r = await fetch('/api/owner/reset-wilds', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: name.trim(), dry }), cache: 'no-store' })
    const j = await r.json().catch(() => ({})) as { error?: string; removed?: string[]; username?: string; user_id?: string; cluster?: string | null }
    if (!r.ok) { setArmed(null); setSaid(j.error ?? `failed (${r.status})`); return }
    if (dry) { if (j.removed?.length || j.cluster) { setArmed(j.username ?? name.trim()); setSaid(RESET_WILDS_TEXT.dry(j.removed?.length ?? 0, !!j.cluster)) } else { setArmed(null); setSaid('nothing to reset') }; return }
    setArmed(null); setSaid(RESET_WILDS_TEXT.done(j.username ?? name.trim(), j.removed?.length ?? 0, !!j.cluster))
    if (j.user_id && j.user_id === saveOwner()) setTimeout(() => location.reload(), 600)   // own save: reload so this page takes the reset
  }
  return (<div data-owner-tool="reset-wilds">
    <input data-reset-wilds-name value={name} onChange={e => { setName(e.target.value); setArmed(null); setSaid('') }} placeholder="keeper name" onKeyDown={e => fieldKeys(e)} autoComplete="off" spellCheck={false}
      className="w-full rounded px-2 py-1 text-[13px] hk-ink" style={{ background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(243,230,207,0.25)' }} />
    <OptionRow onClick={() => { if (!name.trim()) { setSaid('name a keeper'); return } void call(armed === null) }}
      label={armed ? `⚠ Tap again: reset ${armed}'s Wilds` : '↺ Reset Wilds'} tail={said || 'infection · spread · node timers'} />
  </div>)
}

/** The keys this page answers, for the Controls tab. Each page passes its own. */
export type KeyRow = [keys: string, what: string]
/** What stays fixed (the rebindable keys are listed by Bindings). */
export const WALK_KEYS: KeyRow[] = [
  ['Mouse', 'look'], ['Esc', 'free the mouse · options · close'], ['Tab · ← →', 'switch tabs in the pack'], ['1–8 · wheel', 'hotbar'],
]

// inGarden: the page says whether the keeper stands in their own garden (the Ather plot); only there may they switch keepers.
export function OpenOptions({ onClose, keys = WALK_KEYS, extraGame, inGarden = false }: { onClose: () => void; keys?: KeyRow[]; extraGame?: React.ReactNode; inGarden?: boolean }) {
  const s = useSettings()
  const [isOwner, setOwner] = useState(false)
  useEffect(() => { fetch('/api/owner', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => setOwner(!!j?.owner)).catch(() => {}) }, [])
  return (
    <div data-panel="options" className="fixed inset-0 z-[40] pointer-events-none">
      <OptionsPanel onClose={onClose} isOwner={isOwner} centered
        leave={<KeepersSection canSwitch={inGarden} title="Keepers list" />}
        // BETA M263 (Alex 11-28): 'Exit game' under Resume, to the landing page. A plain <a href>, so it is a FULL document
        // navigation: the browser fires pagehide/beforeunload and every save-on-leave the game already has runs (cloud-sync's
        // beacon, the Ather fog/spot/work flushes, the continent map) and the MP socket closes cleanly (peers see a 'left').
        // A client-side router push would skip all of those. Words for @lark: 'Exit game' (Alex's), tail 'home'.
        exit={<OptionRow href="/" label="Exit game" tail="home" />}
        game={<>
          <Toggle id="tooltips" label="Tooltips" sub="explanations on hover, and a warning before a buy that is not written for you" on={s.tooltips} onFlip={() => setSettings({ tooltips: !s.tooltips })} />
          {extraGame}
        </>}
        chord={<ChordTab />}   /* BETA M188 s1: the chord + friends (shared/play-together.tsx; the page's <OpenSocial/> holds the socket). Replaced the 'Play together' row */
        video={<>
          <OptionHead>View</OptionHead>
          <OptionSlider label="field of view" min={FOV_RANGE[0]} max={FOV_RANGE[1]} step={1} value={s.fov} onChange={v => setSettings({ fov: v })} format={v => `${Math.round(v)}°`} />
          <Toggle id="speedFov" label="Speed widens the view" sub="the kick when you run, slide and chain" on={s.speedFov} onFlip={() => setSettings({ speedFov: !s.speedFov })} />
          <OptionHead>Render</OptionHead>
          <QualityPicker />
          <OptionSlider label="sharpness" min={RENDER_RANGE[0]} max={RENDER_RANGE[1]} step={0.05} value={s.renderScale} onChange={v => setSettings({ renderScale: v })} format={v => `${v.toFixed(2)}×`} />
          <p className="text-[12px] italic leading-snug hk-faint" style={hearthDisplay}>Lower runs faster on a slow graphics chip; higher is crisper on a big screen. Capped at your screen&apos;s own density.</p>
        </>}
        sound={<>
          <OptionSlider label="volume" value={s.volume} onChange={v => setSettings({ volume: v })} format={v => `${Math.round(v * 100)}%`} />
          <MusicSlider />
          <p className="text-[12px] italic leading-snug hk-faint" style={hearthDisplay}>The music changes with the place, the hour and a fight.</p>
        </>}
        controls={<>
          <OptionHead>Look</OptionHead>
          <SensRow id="mouseSens" label="mouse speed" range={MOUSE_SENS_RANGE} value={s.mouseSens} onChange={v => setSettings({ mouseSens: v })} />
          <SensRow id="mouseSensX" label="left and right" range={AXIS_SENS_RANGE} value={s.mouseSensX} onChange={v => setSettings({ mouseSensX: v })} />
          <SensRow id="mouseSensY" label="up and down" range={AXIS_SENS_RANGE} value={s.mouseSensY} onChange={v => setSettings({ mouseSensY: v })} />
          <SensRow id="adsMouseSens" label="while aiming" range={ADS_SENS_RANGE} value={s.adsMouseSens} onChange={v => setSettings({ adsMouseSens: v })} />
          <Toggle id="rawMouse" label="Raw mouse input" sub="the view turns as far as your hand moves, fast or slow (when the browser allows it)" on={s.rawMouse} onFlip={() => setSettings({ rawMouse: !s.rawMouse })} />
          <OptionSlider label="touch" min={SENS_RANGE[0]} max={SENS_RANGE[1]} step={0.05} value={s.touchSens} onChange={v => setSettings({ touchSens: v })} format={v => `${v.toFixed(2)}×`} />
          <Toggle id="invertY" label="Invert look up / down" on={s.invertY} onFlip={() => setSettings({ invertY: !s.invertY })} />
          <OptionRow onClick={resetSettings} label="Reset look settings" tail="defaults" />
          <OptionHead>Keys</OptionHead>
          <Bindings />
          <OptionHead>Controller</OptionHead>
          {/* BETA M459 s2 controller look (shared/pad-look.ts). Words for @lark (placeholders): 'stick', 'horizontal',
              'vertical', 'aim (ADS)', 'inner deadzone', 'outer deadzone', 'stick curve' + 'Classic' / 'Linear' / 'Steady',
              'turn ramp', 'ramp delay (s)', 'ramp time (s)' */}
          <SensRow id="padSens" label="stick" range={MOUSE_SENS_RANGE} value={s.padSens} onChange={v => setSettings({ padSens: v })} />
          <SensRow id="padSensX" label="horizontal" range={AXIS_SENS_RANGE} value={s.padSensX} onChange={v => setSettings({ padSensX: v })} />
          <SensRow id="padSensY" label="vertical" range={AXIS_SENS_RANGE} value={s.padSensY} onChange={v => setSettings({ padSensY: v })} />
          <SensRow id="adsPadSens" label="aim (ADS)" range={ADS_SENS_RANGE} value={s.adsPadSens} onChange={v => setSettings({ adsPadSens: v })} />
          <SensRow id="padDeadIn" label="inner deadzone" range={PAD_DEAD_IN_RANGE} value={s.padDeadIn} onChange={v => setSettings({ padDeadIn: v })} />
          <SensRow id="padDeadOut" label="outer deadzone" range={PAD_DEAD_OUT_RANGE} value={s.padDeadOut} onChange={v => setSettings({ padDeadOut: v })} />
          <PadCurvePicker />
          <SensRow id="padRampYaw" label="turn ramp" range={PAD_RAMP_YAW_RANGE} value={s.padRampYaw} onChange={v => setSettings({ padRampYaw: v })} />
          <SensRow id="padRampDelay" label="ramp delay (s)" range={PAD_RAMP_DELAY_RANGE} value={s.padRampDelay} onChange={v => setSettings({ padRampDelay: v })} />
          <SensRow id="padRampTime" label="ramp time (s)" range={PAD_RAMP_TIME_RANGE} value={s.padRampTime} onChange={v => setSettings({ padRampTime: v })} />
          {/* BETA M459 s3 aim assist (shared/aim-assist.ts), controller only, vs Hollows. Words for @lark (placeholders): 'Aim assist'
              + its sub line, 'assist strength' */}
          <Toggle id="aimAssist" label="Aim assist" sub="controller only: slows the turn over a Hollow and eases toward it while you move" on={s.aimAssist} onFlip={() => setSettings({ aimAssist: !s.aimAssist })} />
          <SensRow id="aimAssistStrength" label="assist strength" range={AIM_ASSIST_RANGE} value={s.aimAssistStrength} onChange={v => setSettings({ aimAssistStrength: v })} />
          <PadBindings />
          <OptionHead>Fixed</OptionHead>
          <div className="grid gap-1" data-keys>
            {keys.map(([k, what]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                <span className="font-bold tabular-nums hk-ink whitespace-nowrap">{k}</span><span className="text-right hk-soft">{what}</span>
              </div>
            ))}
          </div>
        </>}
        dev={<>
          <OptionHead tone="hk-ember">Keeper of the realm</OptionHead>
          <OptionRow href="/shimmer/open/ather?tune=1" label="⚑ Ather tune mode" tail="] skips days" />
          <OptionRow href="/shimmer/open/continent" label="⛰ The continent" tail="drive" />
          <OptionRow href="/shimmer/dev" label="✧ Dev hub" tail="editors" />
          <OptionRow href="/shimmer/play3d/birth" label="✺ Choose a birth rune" tail="voxel" />
          <ForgetBirth onDone={onClose} />
          <SeedGrant />
          <GunGrant />
          <ResetWilds />
          <SpineTimeline />{/* BETA M424: the spine timeline (test keeper) */}
        </>}
      />
    </div>
  )
}

/**
 * O toggles Options; Esc OPENS it, but only when the mouse was already free. ⚠ The Esc that exits pointer lock
 * reaches this listener too, and by then `pointerLockElement` can already be null, so "unlocked now" is not
 * "was unlocked": an Esc within UNLOCK_GRACE ms of the unlock is the one that freed the mouse and is ignored
 * (hub's caution, 11-15; headless-checked: lock → Esc does not open, Esc again does). `busy` = another panel is up
 * (its own Esc closes it; this stays out of the way).
 */
const UNLOCK_GRACE = 400
// one open/closed flag for the whole open world, so the pack's gear, O, Esc and a phone tap all drive the same panel
let optionsOpen = false
const osubs = new Set<() => void>()
export function setOptionsOpen(v: boolean) { if (v === optionsOpen) return; optionsOpen = v; osubs.forEach(f => f()) }
/** BETA M446 s6: read the menu flag outside React (a key handler that must not act under the menu, e.g. a talk's answer keys). */
export const isOptionsOpen = () => optionsOpen
// BETA M446 s6: the Escapes this hook spent closing the menu. Page key handlers are on the same window, in no promised order, so a
// page asks escForOptions(e) and leaves an Esc alone that the menu owns (it is up now, or this very Esc closed it): one Esc closes
// the menu only, and the talk / panel under it stays open.
const spentEsc = new WeakSet<Event>()
export const escForOptions = (e: KeyboardEvent) => e.code === 'Escape' && (optionsOpen || spentEsc.has(e))
/** BETA M521 (walk 2 N4, M516): a panel / talk that CLOSED on this Esc spends it, so the menu's wait does not open Options under it */
export const spendEsc = (e: KeyboardEvent) => { if (e.code === 'Escape') spentEsc.add(e) }
const osub = (f: () => void) => { osubs.add(f); return () => { osubs.delete(f) } }
const oget = () => optionsOpen, oserver = () => false
export const useOptionsOpen = () => useSyncExternalStore(osub, oget, oserver)

export function useOptionsKeys(busy: boolean) {
  // BETA M446 s6: the LIVE busy (written every render), so the wait's end asks the page as it is NOW, not as it was when the
  // listener was bound (shared/esc-options.ts: a talk that opened in the same beat no longer gets the menu over it)
  const busyNow = useRef(busy)
  busyNow.current = busy
  useEffect(() => {
    // ⚠ The Esc that FREES the mouse must not open Options, and the browser does not promise an order: the unlock event
    // can land after the keydown (measured on the continent), and a sampling timer starves at low frame rates (it did
    // in headless at 2 fps). So the decision waits a beat and asks one order-proof question: did an UNLOCK happen within
    // UNLOCK_GRACE of this keypress, before it or after it? Then this Esc was the one that freed the mouse.
    let unlockedAt = -1e9
    const change = () => { if (!document.pointerLockElement) unlockedAt = performance.now() }
    let pending: ReturnType<typeof setTimeout> | null = null
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.code === 'KeyO' && (!busy || optionsOpen)) { setOptionsOpen(!optionsOpen); return }
      if (e.code !== 'Escape') return
      const at = escAtKey({ optionsOpen, busy: busy || busyNow.current, locked: !!document.pointerLockElement })
      if (at === 'close') { spentEsc.add(e); setOptionsOpen(false); return }
      if (at === 'ignore') return
      const t = performance.now()
      if (pending) clearTimeout(pending)
      pending = setTimeout(() => {
        pending = null
        if (escOpensAfterWait({ busy: busyNow.current, locked: !!document.pointerLockElement, unlockedNear: Math.abs(unlockedAt - t) < UNLOCK_GRACE, optionsOpen, spent: spentEsc.has(e) })) setOptionsOpen(true)
      }, 120)
    }
    document.addEventListener('pointerlockchange', change)
    window.addEventListener('keydown', key)
    return () => { if (pending) clearTimeout(pending); document.removeEventListener('pointerlockchange', change); window.removeEventListener('keydown', key) }
  }, [busy])
  useEffect(() => () => setOptionsOpen(false), [])
  // the key rebinding layer (shared/keymap.ts) rides this hook, so every page that has Options has rebinding
  useEffect(() => installKeymap(), [])
}

/** BETA M298 s3: the music bus level (sfx.ts setBusVolume persists it; 0 = silent). Label for @lark: 'music'. */
function MusicSlider() {
  const [v, setV] = useState(() => getBusVolume('music'))
  return <div data-music-volume><OptionSlider label="music" value={v} onChange={x => { setBusVolume('music', x); setV(x) }} format={x => `${Math.round(x * 100)}%`} /></div>
}
