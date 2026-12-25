import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import * as engine from "./boros.js";

// Checks the engine against Chengye's calculation sheet, which was built from docs/spec.md without
// reading the engine. Every expected value below is copied from a sheet cell or read from
// docs/scenario-calculations.csv. None comes from running the engine.

// docs/calculation-sheet.xlsx, tab "Worked example". The cell is named beside each value.
const example = { side: "short", N: 10, rFix: 0.06, T: 60, h: 8 };
const fees = { fT: 0.0005, fS: 0.002, E: 0.00027 };
const shock = { ...example, rMark: 0.16, TRem: 59, fMM: 0.99, tFloor: 7, rFloor: 0.08 };

// Same workbook, tab "Snapshot 13 Dec".
const snapshot = { side: "short", N: 10, rFix: 0.0402, rFloat: 0.0376, T: 46, h: 8 };
const snapshotShock = {
  ...snapshot,
  rMark: 0.1402,
  TRem: 45,
  fMM: 0.44,
  tFloor: 10,
  rFloor: 0.06,
};

const CELLS = [
  ["Worked example B7", "settlementCount", () => engine.settlementCount(60, 8), 180],
  ["Worked example B8", "fixedLeg", () => engine.fixedLeg(example), 0.09863013699],
  [
    "Worked example B9",
    "takerFee",
    () => engine.takerFee({ ...example, ...fees }),
    0.0008219178082,
  ],
  [
    "Worked example B10",
    "settlementFees",
    () => engine.settlementFees({ ...example, ...fees }),
    0.003287671233,
  ],
  [
    "Worked example B12",
    "netLockedIn",
    () => engine.netLockedIn({ ...example, ...fees }),
    0.09425054795,
  ],
  ["Worked example B16", "unrealisedPnl", () => engine.unrealisedPnl(shock), -0.1616438356],
  [
    "Worked example B17",
    "margin (MM)",
    () => engine.margin({ ...shock, factor: shock.fMM }),
    0.2560438356,
  ],
  // Net balance after the shock minus MM.
  [
    "Worked example B18 - B17",
    "cushionAt with 1 ETH",
    () => engine.cushionAt({ ...shock, C: 1 }),
    0.8383561644 - 0.2560438356,
  ],
  [
    "Worked example B21 - B17",
    "cushionAt with 0.3 ETH",
    () => engine.cushionAt({ ...shock, C: 0.3 }),
    0.1383561644 - 0.2560438356,
  ],
  ["Snapshot 13 Dec B37", "settlementCount", () => engine.settlementCount(46, 8), 138],
  ["Snapshot 13 Dec B38", "fixedLeg", () => engine.fixedLeg(snapshot), 0.0506630137],
  ["Snapshot 13 Dec B39", "periodPayment", () => engine.periodPayment(snapshot), 2.374429224e-5],
  [
    "Snapshot 13 Dec B40",
    "totalSettlement",
    () => engine.totalSettlement({ ...snapshot, rFloatPath: Array(138).fill(0.0376) }),
    0.003276712329,
  ],
  [
    "Snapshot 13 Dec B41",
    "takerFee",
    () => engine.takerFee({ ...snapshot, fT: 0.0005 }),
    0.0006301369863,
  ],
  [
    "Snapshot 13 Dec B42",
    "settlementFees",
    () => engine.settlementFees({ ...snapshot, fS: 0.001 }),
    0.001260273973,
  ],
  [
    "Snapshot 13 Dec B43",
    "margin (IM)",
    () => engine.margin({ factor: 0.65, N: 10, TRem: 46, tFloor: 10, rMark: 0.0402, rFloor: 0.06 }),
    0.04915068493,
  ],
  [
    "Snapshot 13 Dec B44",
    "rateSensitivity",
    () => engine.rateSensitivity({ N: 10, TRem: 46 }),
    0.01260273973,
  ],
  [
    "Snapshot 13 Dec B48 - B47",
    "cushionAt with 1 ETH",
    () => engine.cushionAt({ ...snapshotShock, C: 1 }),
    0.8767123288 - 0.07605369863,
  ],
  [
    "Snapshot 13 Dec B49 - B47",
    "cushionAt with 0.3 ETH",
    () => engine.cushionAt({ ...snapshotShock, C: 0.3 }),
    0.1767123288 - 0.07605369863,
  ],
];

describe("calculation sheet cells", () => {
  it.each(CELLS)("%s: %s", (_cell, _name, run, expected) => {
    expect(run()).toBeCloseTo(expected, 9);
  });

  // The sheet solves this one by bisection, so it is good to about 7 decimal places (cell B57).
  it("Worked example B23: liquidationRate with 0.3 ETH", () => {
    expect(engine.liquidationRate({ ...shock, C: 0.3 })).toBeCloseTo(0.1234136924, 6);
  });
});

// Rows of docs/scenario-calculations.csv. Quoted cells can hold commas and doubled quotes.
function parseCsv(text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) =>
        (m[1] ?? m[2]).replaceAll('""', '"'),
      ),
    );
  return rows.slice(1).map((r) => Object.fromEntries(rows[0].map((key, i) => [key, r[i]])));
}

const csv = readFileSync(
  new URL("../../../docs/scenario-calculations.csv", import.meta.url),
  "utf8",
);
const NUMBERS = "N rFix rFloat T h C fMM rFloor tFloor rMark TRem sigmaD".split(" ");
const OUTPUTS = {
  dailyRange: engine.dailyRange,
  liquidationRate: engine.liquidationRate,
  liquidationPenaltyLow: (p) => engine.liquidationPenalty(p).low,
  liquidationPenaltyHigh: (p) => engine.liquidationPenalty(p).high,
};

describe("scenario calculations: daily range, liquidation rate and penalty", () => {
  const rows = parseCsv(csv);
  it("reads all twelve scenarios", () => expect(rows).toHaveLength(12));

  for (const row of rows) {
    const p = { side: row.side };
    for (const key of NUMBERS) if (row[key] !== "") p[key] = Number(row[key]);
    p.TRem ??= p.T; // Files without TRem are at entry.
    for (const [name, run] of Object.entries(OUTPUTS)) {
      if (row[name] === "") continue; // No sigmaD in the worked example, so no daily range.
      it(`${row.file}: ${name} is ${row[name]}`, () => {
        expect(run(p)).toBeCloseTo(Number(row[name]), 8);
      });
    }
  }
});
