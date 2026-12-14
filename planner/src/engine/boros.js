/**
 * Boros rate planner engine.
 *
 * Owner: Kabir. Every formula lives in docs/spec.md, which is the source of truth.
 * Rules: pure functions only, rates as decimals (0.06 = 6%), days for time,
 * results in collateral units unless stated. No network, no clock, no globals.
 *
 * Each stub throws until it's implemented, so a missing function fails loudly.
 * Note: Engine returns unrounded results, UI displays collateral amounts to 5 dp and rates as percentages to 2 dp.
 */

const notYet = (name) => {
  throw new Error(`${name} is not implemented yet. See docs/spec.md.`);
};

const DAYS_PER_YEAR = 365;
const HOURS_PER_YEAR = 8760; // 365 * 24
const isWhole = (x) => Math.abs(x - Math.round(x)) < 1e-9;

/*
 * Input checks. Each throws "<fn>: <name> must be ..." so the message names the function and input.
 * Number.isFinite is false for strings, undefined, null, NaN and Infinity, so it covers "is a number" too.
 */
const requireFinite = (fn, name, value) => {
  if (!Number.isFinite(value)) {
    throw new Error(`${fn}: ${name} must be a finite number. Got ${value} (${typeof value})`);
  }
};

const requirePositive = (fn, name, value) => {
  requireFinite(fn, name, value);
  if (value <= 0) {
    throw new Error(`${fn}: ${name} must be positive. Got ${value}`);
  }
};

const requireNonNegative = (fn, name, value) => {
  requireFinite(fn, name, value);
  if (value < 0) {
    throw new Error(`${fn}: ${name} must be non-negative. Got ${value}`);
  }
};

const requireSide = (fn, side) => {
  if (side !== "long" && side !== "short") {
    throw new Error(`${fn}: side must be 'long' or 'short'. Got side=${side}`);
  }
};

/**
 * Number of settlements until maturity. T in days, h in hours.
 * Throws when T or h is not a positive finite number, 24T/h is not whole, or there are fewer than 1 settlement.
 */
export function settlementCount(T, h) {
  requirePositive("settlementCount", "T", T);
  requirePositive("settlementCount", "h", h);
  const n = (24 * T) / h;
  if (!isWhole(n)) {
    throw new Error(`settlementCount: computed settlement count is not whole. Got n=${n}`);
  }
  const roundedN = Math.round(n);
  if (roundedN <= 0) {
    throw new Error(`settlementCount: computed settlement count is too small. Got n=${roundedN}`);
  }
  return roundedN;
}

/**
 * Cash from one settlement. Long receives rFloat and pays rFix; short is the reverse.
 * Returns collateral units: positive means the position receives cash.
 * Throws when side is not long or short, numerical inputs are not finite numbers, N <= 0, or h <= 0.
 */
export function periodPayment({ side, N, rFix, rFloat, h }) {
  requireSide("periodPayment", side);
  requirePositive("periodPayment", "N", N);
  requireFinite("periodPayment", "rFix", rFix);
  requireFinite("periodPayment", "rFloat", rFloat);
  requirePositive("periodPayment", "h", h);
  const payment = N * (rFloat - rFix) * (h / HOURS_PER_YEAR);
  if (side === "long") {
    return payment;
  } else if (side === "short") {
    return -payment;
  }
}

/**
 * Sum of periodPayment over a path of underlying rates (one per settlement).
 * rFloatPath's path length is the number of settlements.
 * Returns collateral units: positive indicates received, negative indicates paid.
 * Throws when side is not long or short, N, rFix or h is not a finite number, N or h <= 0,
 * rFloatPath is not an array or is empty, or any rate in the path is not a finite number.
 */
export function totalSettlement({ side, N, rFix, rFloatPath, h }) {
  requireSide("totalSettlement", side);
  requirePositive("totalSettlement", "N", N);
  requireFinite("totalSettlement", "rFix", rFix);
  requirePositive("totalSettlement", "h", h);
  if (!Array.isArray(rFloatPath)) {
    throw new Error(`totalSettlement: rFloatPath must be an array. Got ${typeof rFloatPath}`);
  }
  if (rFloatPath.length === 0) {
    throw new Error(`totalSettlement: rFloatPath must not be empty.`);
  }
  for (let i = 0; i < rFloatPath.length; i++) {
    requireFinite("totalSettlement", `rFloat at index ${i}`, rFloatPath[i]);
  }
  const sTotal = rFloatPath.reduce(
    (sum, rFloat) => sum + periodPayment({ side, N, rFix, rFloat, h }),
    0,
  );
  return sTotal;
}

/**
 * Fixed leg: total payments at the fixed rate until maturity [S1].
 * Returns collateral units. Sign depends on rFix.
 * When rFix is positive, long pays and short receives.
 * When rFix is negative, long receives and short pays.
 * Equals the sum of the fixed side of each settlement only when 24T/h is whole (see settlementCount).
 * Throws when N, rFix or T is not a finite number, or N or T <= 0. Negative and zero rFix are allowed.
 */
export function fixedLeg({ N, rFix, T }) {
  requirePositive("fixedLeg", "N", N);
  requireFinite("fixedLeg", "rFix", rFix);
  requirePositive("fixedLeg", "T", T);
  return N * rFix * (T / DAYS_PER_YEAR);
}

/**
 * Net locked in: fixed leg minus Boros fees. Hedger only.
 * Derived from the settlement payment [S1] and fees [S2]: fixedLeg - takerFee - settlementFees - E.
 * Same assumptions as effectiveFixedRate (held to maturity, market order, first trade in the market, whole 24T/h).
 * Returns collateral units. Can be negative when rFix is below the fees. That is a valid result, not an error.
 * Throws when N, rFix, fT, fS, E or T is not a finite number, N or T <= 0, or fT, fS or E < 0.
 * Zero fee rates and E = 0 are allowed.
 */
export function netLockedIn({ N, rFix, fT, fS, E, T }) {
  requirePositive("netLockedIn", "N", N);
  requireFinite("netLockedIn", "rFix", rFix);
  requireNonNegative("netLockedIn", "fT", fT);
  requireNonNegative("netLockedIn", "fS", fS);
  requireNonNegative("netLockedIn", "E", E);
  requirePositive("netLockedIn", "T", T);
  return N * (T / DAYS_PER_YEAR) * (rFix - fT - fS) - E;
}

/**
 * Taker fee on opening. Scales with time to maturity [S2]. Assumes a market order.
 * Returns collateral units, as a positive amount paid.
 * Throws when N, fT or T is not a finite number, N or T <= 0, or fT < 0. A zero fee rate is allowed.
 */
export function takerFee({ N, fT, T }) {
  requirePositive("takerFee", "N", N);
  requireNonNegative("takerFee", "fT", fT);
  requirePositive("takerFee", "T", T);
  return (N * fT * T) / DAYS_PER_YEAR;
}

/**
 * Settlement fees over the life of the position [S2], charged every period on both sides.
 * Returns collateral units, as a positive amount paid.
 * Equals the sum of the per-period fees only when 24T/h is whole (see settlementCount).
 * This function can't check that because it doesn't receive h.
 * Throws when N, fS or T is not a finite number, N or T <= 0, or fS < 0. A zero fee rate is allowed.
 */
export function settlementFees({ N, fS, T }) {
  requirePositive("settlementFees", "N", N);
  requireNonNegative("settlementFees", "fS", fS);
  requirePositive("settlementFees", "T", T);
  return (N * fS * T) / DAYS_PER_YEAR;
}

/**
 * Hedger's effective fixed rate if held to maturity (decimal per year). Derived from the settlement payment [S1] and fees [S2].
 * Assumes the perp pays the same rate the oracle reads, the position is held to maturity with no liquidation,
 * a market order, Alex's first trade in the market (E is charged once per market) and whole 24T/h.
 * Can be negative when rFix is low or negative. That is a valid result, not an error.
 * Throws when rFix, fT, fS, E, N or T is not a finite number, N or T <= 0, or fT, fS or E < 0.
 * Zero fee rates and E = 0 are allowed.
 */
export function effectiveFixedRate({ rFix, fT, fS, E, N, T }) {
  requireFinite("effectiveFixedRate", "rFix", rFix);
  requirePositive("effectiveFixedRate", "N", N);
  requireNonNegative("effectiveFixedRate", "fT", fT);
  requireNonNegative("effectiveFixedRate", "fS", fS);
  requirePositive("effectiveFixedRate", "T", T);
  requireNonNegative("effectiveFixedRate", "E", E);
  return rFix - fS - fT - (E / N) * (DAYS_PER_YEAR / T);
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

/** Liquidation penalty. Incentive paid to liquidator. Returns a range from 25-50% MM [S3] at liquidation rate. Return shape is { low, high }, returns null for edge cases (already liquidatable and never liquidatable). */
export function liquidationPenalty(_args /* { side, N, rFix, C, TRem, fMM, tFloor, rFloor } */) {
  return notYet("liquidationPenalty");
}

/**
 * Liquidation fee. Paid to Boros and scales with position size and time till maturity.
 * Shape is assumed from [S2] and fL is TODO from 13 Dec snapshot.
 * Assumes whole position is liquidated, and TRem approximates time remaining at liquidation.
 * Returns collateral units, as a positive amount paid, on top of the liquidation penalty.
 * Throws when N, fL or TRem is not a finite number, N or TRem <= 0, or fL < 0. A zero fee rate is allowed.
 */
export function liquidationFee({ N, fL, TRem }) {
  requirePositive("liquidationFee", "N", N);
  requireNonNegative("liquidationFee", "fL", fL);
  requirePositive("liquidationFee", "TRem", TRem);
  return (N * fL * TRem) / DAYS_PER_YEAR;
}
