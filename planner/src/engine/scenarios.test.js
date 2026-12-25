import { describe, it, expect } from "vitest";
import * as engine from "./boros.js";

// Picks up saved scenario values from JSON files
const files = import.meta.glob("../scenarios/*.json", { eager: true, import: "default" });

// Scenario outputs from engine functions
const OUTPUTS = {
  effectiveFixedRate: (inputs) => engine.effectiveFixedRate(inputs),
  totalSettlement: (inputs) => {
    const n = engine.settlementCount(inputs.T, inputs.h);
    const rFloatPath = Array(n).fill(inputs.rFloat);
    return engine.totalSettlement({ ...inputs, rFloatPath });
  },
  unrealisedPnl: (inputs) => engine.unrealisedPnl(inputs),
  maintenanceMargin: (inputs) => engine.margin({ ...inputs, factor: inputs.fMM }),
  netBalance: (inputs) => inputs.C + engine.unrealisedPnl(inputs),
};

// Check with scenario's expected values
for (const [path, scenario] of Object.entries(files)) {
  describe(path.split("/").pop(), () => {
    const expected = Object.entries(scenario.expected ?? {});
    // A preset can wait for calculation sheet values. Show it as a todo, not a failure.
    if (expected.length === 0) it.todo("expected values from Chengye's calculation sheet");
    for (const [name, value] of expected) {
      it(`${name} is ${value}`, () => {
        expect(OUTPUTS, `no engine mapping for "${name}"`).toHaveProperty(name);
        expect(OUTPUTS[name](scenario.inputs)).toBeCloseTo(value, 4);
      });
    }
  });
}
