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
  "rateSensitivity",
  "dailyRange",
  "unrealisedPnl",
  "margin",
  "liquidationRate",
  "liquidationPenalty",
  "liquidationFee",
];

describe("engine surface", () => {
  it.each(SPEC_FUNCTIONS)("exports %s", (name) => {
    expect(typeof engine[name]).toBe("function");
  });
});

// Kabir: turn each todo into a real test as you implement the function.
// Expected values come from the worked example in docs/spec.md (and later from Tasty's sheet).
describe("worked example (docs/spec.md)", () => {
  it("settlementCount(60, 8) is 180", () => {
    expect(engine.settlementCount(60, 8)).toBe(180);
  });
  it.todo("fixedLeg for N=10, rFix=0.06, T=60 is 0.09863");
  it.todo("netLockedIn for N=10, rFix=0.06, fT=0.0005, fS=0.002, E=0.00027, T=60 is 0.09425");
  it("takerFee({N: 10, fT: 0.0005, T: 60}) is about 0.00082", () => {
    expect(engine.takerFee({ N: 10, fT: 0.0005, T: 60 })).toBeCloseTo(0.00082, 5);
  });
  it("settlementFees({N: 10, fS: 0.002, T: 60}) is about 0.00329", () => {
    expect(engine.settlementFees({ N: 10, fS: 0.002, T: 60 })).toBeCloseTo(0.00329, 5);
  });
  it.todo("effectiveFixedRate is about 0.0573");
  it.todo("rateSensitivity for N=10, TRem=60 is 0.01644");
  it.todo("margin (IM) for fIM=1.5, N=10, TRem=60, rMark=0.06, rFloor=0.08 is 0.19726");
  it.todo("unrealisedPnl for a short after a 6% to 16% jump with 59 days left is -0.16164");
  it.todo("liquidationRate for a short with C=1 is about 0.341");
  it.todo("liquidationRate for a short with C=0.3 is about 0.123");
});

describe("Boros docs cross-check", () => {
  it.todo("rateSensitivity for N=1000, TRem=60 is about 1.64");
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
  it.todo("periodPayment values from Tasty's sheet");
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

describe("takerFee", () => {
  // Worked example inputs. Each test changes one input with { ...base, input: value }.
  const base = { N: 10, fT: 0.0005, T: 60 };
  it.todo("takerFee values from Tasty's sheet");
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
  it.todo("settlementFees values from Tasty's sheet");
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

describe("liquidationFee", () => {
  // Valid inputs for the check tests only. fL is TODO from the 13 Dec snapshot,
  // so 0.001 is a placeholder, not a market value.
  const base = { N: 10, fL: 0.001, TRem: 59 };

  it.todo("liquidationFee values from Tasty's sheet");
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
