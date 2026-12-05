# M427 Voranyx: shop plan (not built; Alex 12-05 night plan)

Status: PLAN ONLY. s5 shipped unlocks by peak length (1000 / 2000 / 3000) + a daily streak, device-local
(`voranyx.top`, `voranyx.skin`, `voranyx.streak` beside `voranyx.best`). No currency, no shop, no real money.

1. **Own currency, later.** A per-game earn (e.g. from peak length or streak days), spent only on cosmetic skins.
   Needs Alex's call on the name (canon / @lark) and whether it is Voranyx-only or arcade-wide.
   Before it exists anywhere, move the unlock store server-side on the signed-in save (today an unlock is
   localStorage: fine for cosmetics, not for anything bought).
2. **Real money waits on store accounts (M393).** No payment path until the store accounts exist and Alex
   signs off; skins stay earnable by play either way (power = choice, not damage: cosmetics only).
3. **Skins stay data.** New skins are entries in `SKINS` + a tier/price row; no new art pipeline.
