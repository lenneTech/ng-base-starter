/**
 * What `/auth/2fa` keeps across a reload, in the history entry of the page (as `verify-email-memory.ts` does).
 *
 * The factors a sign-in can be finished with come with the answer of `POST /iam/sign-in/email`, and ng-base holds them
 * in memory. A reload empties them, and a phone browser reloads a tab it dropped while the user read the mail. Without
 * this memory the page then fell back to the authenticator app and refused the mailed code as "Code ungültig".
 *
 * It holds names of factors only: no code, no address, nothing that signs anybody in. The sign-in itself waits in the
 * API's httpOnly cookie. A later sign-in gets a history entry of its own and starts with an empty memory.
 */

/** Key of the page's entry in `history.state`. */
const TWO_FACTOR_STATE_KEY = 'ltTwoFactor';

/** What the history entry remembers for the page. A type, not an interface: it is stored in `history.state`, a plain record. */
export type TwoFactorMemory = {
  /** The factor in use. */
  method: string;
  /** The factors the sign-in answer named for this user. */
  methods: string[];
  /** Whether a code by e-mail was requested: the page then asks for it instead of offering to send one. */
  otpSent: boolean;
};

/** The history state that keeps `memory` for a reload. */
export function twoFactorState(memory: TwoFactorMemory): Record<string, TwoFactorMemory> {
  return { [TWO_FACTOR_STATE_KEY]: memory };
}

/** What a history state remembers for the page, whatever else it holds; `null` when that is nothing usable. */
export function recallTwoFactor(state: unknown): null | TwoFactorMemory {
  const entry = state !== null && typeof state === 'object' ? (state as Record<string, unknown>)[TWO_FACTOR_STATE_KEY] : undefined;
  if (entry === null || typeof entry !== 'object') {
    return null;
  }
  const { method, methods, otpSent } = entry as Record<string, unknown>;
  if (typeof method !== 'string' || !Array.isArray(methods) || !methods.includes(method)) {
    return null;
  }
  return { method, methods: methods.filter((name) => typeof name === 'string'), otpSent: otpSent === true };
}
