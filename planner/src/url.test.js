import { afterEach, describe, expect, it, vi } from "vitest";
import { MARKETS } from "./markets.js";
import { markRange, toNumericInputs } from "./model.js";
import { readUrl } from "./url.js";

const entry = MARKETS[0].inputs;
const open = (search) => {
  vi.stubGlobal("window", { location: { search } });
  return readUrl().inputs;
};

afterEach(() => vi.unstubAllGlobals());

describe("readUrl", () => {
  it("starts at entry when the link has no values", () => {
    const inputs = open("");
    expect(inputs.TRem).toBe(entry.T);
    expect(inputs.rMark).toBe(entry.rFix);
  });

  it("ignores blank values", () => {
    const inputs = open("?N=&C=%20&rFloat=&TRem=&rMark=");
    expect(inputs).toEqual(open(""));
  });

  it("keeps days left when it's a whole number from 1 to the term", () => {
    expect(open("?TRem=1").TRem).toBe(1);
    expect(open("?TRem=30").TRem).toBe(30);
    expect(open("?T=90&TRem=80").TRem).toBe(80);
  });

  it("resets days left to the term otherwise", () => {
    for (const bad of ["90", "0", "-3", "12.5", "x", "1e308"]) {
      expect(open(`?TRem=${bad}`).TRem).toBe(entry.T);
    }
  });

  it("limits the mark rate to the slider's range", () => {
    const { min, max } = markRange(toNumericInputs(open("")));
    expect(open("?rMark=1e308").rMark).toBe(max);
    expect(open("?rMark=-1e308").rMark).toBe(min);
    expect(open("?rMark=0.3").rMark).toBe(0.3);
  });
});
