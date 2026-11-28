/**
 * Boros rate planner engine.
 *
 * Owner: Kabir. Every formula lives in docs/spec.md, which is the source of truth.
 * Rules: pure functions only, rates as decimals (0.06 = 6%), days for time,
 * results in collateral units unless stated. No network, no clock, no globals.
 *
 * Each stub throws until it's implemented, so a missing function fails loudly.
 */

const notYet = (name) => {
  throw new Error(`${name} is not implemented yet. See docs/spec.md.`);
};

/** Number of settlements until maturity. T in days, h in hours. */
export function settlementCount(_T, _h) {
  return notYet("settlementCount");
}

/** Cash from one settlement. Long receives rFloat and pays rFix; short is the reverse. */
export function periodPayment(_args /* { side, N, rFix, rFloat, h } */) {
  return notYet("periodPayment");
}

/** Sum of periodPayment over a path of underlying rates (one per settlement). */
export function totalSettlement(_args /* { side, N, rFix, rFloatPath, h } */) {
  return notYet("totalSettlement");
}

/** Taker fee on opening. Scales with time to maturity. */
export function takerFee(_args /* { N, fT, T } */) {
  return notYet("takerFee");
}

/** Settlement fees over the life of the position. */
export function settlementFees(_args /* { N, fS, T } */) {
  return notYet("settlementFees");
}

/** Hedger's effective fixed rate if held to maturity (decimal per year). */
export function effectiveFixedRate(_args /* { rFix, fT, fS, E, N, T } */) {
  return notYet("effectiveFixedRate");
}

/** Value change per 1 percentage point move in implied APR. */
export function rateSensitivity(_args /* { N, TRem } */) {
  return notYet("rateSensitivity");
}

/** Typical daily P&L swing: rate sensitivity x daily volatility. */
export function dailyRange(_args /* { N, TRem, sigmaD } */) {
  return notYet("dailyRange");
}

/** Unrealised P&L at the current mark rate. */
export function unrealisedPnl(_args /* { side, N, rFix, rMark, TRem } */) {
  return notYet("unrealisedPnl");
}

/** Initial or maintenance margin, depending on the factor passed in. */
export function margin(_args /* { factor, N, TRem, tFloor, rMark, rFloor } */) {
  return notYet("margin");
}

/** Mark rate at which the position becomes liquidatable. Solve numerically. */
export function liquidationRate(_args /* { side, N, rFix, C, TRem, fMM, tFloor, rFloor } */) {
  return notYet("liquidationRate");
}
