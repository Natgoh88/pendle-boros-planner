import { describe, expect, it } from "vitest";
import * as engine from "./engine/boros.js";
import { buildLadder, cushionAt, liquidationBoundary, niceStep } from "./model.js";
import { MARKETS } from "./markets.js";
import snapshot from "../public/data/snapshot-2026-12-13.json";

// The chart and the ladder must agree with the engine and with each other. These check that they
// line up, not the engine's own values, which engine/boros.test.js covers.

const [observed, example] = MARKETS;

for (const market of MARKETS) {
  for (const side of ["short", "long"]) {
    describe(`${market.id}, ${side}`, () => {
      const inputs = { ...market.inputs, side, C: 0.3 };
      const { rFix, T } = inputs;
      const liquidation = engine.liquidationRate({ ...inputs, TRem: T });
      const outward = side === "short" ? 1 : -1;

      it("starts the boundary at the entry liquidation rate and moves it away over time", () => {
        const boundary = liquidationBoundary(inputs);
        expect(boundary[0]).toEqual({ day: 0, rate: liquidation });
        const distances = boundary.map((p) => Math.abs(p.rate - rFix));
        // Margin stops shrinking at the time floor, so only check the days before it.
        const beforeFloor = distances.slice(0, T - inputs.tFloor);
        beforeFloor.slice(1).forEach((d, i) => expect(d).toBeGreaterThan(beforeFloor[i]));
      });

      it("has a cushion on one side of the liquidation rate and none on the other", () => {
        const at = { ...inputs, TRem: T };
        expect(cushionAt(at, liquidation - outward * 0.001).cushion).toBeGreaterThan(0);
        expect(cushionAt(at, liquidation + outward * 0.001).cushion).toBeLessThan(0);
      });

      it("lists ladder rates from high to low and reaches past liquidation", () => {
        const ladder = buildLadder({ ...inputs, TRem: T }, liquidation);
        const rows = [...ladder.above, ladder.entry, ...ladder.below];
        rows.slice(1).forEach((r, i) => expect(r.rate).toBeLessThan(rows[i].rate));
        const last = side === "short" ? rows[0] : rows.at(-1);
        expect(last.cushion).toBeLessThan(0);
        expect(ladder.entry.pnl).toBeCloseTo(0, 12);
      });
    });
  }
}

describe("rate history", () => {
  const { history } = observed;

  it("ends on the rate in the snapshot, with nothing after the snapshot time", () => {
    const captured = Date.parse(snapshot.marketObservation.capturedAtUtc) / 1000;
    expect(history.cutoff).toBe(captured);
    expect(history.implied.at(-1)[1]).toBeCloseTo(snapshot.marketObservation.rFix, 4);
    for (const rows of [history.implied, history.funding]) {
      rows.slice(1).forEach(([ts], i) => expect(ts).toBeGreaterThan(rows[i][0]));
      expect(rows.at(-1)[0]).toBeLessThanOrEqual(captured);
    }
  });

  it("averages to the 30-day funding shown in the snapshot screenshot, 2.58%", () => {
    const start = history.cutoff - 30 * 86400;
    let total = 0;
    history.funding.forEach(([ts, rate], i) => {
      const from = Math.max(ts, start);
      const to = history.funding[i + 1]?.[0] ?? history.cutoff;
      if (to > from) total += rate * (to - from);
    });
    expect(total / (30 * 86400)).toBeCloseTo(0.0258, 3);
  });

  it("is only attached to the observed market", () => {
    expect(example.history).toBeNull();
  });
});

it("rounds axis steps up to a readable number", () => {
  expect(niceStep(0.049)).toBeCloseTo(0.05);
  expect(niceStep(0.012)).toBeCloseTo(0.02);
  expect(niceStep(0)).toBe(1);
});
