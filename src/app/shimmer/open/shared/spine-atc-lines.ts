// ── THE TRADING CO. AT LINGSTON, the spine's act 7 lines (BETA M402 s7) ──────────────────────────────────────────────────
// ★ SIGNED by Alex 12-03 eve: CANON/game/shimmer-lines-batch-2026-12-03k.md (lark 12-03k) › ACT 7, WORD FOR WORD, every line
// MAIN. Greg's by-the-way (greg.t7.btw.1-3, Greg NAMES Lingston) shipped with act 6 (spine-fold-lines.ts). Benji is the rarely-
// seen principal and speaks no line here: Wend speaks. Test: shared/spine-atc.test.ts reads the canon file and diffs every id.

/** 7.1 [trigger: map:unlock-lingston] (the act begins: the places list opens Lingston) */
export const MAP_LINGSTON = 'Map updated. Lingston.'
/** 7.1 [quest log] */
export const ATC_QUEST = 'Visit the Ather Trading Co. at Lingston.'
/** 7.2 [trigger: lingston:arrive | first talk to Wend; fires once] */
export const WEND_SCENE = 'Wend wipes down a counter that has seen a great many deals.'
export const WEND_LINES: Readonly<Record<string, string>> = {
  'wend.t7.greet.1': 'Greg sent you? Come in, come in.',
  'wend.t7.greet.2': 'Bring me what you gather and I will pay you in Marks.',
  'wend.t7.greet.3': 'An honest price, and an honest weight. That is all the Co. has ever sold.',
  /** [trigger: trade:first-sale | the Keeper's first sale closes] (s7b: ather/exchange-sale.ts fires it; spine-atc.ts › wendSale plays it once) */
  'wend.t7.sale': 'Fair goods, fair Marks. Come again.',
  /** [trigger: talk to Wend, repeat] */
  'wend.t7.bark': 'Show me what you have. I am always here.',
}
export const GREET_SCRIPT = ['wend.t7.greet.1', 'wend.t7.greet.2', 'wend.t7.greet.3'] as const
