// Every numeric input the planner accepts.
// Rate fields are typed as percentages in the UI and stored as decimals (6 -> 0.06).
export const RATE_FIELDS = new Set(["rFix", "rMark", "rFloat", "rFloor", "fT", "fS", "sigmaD"]);

export const FIELDS = {
  N: {
    label: "Position size",
    unit: "YU",
    step: "1",
    hint: "Match the perp you are hedging: 10 YU hedges the funding on 10 ETH.",
  },
  C: {
    label: "Collateral",
    unit: "collateral",
    step: "0.01",
    hint: "What you post on Boros. More collateral moves the liquidation point further away.",
  },
  rFix: {
    label: "Fixed rate (implied APR)",
    unit: "%",
    step: "0.01",
    hint: "The rate you lock in when the position opens.",
  },
  rFloat: {
    label: "Funding rate now",
    unit: "%",
    step: "0.01",
    hint: "The perp's current funding rate. Used as the base case for settlements.",
  },
  T: {
    label: "Days to maturity",
    unit: "days",
    step: "1",
    hint: "Days from opening the position to maturity.",
  },
  h: {
    label: "Settlement interval",
    unit: "hours",
    step: "1",
    hint: "How often fixed and floating payments settle. 8 hours for Binance.",
  },
  fIM: {
    label: "Initial margin factor",
    unit: "×",
    step: "0.01",
    hint: "Sets the collateral needed to open.",
  },
  fMM: {
    label: "Maintenance margin factor",
    unit: "×",
    step: "0.01",
    hint: "Sets the collateral you must keep. Below it, you can be liquidated.",
  },
  rFloor: {
    label: "Rate floor",
    unit: "%",
    step: "0.5",
    hint: "Margin uses at least this rate, even when the mark rate is lower.",
  },
  tFloor: {
    label: "Time floor",
    unit: "days",
    step: "1",
    hint: "Margin uses at least this many days, even close to maturity.",
  },
  sigmaD: {
    label: "Daily volatility",
    unit: "%/day",
    step: "0.01",
    hint: "Typical daily move in the implied APR. Sets the typical daily swing.",
  },
  fT: {
    label: "Taker fee",
    unit: "%/yr",
    step: "0.01",
    hint: "Charged on opening, scaled by time to maturity.",
  },
  fS: {
    label: "Settlement fee",
    unit: "%/yr",
    step: "0.05",
    hint: "Charged on every settlement, on both sides.",
  },
  E: {
    label: "Entrance fee",
    unit: "collateral",
    step: "0.00001",
    hint: "One-off fee the first time you trade a market.",
  },
  fL: {
    label: "Liquidation fee",
    unit: "dec/yr",
    step: "0.0001",
    hint: "Boros does not publish this rate, so it stays at 0 and shows as not included.",
  },
};

export const MARKET_FIELDS = [
  "rFix",
  "rFloat",
  "T",
  "h",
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
