export type OtpVerifyState = 'idle' | 'typing' | 'verifying' | 'success' | 'error';

export interface OtpMachineContext {
  state: OtpVerifyState;
  digits: string[];
  attemptsLeft: number | null;
  errorTitleActive: boolean;
  errorSequence: number;
  lastCutIndex: number | null;
  cutNonce: number;
}

export type OtpMachineAction =
  | { type: 'TYPE_DIGIT'; index: number; digit: string }
  | { type: 'BACKSPACE'; index: number }
  | { type: 'SET_DIGITS'; digits: string[]; cutIndex?: number | null }
  | { type: 'START_VERIFY' }
  | { type: 'VERIFY_SUCCESS' }
  | { type: 'VERIFY_ERROR'; attemptsLeft?: number }
  | { type: 'DISSOLVE_ERROR_RESET'; length: number }
  | { type: 'CLEAR_ERROR_HEADING' }
  | { type: 'RESET'; length: number };

export function createInitialOtpContext(length: number): OtpMachineContext {
  return {
    state: 'idle',
    digits: Array.from({ length }, () => ''),
    attemptsLeft: null,
    errorTitleActive: false,
    errorSequence: 0,
    lastCutIndex: null,
    cutNonce: 0,
  };
}

export function otpVerifyReducer(
  ctx: OtpMachineContext,
  action: OtpMachineAction
): OtpMachineContext {
  switch (action.type) {
    case 'TYPE_DIGIT': {
      const next = [...ctx.digits];
      next[action.index] = action.digit;
      const hasAny = next.some(Boolean);
      return {
        ...ctx,
        state: hasAny ? 'typing' : 'idle',
        digits: next,
        errorTitleActive: false,
        lastCutIndex: action.index,
        cutNonce: ctx.cutNonce + 1,
      };
    }

    case 'BACKSPACE': {
      const next = [...ctx.digits];
      next[action.index] = '';
      const hasAny = next.some(Boolean);
      return {
        ...ctx,
        state: hasAny ? 'typing' : 'idle',
        digits: next,
        errorTitleActive: false,
        lastCutIndex: null,
      };
    }

    case 'SET_DIGITS': {
      const hasAny = action.digits.some(Boolean);
      return {
        ...ctx,
        state: hasAny ? 'typing' : 'idle',
        digits: action.digits,
        errorTitleActive: false,
        lastCutIndex: action.cutIndex ?? null,
        cutNonce: action.cutIndex != null ? ctx.cutNonce + 1 : ctx.cutNonce,
      };
    }

    case 'START_VERIFY':
      return {
        ...ctx,
        state: 'verifying',
        errorTitleActive: false,
      };

    case 'VERIFY_SUCCESS':
      return {
        ...ctx,
        state: 'success',
        attemptsLeft: null,
        errorTitleActive: false,
      };

    case 'VERIFY_ERROR':
      return {
        ...ctx,
        state: 'error',
        attemptsLeft: action.attemptsLeft ?? null,
        errorTitleActive: true,
        errorSequence: ctx.errorSequence + 1,
      };

    case 'DISSOLVE_ERROR_RESET':
      return {
        ...ctx,
        state: 'idle',
        digits: Array.from({ length: action.length }, () => ''),
        lastCutIndex: null,
      };

    case 'CLEAR_ERROR_HEADING':
      return {
        ...ctx,
        errorTitleActive: false,
      };

    case 'RESET':
      return createInitialOtpContext(action.length);

    default:
      return ctx;
  }
}

/** Maps a numeric character ('0'..'9') to notch cut depth in SVG units. */
export function getNotchDepth(digit: string): number {
  if (!/^\d$/.test(digit)) return 0;
  const n = Number(digit);
  // 0 gets a distinct shallow cut (3.2), 9 gets the deepest cut (13.1)
  return 3.2 + n * 1.1;
}

/** Deterministic mismatched pin heights when verification fails. */
export function getMismatchPinOffset(index: number): number {
  const offsets = [-6.5, 5.5, -5, 6, -7, 4.5];
  return offsets[index % offsets.length];
}
