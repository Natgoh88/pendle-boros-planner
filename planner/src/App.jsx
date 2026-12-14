import { useState } from "react";
import Banner from "./components/Banner.jsx";
import InputsForm from "./components/InputsForm.jsx";
import Placeholder from "./components/Placeholder.jsx";
import ResultsPanel from "./components/ResultsPanel.jsx";
import * as engine from "./engine/boros.js";
import flatScenario from "./scenarios/flat.json";
import fundingDriesUpScenario from "./scenarios/funding-dries-up.json";
import fundingFlipsNegativeScenario from "./scenarios/funding-flips-negative.json";
import fundingSpikesScenario from "./scenarios/funding-spikes.json";
import rateShockScenario from "./scenarios/rate-shock.json";

const NUMERIC_FIELDS = [
  "N",
  "rFix",
  "rMark",
  "rFloat",
  "T",
  "TRem",
  "h",
  "C",
  "fIM",
  "fMM",
  "rFloor",
  "tFloor",
  "sigmaD",
  "fT",
  "fS",
  "E",
  "fL",
];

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

const SAVED_SCENARIOS = [
  { id: "flat", data: flatScenario },
  { id: "funding-dries-up", data: fundingDriesUpScenario },
  { id: "funding-flips-negative", data: fundingFlipsNegativeScenario },
  { id: "funding-spikes", data: fundingSpikesScenario },
  { id: "rate-shock", data: rateShockScenario },
];

function toNumericInputs(rawInputs) {
  const parsed = {
    side: rawInputs.side,
    collateralUnit: rawInputs.collateralUnit || "ETH",
  };
  for (const key of NUMERIC_FIELDS) {
    const val = rawInputs[key];
    if (val === "" || val === null || val === undefined) {
      parsed[key] = 0;
    } else {
      const num = Number(val);
      parsed[key] = Number.isNaN(num) ? 0 : num;
    }
  }
  return parsed;
}

function callSafely(fn, arg) {
  if (typeof fn !== "function") {
    return null;
  }
  try {
    return fn(arg);
  } catch {
    return null;
  }
}

function buildResults(numericInputs) {
  const { side, N, rFix, rMark, T, TRem, C, fIM, fMM, rFloor, tFloor, sigmaD, fT, fS, E } =
    numericInputs;

  return {
    effectiveFixedRate: callSafely(engine.effectiveFixedRate, {
      rFix,
      fT,
      fS,
      E,
      N,
      T,
    }),
    netLockedIn: null,
    takerFee: callSafely(engine.takerFee, { N, fT, T }),
    settlementFees: callSafely(engine.settlementFees, { N, fS, T }),
    entranceFee: E,
    rateSensitivity: callSafely(engine.rateSensitivity, { N, TRem }),
    dailyRange: callSafely(engine.dailyRange, { N, TRem, sigmaD }),
    unrealisedPnl: callSafely(engine.unrealisedPnl, {
      side,
      N,
      rFix,
      rMark,
      TRem,
    }),
    initialMargin: callSafely(engine.margin, {
      factor: fIM,
      N,
      TRem,
      tFloor,
      rMark,
      rFloor,
    }),
    maintenanceMargin: callSafely(engine.margin, {
      factor: fMM,
      N,
      TRem,
      tFloor,
      rMark,
      rFloor,
    }),
    liquidationRate: callSafely(engine.liquidationRate, {
      side,
      N,
      rFix,
      C,
      TRem,
      fMM,
      tFloor,
      rFloor,
    }),
    liquidationPenalty: null,
    liquidationFee: null,
  };
}

export default function App() {
  const [inputs, setInputs] = useState(() => ({ ...WORKED_EXAMPLE_INPUTS }));
  const [presetVersion, setPresetVersion] = useState(0);
  const [selectedScenarioId, setSelectedScenarioId] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setSelectedScenarioId("");
    setInputs((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const applyPreset = (overrides, scenarioId = "") => {
    setInputs({
      ...WORKED_EXAMPLE_INPUTS,
      ...overrides,
    });
    setSelectedScenarioId(scenarioId);
    setPresetVersion((v) => v + 1);
  };

  const handleLoadWorkedExample = () => {
    applyPreset({}, "");
  };

  const handleSelectScenario = (scenarioId) => {
    if (!scenarioId) {
      setSelectedScenarioId("");
      return;
    }
    const found = SAVED_SCENARIOS.find((item) => item.id === scenarioId);
    if (!found) {
      setSelectedScenarioId("");
      return;
    }
    applyPreset(found.data?.inputs || {}, found.id);
  };

  const numericInputs = toNumericInputs(inputs);
  const engineResults = buildResults(numericInputs);

  return (
    <>
      <Banner />
      <main>
        <header>
          <h1>Boros rate planner</h1>
          <p className="lead">
            If you fix your funding rate on Boros, what rate do you actually end up with, and what
            could still knock you out before maturity?
          </p>
        </header>

        <div className="grid">
          <InputsForm
            key={presetVersion}
            inputs={inputs}
            onChange={handleChange}
            onLoadWorkedExample={handleLoadWorkedExample}
            scenarios={SAVED_SCENARIOS}
            selectedScenarioId={selectedScenarioId}
            onSelectScenario={handleSelectScenario}
          />
          <ResultsPanel engineResult={engineResults} inputs={numericInputs} />
        </div>
        <Placeholder title="Scenario comparison" owner="Alger" due="13 Dec" />
        <Placeholder title="Cumulative P&L by scenario" owner="Alger" due="20 Dec" />
        <Placeholder title="Limitations" owner="Renee and Alger" due="20 Dec" />
      </main>
      <footer>
        NUS FinTech Society, Team 2. Formulas: <code>docs/spec.md</code>. Market data as of the 13
        Dec 2026 snapshot.
      </footer>
    </>
  );
}
