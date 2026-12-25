import * as engine from "./engine/boros.js";
import { formatPercent } from "./format.js";

// Everything the screen shows is worked out here by calling the engine. No formulas live in
// the components.

export const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

const NUMERIC_FIELDS = [
  "N",
  "rFix",
  "rMark",
  "rFloat",
  "T",
  "TRem",
  "h",
  "C",
  "fIM",
  "fMM",
  "rFloor",
  "tFloor",
  "sigmaD",
  "fT",
  "fS",
  "E",
  "fL",
];

export function toNumericInputs(rawInputs) {
  const parsed = {
    side: rawInputs.side,
    collateralUnit: rawInputs.collateralUnit || "ETH",
  };
  for (const key of NUMERIC_FIELDS) {
    const val = rawInputs[key];
    if (val === "" || val === null || val === undefined) {
      parsed[key] = 0;
    } else {
      const num = Number(val);
      parsed[key] = Number.isNaN(num) ? 0 : num;
    }
  }
  return parsed;
}

function callSafely(fn, arg) {
  if (typeof fn !== "function") {
    return null;
  }
  try {
    return fn(arg);
  } catch {
    return null;
  }
}

export function buildResults(numericInputs) {
  const {
    side,
    N,
    rFix,
    rFloat,
    rFloatPath,
    rMark,
    T,
    TRem,
    h,
    C,
    fIM,
    fMM,
    rFloor,
    tFloor,
    sigmaD,
    fT,
    fS,
    E,
    fL,
  } = numericInputs;

  return {
    totalSettlement: callSafely(
      () =>
        engine.totalSettlement({
          side,
          N,
          rFix,
          rFloatPath: rFloatPath ?? Array(engine.settlementCount(T, h)).fill(rFloat),
          h,
        }),
      null,
    ),
    effectiveFixedRate: callSafely(engine.effectiveFixedRate, {
      rFix,
      fT,
      fS,
      E,
      N,
      T,
    }),
    // Average funding a long needs to cover the fixed rate and the fees.
    breakEven: callSafely(engine.breakEven, { rFix, fT, fS, E, N, T }),
    netLockedIn: callSafely(engine.netLockedIn, { N, rFix, fT, fS, E, T }),
    fixedLeg: callSafely(engine.fixedLeg, { N, rFix, T }),
    takerFee: callSafely(engine.takerFee, { N, fT, T }),
    settlementFees: callSafely(engine.settlementFees, { N, fS, T }),
    entranceFee: E,
    rateSensitivity: callSafely(engine.rateSensitivity, { N, TRem }),
    dailyRange: callSafely(engine.dailyRange, { N, TRem, sigmaD }),
    unrealisedPnl: callSafely(engine.unrealisedPnl, {
      side,
      N,
      rFix,
      rMark,
      TRem,
    }),
    // Initial margin to open: at entry, so T days left and the mark at the fixed rate.
    // This matches the spec's worked example line "Initial margin to open".
    initialMargin: callSafely(engine.margin, {
      factor: fIM,
      N,
      TRem: T,
      tFloor,
      rMark: rFix,
      rFloor,
    }),
    maintenanceMargin: callSafely(engine.margin, {
      factor: fMM,
      N,
      TRem,
      tFloor,
      rMark,
      rFloor,
    }),
    liquidationRate: callSafely(engine.liquidationRate, {
      side,
      N,
      rFix,
      C,
      TRem,
      fMM,
      tFloor,
      rFloor,
    }),
    liquidationPenalty: callSafely(engine.liquidationPenalty, {
      side,
      N,
      rFix,
      C,
      TRem,
      fMM,
      tFloor,
      rFloor,
    }),
    liquidationFee: callSafely(engine.liquidationFee, { N, fL, TRem }),
    liquidationStatus: callSafely(engine.liquidationStatus, {
      side,
      N,
      rFix,
      C,
      TRem,
      fMM,
      tFloor,
      rFloor,
    }),
  };
}

const CHART_POINTS = 500;

// Cushion (balance minus liquidation level) per settlement, for each funding path.
// Both series come from engine functions in docs/spec.md: cumulativeBalance and liquidationLevel.
export function buildChart(n) {
  const { side, N, rFix, rMark, T, h, C, fS, fMM, tFloor, rFloor, rFloat } = n;
  const paths = [
    { id: "flat", label: `Funding stays ${formatPercent(rFloat)}`, rate: rFloat },
    { id: "zero", label: "Funding 0%", rate: 0 },
    { id: "spike", label: "Funding 30%", rate: 0.3 },
  ];
  const balances = paths.map((p) =>
    callSafely(engine.cumulativeBalance, { side, N, rFix, rFloat: p.rate, C, TRem: T, fS, h }),
  );
  const level = callSafely(engine.liquidationLevel, {
    side,
    N,
    rFix,
    rMark,
    TRem: T,
    fMM,
    tFloor,
    rFloor,
    h,
  });
  if (!level || balances.some((b) => !b)) return { rows: [], series: [], crossings: [] };

  const day = (k) => Number(((k * h) / 24).toFixed(2));
  // Draw a few hundred points at most. A very short settlement interval gives over 100,000, which
  // freezes the page. The liquidation days below still check every settlement.
  const last = level.length - 1;
  const step = Math.max(1, Math.ceil(last / CHART_POINTS));
  const rows = [];
  for (let k = 0; k <= last; k = k < last ? Math.min(k + step, last) : k + 1) {
    const row = { label: day(k) };
    paths.forEach((p, i) => {
      row[p.id] = balances[i][k] - level[k];
    });
    rows.push(row);
  }
  const crossings = paths
    .map((p, i) => {
      const k = level.findIndex((lvl, at) => balances[i][at] - lvl < 0);
      return k < 0
        ? null
        : { id: p.id, label: p.label, day: Math.ceil(day(k)), value: balances[i][k] - level[k] };
    })
    .filter(Boolean);
  return { rows, series: paths.map((p) => ({ id: p.id, label: p.label })), crossings };
}

/**
 * The engine's P&L and cushion at a given mark rate, or nulls when the inputs aren't valid.
 * Cushion below 0 means Boros can liquidate.
 */
export function cushionAt(n, rMark) {
  const at = { ...n, rMark };
  const cushion = callSafely(engine.cushionAt, at);
  if (cushion === null) return { pnl: null, cushion: null };
  return { pnl: callSafely(engine.unrealisedPnl, at), cushion };
}

/**
 * The liquidation rate for each day of the term, if only the Boros rate moves. With fewer days
 * left a given move costs less, so the boundary drifts away from the fixed rate.
 */
export function liquidationBoundary(n) {
  const { side, N, rFix, C, T, fMM, tFloor, rFloor } = n;
  const step = Math.max(1, Math.ceil(T / 120));
  const points = [];
  for (let day = 0; day < T; day += step) {
    const rate = callSafely(engine.liquidationRate, {
      side,
      N,
      rFix,
      C,
      TRem: T - day,
      fMM,
      tFloor,
      rFloor,
    });
    if (!isNumber(rate)) break;
    points.push({ day, rate });
  }
  return points;
}

/**
 * The mark rates the stress test can reach. It depends on the fixed rate and the liquidation
 * rates (at entry and with the days left), never on the mark rate itself, so it can't grow as
 * the mark is dragged. 1.6 times the distance to liquidation covers every row of the ladder.
 */
export function markRange(n) {
  const { side, N, rFix, C, T, TRem, fMM, tFloor, rFloor } = n;
  const distances = [T, TRem]
    .map((days) =>
      callSafely(engine.liquidationRate, { side, N, rFix, C, TRem: days, fMM, tFloor, rFloor }),
    )
    .filter(isNumber)
    .map((rate) => Math.abs(rate - rFix) * 1.6);
  const span = distances.length > 0 ? Math.max(0.3, ...distances) : 0.6;
  return {
    min: Math.floor((rFix - span) * 1e4) / 1e4,
    max: Math.ceil((rFix + span) * 1e4) / 1e4,
  };
}

/** The mark rate, moved to the nearest end of its range if it's outside. */
export function limitMark(n) {
  const { min, max } = markRange(n);
  return Math.min(max, Math.max(min, n.rMark));
}

/** The smallest of 1, 2, 2.5 or 5 times a power of ten that is at least `raw`. */
export function niceStep(raw) {
  if (!(raw > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999);
}

/**
 * Rates above and below the fixed rate with the P&L and cushion at each, highest rate first.
 * More rows sit on the side that can liquidate the position.
 */
export function buildLadder(n, liquidationRate) {
  const riskUp = n.side !== "long";
  const distance = isNumber(liquidationRate) ? Math.abs(liquidationRate - n.rFix) : 0.4;
  const step = niceStep(Math.max(distance, 0.004) / 11);
  const at = (rate) => ({ rate, ...cushionAt(n, rate) });
  const risky = Math.min(14, Math.ceil(distance / step) + 2);
  const [up, down] = riskUp ? [risky, 5] : [5, risky];
  const firstUp = Math.floor(n.rFix / step + 1e-9) + 1;
  const firstDown = Math.ceil(n.rFix / step - 1e-9) - 1;
  const round = (v) => Number(v.toFixed(6));
  return {
    above: Array.from({ length: up }, (_, i) => at(round((firstUp + i) * step))).reverse(),
    entry: at(n.rFix),
    below: Array.from({ length: down }, (_, i) => at(round((firstDown - i) * step))),
  };
}
