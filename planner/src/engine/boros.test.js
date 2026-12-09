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
  it.todo("settlementCount(60, 8) is 180");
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
