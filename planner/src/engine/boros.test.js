import { describe, it, expect } from "vitest";
import * as engine from "./boros.js";

// Every function named in docs/spec.md must exist.
const SPEC_FUNCTIONS = [
  "settlementCount",
  "periodPayment",
  "totalSettlement",
  "fixedLeg",
  "netLockedIn",
  "takerFee",
  "settlementFees",
  "effectiveFixedRate",
  "breakEven",
  "rateSensitivity",
  "dailyRange",
  "unrealisedPnl",
  "margin",
  "cushionAt",
  "liquidationRate",
  "liquidationPenalty",
  "liquidationStatus",
  "liquidationFee",
  "validateInputs",
  "cumulativeBalance",
  "liquidationLevel",
];

describe("engine surface", () => {
  it.each(SPEC_FUNCTIONS)("exports %s", (name) => {
    expect(typeof engine[name]).toBe("function");
  });
});

// Expected values come from the worked example in docs/spec.md. sheet.test.js checks Chengye's sheet.
describe("worked example (docs/spec.md)", () => {
  it("settlementCount(60, 8) is 180", () => {
    expect(engine.settlementCount(60, 8)).toBe(180);
  });
  it("fixedLeg for N=10, rFix=0.06, T=60 is 0.09863", () => {
    expect(engine.fixedLeg({ N: 10, rFix: 0.06, T: 60 })).toBeCloseTo(0.09863, 5);
  });
  it("netLockedIn for N=10, rFix=0.06, fT=0.0005, fS=0.002, E=0.00027, T=60 is 0.09425", () => {
    expect(
      engine.netLockedIn({ N: 10, rFix: 0.06, fT: 0.0005, fS: 0.002, E: 0.00027, T: 60 }),
    ).toBeCloseTo(0.09425, 5);
  });
  it("takerFee({N: 10, fT: 0.0005, T: 60}) is about 0.00082", () => {
    expect(engine.takerFee({ N: 10, fT: 0.0005, T: 60 })).toBeCloseTo(0.00082, 5);
  });
  it("settlementFees({N: 10, fS: 0.002, T: 60}) is about 0.00329", () => {
    expect(engine.settlementFees({ N: 10, fS: 0.002, T: 60 })).toBeCloseTo(0.00329, 5);
  });
  it("effectiveFixedRate({rFix: 0.06, fT: 0.0005, fS: 0.002, E: 0.00027, N: 10, T: 60}) is about 0.0573", () => {
    expect(
      engine.effectiveFixedRate({ rFix: 0.06, fT: 0.0005, fS: 0.002, E: 0.00027, N: 10, T: 60 }),
    ).toBeCloseTo(0.0573, 4);
  });
  it("rateSensitivity for N=10, TRem=60 is about 0.01644", () => {
    expect(engine.rateSensitivity({ N: 10, TRem: 60 })).toBeCloseTo(0.01644, 5);
  });
  it("margin (IM) for fIM=1.5, N=10, TRem=60, tFloor=7, rMark=0.06, rFloor=0.08 is 0.19726", () => {
    expect(
      engine.margin({ factor: 1.5, N: 10, TRem: 60, tFloor: 7, rMark: 0.06, rFloor: 0.08 }),
    ).toBeCloseTo(0.19726, 5);
  });
  it("margin (MM) for fMM=0.99, N=10, TRem=59, tFloor=7, rMark=0.16, rFloor=0.08 is 0.25604", () => {
    expect(
      engine.margin({ factor: 0.99, N: 10, TRem: 59, tFloor: 7, rMark: 0.16, rFloor: 0.08 }),
    ).toBeCloseTo(0.25604, 5);
  });
  it("unrealisedPnl for a short after a 6% to 16% jump with 59 days left is -0.16164", () => {
    expect(
      engine.unrealisedPnl({ side: "short", N: 10, rFix: 0.06, rMark: 0.16, TRem: 59 }),
    ).toBeCloseTo(-0.16164, 5);
  });
  it("liquidationRate for a short with C=1 is about 0.341", () => {
    expect(
      engine.liquidationRate({
        side: "short",
        N: 10,
        rFix: 0.06,
        C: 1,
        TRem: 59,
        fMM: 0.99,
        tFloor: 7,
        rFloor: 0.08,
      }),
    ).toBeCloseTo(0.341, 3);
  });
  it("liquidationRate for a short with C=0.3 is about 0.123", () => {
    expect(
      engine.liquidationRate({
        side: "short",
        N: 10,
        rFix: 0.06,
        C: 0.3,
        TRem: 59,
        fMM: 0.99,
        tFloor: 7,
        rFloor: 0.08,
      }),
    ).toBeCloseTo(0.123, 3);
  });
});

// The spec's shock table: mark 6% to 16% with 59 days left, for 1 ETH and 0.3 ETH of collateral.
describe("worked example cushion after the shock (docs/spec.md)", () => {
  const shock = {
    side: "short",
    N: 10,
    rFix: 0.06,
    rMark: 0.16,
    TRem: 59,
    fMM: 0.99,
    tFloor: 7,
    rFloor: 0.08,
  };
  // To 4 dp, because each expected value subtracts two numbers the spec has already rounded.
  it("cushionAt with C=1 is 0.83836 - 0.25604, so the position is safe", () => {
    expect(engine.cushionAt({ ...shock, C: 1 })).toBeCloseTo(0.83836 - 0.25604, 4);
  });
  it("cushionAt with C=0.3 is 0.13836 - 0.25604, so the position is liquidated", () => {
    expect(engine.cushionAt({ ...shock, C: 0.3 })).toBeCloseTo(0.13836 - 0.25604, 4);
  });
});

describe("Boros docs cross-check", () => {
  it("rateSensitivity for N=1000, TRem=60 is about 1.64", () => {
    expect(engine.rateSensitivity({ N: 1000, TRem: 60 })).toBeCloseTo(1.64, 2);
  });
});

describe("settlementCount", () => {
  it("settlementCount throws when T or h is not a finite number", () => {
    expect(() => engine.settlementCount("60", 8)).toThrow("T must be a finite number");
    expect(() => engine.settlementCount(NaN, 8)).toThrow("T must be a finite number");
    expect(() => engine.settlementCount(Infinity, 8)).toThrow("T must be a finite number");
    expect(() => engine.settlementCount(60, undefined)).toThrow("h must be a finite number");
    expect(() => engine.settlementCount(60, NaN)).toThrow("h must be a finite number");
    expect(() => engine.settlementCount(60, Infinity)).toThrow("h must be a finite number");
  });
  it("settlementCount throws when T or h is zero or below", () => {
    expect(() => engine.settlementCount(0, 8)).toThrow("T must be positive");
    expect(() => engine.settlementCount(-60, 8)).toThrow("T must be positive");
    expect(() => engine.settlementCount(60, 0)).toThrow("h must be positive");
    expect(() => engine.settlementCount(60, -8)).toThrow("h must be positive");
  });
  it("settlementCount throws when 24T/h is not whole", () => {
    expect(() => engine.settlementCount(59.8333, 8)).toThrow("not whole");
    expect(() => engine.settlementCount(1, 7)).toThrow("not whole");
  });
  it("settlementCount throws when the count rounds to zero", () => {
    expect(() => engine.settlementCount(1e-10, 8)).toThrow("too small");
  });
  it("settlementCount allows part days when 24T/h is whole", () => {
    expect(engine.settlementCount(60.5, 12)).toBe(121);
  });
});

describe("periodPayment", () => {
  // Spec inputs with funding above the fixed rate. Each test changes one input with { ...base, input: value }.
  const base = { side: "long", N: 10, rFix: 0.06, rFloat: 0.08, h: 8 };
  it("periodPayment throws when any input is not a finite number", () => {
    expect(() => engine.periodPayment({ ...base, N: "10" })).toThrow("N must be a finite number");
    expect(() => engine.periodPayment({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.periodPayment({ ...base, rFix: undefined })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.periodPayment({ ...base, rFix: NaN })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.periodPayment({ ...base, rFloat: null })).toThrow(
      "rFloat must be a finite number",
    );
    expect(() => engine.periodPayment({ ...base, rFloat: Infinity })).toThrow(
      "rFloat must be a finite number",
    );
    expect(() => engine.periodPayment({ ...base, h: NaN })).toThrow("h must be a finite number");
  });
  it("periodPayment throws when N or h is zero or below", () => {
    expect(() => engine.periodPayment({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.periodPayment({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.periodPayment({ ...base, h: 0 })).toThrow("h must be positive");
    expect(() => engine.periodPayment({ ...base, h: -8 })).toThrow("h must be positive");
  });
  it("periodPayment throws when side is not long or short", () => {
    expect(() => engine.periodPayment({ ...base, side: "invalid" })).toThrow(
      "side must be 'long' or 'short'",
    );
    expect(() => engine.periodPayment({ ...base, side: undefined })).toThrow(
      "side must be 'long' or 'short'",
    );
  });
  it("periodPayment is zero when rFloat = rFix", () => {
    expect(engine.periodPayment({ ...base, rFloat: base.rFix })).toBeCloseTo(0, 10);
    expect(engine.periodPayment({ ...base, side: "short", rFloat: base.rFix })).toBeCloseTo(0, 10);
  });
  it("periodPayment for long and short are negatives of each other", () => {
    expect(engine.periodPayment(base)).toBe(-engine.periodPayment({ ...base, side: "short" }));
  });
  it("periodPayment: long receives when rFloat > rFix, short receives when rFloat < rFix", () => {
    expect(engine.periodPayment(base)).toBeGreaterThan(0);
    expect(engine.periodPayment({ ...base, side: "short" })).toBeLessThan(0);
    expect(engine.periodPayment({ ...base, rFloat: 0.04 })).toBeLessThan(0);
    expect(engine.periodPayment({ ...base, side: "short", rFloat: 0.04 })).toBeGreaterThan(0);
  });
  it("periodPayment scales with N and h", () => {
    const one = engine.periodPayment(base);
    expect(engine.periodPayment({ ...base, N: 20 })).toBeCloseTo(2 * one, 12);
    expect(engine.periodPayment({ ...base, h: 16 })).toBeCloseTo(2 * one, 12);
  });
  it("periodPayment allows negative rates (scenario 3: funding flips negative)", () => {
    expect(() => engine.periodPayment({ ...base, rFloat: -0.05 })).not.toThrow();
    expect(() => engine.periodPayment({ ...base, rFix: -0.02 })).not.toThrow();
    // A short receives fixed and pays floating, so it gains when funding goes negative.
    expect(engine.periodPayment({ ...base, side: "short", rFloat: -0.05 })).toBeGreaterThan(0);
  });
});

describe("totalSettlement", () => {
  // Worked example inputs with a short illustrative path, not market data.
  // Each test changes one input with { ...base, input: value }.
  const base = { side: "long", N: 10, rFix: 0.06, rFloatPath: [0.08, 0.05, 0.07], h: 8 };
  it("totalSettlement throws when rFloatPath is not an array", () => {
    expect(() => engine.totalSettlement({ ...base, rFloatPath: 0.06 })).toThrow(
      "rFloatPath must be an array",
    );
    expect(() => engine.totalSettlement({ ...base, rFloatPath: undefined })).toThrow(
      "rFloatPath must be an array",
    );
  });
  it("totalSettlement throws when rFloatPath is empty", () => {
    expect(() => engine.totalSettlement({ ...base, rFloatPath: [] })).toThrow(
      "rFloatPath must not be empty",
    );
  });
  it("totalSettlement throws when a rate in the path is not a finite number, naming its index", () => {
    expect(() => engine.totalSettlement({ ...base, rFloatPath: [0.08, NaN] })).toThrow(
      "rFloat at index 1 must be a finite number",
    );
    expect(() => engine.totalSettlement({ ...base, rFloatPath: [0.06, "0.06"] })).toThrow(
      "rFloat at index 1 must be a finite number",
    );
    expect(() => engine.totalSettlement({ ...base, rFloatPath: [null, 0.06] })).toThrow(
      "rFloat at index 0 must be a finite number",
    );
  });
  it("totalSettlement throws when side is not long or short, naming totalSettlement", () => {
    expect(() => engine.totalSettlement({ ...base, side: "invalid" })).toThrow(
      "totalSettlement: side must be 'long' or 'short'",
    );
    expect(() => engine.totalSettlement({ ...base, side: undefined })).toThrow(
      "totalSettlement: side must be 'long' or 'short'",
    );
  });
  it("totalSettlement throws when N, rFix or h is not a finite number, naming totalSettlement", () => {
    expect(() => engine.totalSettlement({ ...base, N: NaN })).toThrow(
      "totalSettlement: N must be a finite number",
    );
    expect(() => engine.totalSettlement({ ...base, N: Infinity })).toThrow(
      "totalSettlement: N must be a finite number",
    );
    expect(() => engine.totalSettlement({ ...base, rFix: undefined })).toThrow(
      "totalSettlement: rFix must be a finite number",
    );
    expect(() => engine.totalSettlement({ ...base, rFix: NaN })).toThrow(
      "totalSettlement: rFix must be a finite number",
    );
    expect(() => engine.totalSettlement({ ...base, h: NaN })).toThrow(
      "totalSettlement: h must be a finite number",
    );
    expect(() => engine.totalSettlement({ ...base, h: Infinity })).toThrow(
      "totalSettlement: h must be a finite number",
    );
  });
  it("totalSettlement throws when N or h is zero or below, naming totalSettlement", () => {
    expect(() => engine.totalSettlement({ ...base, N: 0 })).toThrow(
      "totalSettlement: N must be positive",
    );
    expect(() => engine.totalSettlement({ ...base, N: -10 })).toThrow(
      "totalSettlement: N must be positive",
    );
    expect(() => engine.totalSettlement({ ...base, h: 0 })).toThrow(
      "totalSettlement: h must be positive",
    );
    expect(() => engine.totalSettlement({ ...base, h: -8 })).toThrow(
      "totalSettlement: h must be positive",
    );
  });
  it("totalSettlement allows negative rates in the path", () => {
    expect(() => engine.totalSettlement({ ...base, rFloatPath: [0.06, -0.05] })).not.toThrow();
  });
  it("totalSettlement is about 0 when every rFloat equals rFix", () => {
    const rFloatPath = [0.06, 0.06, 0.06];
    expect(engine.totalSettlement({ ...base, rFloatPath })).toBeCloseTo(0, 10);
    expect(engine.totalSettlement({ ...base, side: "short", rFloatPath })).toBeCloseTo(0, 10);
  });
  it("totalSettlement is about 0 when the rates cancel around rFix", () => {
    expect(engine.totalSettlement({ ...base, rFloatPath: [0.08, 0.04] })).toBeCloseTo(0, 10);
  });
  it("totalSettlement for long and short add to about 0", () => {
    const longTotal = engine.totalSettlement(base);
    const shortTotal = engine.totalSettlement({ ...base, side: "short" });
    expect(longTotal + shortTotal).toBeCloseTo(0, 10);
  });
  it("totalSettlement is positive for long and negative for short when every rFloat > rFix", () => {
    const rFloatPath = [0.07, 0.08, 0.09];
    expect(engine.totalSettlement({ ...base, rFloatPath })).toBeGreaterThan(0);
    expect(engine.totalSettlement({ ...base, side: "short", rFloatPath })).toBeLessThan(0);
  });
  it("totalSettlement for a long with zero floating rate to maturity is minus fixedLeg", () => {
    // Worked example: T = 60, h = 8, so one zero rate per settlement to maturity.
    const rFloatPath = new Array(engine.settlementCount(60, 8)).fill(0);
    expect(engine.totalSettlement({ ...base, rFloatPath })).toBeCloseTo(
      -engine.fixedLeg({ N: 10, rFix: 0.06, T: 60 }),
      10,
    );
  });
});

describe("fixedLeg", () => {
  // Worked example inputs. Each test changes one input with { ...base, input: value }.
  const base = { N: 10, rFix: 0.06, T: 60 };
  it("fixedLeg throws when N, rFix or T is not a finite number", () => {
    expect(() => engine.fixedLeg({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.fixedLeg({ ...base, N: Infinity })).toThrow("N must be a finite number");
    expect(() => engine.fixedLeg({ ...base, rFix: undefined })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.fixedLeg({ ...base, rFix: null })).toThrow("rFix must be a finite number");
    expect(() => engine.fixedLeg({ ...base, rFix: NaN })).toThrow("rFix must be a finite number");
    expect(() => engine.fixedLeg({ ...base, rFix: Infinity })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.fixedLeg({ ...base, T: NaN })).toThrow("T must be a finite number");
    expect(() => engine.fixedLeg({ ...base, T: Infinity })).toThrow("T must be a finite number");
  });
  it("fixedLeg throws when N or T is zero or below", () => {
    expect(() => engine.fixedLeg({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.fixedLeg({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.fixedLeg({ ...base, T: 0 })).toThrow("T must be positive");
    expect(() => engine.fixedLeg({ ...base, T: -60 })).toThrow("T must be positive");
  });
  it("fixedLeg is about 0 when rFix is 0", () => {
    expect(engine.fixedLeg({ ...base, rFix: 0 })).toBeCloseTo(0, 10);
  });
  it("fixedLeg allows a negative rFix and flips sign", () => {
    const positive = engine.fixedLeg(base);
    const negative = engine.fixedLeg({ ...base, rFix: -0.06 });
    expect(negative).toBeLessThan(0);
    expect(negative).toBeCloseTo(-positive, 10);
  });
});

describe("netLockedIn", () => {
  // Worked example inputs. Each test changes one input with { ...base, input: value }.
  const base = { N: 10, rFix: 0.06, fT: 0.0005, fS: 0.002, E: 0.00027, T: 60 };
  it("netLockedIn throws when N, rFix, fT, fS, E or T is not a finite number", () => {
    expect(() => engine.netLockedIn({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.netLockedIn({ ...base, N: Infinity })).toThrow("N must be a finite number");
    expect(() => engine.netLockedIn({ ...base, rFix: NaN })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.netLockedIn({ ...base, rFix: Infinity })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.netLockedIn({ ...base, fT: NaN })).toThrow("fT must be a finite number");
    expect(() => engine.netLockedIn({ ...base, fS: Infinity })).toThrow(
      "fS must be a finite number",
    );
    expect(() => engine.netLockedIn({ ...base, E: undefined })).toThrow(
      "E must be a finite number",
    );
    expect(() => engine.netLockedIn({ ...base, E: null })).toThrow("E must be a finite number");
    expect(() => engine.netLockedIn({ ...base, T: NaN })).toThrow("T must be a finite number");
    expect(() => engine.netLockedIn({ ...base, T: Infinity })).toThrow("T must be a finite number");
  });
  it("netLockedIn throws when N or T is zero or below", () => {
    expect(() => engine.netLockedIn({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.netLockedIn({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.netLockedIn({ ...base, T: 0 })).toThrow("T must be positive");
    expect(() => engine.netLockedIn({ ...base, T: -60 })).toThrow("T must be positive");
  });
  it("netLockedIn throws when fT, fS or E is negative", () => {
    expect(() => engine.netLockedIn({ ...base, fT: -0.0005 })).toThrow("fT must be non-negative");
    expect(() => engine.netLockedIn({ ...base, fS: -0.002 })).toThrow("fS must be non-negative");
    expect(() => engine.netLockedIn({ ...base, E: -0.00027 })).toThrow("E must be non-negative");
  });
  it("netLockedIn equals fixedLeg when every fee is zero", () => {
    const { N, rFix, T } = base;
    expect(engine.netLockedIn({ ...base, fT: 0, fS: 0, E: 0 })).toBeCloseTo(
      engine.fixedLeg({ N, rFix, T }),
      10,
    );
  });
  it("netLockedIn equals fixedLeg minus takerFee, settlementFees and E", () => {
    const { N, rFix, fT, fS, E, T } = base;
    const parts =
      engine.fixedLeg({ N, rFix, T }) -
      engine.takerFee({ N, fT, T }) -
      engine.settlementFees({ N, fS, T }) -
      E;
    expect(engine.netLockedIn(base)).toBeCloseTo(parts, 10);
  });
  it("netLockedIn matches effectiveFixedRate when scaled by 365 / (N T)", () => {
    const { N, T } = base;
    expect((engine.netLockedIn(base) / N) * (365 / T)).toBeCloseTo(
      engine.effectiveFixedRate(base),
      10,
    );
  });
  it("netLockedIn can be negative when rFix is below the fees, without throwing", () => {
    expect(engine.netLockedIn({ ...base, rFix: 0.001 })).toBeLessThan(0);
    expect(engine.netLockedIn({ ...base, rFix: -0.02 })).toBeLessThan(0);
  });
});

describe("takerFee", () => {
  // Worked example inputs. Each test changes one input with { ...base, input: value }.
  const base = { N: 10, fT: 0.0005, T: 60 };
  it("takerFee throws when N, fT or T is not a finite number", () => {
    expect(() => engine.takerFee({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.takerFee({ ...base, N: Infinity })).toThrow("N must be a finite number");
    expect(() => engine.takerFee({ ...base, fT: undefined })).toThrow("fT must be a finite number");
    expect(() => engine.takerFee({ ...base, fT: NaN })).toThrow("fT must be a finite number");
    expect(() => engine.takerFee({ ...base, fT: Infinity })).toThrow("fT must be a finite number");
    expect(() => engine.takerFee({ ...base, T: NaN })).toThrow("T must be a finite number");
    expect(() => engine.takerFee({ ...base, T: Infinity })).toThrow("T must be a finite number");
  });
  it("takerFee throws when N or T is zero or below", () => {
    expect(() => engine.takerFee({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.takerFee({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.takerFee({ ...base, T: 0 })).toThrow("T must be positive");
    expect(() => engine.takerFee({ ...base, T: -60 })).toThrow("T must be positive");
  });
  it("takerFee throws when fT is negative", () => {
    expect(() => engine.takerFee({ ...base, fT: -0.0005 })).toThrow("fT must be non-negative");
  });
  it("takerFee allows a zero fee rate and returns about 0", () => {
    expect(engine.takerFee({ ...base, fT: 0 })).toBeCloseTo(0, 10);
  });
});

describe("settlementFees", () => {
  // Worked example inputs. Each test changes one input with { ...base, input: value }.
  const base = { N: 10, fS: 0.002, T: 60 };
  it("settlementFees throws when N, fS or T is not a finite number", () => {
    expect(() => engine.settlementFees({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.settlementFees({ ...base, N: Infinity })).toThrow(
      "N must be a finite number",
    );
    expect(() => engine.settlementFees({ ...base, fS: undefined })).toThrow(
      "fS must be a finite number",
    );
    expect(() => engine.settlementFees({ ...base, fS: NaN })).toThrow("fS must be a finite number");
    expect(() => engine.settlementFees({ ...base, fS: Infinity })).toThrow(
      "fS must be a finite number",
    );
    expect(() => engine.settlementFees({ ...base, T: NaN })).toThrow("T must be a finite number");
    expect(() => engine.settlementFees({ ...base, T: Infinity })).toThrow(
      "T must be a finite number",
    );
  });
  it("settlementFees throws when N or T is zero or below", () => {
    expect(() => engine.settlementFees({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.settlementFees({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.settlementFees({ ...base, T: 0 })).toThrow("T must be positive");
    expect(() => engine.settlementFees({ ...base, T: -60 })).toThrow("T must be positive");
  });
  it("settlementFees throws when fS is negative", () => {
    expect(() => engine.settlementFees({ ...base, fS: -0.002 })).toThrow("fS must be non-negative");
  });
  it("settlementFees allows a zero fee rate and returns about 0", () => {
    expect(engine.settlementFees({ ...base, fS: 0 })).toBeCloseTo(0, 10);
  });
});

describe("effectiveFixedRate", () => {
  // Worked example inputs. Each test changes one input with { ...base, input: value }.
  const base = { rFix: 0.06, fT: 0.0005, fS: 0.002, E: 0.00027, N: 10, T: 60 };

  it("effectiveFixedRate throws when rFix is NaN, null or infinite", () => {
    expect(() => engine.effectiveFixedRate({ ...base, rFix: NaN })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, rFix: null })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, rFix: Infinity })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, rFix: -Infinity })).toThrow(
      "rFix must be a finite number",
    );
  });
  it("effectiveFixedRate throws when N is zero or below", () => {
    expect(() => engine.effectiveFixedRate({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.effectiveFixedRate({ ...base, N: -10 })).toThrow("N must be positive");
  });
  it("effectiveFixedRate throws when T is zero or below", () => {
    expect(() => engine.effectiveFixedRate({ ...base, T: 0 })).toThrow("T must be positive");
    expect(() => engine.effectiveFixedRate({ ...base, T: -60 })).toThrow("T must be positive");
  });
  it("effectiveFixedRate throws when fT or fS is negative", () => {
    expect(() => engine.effectiveFixedRate({ ...base, fT: -0.0005 })).toThrow(
      "fT must be non-negative",
    );
    expect(() => engine.effectiveFixedRate({ ...base, fS: -0.002 })).toThrow(
      "fS must be non-negative",
    );
  });
  it("effectiveFixedRate throws when E is missing, null or negative", () => {
    expect(() => engine.effectiveFixedRate({ ...base, E: undefined })).toThrow(
      "E must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, E: null })).toThrow(
      "E must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, E: -0.00027 })).toThrow(
      "E must be non-negative",
    );
  });
  it("effectiveFixedRate throws when N, T, fT or fS is not a finite number", () => {
    expect(() => engine.effectiveFixedRate({ ...base, N: NaN })).toThrow(
      "N must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, N: Infinity })).toThrow(
      "N must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, T: NaN })).toThrow(
      "T must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, T: Infinity })).toThrow(
      "T must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, fT: undefined })).toThrow(
      "fT must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, fT: NaN })).toThrow(
      "fT must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, fS: undefined })).toThrow(
      "fS must be a finite number",
    );
    expect(() => engine.effectiveFixedRate({ ...base, fS: Infinity })).toThrow(
      "fS must be a finite number",
    );
  });
  it("effectiveFixedRate allows a zero entrance fee", () => {
    expect(() => engine.effectiveFixedRate({ ...base, E: 0 })).not.toThrow();
  });
  it("effectiveFixedRate allows a negative rFix and returns a negative rate, without throwing", () => {
    expect(engine.effectiveFixedRate({ ...base, rFix: -0.02 })).toBeLessThan(0);
  });
});

describe("breakEven", () => {
  // Worked example inputs. Each test changes one input with { ...base, input: value }.
  const base = { rFix: 0.06, fT: 0.0005, fS: 0.002, E: 0.00027, N: 10, T: 60 };

  // Input checks
  for (const field of ["rFix", "fT", "fS", "E", "N", "T"]) {
    it(`breakEven throws when ${field} is not a finite number`, () => {
      for (const value of [NaN, Infinity, undefined, null, "1"]) {
        expect(() => engine.breakEven({ ...base, [field]: value })).toThrow(
          `breakEven: ${field} must be a finite number`,
        );
      }
    });
  }
  for (const field of ["N", "T"]) {
    it(`breakEven throws when ${field} is zero or below`, () => {
      for (const value of [0, -1]) {
        expect(() => engine.breakEven({ ...base, [field]: value })).toThrow(
          `breakEven: ${field} must be positive`,
        );
      }
    });
  }
  for (const field of ["fT", "fS", "E"]) {
    it(`breakEven throws when ${field} is negative and allows 0`, () => {
      expect(() => engine.breakEven({ ...base, [field]: -0.001 })).toThrow(
        `breakEven: ${field} must be non-negative`,
      );
      expect(() => engine.breakEven({ ...base, [field]: 0 })).not.toThrow();
    });
  }

  // Worked out by hand from the spec's inputs:
  // 0.06 + 0.0005 + 0.002 + 365 x 0.00027 / (10 x 60) = 0.0625 + 0.00016425
  it("breakEven for the worked example inputs is 0.06266425", () => {
    expect(engine.breakEven(base)).toBeCloseTo(0.06266425, 9);
  });
  it("breakEven with no fees is the fixed rate, including a negative one", () => {
    const noFees = { ...base, fT: 0, fS: 0, E: 0 };
    expect(engine.breakEven(noFees)).toBeCloseTo(0.06, 12);
    expect(engine.breakEven({ ...noFees, rFix: -0.02 })).toBeCloseTo(-0.02, 12);
  });

  // Consistency with the other engine functions
  it("a long that receives breakEven at every settlement earns exactly its fees", () => {
    const rFloatPath = Array(180).fill(engine.breakEven(base));
    const received = engine.totalSettlement({ ...base, side: "long", rFloatPath, h: 8 });
    const fees = engine.takerFee(base) + engine.settlementFees(base) + base.E;
    expect(received).toBeCloseTo(fees, 12);
  });
  it("breakEven is as far above rFix as effectiveFixedRate is below it", () => {
    expect(engine.breakEven(base) - base.rFix).toBeCloseTo(
      base.rFix - engine.effectiveFixedRate(base),
      12,
    );
  });
});

describe("rateSensitivity", () => {
  // Worked example inputs. Each test changes one input with { ...base, input: value }.
  const base = { N: 10, TRem: 60 };

  it("rateSensitivity throws when N or TRem is not a finite number", () => {
    expect(() => engine.rateSensitivity({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.rateSensitivity({ ...base, N: Infinity })).toThrow(
      "N must be a finite number",
    );
    expect(() => engine.rateSensitivity({ ...base, N: undefined })).toThrow(
      "N must be a finite number",
    );
    expect(() => engine.rateSensitivity({ ...base, N: null })).toThrow("N must be a finite number");
    expect(() => engine.rateSensitivity({ ...base, TRem: NaN })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.rateSensitivity({ ...base, TRem: Infinity })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.rateSensitivity({ ...base, TRem: undefined })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.rateSensitivity({ ...base, TRem: null })).toThrow(
      "TRem must be a finite number",
    );
  });
  it("rateSensitivity throws when N or TRem is zero or below", () => {
    expect(() => engine.rateSensitivity({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.rateSensitivity({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.rateSensitivity({ ...base, TRem: 0 })).toThrow("TRem must be positive");
    expect(() => engine.rateSensitivity({ ...base, TRem: -60 })).toThrow("TRem must be positive");
  });
});

describe("dailyRange", () => {
  // Valid inputs for the check tests only. sigmaD comes from history (spec inputs table),
  // so 0.1 is a placeholder, not a market value.
  const base = { N: 10, TRem: 60, sigmaD: 0.1 };

  it("dailyRange throws when N, TRem or sigmaD is not a finite number", () => {
    expect(() => engine.dailyRange({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.dailyRange({ ...base, N: Infinity })).toThrow("N must be a finite number");
    expect(() => engine.dailyRange({ ...base, N: undefined })).toThrow("N must be a finite number");
    expect(() => engine.dailyRange({ ...base, N: null })).toThrow("N must be a finite number");
    expect(() => engine.dailyRange({ ...base, TRem: NaN })).toThrow("TRem must be a finite number");
    expect(() => engine.dailyRange({ ...base, TRem: Infinity })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.dailyRange({ ...base, TRem: undefined })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.dailyRange({ ...base, TRem: null })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.dailyRange({ ...base, sigmaD: NaN })).toThrow(
      "sigmaD must be a finite number",
    );
    expect(() => engine.dailyRange({ ...base, sigmaD: Infinity })).toThrow(
      "sigmaD must be a finite number",
    );
    expect(() => engine.dailyRange({ ...base, sigmaD: undefined })).toThrow(
      "sigmaD must be a finite number",
    );
    expect(() => engine.dailyRange({ ...base, sigmaD: null })).toThrow(
      "sigmaD must be a finite number",
    );
  });
  it("dailyRange throws when N or TRem is zero or below", () => {
    expect(() => engine.dailyRange({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.dailyRange({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.dailyRange({ ...base, TRem: 0 })).toThrow("TRem must be positive");
    expect(() => engine.dailyRange({ ...base, TRem: -60 })).toThrow("TRem must be positive");
  });
  it("dailyRange throws when sigmaD is negative", () => {
    expect(() => engine.dailyRange({ ...base, sigmaD: -0.1 })).toThrow(
      "sigmaD must be non-negative",
    );
  });
  it("dailyRange allows sigmaD = 0 and returns about 0", () => {
    expect(engine.dailyRange({ ...base, sigmaD: 0 })).toBeCloseTo(0, 10);
  });
});

describe("unrealisedPnl", () => {
  // Worked example shock inputs. Each test changes one input with { ...base, input: value }.
  const base = { side: "short", N: 10, rFix: 0.06, rMark: 0.16, TRem: 59 };

  it("unrealisedPnl throws when side is not 'long' or 'short'", () => {
    expect(() => engine.unrealisedPnl({ ...base, side: "invalid" })).toThrow(
      "side must be 'long' or 'short'",
    );
    expect(() => engine.unrealisedPnl({ ...base, side: undefined })).toThrow(
      "side must be 'long' or 'short'",
    );
  });
  it("unrealisedPnl throws when N, rFix, rMark or TRem is not a finite number", () => {
    expect(() => engine.unrealisedPnl({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.unrealisedPnl({ ...base, rFix: Infinity })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.unrealisedPnl({ ...base, rMark: NaN })).toThrow(
      "rMark must be a finite number",
    );
    expect(() => engine.unrealisedPnl({ ...base, rMark: undefined })).toThrow(
      "rMark must be a finite number",
    );
    expect(() => engine.unrealisedPnl({ ...base, TRem: Infinity })).toThrow(
      "TRem must be a finite number",
    );
  });
  it("unrealisedPnl throws when N or TRem is zero or below", () => {
    expect(() => engine.unrealisedPnl({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.unrealisedPnl({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.unrealisedPnl({ ...base, TRem: 0 })).toThrow("TRem must be positive");
    expect(() => engine.unrealisedPnl({ ...base, TRem: -60 })).toThrow("TRem must be positive");
  });
  it("unrealisedPnl is about 0 when rMark equals rFix", () => {
    expect(engine.unrealisedPnl({ ...base, rMark: 0.06 })).toBeCloseTo(0, 10);
  });
  it("unrealisedPnl for long is minus short (mirror)", () => {
    const short = engine.unrealisedPnl(base);
    const long = engine.unrealisedPnl({ ...base, side: "long" });
    expect(long).toBeCloseTo(-short, 10);
  });
  it("unrealisedPnl: short loses and long gains when rMark rises above rFix", () => {
    expect(engine.unrealisedPnl(base)).toBeLessThan(0);
    expect(engine.unrealisedPnl({ ...base, side: "long" })).toBeGreaterThan(0);
  });
  it("unrealisedPnl: short gains and long loses when rMark falls below rFix", () => {
    expect(engine.unrealisedPnl({ ...base, rMark: 0.02 })).toBeGreaterThan(0);
    expect(engine.unrealisedPnl({ ...base, side: "long", rMark: 0.02 })).toBeLessThan(0);
  });
  it("unrealisedPnl allows negative rFix and rMark", () => {
    expect(() => engine.unrealisedPnl({ ...base, rFix: -0.02, rMark: -0.05 })).not.toThrow();
    expect(engine.unrealisedPnl({ ...base, rFix: -0.02, rMark: -0.05 })).toBeGreaterThan(0);
  });
});

describe("margin", () => {
  // Worked example MM inputs after the shock. Each test changes one input with { ...base, input: value }.
  const base = { factor: 0.99, N: 10, TRem: 59, tFloor: 7, rMark: 0.16, rFloor: 0.08 };

  it("margin throws when any input is not a finite number", () => {
    expect(() => engine.margin({ ...base, factor: NaN })).toThrow("factor must be a finite number");
    expect(() => engine.margin({ ...base, N: Infinity })).toThrow("N must be a finite number");
    expect(() => engine.margin({ ...base, TRem: NaN })).toThrow("TRem must be a finite number");
    expect(() => engine.margin({ ...base, tFloor: Infinity })).toThrow(
      "tFloor must be a finite number",
    );
    expect(() => engine.margin({ ...base, rMark: NaN })).toThrow("rMark must be a finite number");
    expect(() => engine.margin({ ...base, rMark: undefined })).toThrow(
      "rMark must be a finite number",
    );
    expect(() => engine.margin({ ...base, rFloor: undefined })).toThrow(
      "rFloor must be a finite number",
    );
    expect(() => engine.margin({ ...base, rFloor: null })).toThrow(
      "rFloor must be a finite number",
    );
  });
  it("margin throws when factor, N or TRem is zero or below", () => {
    expect(() => engine.margin({ ...base, factor: 0 })).toThrow("factor must be positive");
    expect(() => engine.margin({ ...base, factor: -0.99 })).toThrow("factor must be positive");
    expect(() => engine.margin({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.margin({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.margin({ ...base, TRem: 0 })).toThrow("TRem must be positive");
    expect(() => engine.margin({ ...base, TRem: -59 })).toThrow("TRem must be positive");
  });
  it("margin throws when tFloor or rFloor is negative", () => {
    expect(() => engine.margin({ ...base, tFloor: -7 })).toThrow("tFloor must be non-negative");
    expect(() => engine.margin({ ...base, rFloor: -0.08 })).toThrow("rFloor must be non-negative");
  });
  it("margin allows rMark = 0 and uses the rate floor", () => {
    expect(() => engine.margin({ ...base, rMark: 0 })).not.toThrow();
    expect(engine.margin({ ...base, rMark: 0 })).toBeCloseTo(
      engine.margin({ ...base, rMark: base.rFloor }),
      10,
    );
  });
  it("margin allows a negative rMark and uses its absolute value", () => {
    expect(engine.margin({ ...base, rMark: -0.16 })).toBeCloseTo(engine.margin(base), 10);
    expect(engine.margin({ ...base, rMark: -0.16 })).toBeGreaterThan(0);
  });
  it("margin uses the rate floor when |rMark| is below it, including small negative rates", () => {
    const atFloor = engine.margin({ ...base, rMark: 0.08 });
    expect(engine.margin({ ...base, rMark: 0.02 })).toBeCloseTo(atFloor, 10);
    expect(engine.margin({ ...base, rMark: -0.05 })).toBeCloseTo(atFloor, 10);
  });
  it("margin uses the time floor when TRem is below it", () => {
    const atFloor = engine.margin({ ...base, TRem: 7 });
    expect(engine.margin({ ...base, TRem: 3 })).toBeCloseTo(atFloor, 10);
    expect(engine.margin({ ...base, TRem: 0.5 })).toBeCloseTo(atFloor, 10);
  });
  it("margin rises with |rMark| above the rate floor (MM moves with the mark rate)", () => {
    expect(engine.margin({ ...base, rMark: 0.2 })).toBeGreaterThan(engine.margin(base));
    expect(engine.margin({ ...base, rMark: -0.2 })).toBeGreaterThan(engine.margin(base));
  });
  it("margin scales with the factor, so IM and MM use the same function", () => {
    const im = engine.margin({ ...base, factor: 1.5 });
    const mm = engine.margin({ ...base, factor: 0.99 });
    expect(mm / im).toBeCloseTo(0.99 / 1.5, 10);
  });
  it("margin with zero floors is factor x N x TRem/365 x |rMark|", () => {
    const noFloors = { ...base, tFloor: 0, rFloor: 0 };
    expect(engine.margin({ ...noFloors, rMark: -0.16 })).toBeCloseTo(
      engine.margin({ ...noFloors, rMark: 0.16 }),
      10,
    );
    expect(engine.margin({ ...noFloors, rMark: 0 })).toBeCloseTo(0, 10);
  });
});

describe("cushionAt", () => {
  // Worked example inputs after the shock. Each test changes one input with { ...base, input: value }.
  const base = {
    side: "short",
    N: 10,
    rFix: 0.06,
    C: 1,
    rMark: 0.16,
    TRem: 59,
    fMM: 0.99,
    tFloor: 7,
    rFloor: 0.08,
  };

  // Input checks
  it("cushionAt throws when side is not long or short", () => {
    for (const side of ["buy", undefined]) {
      expect(() => engine.cushionAt({ ...base, side })).toThrow(
        "cushionAt: side must be 'long' or 'short'",
      );
    }
  });
  for (const field of ["N", "rFix", "C", "rMark", "TRem", "fMM", "tFloor", "rFloor"]) {
    it(`cushionAt throws when ${field} is not a finite number`, () => {
      for (const value of [NaN, Infinity, undefined, null, "1"]) {
        expect(() => engine.cushionAt({ ...base, [field]: value })).toThrow(
          `cushionAt: ${field} must be a finite number`,
        );
      }
    });
  }
  for (const field of ["N", "TRem", "fMM"]) {
    it(`cushionAt throws when ${field} is zero or below`, () => {
      for (const value of [0, -1]) {
        expect(() => engine.cushionAt({ ...base, [field]: value })).toThrow(
          `cushionAt: ${field} must be positive`,
        );
      }
    });
  }
  for (const field of ["C", "tFloor", "rFloor"]) {
    it(`cushionAt throws when ${field} is negative and allows 0`, () => {
      expect(() => engine.cushionAt({ ...base, [field]: -1 })).toThrow(
        `cushionAt: ${field} must be non-negative`,
      );
      expect(() => engine.cushionAt({ ...base, [field]: 0 })).not.toThrow();
    });
  }
  it("cushionAt allows negative rFix and rMark", () => {
    expect(() => engine.cushionAt({ ...base, rFix: -0.02, rMark: -0.05 })).not.toThrow();
  });

  // Properties
  it("cushionAt is 0, so not liquidatable, when C equals MM and there is no P&L", () => {
    for (const side of ["short", "long"]) {
      const C = engine.margin({ ...base, factor: base.fMM, rMark: base.rFix });
      expect(engine.cushionAt({ ...base, side, C, rMark: base.rFix })).toBe(0);
    }
  });
  it("cushionAt rises one for one with collateral", () => {
    expect(engine.cushionAt({ ...base, C: 3 }) - engine.cushionAt(base)).toBeCloseTo(2, 12);
  });
  it("cushionAt recomputes MM at the mark rate instead of using the MM at entry", () => {
    const fixedMM = engine.margin({ ...base, factor: base.fMM, rMark: base.rFix });
    const wrong = base.C + engine.unrealisedPnl(base) - fixedMM;
    expect(engine.cushionAt(base)).toBeLessThan(wrong);
  });
  it("cushionAt changes sign at liquidationRate, on both sides", () => {
    for (const side of ["short", "long"]) {
      const p = { ...base, side };
      const outward = side === "short" ? 1 : -1;
      const rate = engine.liquidationRate(p);
      expect(engine.cushionAt({ ...p, rMark: rate + outward * 1e-6 })).toBeLessThan(0);
      expect(engine.cushionAt({ ...p, rMark: rate - outward * 1e-6 })).toBeGreaterThan(0);
    }
  });
  it("cushionAt is the balance minus liquidationLevel now", () => {
    for (const side of ["short", "long"]) {
      const level = engine.liquidationLevel({ ...base, side, h: 8 })[0];
      expect(engine.cushionAt({ ...base, side })).toBeCloseTo(base.C - level, 12);
    }
  });
});

describe("liquidationRate", () => {
  // Worked example inputs after the shock. Each test changes one input with { ...base, input: value }.
  const base = {
    side: "short",
    N: 10,
    rFix: 0.06,
    C: 1,
    TRem: 59,
    fMM: 0.99,
    tFloor: 7,
    rFloor: 0.08,
  };
  it("liquidationRate throws when any input is not a finite number", () => {
    expect(() => engine.liquidationRate({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.liquidationRate({ ...base, TRem: Infinity })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.liquidationRate({ ...base, tFloor: NaN })).toThrow(
      "tFloor must be a finite number",
    );
    expect(() => engine.liquidationRate({ ...base, rFix: Infinity })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.liquidationRate({ ...base, rFix: NaN })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.liquidationRate({ ...base, rFloor: Infinity })).toThrow(
      "rFloor must be a finite number",
    );
    expect(() => engine.liquidationRate({ ...base, rFloor: NaN })).toThrow(
      "rFloor must be a finite number",
    );
    expect(() => engine.liquidationRate({ ...base, C: Infinity })).toThrow(
      "C must be a finite number",
    );
    expect(() => engine.liquidationRate({ ...base, C: NaN })).toThrow("C must be a finite number");
    expect(() => engine.liquidationRate({ ...base, fMM: NaN })).toThrow(
      "fMM must be a finite number",
    );
    expect(() => engine.liquidationRate({ ...base, fMM: Infinity })).toThrow(
      "fMM must be a finite number",
    );
  });
  it("liquidationRate throws when N, TRem or fMM is zero or below", () => {
    expect(() => engine.liquidationRate({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.liquidationRate({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.liquidationRate({ ...base, TRem: 0 })).toThrow("TRem must be positive");
    expect(() => engine.liquidationRate({ ...base, TRem: -60 })).toThrow("TRem must be positive");
    expect(() => engine.liquidationRate({ ...base, fMM: 0 })).toThrow("fMM must be positive");
    expect(() => engine.liquidationRate({ ...base, fMM: -0.99 })).toThrow("fMM must be positive");
  });
  it("liquidationRate throws when tFloor or rFloor is negative", () => {
    expect(() => engine.liquidationRate({ ...base, tFloor: -7 })).toThrow(
      "tFloor must be non-negative",
    );
    expect(() => engine.liquidationRate({ ...base, rFloor: -0.08 })).toThrow(
      "rFloor must be non-negative",
    );
  });
  it("liquidationRate throws when C is negative", () => {
    expect(() => engine.liquidationRate({ ...base, C: -1 })).toThrow("C must be non-negative");
  });

  // Helpers for the cases below. cushionAt is built from the engine's own unrealisedPnl and margin,
  // so the boundary tests check a property, not a number copied from running liquidationRate.
  const cushionAt = (p, r) =>
    p.C +
    engine.unrealisedPnl({ side: p.side, N: p.N, rFix: p.rFix, rMark: r, TRem: p.TRem }) -
    engine.margin({
      factor: p.fMM,
      N: p.N,
      TRem: p.TRem,
      tFloor: p.tFloor,
      rMark: r,
      rFloor: p.rFloor,
    });

  it("liquidationRate throws when side is not long or short", () => {
    expect(() => engine.liquidationRate({ ...base, side: "buy" })).toThrow(
      "side must be 'long' or 'short'",
    );
    expect(() => engine.liquidationRate({ ...base, side: undefined })).toThrow(
      "side must be 'long' or 'short'",
    );
  });

  // Already liquidatable: C is below MM at rFix (MM at entry is 0.12802 with the worked example inputs).
  it("liquidationRate returns null when the position is liquidatable at rFix", () => {
    expect(engine.liquidationRate({ ...base, side: "long", C: 0.1 })).toBeNull();
  });

  // Never liquidatable within the cap: collateral so large the crossing is beyond ±512 points.
  it("liquidationRate returns null when the position is not liquidatable within the cap", () => {
    expect(engine.liquidationRate({ ...base, C: 1e6 })).toBeNull();
    expect(engine.liquidationRate({ ...base, side: "long", C: 1e6 })).toBeNull();
  });

  it("liquidationRate searches up for a short and down for a long", () => {
    expect(engine.liquidationRate(base)).toBeGreaterThan(base.rFix);
    expect(engine.liquidationRate({ ...base, side: "long" })).toBeLessThan(base.rFix);
  });

  it("liquidationRate moves further from rFix as collateral increases", () => {
    expect(engine.liquidationRate({ ...base, C: 2 })).toBeGreaterThan(engine.liquidationRate(base));
    expect(engine.liquidationRate({ ...base, side: "long", C: 2 })).toBeLessThan(
      engine.liquidationRate({ ...base, side: "long" }),
    );
  });

  it("liquidationRate for a short rises when rFix rises", () => {
    expect(engine.liquidationRate({ ...base, rFix: 0.2 })).toBeGreaterThan(
      engine.liquidationRate(base),
    );
  });

  // Boundary: the cushion is below zero at the result, and at or above zero just before it.
  // Cases cover both sides, a crossing inside the rate floor, negative rates and the time floor.
  const boundaryCases = [
    ["short, worked example C = 1", base],
    ["short, worked example C = 0.3", { ...base, C: 0.3 }],
    ["long, worked example inputs", { ...base, side: "long" }],
    ["short, crossing inside the rate floor", { ...base, C: 0.14 }],
    ["long, crossing inside the rate floor", { ...base, side: "long", C: 0.2 }],
    ["short, negative rFix", { ...base, rFix: -0.2 }],
    ["long, crossing below zero", { ...base, side: "long", C: 0.5 }],
    ["short, TRem below tFloor", { ...base, TRem: 3 }],
    ["long, TRem below tFloor", { ...base, side: "long", TRem: 3, C: 0.05 }],
    [
      "long, TRem below tFloor, cushion rises before it falls",
      { ...base, side: "long", rFix: 0.3, TRem: 3, C: 0.1 },
    ],
  ];
  for (const [name, p] of boundaryCases) {
    it(`liquidationRate lands on the boundary: ${name}`, () => {
      const r = engine.liquidationRate(p);
      const d = p.side === "short" ? 1 : -1;
      expect(r).not.toBeNull();
      expect((r - p.rFix) * d).toBeGreaterThanOrEqual(0);
      expect(cushionAt(p, r)).toBeLessThan(0);
      expect(cushionAt(p, r - d * 1e-6)).toBeGreaterThanOrEqual(0);
    });
  }
});

describe("liquidationPenalty", () => {
  // Same inputs as the liquidationRate block. Each test changes one input with { ...base, input: value }.
  const base = {
    side: "short",
    N: 10,
    rFix: 0.06,
    C: 1,
    TRem: 59,
    fMM: 0.99,
    tFloor: 7,
    rFloor: 0.08,
  };
  // MM at the liquidation rate, built from the engine's own functions. The tests below check that the
  // penalty is 25% and 50% of this, a consistency check, not a number copied from running liquidationPenalty.
  const mmAtLiquidation = (p) =>
    engine.margin({
      factor: p.fMM,
      N: p.N,
      TRem: p.TRem,
      tFloor: p.tFloor,
      rMark: engine.liquidationRate(p),
      rFloor: p.rFloor,
    });

  it("liquidationPenalty throws when any input is not a finite number", () => {
    expect(() => engine.liquidationPenalty({ ...base, N: NaN })).toThrow(
      "N must be a finite number",
    );
    expect(() => engine.liquidationPenalty({ ...base, rFix: Infinity })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.liquidationPenalty({ ...base, C: NaN })).toThrow(
      "C must be a finite number",
    );
    expect(() => engine.liquidationPenalty({ ...base, TRem: Infinity })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.liquidationPenalty({ ...base, fMM: undefined })).toThrow(
      "fMM must be a finite number",
    );
    expect(() => engine.liquidationPenalty({ ...base, tFloor: NaN })).toThrow(
      "tFloor must be a finite number",
    );
    expect(() => engine.liquidationPenalty({ ...base, rFloor: null })).toThrow(
      "rFloor must be a finite number",
    );
  });
  it("liquidationPenalty throws when N, TRem or fMM is zero or below", () => {
    expect(() => engine.liquidationPenalty({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.liquidationPenalty({ ...base, TRem: -59 })).toThrow(
      "TRem must be positive",
    );
    expect(() => engine.liquidationPenalty({ ...base, fMM: 0 })).toThrow("fMM must be positive");
  });
  it("liquidationPenalty throws when C, tFloor or rFloor is negative", () => {
    expect(() => engine.liquidationPenalty({ ...base, C: -1 })).toThrow("C must be non-negative");
    expect(() => engine.liquidationPenalty({ ...base, tFloor: -7 })).toThrow(
      "tFloor must be non-negative",
    );
    expect(() => engine.liquidationPenalty({ ...base, rFloor: -0.08 })).toThrow(
      "rFloor must be non-negative",
    );
  });
  it("liquidationPenalty allows zero floors, like liquidationRate and margin", () => {
    expect(() => engine.liquidationPenalty({ ...base, rFloor: 0 })).not.toThrow();
    expect(() => engine.liquidationPenalty({ ...base, tFloor: 0 })).not.toThrow();
  });
  it("liquidationPenalty throws when side is not long or short", () => {
    expect(() => engine.liquidationPenalty({ ...base, side: "buy" })).toThrow(
      "side must be 'long' or 'short'",
    );
  });

  // Already liquidatable: C is below MM at rFix (0.12802 with these inputs).
  it("liquidationPenalty returns null when the position is liquidatable at rFix", () => {
    expect(engine.liquidationPenalty({ ...base, C: 0.1 })).toBeNull();
  });

  // Never liquidatable within the cap: collateral so large the crossing is beyond ±512 points.
  it("liquidationPenalty returns null when the position is not liquidatable within the cap", () => {
    expect(engine.liquidationPenalty({ ...base, C: 1e6 })).toBeNull();
    expect(engine.liquidationPenalty({ ...base, side: "long", C: 1e6 })).toBeNull();
  });

  it("liquidationPenalty returns { low, high } with high twice low", () => {
    const pen = engine.liquidationPenalty(base);
    expect(Object.keys(pen).sort()).toEqual(["high", "low"]);
    expect(pen.low).toBeGreaterThan(0);
    expect(pen.high).toBeCloseTo(2 * pen.low, 12);
  });

  // Same cases as the liquidationRate boundary tests: both sides, crossings inside the rate floor,
  // negative rates and TRem below the time floor.
  const penaltyCases = [
    ["short, C = 1", base],
    ["short, C = 0.3", { ...base, C: 0.3 }],
    ["long, C = 1", { ...base, side: "long" }],
    ["short, crossing inside the rate floor", { ...base, C: 0.14 }],
    ["long, crossing inside the rate floor", { ...base, side: "long", C: 0.2 }],
    ["short, negative rFix", { ...base, rFix: -0.2 }],
    ["short, TRem below tFloor", { ...base, TRem: 3 }],
    ["long, TRem below tFloor", { ...base, side: "long", TRem: 3, C: 0.05 }],
  ];
  for (const [name, p] of penaltyCases) {
    it(`liquidationPenalty is 25% and 50% of MM at the liquidation rate: ${name}`, () => {
      const pen = engine.liquidationPenalty(p);
      const mm = mmAtLiquidation(p);
      expect(pen.low).toBeCloseTo(0.25 * mm, 10);
      expect(pen.high).toBeCloseTo(0.5 * mm, 10);
    });
  }

  it("liquidationPenalty uses the rate floor when the liquidation rate is inside it", () => {
    // C = 0.14 puts the short's liquidation rate below rFloor, so MM there is the floored MM at entry.
    const p = { ...base, C: 0.14 };
    const flooredMM = engine.margin({
      factor: p.fMM,
      N: p.N,
      TRem: p.TRem,
      tFloor: p.tFloor,
      rMark: p.rFloor,
      rFloor: p.rFloor,
    });
    expect(engine.liquidationPenalty(p).low).toBeCloseTo(0.25 * flooredMM, 10);
  });

  it("liquidationPenalty grows when the liquidation rate is further out", () => {
    // More collateral pushes the liquidation rate further away, so MM there, and the penalty, is larger.
    expect(engine.liquidationPenalty({ ...base, C: 2 }).low).toBeGreaterThan(
      engine.liquidationPenalty(base).low,
    );
  });
});

describe("liquidationStatus", () => {
  const base = {
    side: "short",
    N: 10,
    rFix: 0.06,
    C: 1,
    TRem: 59,
    fMM: 0.99,
    tFloor: 7,
    rFloor: 0.08,
  };
  // MM at the fixed rate, built from the engine's own functions.
  const mmAtFix = (p) =>
    engine.margin({
      factor: p.fMM,
      N: p.N,
      TRem: p.TRem,
      tFloor: p.tFloor,
      rMark: p.rFix,
      rFloor: p.rFloor,
    });

  // Input checks built from base
  it("liquidationStatus throws when any input is not a finite number", () => {
    expect(() => engine.liquidationStatus({ ...base, N: NaN })).toThrow(
      "N must be a finite number",
    );
    expect(() => engine.liquidationStatus({ ...base, rFix: Infinity })).toThrow(
      "rFix must be a finite number",
    );
    expect(() => engine.liquidationStatus({ ...base, C: NaN })).toThrow(
      "C must be a finite number",
    );
    expect(() => engine.liquidationStatus({ ...base, TRem: Infinity })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.liquidationStatus({ ...base, fMM: undefined })).toThrow(
      "fMM must be a finite number",
    );
    expect(() => engine.liquidationStatus({ ...base, tFloor: NaN })).toThrow(
      "tFloor must be a finite number",
    );
    expect(() => engine.liquidationStatus({ ...base, rFloor: null })).toThrow(
      "rFloor must be a finite number",
    );
  });
  it("liquidationStatus throws when N, TRem or fMM is zero or below", () => {
    expect(() => engine.liquidationStatus({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.liquidationStatus({ ...base, TRem: -59 })).toThrow("TRem must be positive");
    expect(() => engine.liquidationStatus({ ...base, fMM: 0 })).toThrow("fMM must be positive");
  });
  it("liquidationStatus throws when C, tFloor or rFloor is negative", () => {
    expect(() => engine.liquidationStatus({ ...base, C: -1 })).toThrow("C must be non-negative");
    expect(() => engine.liquidationStatus({ ...base, tFloor: -7 })).toThrow(
      "tFloor must be non-negative",
    );
    expect(() => engine.liquidationStatus({ ...base, rFloor: -0.08 })).toThrow(
      "rFloor must be non-negative",
    );
  });
  it("liquidationStatus allows zero floors, like liquidationRate and margin", () => {
    expect(() => engine.liquidationStatus({ ...base, rFloor: 0 })).not.toThrow();
    expect(() => engine.liquidationStatus({ ...base, tFloor: 0 })).not.toThrow();
  });
  it("liquidationStatus throws when side is not long or short", () => {
    expect(() => engine.liquidationStatus({ ...base, side: "buy" })).toThrow(
      "side must be 'long' or 'short'",
    );
  });

  // Status checks

  it("liquidationStatus returns LIQUIDATABLE where cushion = 0", () => {
    expect(engine.liquidationStatus({ ...base, C: mmAtFix(base) })).toBe("LIQUIDATABLE");
    expect(engine.liquidationStatus({ ...base, side: "long", C: mmAtFix(base) })).toBe(
      "LIQUIDATABLE",
    );
  });
  it("liquidationRate is the fixed rate where cushion = 0", () => {
    for (const side of ["short", "long"]) {
      const p = { ...base, side, C: mmAtFix(base) };
      expect(engine.liquidationRate(p)).toBeCloseTo(base.rFix, 9);
    }
  });
  it("liquidationStatus returns ALREADY_LIQUIDATABLE where cushion < 0", () => {
    expect(engine.liquidationStatus({ ...base, C: 0.1 })).toBe("ALREADY_LIQUIDATABLE");
    expect(engine.liquidationStatus({ ...base, side: "long", C: 0.1 })).toBe(
      "ALREADY_LIQUIDATABLE",
    );
  });
  it("liquidationStatus returns NOT_LIQUIDATABLE when the position is not liquidatable within the cap", () => {
    expect(engine.liquidationStatus({ ...base, C: 1e6 })).toBe("NOT_LIQUIDATABLE");
    expect(engine.liquidationStatus({ ...base, side: "long", C: 1e6 })).toBe("NOT_LIQUIDATABLE");
  });
  it("liquidationStatus returns LIQUIDATABLE for a valid position", () => {
    expect(engine.liquidationStatus({ ...base, C: 0.5 })).toBe("LIQUIDATABLE");
    expect(engine.liquidationStatus({ ...base, side: "long", C: 0.5 })).toBe("LIQUIDATABLE");
  });

  // Consistency: the status explains every null from liquidationRate and liquidationPenalty.
  // Expected statuses come from the inputs, not from running the engine:
  // C = 0.1 is below MM at rFix (0.99 x 10 x 59/365 x 0.08 = 0.12802), C = 1 is the spec's
  // worked example, and C = 1e6 puts the crossing far beyond the search cap.
  const consistencyCases = [
    ["short, already liquidatable", { ...base, C: 0.1 }, "ALREADY_LIQUIDATABLE"],
    ["long, already liquidatable", { ...base, side: "long", C: 0.1 }, "ALREADY_LIQUIDATABLE"],
    ["short, cushion exactly 0", { ...base, C: mmAtFix(base) }, "LIQUIDATABLE"],
    ["short, worked example", base, "LIQUIDATABLE"],
    ["long, worked example inputs", { ...base, side: "long" }, "LIQUIDATABLE"],
    ["short, TRem below tFloor", { ...base, TRem: 3 }, "LIQUIDATABLE"],
    ["short, not liquidatable within the cap", { ...base, C: 1e6 }, "NOT_LIQUIDATABLE"],
    [
      "long, not liquidatable within the cap",
      { ...base, side: "long", C: 1e6 },
      "NOT_LIQUIDATABLE",
    ],
  ];
  for (const [name, p, expected] of consistencyCases) {
    it(`liquidationStatus matches liquidationRate and liquidationPenalty: ${name}`, () => {
      expect(engine.liquidationStatus(p)).toBe(expected);
      const rate = engine.liquidationRate(p);
      const penalty = engine.liquidationPenalty(p);
      if (expected === "LIQUIDATABLE") {
        expect(rate).not.toBeNull();
        expect(penalty).not.toBeNull();
      } else {
        expect(rate).toBeNull();
        expect(penalty).toBeNull();
      }
    });
  }
});

describe("liquidationFee", () => {
  // Valid inputs for the check tests only. fL is TODO from the 13 Dec snapshot,
  // so 0.001 is a placeholder, not a market value.
  const base = { N: 10, fL: 0.001, TRem: 59 };

  it.todo("liquidationFee values from Chengye's sheet");
  it("liquidationFee throws when N, fL or TRem is not a finite number", () => {
    expect(() => engine.liquidationFee({ ...base, N: NaN })).toThrow("N must be a finite number");
    expect(() => engine.liquidationFee({ ...base, N: Infinity })).toThrow(
      "N must be a finite number",
    );
    expect(() => engine.liquidationFee({ ...base, fL: NaN })).toThrow("fL must be a finite number");
    expect(() => engine.liquidationFee({ ...base, fL: Infinity })).toThrow(
      "fL must be a finite number",
    );
    expect(() => engine.liquidationFee({ ...base, fL: undefined })).toThrow(
      "fL must be a finite number",
    );
    expect(() => engine.liquidationFee({ ...base, TRem: NaN })).toThrow(
      "TRem must be a finite number",
    );
    expect(() => engine.liquidationFee({ ...base, TRem: Infinity })).toThrow(
      "TRem must be a finite number",
    );
  });
  it("liquidationFee throws when N or TRem is zero or below", () => {
    expect(() => engine.liquidationFee({ ...base, N: 0 })).toThrow("N must be positive");
    expect(() => engine.liquidationFee({ ...base, N: -10 })).toThrow("N must be positive");
    expect(() => engine.liquidationFee({ ...base, TRem: 0 })).toThrow("TRem must be positive");
    expect(() => engine.liquidationFee({ ...base, TRem: -59 })).toThrow("TRem must be positive");
  });
  it("liquidationFee throws when fL is negative", () => {
    expect(() => engine.liquidationFee({ ...base, fL: -0.001 })).toThrow("fL must be non-negative");
  });
  it("liquidationFee allows a zero fee rate and returns about 0", () => {
    expect(engine.liquidationFee({ ...base, fL: 0 })).toBeCloseTo(0, 10);
  });
});

describe("validateInputs", () => {
  const base = {
    side: "short",
    N: 10,
    rFix: 0.06,
    rFloat: 0.06,
    C: 1,
    T: 60,
    rMark: 0.06,
    TRem: 59,
    h: 8,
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

  // Checks blank inputs
  for (const [field, { label, rule }] of Object.entries(FIELD_RULES)) {
    if (rule !== "side") {
      it(`Blank inputs return ${label} is blank. Enter a value.`, () => {
        expect(engine.validateInputs({ ...base, [field]: "" })).toEqual({
          [field]: `${label} is blank. Enter a value.`,
        });
      });
    }
  }
  it("blank side asks for long or short", () => {
    expect(engine.validateInputs({ ...base, side: "" })).toEqual({
      side: "Choose long or short.",
    });
  });

  // Checks negative inputs
  for (const [field, { label, rule }] of Object.entries(FIELD_RULES)) {
    if (rule === "nonNegative") {
      it(`Negative inputs return ${label} can't be negative.`, () => {
        expect(engine.validateInputs({ ...base, [field]: "-1" })).toEqual({
          [field]: `${label} can't be negative.`,
        });
      });
    }
  }

  // Checks non-positive inputs
  for (const [field, { label, rule }] of Object.entries(FIELD_RULES)) {
    if (rule === "positive") {
      it(`Non-positive inputs return ${label} must be above 0.`, () => {
        expect(engine.validateInputs({ ...base, [field]: "-1" })).toEqual({
          [field]: `${label} must be above 0.`,
        });
        expect(engine.validateInputs({ ...base, [field]: "0" })).toEqual({
          [field]: `${label} must be above 0.`,
        });
      });
    }
  }

  // Checks non-finite, non-numeric inputs
  for (const [field, { label, rule }] of Object.entries(FIELD_RULES)) {
    if (rule !== "side") {
      it(`Non-finite, non-numeric inputs return ${label} must be a finite number.`, () => {
        expect(engine.validateInputs({ ...base, [field]: "Invalid" })).toEqual({
          [field]: `${label} must be a finite number.`,
        });
        expect(engine.validateInputs({ ...base, [field]: "NaN" })).toEqual({
          [field]: `${label} must be a finite number.`,
        });
        expect(engine.validateInputs({ ...base, [field]: "Infinity" })).toEqual({
          [field]: `${label} must be a finite number.`,
        });
      });
    }
  }

  // Checks for TRem > T - Days to maturity now can't be more than days to maturity
  it("Catches TRem > T with 'Days to maturity now can't be more than days to maturity.'", () => {
    expect(engine.validateInputs({ ...base, TRem: "61" })).toEqual({
      TRem: "Days to maturity now can't be more than days to maturity.",
    });
  });

  // Checks that the number of settlement intervals is a whole number
  it("Catches partial periods", () => {
    expect(engine.validateInputs({ ...base, TRem: "59.5" })).toEqual({
      TRem: "Days to maturity now must be a whole number of 8-hour settlements.",
    });
    expect(engine.validateInputs({ ...base, T: "59.5" })).toEqual({
      T: "Days to maturity must be a whole number of 8-hour settlements.",
    });
  });

  // Checks that fMM < fIM
  it("Catches fMM ≥ fIM with 'Maintenance margin factor must be below the initial margin factor.'", () => {
    expect(engine.validateInputs({ ...base, fMM: "1.6" })).toEqual({
      fMM: "Maintenance margin factor must be below the initial margin factor.",
    });
  });

  // Checks that C ≥ IM at entry
  it("Catches C < IM at entry with 'Collateral is below the initial margin needed to open this position.'", () => {
    expect(engine.validateInputs({ ...base, C: "0.1", TRem: "60" })).toEqual({
      C: "Collateral is below the initial margin needed to open this position.",
    });
  });

  // The spec's IM at entry is 0.19726, so 0.19 is below it and 0.2 is above it
  it("compares C with the spec's IM of 0.19726 at entry", () => {
    expect(engine.validateInputs({ ...base, TRem: 60, C: 0.19 })).toEqual({
      C: "Collateral is below the initial margin needed to open this position.",
    });
    expect(engine.validateInputs({ ...base, TRem: 60, C: 0.2 })).toEqual({});
  });

  // By hand: IM = 1.5 x 1 x 365/365 x 0.5 = 0.75
  it("allows C exactly equal to IM at entry", () => {
    const atEntry = { ...base, N: 1, T: 365, TRem: 365, rFloor: 0.5 };
    expect(engine.validateInputs({ ...atEntry, C: 0.75 })).toEqual({});
    expect(engine.validateInputs({ ...atEntry, C: 0.7499 })).toEqual({
      C: "Collateral is below the initial margin needed to open this position.",
    });
  });

  it("doesn't compare C with IM after entry", () => {
    expect(engine.validateInputs({ ...base, C: 0.19 })).toEqual({});
    expect(engine.validateInputs({ ...base, C: 0 })).toEqual({});
  });

  it("returns no messages for the worked example, on either side", () => {
    expect(engine.validateInputs(base)).toEqual({});
    expect(engine.validateInputs({ ...base, side: "long" })).toEqual({});
  });

  it("rejects a side that isn't long or short", () => {
    expect(engine.validateInputs({ ...base, side: "buy" })).toEqual({
      side: "Choose long or short.",
    });
  });

  it("allows 0 where the engine does, and negative rates", () => {
    const zeros = { C: 0, rFloor: 0, tFloor: 0, sigmaD: 0, fT: 0, fS: 0, E: 0, fL: 0 };
    expect(engine.validateInputs({ ...base, ...zeros })).toEqual({});
    expect(engine.validateInputs({ ...base, rFix: -0.02, rFloat: -0.05, rMark: -0.02 })).toEqual(
      {},
    );
  });

  it("treats null and undefined as blank", () => {
    for (const blank of [null, undefined]) {
      expect(engine.validateInputs({ ...base, C: blank })).toEqual({
        C: "Collateral is blank. Enter a value.",
      });
    }
  });

  it("rejects fMM equal to fIM", () => {
    expect(engine.validateInputs({ ...base, fMM: 1.5 })).toEqual({
      fMM: "Maintenance margin factor must be below the initial margin factor.",
    });
  });

  it("puts a message on both T and TRem when h doesn't fit either", () => {
    expect(engine.validateInputs({ ...base, h: 7 })).toEqual({
      T: "Days to maturity must be a whole number of 7-hour settlements.",
      TRem: "Days to maturity now must be a whole number of 7-hour settlements.",
    });
  });

  // 61.1 is more than T and also isn't a whole number of settlements
  it("keeps only the first message for a field", () => {
    expect(engine.validateInputs({ ...base, TRem: 61.1 })).toEqual({
      TRem: "Days to maturity now can't be more than days to maturity.",
    });
  });

  it("reports several fields at once and skips comparisons that use a bad field", () => {
    expect(engine.validateInputs({ ...base, T: "", TRem: 61, N: 0 })).toEqual({
      T: "Days to maturity is blank. Enter a value.",
      N: "Position size must be above 0.",
    });
  });

  it("returns a message for every field, without throwing, when all are blank", () => {
    const blanks = Object.fromEntries(Object.keys(base).map((field) => [field, ""]));
    const errors = engine.validateInputs(blanks);
    expect(Object.keys(errors).sort()).toEqual(Object.keys(base).sort());
  });

  it("ignores keys that aren't in the form", () => {
    expect(engine.validateInputs({ ...base, rFloatPath: "x", collateralUnit: "ETH" })).toEqual({});
  });
});

// Chart function tests

describe("cumulativeBalance", () => {
  const base = {
    side: "short",
    N: 10,
    rFix: 0.06,
    rFloat: 0,
    C: 1,
    TRem: 60,
    h: 8,
    fS: 0.002,
  };

  // Input checks
  it("cumulativeBalance throws for an invalid side, naming cumulativeBalance", () => {
    expect(() => engine.cumulativeBalance({ ...base, side: "invalid" })).toThrow(
      "cumulativeBalance: side must be 'long' or 'short'",
    );
    expect(() => engine.cumulativeBalance({ ...base, side: undefined })).toThrow(
      "cumulativeBalance: side must be 'long' or 'short'",
    );
  });
  for (const field of ["N", "rFix", "rFloat", "C", "TRem", "fS", "h"]) {
    it(`cumulativeBalance throws when ${field} is not a finite number`, () => {
      for (const value of [NaN, Infinity, undefined, "1"]) {
        expect(() => engine.cumulativeBalance({ ...base, [field]: value })).toThrow(
          `cumulativeBalance: ${field} must be a finite number`,
        );
      }
    });
  }
  for (const field of ["N", "TRem", "h"]) {
    it(`cumulativeBalance throws when ${field} is zero or below`, () => {
      for (const value of [0, -1]) {
        expect(() => engine.cumulativeBalance({ ...base, [field]: value })).toThrow(
          `cumulativeBalance: ${field} must be positive`,
        );
      }
    });
  }
  for (const field of ["C", "fS"]) {
    it(`cumulativeBalance throws when ${field} is negative and allows 0`, () => {
      expect(() => engine.cumulativeBalance({ ...base, [field]: -1 })).toThrow(
        `cumulativeBalance: ${field} must be non-negative`,
      );
      expect(() => engine.cumulativeBalance({ ...base, [field]: 0 })).not.toThrow();
    });
  }
  it("cumulativeBalance allows negative rFix and rFloat", () => {
    expect(() => engine.cumulativeBalance({ ...base, rFix: -0.02, rFloat: -0.05 })).not.toThrow();
  });
  it("cumulativeBalance throws when TRem is not a whole number of settlements", () => {
    expect(() => engine.cumulativeBalance({ ...base, TRem: 59.9 })).toThrow("not whole");
  });

  // Tests with spec values
  it("cumulativeBalance returns 181 points with settlements every 8 hours for 60 days", () => {
    expect(engine.cumulativeBalance({ ...base })).toHaveLength(181);
  });
  it("cumulativeBalance with rFloat = rFix returns an array with entry 180 = 0.99671", () => {
    expect(engine.cumulativeBalance({ ...base, rFloat: 0.06 })[180]).toBeCloseTo(0.99671, 5);
  });

  // Tests with sheet values
  it("cumulativeBalance returns an array with entry 0 = C", () => {
    expect(engine.cumulativeBalance({ ...base })[0]).toBeCloseTo(1, 5);
  });
  it("cumulativeBalance with rFloat 0 returns an array with entry 1 = 1.00053", () => {
    expect(engine.cumulativeBalance({ ...base })[1]).toBeCloseTo(1.00053, 5);
  });
  it("cumulativeBalance with rFloat 0 returns an array with entry 90 = 1.04767", () => {
    expect(engine.cumulativeBalance({ ...base })[90]).toBeCloseTo(1.04767, 5);
  });
  it("cumulativeBalance with rFloat 0 returns an array with entry 180 = 1.09534", () => {
    expect(engine.cumulativeBalance({ ...base })[180]).toBeCloseTo(1.09534, 5);
  });
  it("cumulativeBalance with rFloat 0.3 returns an array with entry 1 = 0.99779", () => {
    expect(engine.cumulativeBalance({ ...base, rFloat: 0.3 })[1]).toBeCloseTo(0.99779, 5);
  });
  it("cumulativeBalance with rFloat 0.3 returns an array with entry 90 = 0.80110", () => {
    expect(engine.cumulativeBalance({ ...base, rFloat: 0.3 })[90]).toBeCloseTo(0.8011, 5);
  });
  it("cumulativeBalance with rFloat 0.3 returns an array with entry 180 = 0.60219", () => {
    expect(engine.cumulativeBalance({ ...base, rFloat: 0.3 })[180]).toBeCloseTo(0.60219, 5);
  });

  // Shape and properties. Expected values are counts, C, or come from the sheet values above.
  it("cumulativeBalance returns 178 points with 59 days left", () => {
    expect(engine.cumulativeBalance({ ...base, TRem: 59 })).toHaveLength(178);
  });
  it("cumulativeBalance returns C and one settlement when one settlement is left", () => {
    // One settlement at rFloat 0 is the sheet's entry 1 above.
    const result = engine.cumulativeBalance({ ...base, TRem: 1 / 3 });
    expect(result).toHaveLength(2);
    expect(result[0]).toBeCloseTo(1, 10);
    expect(result[1]).toBeCloseTo(1.00053, 5);
  });
  it("cumulativeBalance stays at C when rFloat = rFix and there are no fees", () => {
    for (const side of ["short", "long"]) {
      for (const balance of engine.cumulativeBalance({ ...base, side, rFloat: 0.06, fS: 0 })) {
        expect(balance).toBeCloseTo(1, 10);
      }
    }
  });
  it("cumulativeBalance for a long with rFloat = rFix also ends at 0.99671, since only fees are paid", () => {
    expect(engine.cumulativeBalance({ ...base, side: "long", rFloat: 0.06 })[180]).toBeCloseTo(
      0.99671,
      5,
    );
  });
  it("cumulativeBalance for long and short add to 2C at every point when there are no fees", () => {
    const short = engine.cumulativeBalance({ ...base, rFloat: 0.3, fS: 0 });
    const long = engine.cumulativeBalance({ ...base, side: "long", rFloat: 0.3, fS: 0 });
    short.forEach((balance, k) => expect(balance + long[k]).toBeCloseTo(2, 10));
  });
  it("cumulativeBalance keeps going below zero, since it doesn't stop at liquidation", () => {
    // Sheet: C = 1 ends at 0.60219, so C = 0.3 ends 0.7 lower, at -0.09781.
    expect(engine.cumulativeBalance({ ...base, C: 0.3, rFloat: 0.3 })[180]).toBeCloseTo(
      -0.09781,
      5,
    );
  });
});

describe("liquidationLevel", () => {
  // Inputs from Chengye's sheet values on issue #58: the worked example with TRem = 60.
  const base = {
    side: "short",
    N: 10,
    rFix: 0.06,
    rMark: 0.06,
    TRem: 60,
    fMM: 0.99,
    tFloor: 7,
    rFloor: 0.08,
    h: 8,
  };

  // Input checks
  it("liquidationLevel throws for an invalid side, naming liquidationLevel", () => {
    expect(() => engine.liquidationLevel({ ...base, side: "invalid" })).toThrow(
      "liquidationLevel: side must be 'long' or 'short'",
    );
    expect(() => engine.liquidationLevel({ ...base, side: undefined })).toThrow(
      "liquidationLevel: side must be 'long' or 'short'",
    );
  });
  for (const field of ["N", "rFix", "rMark", "TRem", "fMM", "tFloor", "rFloor", "h"]) {
    it(`liquidationLevel throws when ${field} is not a finite number`, () => {
      for (const value of [NaN, Infinity, undefined, "1"]) {
        expect(() => engine.liquidationLevel({ ...base, [field]: value })).toThrow(
          `liquidationLevel: ${field} must be a finite number`,
        );
      }
    });
  }
  for (const field of ["N", "TRem", "fMM", "h"]) {
    it(`liquidationLevel throws when ${field} is zero or below`, () => {
      for (const value of [0, -1]) {
        expect(() => engine.liquidationLevel({ ...base, [field]: value })).toThrow(
          `liquidationLevel: ${field} must be positive`,
        );
      }
    });
  }
  for (const field of ["tFloor", "rFloor"]) {
    it(`liquidationLevel throws when ${field} is negative and allows 0`, () => {
      expect(() => engine.liquidationLevel({ ...base, [field]: -1 })).toThrow(
        `liquidationLevel: ${field} must be non-negative`,
      );
      expect(() => engine.liquidationLevel({ ...base, [field]: 0 })).not.toThrow();
    });
  }
  it("liquidationLevel allows negative rFix and rMark", () => {
    expect(() => engine.liquidationLevel({ ...base, rFix: -0.02, rMark: -0.05 })).not.toThrow();
  });
  it("liquidationLevel throws when TRem is not a whole number of settlements", () => {
    expect(() => engine.liquidationLevel({ ...base, TRem: 59.9 })).toThrow("not whole");
  });

  // Tests with sheet values (#58)
  it("liquidationLevel with the mark at 6% is 0.13019, 0.06510 and 0.01519 at entries 0, 90 and 179", () => {
    const level = engine.liquidationLevel(base);
    expect(level[0]).toBeCloseTo(0.13019, 5);
    expect(level[90]).toBeCloseTo(0.0651, 5);
    expect(level[179]).toBeCloseTo(0.01519, 5);
  });
  it("liquidationLevel with the mark at 16% is 0.42477, 0.21238 and 0.03129 at entries 0, 90 and 179", () => {
    const level = engine.liquidationLevel({ ...base, rMark: 0.16 });
    expect(level[0]).toBeCloseTo(0.42477, 5);
    expect(level[90]).toBeCloseTo(0.21238, 5);
    expect(level[179]).toBeCloseTo(0.03129, 5);
  });

  // Shape: one value per settlement before maturity, none at maturity
  it("liquidationLevel returns 180 points and no value at maturity", () => {
    const level = engine.liquidationLevel(base);
    expect(level).toHaveLength(180);
    expect(level[180]).toBeUndefined();
    for (const value of level) expect(Number.isFinite(value)).toBe(true);
  });
  it("liquidationLevel returns one point when one settlement is left", () => {
    // Same as the sheet's entry 179: the 7-day floor applies and P&L is 0 at rMark = rFix.
    const level = engine.liquidationLevel({ ...base, TRem: 1 / 3 });
    expect(level).toHaveLength(1);
    expect(level[0]).toBeCloseTo(0.01519, 5);
  });

  // Consistency with the other engine functions
  it("liquidationLevel at entry 0 is C when the mark is at liquidationRate", () => {
    // liquidationRate is where C + P&L meets MM, so the level there is C.
    for (const side of ["short", "long"]) {
      for (const C of [1, 0.3]) {
        const rMark = engine.liquidationRate({ ...base, side, C });
        expect(engine.liquidationLevel({ ...base, side, rMark })[0]).toBeCloseTo(C, 6);
      }
    }
  });
  it("liquidationLevel for long and short add to 2 x MM at every point", () => {
    // P&L is equal and opposite for the two sides, so it cancels.
    const short = engine.liquidationLevel({ ...base, rMark: 0.16 });
    const long = engine.liquidationLevel({ ...base, side: "long", rMark: 0.16 });
    short.forEach((value, k) => {
      const mm = engine.margin({
        factor: 0.99,
        N: 10,
        TRem: 60 - (k * 8) / 24,
        tFloor: 7,
        rMark: 0.16,
        rFloor: 0.08,
      });
      expect(value + long[k]).toBeCloseTo(2 * mm, 10);
    });
  });
});
