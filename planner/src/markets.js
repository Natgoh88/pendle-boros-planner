import market20261213Scenario from "./scenarios/market-2026-12-13.json";
import history from "./data/history-251.json";

const WORKED_EXAMPLE_INPUTS = {
  side: "short",
  collateralUnit: "ETH",
  N: 10,
  rFix: 0.06,
  rMark: 0.06,
  rFloat: 0.06,
  T: 60,
  TRem: 59,
  h: 8,
  C: 1.0,
  fIM: 1.5,
  fMM: 0.99,
  rFloor: 0.08,
  tFloor: 7,
  sigmaD: 0.01,
  fT: 0.0005,
  fS: 0.002,
  E: 0.00027,
  fL: 0,
};

export const MARKETS = [
  {
    id: "market-2026-12-13",
    short: "13 Dec market",
    pair: "ETHUSDT",
    venue: "Binance",
    marketNumber: 251,
    maturity: "29 Jan 2027",
    entryDate: Date.UTC(2026, 11, 13, 14, 32),
    history,
    // From the market strip in Chengye's snapshot, planner/public/data/snapshot-2026-12-13.json.
    openInterest: 143.5,
    volume24h: 0,
    observed: true,
    source: "Snapshot, 13 Dec 2026, 14:32 UTC",
    inputs: { ...WORKED_EXAMPLE_INPUTS, ...market20261213Scenario.inputs },
  },
  {
    id: "worked-example",
    short: "Spec example",
    pair: "ETHUSDT",
    venue: "Binance",
    maturity: null,
    entryDate: null,
    history: null,
    openInterest: null,
    volume24h: null,
    observed: false,
    source: "Made-up inputs from docs/spec.md",
    inputs: {
      ...WORKED_EXAMPLE_INPUTS,
      TRem: WORKED_EXAMPLE_INPUTS.T,
      rMark: WORKED_EXAMPLE_INPUTS.rFix,
    },
  },
];

export const marketById = (id) => MARKETS.find((m) => m.id === id) ?? MARKETS[0];
