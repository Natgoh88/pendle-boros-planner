import { useEffect, useState } from "react";
import Banner from "./components/Banner.jsx";
import InputsForm from "./components/InputsForm.jsx";
import Placeholder from "./components/Placeholder.jsx";
import ScenarioComparison from "./components/ScenarioComparison.jsx";

const NUMERIC_FIELDS = [
  "N",
  "rFix",
  "rMark",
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

function toNumericInputs(rawInputs) {
  const parsed = { side: rawInputs.side };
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

function runEngineStubs(engineMod, numericInputs) {
  if (!engineMod) {
    return null;
  }

  const candidates = [
    engineMod.evaluatePosition,
    engineMod.computePlannerOutputs,
    engineMod.calculateBoros,
    engineMod.default,
  ];
  const engineFn = candidates.find((fn) => typeof fn === "function");

  if (!engineFn) {
    return null;
  }

  try {
    return engineFn(numericInputs);
  } catch {
    return null;
  }
}

export default function App() {
  const [inputs, setInputs] = useState({
    side: "short",
    N: 10,
    rFix: 0.06,
    rMark: 0.06,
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
  });
  const [engineMod, setEngineMod] = useState(null);

  useEffect(() => {
    let active = true;

    import("./engine/boros.js")
      .then((mod) => {
        if (active) {
          setEngineMod(mod);
        }
      })
      .catch(() => {
        if (active) {
          setEngineMod(null);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setInputs((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const numericInputs = toNumericInputs(inputs);
  const engineResults = runEngineStubs(engineMod, numericInputs);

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
          <InputsForm inputs={inputs} onChange={handleChange} />
          <Placeholder title="Results" owner="Alger" due="13 Dec" data={engineResults} />
        </div>
        <ScenarioComparison inputs={numericInputs} />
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
