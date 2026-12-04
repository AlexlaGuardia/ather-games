// M306 / M180 (owner-only Reset Wilds panel, options.tsx ResetWilds): the panel's result lines, pure so a test can read them.
// Lines = lark 12-04d A4 MAIN (UNSIGNED, built on MAIN; reset-wilds-text.test.ts reads the canon file). The cluster clause
// shows only when the keeper has one. 'nothing to reset' and the error lines are left alone (12-04d A4 note).
export const RESET_WILDS_TEXT = {
  /** owner.reset.dry: the dry run, e.g. '3 parts to reset, and the cluster' */
  dry: (parts: number, cluster: boolean) => `${parts} parts to reset${cluster ? ', and the cluster' : ''}`,
  /** owner.reset.done: after the real reset, e.g. 'reset Alex: 3 parts and the cluster' */
  done: (who: string, parts: number, cluster: boolean) => `reset ${who}: ${parts} parts${cluster ? ' and the cluster' : ''}`,
}
