import { useState } from "react";
import Banner from "./components/Banner.jsx";
import InputsForm from "./components/InputsForm.jsx";
import CumulativePnlChart from "./components/CumulativePnlChart.jsx";
import ScenarioComparison from "./components/ScenarioComparison.jsx";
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
  const {
    side,
    N,
    rFix,
    rFloat,
    rFloatPath,
    rMark,
    T,
    TRem,
    h,
    C,
    fIM,
    fMM,
    rFloor,
    tFloor,
    sigmaD,
    fT,
    fS,
    E,
    fL,
  } = numericInputs;

  return {
    totalSettlement: callSafely(
      () =>
        engine.totalSettlement({
          side,
          N,
          rFix,
          rFloatPath: rFloatPath ?? Array(engine.settlementCount(T, h)).fill(rFloat),
          h,
        }),
      null,
    ),
    effectiveFixedRate: callSafely(engine.effectiveFixedRate, {
      rFix,
      fT,
      fS,
      E,
      N,
      T,
    }),
    netLockedIn: callSafely(engine.netLockedIn, { N, rFix, fT, fS, E, T }),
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
    liquidationPenalty: callSafely(engine.liquidationPenalty, {
      side,
      N,
      rFix,
      C,
      TRem,
      fMM,
      tFloor,
      rFloor,
    }),
    liquidationFee: callSafely(engine.liquidationFee, { N, fL, TRem }),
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

  const inputErrors = engine.validateInputs(inputs);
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
            errors={inputErrors}
            onChange={handleChange}
            onLoadWorkedExample={handleLoadWorkedExample}
            scenarios={SAVED_SCENARIOS}
            selectedScenarioId={selectedScenarioId}
            onSelectScenario={handleSelectScenario}
          />
          <ResultsPanel engineResult={engineResults} inputs={numericInputs} />
        </div>
        <ScenarioComparison inputs={numericInputs} buildResults={buildResults} />
        <CumulativePnlChart inputs={numericInputs} />
        <section className="card" aria-labelledby="limitations-heading">
          <h2 id="limitations-heading">Limitations</h2>
          <p className="lead">
            Key model boundaries and data caveats for this learning tool (owner: Renee and Alger,
            due 20 Dec). Market data uses the 13 Dec 2026 snapshot and simulated funds only.
          </p>
          <ul>
            <li>
              This planner is for education and scenario exploration only, not financial or trading
              advice.
            </li>
            <li>
              Market figures reflect the 13 Dec 2026 snapshot and may differ from live Boros or
              exchange conditions.
            </li>
            <li>
              Specific model, liquidity, and execution limitations from the research notes will be
              updated with Renee.
            </li>
          </ul>
        </section>
      </main>
      <footer>
        NUS FinTech Society, Team 2. Formulas: <code>docs/spec.md</code>. Market data as of the 13
        Dec 2026 snapshot.
      </footer>
    </>
  );
}
