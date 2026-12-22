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
import market20261213Scenario from "./scenarios/market-2026-12-13.json";

const REPO = "https://github.com/Natgoh88/pendle-boros-planner/blob/main";

// Same list as docs/limitations.md. Keep the two in step.
const LIMITATIONS = [
  "Simulated funds only. Not financial advice.",
  "Market data is a snapshot from 13 Dec 2026 and will be out of date.",
  "The fixed rate shown is the quoted rate. A thin market may not let you trade your full size at that rate.",
  "Fees come out of the fixed rate. Taker fees grow with time to maturity, and settlement fees are charged every period.",
  "You can be liquidated before maturity even if you plan to hold.",
  "Maintenance margin rises when the mark rate moves against you.",
  "The liquidation fee is left out because we could not find the rate.",
  "If funding spikes, a short YU pays out of its Boros collateral while the gain sits in the exchange account.",
  "Boros can force-close a healthy position in extreme cases (auto-deleveraging).",
  "Boros reads funding from one exchange. Your own venue's funding may differ.",
  "Perp trading fees, perp liquidation and the gap between spot and perp prices are not modelled.",
  "Results are in ETH, so their USD value moves with the ETH price.",
  "The fixed rate ends at maturity. Rolling over happens at whatever rate the market offers then.",
  "Smart contract, oracle and admin risk are not priced in.",
  "The liquidation rate only looks for a move against you. Close to maturity, a move in your favour can also raise margin, and that case isn't checked.",
];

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
  { id: "market-2026-12-13", data: market20261213Scenario },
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
    // Initial margin to open: at entry, so T days left and the mark at the fixed rate.
    // This matches the spec's worked example line "Initial margin to open".
    initialMargin: callSafely(engine.margin, {
      factor: fIM,
      N,
      TRem: T,
      tFloor,
      rMark: rFix,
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

  const selected = SAVED_SCENARIOS.find((item) => item.id === selectedScenarioId);
  const dataLabel =
    selected?.data?.dataKind === "observed"
      ? "Observed: Boros market 251, 13 Dec 2026, 14:32 UTC"
      : "Illustrative inputs from the spec";

  return (
    <>
      <Banner />
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="./">
            <span className="brand-mark" aria-hidden="true" />
            Boros Rate Planner
          </a>
          <nav className="topnav" aria-label="Project documents">
            <a href={`${REPO}/docs/spec.md`}>Formulas</a>
            <a href={`${REPO}/docs/usage-guide.md`}>Guide</a>
            <a href={`${REPO}/research/note.md`}>Research note</a>
            <a href="https://github.com/Natgoh88/pendle-boros-planner">GitHub</a>
          </nav>
        </div>
      </header>

      <main className="page">
        <div className="page-head">
          <div>
            <p className="eyebrow">Funding-rate hedge · Boros by Pendle</p>
            <h1>What does fixing your funding rate actually lock in?</h1>
            <p className="lede">
              Model a short YU hedge: the rate you keep after fees, the margin you need, and the
              mark-rate move that would close you out before maturity.
            </p>
          </div>
          <dl className="page-meta">
            <div>
              <dt>Data</dt>
              <dd>{dataLabel}</dd>
            </div>
            <div>
              <dt>Snapshot</dt>
              <dd>13 Dec 2026</dd>
            </div>
          </dl>
        </div>

        <div className="workspace">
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
          <div className="workspace-main">
            <ResultsPanel engineResult={engineResults} inputs={numericInputs} />
            <ScenarioComparison inputs={numericInputs} buildResults={buildResults} />
            <CumulativePnlChart inputs={numericInputs} />
          </div>
        </div>

        <section className="panel limitations" aria-labelledby="limitations-heading">
          <div className="panel-head">
            <h2 id="limitations-heading">Limitations</h2>
            <p className="panel-sub">
              What the planner leaves out. The worked example uses made-up 6% and 60-day inputs from
              the spec; the 13 Dec market preset uses the real rates and settings from the snapshot.
            </p>
          </div>
          <ol className="limit-list">
            {LIMITATIONS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <p>
            NUS FinTech Society · Team 2. Market data from the 13 Dec 2026 snapshot. Simulated funds
            only.
          </p>
          <nav aria-label="All project documents">
            <a href={`${REPO}/docs/spec.md`}>Formulas</a>
            <a href={`${REPO}/docs/worked-example.md`}>Worked example</a>
            <a href={`${REPO}/docs/usage-guide.md`}>Usage guide</a>
            <a href={`${REPO}/docs/limitations.md`}>Limitations</a>
            <a href={`${REPO}/research/note.md`}>Research note</a>
            <a href={`${REPO}/planner/public/data/snapshot-2026-12-13.json`}>13 Dec snapshot</a>
            <a href="https://github.com/Natgoh88/pendle-boros-planner">Source code</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
