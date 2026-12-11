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
  it.todo("takerFee for N=10, fT=0.0005, T=60 is 0.00082");
  it.todo("settlementFees for N=10, fS=0.002, T=60 is 0.00329");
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
