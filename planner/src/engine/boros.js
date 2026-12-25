/**
 * Boros rate planner engine.
 *
 * Owner: Kabir. Every formula lives in docs/spec.md, which is the source of truth.
 * Rules: pure functions only, rates as decimals (0.06 = 6%), days for time,
 * results in collateral units unless stated. No network, no clock, no globals.
 *
 * Note: Engine returns unrounded results, UI displays collateral amounts to 5 dp and rates as percentages to 2 dp.
 */

const DAYS_PER_YEAR = 365;
const HOURS_PER_YEAR = 8760; // 365 * 24
const CAP = 10; // max step size in liquidationRate, to avoid infinite loops
const isWhole = (x) => Math.abs(x - Math.round(x)) < 1e-9;

/*
 * Label and kind of check for every input in the form. Labels are shown to the user in the messages.
 */
const FIELD_RULES = {
  side: { label: "Side", rule: "side" },
  N: { label: "Position size", rule: "positive" },
  rFix: { label: "Fixed rate", rule: "finite" },
  rFloat: { label: "Funding rate now", rule: "finite" },
  C: { label: "Collateral", rule: "nonNegative" },
  T: { label: "Days to maturity", rule: "positive" },
  rMark: { label: "Mark rate now", rule: "finite" },
  TRem: { label: "Days to maturity now", rule: "positive" },
  h: { label: "Settlement interval", rule: "positive" },
  fIM: { label: "Initial margin factor", rule: "positive" },
  fMM: { label: "Maintenance margin factor", rule: "positive" },
  rFloor: { label: "Rate floor", rule: "nonNegative" },
  tFloor: { label: "Time floor", rule: "nonNegative" },
  sigmaD: { label: "Daily volatility", rule: "nonNegative" },
  fT: { label: "Taker fee rate", rule: "nonNegative" },
  fS: { label: "Settlement fee rate", rule: "nonNegative" },
  E: { label: "Entrance fee", rule: "nonNegative" },
  fL: { label: "Liquidation fee", rule: "nonNegative" },
};

const isBlank = (value) => value === "" || value === null || value === undefined;

/*
 * Checks one input on its own. Returns a message, or null when the value is fine.
 * Blank is checked first because Number("") is 0.
 * Checks for non-positive T, TRem, N, h, fMM, fIM
 * Checks for negative C, tFloor, rFloor, sigmaD, fT, fS, fL, E
 * Checks for non-finite rFix, rMark
 * Checks for invalid side
 */
const checkField = (value, { label, rule }) => {
  if (rule === "side") {
    return value === "long" || value === "short" ? null : "Choose long or short.";
  }
  if (isBlank(value)) return `${label} is blank. Enter a value.`;
  const number = Number(value);
  if (!Number.isFinite(number)) return `${label} must be a finite number.`;
  if (rule === "positive" && number <= 0) return `${label} must be above 0.`;
  if (rule === "nonNegative" && number < 0) return `${label} can't be negative.`;
  return null;
};

/**
 * Checks the form inputs so the UI can show a message beside each field that needs changing.
 * Takes the raw form values, where a blank is "", not the numeric ones, where a blank is already 0.
 * Returns an object of messages keyed by input name, or {} when every input is fine. Never throws.
 * Each field is checked on its own first. The checks that compare fields only run when
 * all the fields they use passed, and a field keeps its first message.
 * C is compared with initial margin only at entry (TRem = T), so a position that has
 * lost collateral since entry can still be entered.
 */
export function validateInputs(inputs) {
  const errors = {};
  const values = {}; // numeric values of the fields that passed their own check

  for (const [name, fieldRule] of Object.entries(FIELD_RULES)) {
    const message = checkField(inputs[name], fieldRule);
    if (message !== null) {
      errors[name] = message;
    } else if (name !== "side") {
      values[name] = Number(inputs[name]);
    }
  }

  const passed = (...names) => names.every((name) => name in values);
  const addError = (name, message) => {
    if (!(name in errors)) errors[name] = message;
  };
  const { N, C, T, TRem, h, rMark, fIM, fMM, rFloor, tFloor } = values;

  if (passed("T", "TRem") && TRem > T) {
    addError("TRem", "Days to maturity now can't be more than days to maturity.");
  }
  if (passed("T", "h") && !isWhole((24 * T) / h)) {
    addError("T", `Days to maturity must be a whole number of ${h}-hour settlements.`);
  }
  if (passed("TRem", "h") && !isWhole((24 * TRem) / h)) {
    addError("TRem", `Days to maturity now must be a whole number of ${h}-hour settlements.`);
  }
  if (passed("fIM", "fMM") && fMM >= fIM) {
    addError("fMM", "Maintenance margin factor must be below the initial margin factor.");
  }
  if (passed("N", "C", "T", "TRem", "rMark", "fIM", "rFloor", "tFloor") && TRem === T) {
    const initialMargin = margin({ factor: fIM, N, TRem, tFloor, rMark, rFloor });
    if (C < initialMargin) {
      addError("C", "Collateral is below the initial margin needed to open this position.");
    }
  }

  return errors;
}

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

/**
 * Average funding rate a long needs to cover the fixed rate and the Boros fees (decimal per year).
 * The long's version of effectiveFixedRate: the fees are added to rFix, not taken off.
 * Derived from the settlement payment [S1] and fees [S2]. Above this average the long makes money, below it loses.
 * Assumes the position is held to maturity with no liquidation, a market order,
 * the first trade in the market (E is charged once per market) and whole 24T/h.
 * Can be negative when rFix is negative. That is a valid result, not an error.
 * Throws when rFix, fT, fS, E, N or T is not a finite number, N or T <= 0, or fT, fS or E < 0.
 * Zero fee rates and E = 0 are allowed.
 */
export function breakEven({ rFix, fT, fS, E, N, T }) {
  requireFinite("breakEven", "rFix", rFix);
  requirePositive("breakEven", "N", N);
  requireNonNegative("breakEven", "fT", fT);
  requireNonNegative("breakEven", "fS", fS);
  requirePositive("breakEven", "T", T);
  requireNonNegative("breakEven", "E", E);
  return rFix + fT + fS + (E / N) * (DAYS_PER_YEAR / T);
}

/**
 * Rate sensitivity: value change per 1 percentage point move in implied APR [S3].
 * Returns collateral units per point. Same for long and short; the sign of the move decides who gains.
 * Throws when N or TRem is not a finite number, or N or TRem <= 0.
 */
export function rateSensitivity({ N, TRem }) {
  requirePositive("rateSensitivity", "N", N);
  requirePositive("rateSensitivity", "TRem", TRem);
  return N * (TRem / DAYS_PER_YEAR) * 0.01;
}

/**
 * Typical daily P&L swing: rate sensitivity x daily volatility [S3].
 * sigmaD is a decimal per day (the 7-day average of the daily implied APR range), so S x sigmaD / 0.01
 * simplifies to N x TRem / 365 x sigmaD. Units of sigmaD are our reading, the docs don't state them.
 * Returns collateral units, as a positive size of swing in either direction.
 * Throws when N, TRem or sigmaD is not a finite number, N or TRem <= 0, or sigmaD < 0. sigmaD = 0 is allowed.
 */
export function dailyRange({ N, TRem, sigmaD }) {
  requirePositive("dailyRange", "N", N);
  requirePositive("dailyRange", "TRem", TRem);
  requireNonNegative("dailyRange", "sigmaD", sigmaD);
  return N * (TRem / DAYS_PER_YEAR) * sigmaD;
}

/**
 * Unrealised P&L at the current mark rate [S3, S15]. Uses the mark rate, not the last trade.
 * Returns collateral units: long gains when rMark rises above rFix, short gains when it falls below.
 * Throws when side is not long or short, N, rFix, rMark or TRem is not a finite number, or N or TRem <= 0.
 * Negative rFix and rMark are allowed.
 */
export function unrealisedPnl({ side, N, rFix, rMark, TRem }) {
  requireSide("unrealisedPnl", side);
  requirePositive("unrealisedPnl", "N", N);
  requirePositive("unrealisedPnl", "TRem", TRem);
  requireFinite("unrealisedPnl", "rFix", rFix);
  requireFinite("unrealisedPnl", "rMark", rMark);
  const urPnL = N * (rMark - rFix) * (TRem / DAYS_PER_YEAR);
  if (side === "long") {
    return urPnL;
  } else if (side === "short") {
    return -urPnL;
  }
}

/**
 * Initial margin if factor = fIM, maintenance margin if factor = fMM [S3]. Same formula, only the factor differs.
 * fMM is passed in, not computed here (0.66 x fIM per [S15], but markets can differ).
 * Uses both floors: max(TRem, tFloor) and max(|rMark|, rFloor). MM moves with the mark rate,
 * so liquidation must call this at each mark rate tested, never use a fixed MM.
 * Returns collateral units required (locked for IM, the liquidation threshold for MM), not a payment.
 * Throws when factor, N, TRem, tFloor, rMark or rFloor is not a finite number, factor, N or TRem <= 0,
 * or tFloor or rFloor < 0. Zero floors and zero or negative rMark are allowed.
 */
export function margin({ factor, N, TRem, tFloor, rMark, rFloor }) {
  requirePositive("margin", "N", N);
  requirePositive("margin", "factor", factor);
  requirePositive("margin", "TRem", TRem);
  requireNonNegative("margin", "tFloor", tFloor);
  requireFinite("margin", "rMark", rMark);
  requireNonNegative("margin", "rFloor", rFloor);
  return factor * N * (Math.max(TRem, tFloor) / DAYS_PER_YEAR) * Math.max(Math.abs(rMark), rFloor);
}

/**
 * Cushion at mark rate rMark [S3]: collateral plus unrealised P&L minus MM, with MM worked out at rMark by margin().
 * The position is liquidatable when this is below 0. Exactly 0 is not liquidatable yet.
 * Used by liquidationRate and liquidationStatus, and by the UI for the current mark rate.
 * Returns collateral units: positive is the room left, negative is the shortfall.
 * Throws when side is not long or short, N, rFix, C, rMark, TRem, fMM, tFloor or rFloor is not a finite number,
 * N, TRem or fMM <= 0, or C, tFloor or rFloor < 0. Negative rFix and rMark are allowed.
 */
export function cushionAt({ side, N, rFix, C, rMark, TRem, fMM, tFloor, rFloor }) {
  requireSide("cushionAt", side);
  requirePositive("cushionAt", "N", N);
  requireFinite("cushionAt", "rFix", rFix);
  requireNonNegative("cushionAt", "C", C);
  requireFinite("cushionAt", "rMark", rMark);
  requirePositive("cushionAt", "TRem", TRem);
  requirePositive("cushionAt", "fMM", fMM);
  requireNonNegative("cushionAt", "tFloor", tFloor);
  requireNonNegative("cushionAt", "rFloor", rFloor);
  return (
    C +
    unrealisedPnl({ side, N, rFix, rMark, TRem }) -
    margin({ factor: fMM, N, TRem, tFloor, rMark, rFloor })
  );
}

/**
 * Mark rate at which the position becomes liquidatable [S3]: collateral plus unrealised P&L falls below MM.
 * MM is recomputed with margin() at every trial rate, so it moves with the mark rate.
 * Solved numerically: steps out from rFix, doubling each time (1, 2, 4 ... 512 points), then bisects.
 * Only movements in the adverse direction are considered: long liquidates when rMark falls, short liquidates when rMark rises.
 * Favorable-side liquidation is only possible when fMM × max(TRem, tFloor) > TRem (or fMM > 1),
 * about 6.93 days with fMM 0.99 and tFloor 7. Between 6.93 and 7 days the time floor applies, but MM still grows more slowly than the P&L.
 * Limitation: liquidationRate only checks for liquidation in the adverse direction, not in the favorable direction.
 * Returns the mark rate (decimal per year) at which the position becomes liquidatable, accurate to 1e-10, on the liquidatable side.
 * Returns null in two cases, so the result is always a rate or null:
 * - already liquidatable: collateral plus P&L is below MM at rMark = rFix.
 * - not liquidatable within ±512 points of rFix (the last step tried before the next would pass CAP = 10).
 * Use liquidationStatus() to tell the two apart.
 * Throws when side is not long or short, N, rFix, C, TRem, fMM, tFloor or rFloor is not a finite number,
 * N, TRem or fMM <= 0, or C, tFloor or rFloor < 0.
 */
export function liquidationRate({ side, N, rFix, C, TRem, fMM, tFloor, rFloor }) {
  requireSide("liquidationRate", side);
  requirePositive("liquidationRate", "N", N);
  requireFinite("liquidationRate", "rFix", rFix);
  requireNonNegative("liquidationRate", "C", C);
  requirePositive("liquidationRate", "TRem", TRem);
  requirePositive("liquidationRate", "fMM", fMM);
  requireNonNegative("liquidationRate", "tFloor", tFloor);
  requireNonNegative("liquidationRate", "rFloor", rFloor);
  const inputs = { side, N, rFix, C, TRem, fMM, tFloor, rFloor };
  const cushion = (r) => cushionAt({ ...inputs, rMark: r });
  if (cushion(rFix) < 0) {
    return null; // already liquidatable at rFix
  }
  let markRate = rFix;
  const d = side === "short" ? 1 : -1;
  let step = 0.01;
  let markNew = rFix + d * step;
  while (cushion(markNew) >= 0) {
    markRate = markNew;
    step = step * 2;
    if (step > CAP) return null;
    markNew = rFix + d * step;
  }
  for (let i = 0; i < 100 && Math.abs(markNew - markRate) > 1e-10; i++) {
    const markMid = (markRate + markNew) / 2;
    if (cushion(markMid) >= 0) {
      markRate = markMid;
    } else {
      markNew = markMid;
    }
  }
  return markNew;
}

/**
 * Which liquidation case the position is in, so the UI can explain a null from liquidationRate().
 * Tested at rMark = rFix with TRem days left (at entry only when TRem = T).
 * Returns one of:
 * - "ALREADY_LIQUIDATABLE": collateral plus P&L is below MM at rMark = rFix.
 *   A position can't be opened with collateral below IM, and IM > MM, so this only comes from inputs
 *   a real position couldn't have at entry.
 * - "NOT_LIQUIDATABLE": not liquidatable within ±512 points of rFix in the adverse direction.
 *   This means "not within the search", not "can never be liquidated".
 * - "LIQUIDATABLE": liquidationRate() returns a rate.
 * Throws when side is not long or short, N, rFix, C, TRem, fMM, tFloor or rFloor is not a finite number,
 * N, TRem or fMM <= 0, or C, tFloor or rFloor < 0.
 */
export function liquidationStatus({ side, N, rFix, C, TRem, fMM, tFloor, rFloor }) {
  requireSide("liquidationStatus", side);
  requirePositive("liquidationStatus", "N", N);
  requireFinite("liquidationStatus", "rFix", rFix);
  requireNonNegative("liquidationStatus", "C", C);
  requirePositive("liquidationStatus", "TRem", TRem);
  requirePositive("liquidationStatus", "fMM", fMM);
  requireNonNegative("liquidationStatus", "tFloor", tFloor);
  requireNonNegative("liquidationStatus", "rFloor", rFloor);
  if (cushionAt({ side, N, rFix, C, rMark: rFix, TRem, fMM, tFloor, rFloor }) < 0) {
    return "ALREADY_LIQUIDATABLE";
  } else if (liquidationRate({ side, N, rFix, C, TRem, fMM, tFloor, rFloor }) === null) {
    return "NOT_LIQUIDATABLE";
  } else {
    return "LIQUIDATABLE";
  }
}

/**
 * Liquidation penalty [S3]. Deducted from the liquidated user's remaining collateral as the liquidator's incentive.
 * The liquidation rate comes from liquidationRate(), and MM from margin() at that rate, so MM moves with the mark rate.
 * k is 25% when the position first becomes liquidatable and rises to 50%. [S3] gives no schedule in between,
 * so this returns both ends.
 * Returns { low, high } in collateral units: 25% and 50% of MM at the liquidation rate.
 * Returns null whenever liquidationRate() does: already liquidatable at rMark = rFix, or not liquidatable
 * within ±512 points of rFix. Use liquidationStatus() to tell the two apart.
 * Throws when side is not long or short, N, rFix, C, TRem, fMM, tFloor or rFloor is not a finite number,
 * N, TRem or fMM <= 0, or C, tFloor or rFloor < 0.
 */
export function liquidationPenalty({ side, N, rFix, C, TRem, fMM, tFloor, rFloor }) {
  requireSide("liquidationPenalty", side);
  requirePositive("liquidationPenalty", "N", N);
  requireFinite("liquidationPenalty", "rFix", rFix);
  requireNonNegative("liquidationPenalty", "C", C);
  requirePositive("liquidationPenalty", "TRem", TRem);
  requirePositive("liquidationPenalty", "fMM", fMM);
  requireNonNegative("liquidationPenalty", "tFloor", tFloor);
  requireNonNegative("liquidationPenalty", "rFloor", rFloor);
  const rLiq = liquidationRate({ side, N, rFix, C, TRem, fMM, tFloor, rFloor });
  if (rLiq === null) {
    return null;
  }
  const mm = margin({ factor: fMM, N, TRem, tFloor, rMark: rLiq, rFloor });
  const penaltyLow = 0.25 * mm;
  const penaltyHigh = 0.5 * mm;
  return { low: penaltyLow, high: penaltyHigh };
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

// Functions for Alger's chart

/**
 * Calculates updated current balance after each settlement interval from TRem to maturity
 * Throws when side is not long or short, N, rFix, rFloat, C, TRem, fS or h is not a finite number,
 * N, TRem or h <= 0, C or fS < 0, or 24TRem/h is not whole (see settlementCount).
 * Negative rFix and rFloat and a zero fee rate are allowed.
 */
export function cumulativeBalance({ side, N, rFix, rFloat, C, TRem, fS, h }) {
  requireSide("cumulativeBalance", side);
  requirePositive("cumulativeBalance", "N", N);
  requireFinite("cumulativeBalance", "rFix", rFix);
  requireFinite("cumulativeBalance", "rFloat", rFloat);
  requireNonNegative("cumulativeBalance", "C", C);
  requirePositive("cumulativeBalance", "TRem", TRem);
  requireNonNegative("cumulativeBalance", "fS", fS);
  requirePositive("cumulativeBalance", "h", h);
  return Array.from(Array(settlementCount(TRem, h) + 1).keys()).map(
    (instance) =>
      C +
      instance *
        (periodPayment({ side, N, rFix, rFloat, h }) - settlementFees({ N, fS, T: h / 24 })),
  );
}

/**
 * Calculates liquidation level
 * Returns balance the position needs to avoid liquidation
 * When cumulativeBalance < liquidationLevel on the chart, the position can be liquidated
 * One value per settlement from now (step 0) up to the last one before maturity. No value at maturity.
 * Throws when side is not long or short, N, rFix, rMark, TRem, fMM, tFloor, rFloor or h is not a finite number,
 * N, TRem, fMM or h <= 0, tFloor or rFloor < 0, or 24TRem/h is not whole (see settlementCount).
 * Zero floors and negative rFix and rMark are allowed.
 */
export function liquidationLevel({ side, N, rFix, rMark, TRem, fMM, tFloor, rFloor, h }) {
  requireSide("liquidationLevel", side);
  requirePositive("liquidationLevel", "N", N);
  requireFinite("liquidationLevel", "rFix", rFix);
  requireFinite("liquidationLevel", "rMark", rMark);
  requirePositive("liquidationLevel", "TRem", TRem);
  requirePositive("liquidationLevel", "fMM", fMM);
  requireNonNegative("liquidationLevel", "tFloor", tFloor);
  requireNonNegative("liquidationLevel", "rFloor", rFloor);
  requirePositive("liquidationLevel", "h", h);
  return Array.from(Array(settlementCount(TRem, h)).keys()).map(
    (instance) =>
      margin({ factor: fMM, N, TRem: TRem - (instance * h) / 24, tFloor, rMark, rFloor }) -
      unrealisedPnl({ side, N, rFix, rMark, TRem: TRem - (instance * h) / 24 }),
  );
}
