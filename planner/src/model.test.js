import { describe, expect, it } from "vitest";
import * as engine from "./engine/boros.js";
import {
  buildChart,
  buildLadder,
  cushionAt,
  limitMark,
  liquidationBoundary,
  markRange,
  niceStep,
} from "./model.js";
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

describe("markRange", () => {
  const positions = MARKETS.flatMap(({ inputs }) =>
    ["short", "long"].flatMap((side) =>
      [0.05, 0.2, 1, 5, 50].flatMap((C) =>
        [1, 7, inputs.T].map((TRem) => ({ ...inputs, side, C, TRem, rMark: inputs.rFix })),
      ),
    ),
  );

  it("doesn't depend on the mark rate, so dragging to the end can't stretch it", () => {
    for (const n of positions) {
      const range = markRange(n);
      expect(markRange({ ...n, rMark: range.max })).toEqual(range);
      expect(markRange({ ...n, rMark: 99 })).toEqual(range);
    }
  });

  it("reaches the liquidation rate and every row of the ladder", () => {
    for (const n of positions) {
      const { min, max } = markRange(n);
      const { side, N, rFix, C, TRem, fMM, tFloor, rFloor } = n;
      const liq = engine.liquidationRate({ side, N, rFix, C, TRem, fMM, tFloor, rFloor });
      const ladder = buildLadder(n, liq);
      const rates = [...ladder.above, ladder.entry, ...ladder.below].map((r) => r.rate);
      if (Number.isFinite(liq)) rates.push(liq);
      for (const rate of rates) {
        expect(rate).toBeGreaterThanOrEqual(min);
        expect(rate).toBeLessThanOrEqual(max);
      }
    }
  });

  it("moves a mark rate from outside to the nearest end", () => {
    const n = positions[0];
    const { min, max } = markRange(n);
    expect(limitMark({ ...n, rMark: 1e308 })).toBe(max);
    expect(limitMark({ ...n, rMark: -1e308 })).toBe(min);
    expect(limitMark(n)).toBe(n.rFix);
  });
});

describe("buildChart", () => {
  const base = { ...MARKETS[0].inputs, C: 0.3 };

  // docs/spec.md: liquidationLevel has n levels, from now to the last settlement before maturity.
  it("draws every settlement at the usual 8-hour interval", () => {
    expect(buildChart(base).rows).toHaveLength((base.T * 24) / base.h);
  });

  it("thins a very short interval, but keeps both ends", () => {
    const { rows } = buildChart({ ...base, h: 0.01 });
    expect(rows.length).toBeLessThanOrEqual(502);
    expect(rows[0].label).toBe(0);
    expect(rows.at(-1).label).toBeCloseTo(base.T, 1);
  });

  it("finds the same liquidation day whether or not the chart is thinned", () => {
    const days = (h) => buildChart({ ...base, h }).crossings.map((c) => [c.id, c.day]);
    expect(days(8).length).toBeGreaterThan(0);
    expect(days(0.1)).toEqual(days(1));
  });
});
