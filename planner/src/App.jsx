import { useState } from "react";
import Banner from "./components/Banner.jsx";
import MarketStrip from "./components/MarketStrip.jsx";
import PositionPanel from "./components/PositionPanel.jsx";
import AnswerCard from "./components/AnswerCard.jsx";
import StressTest from "./components/StressTest.jsx";
import FundingOutcomes from "./components/FundingOutcomes.jsx";
import CumulativePnlChart from "./components/CumulativePnlChart.jsx";
import ScenarioComparison from "./components/ScenarioComparison.jsx";
import * as engine from "./engine/boros.js";
import { formatPercent } from "./format.js";
import { MARKET_FIELDS } from "./fields.js";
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
    fixedLeg: callSafely(engine.fixedLeg, { N, rFix, T }),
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
    liquidationStatus: callSafely(engine.liquidationStatus, {
      side,
      N,
      rFix,
      C,
      TRem,
      fMM,
      tFloor,
      rFloor,
    }),
  };
}

const MARKETS = [
  {
    id: "market-2026-12-13",
    short: "13 Dec market",
    pair: "ETHUSDT",
    venue: "Binance · Boros market 251",
    maturity: "29 Jan 2027",
    observed: true,
    source: "Snapshot, 13 Dec 2026, 14:32 UTC",
    inputs: { ...WORKED_EXAMPLE_INPUTS, ...market20261213Scenario.inputs },
  },
  {
    id: "worked-example",
    short: "Spec example",
    pair: "ETHUSDT",
    venue: "Binance · illustrative",
    maturity: null,
    observed: false,
    source: "Made-up inputs from docs/spec.md",
    inputs: {
      ...WORKED_EXAMPLE_INPUTS,
      TRem: WORKED_EXAMPLE_INPUTS.T,
      rMark: WORKED_EXAMPLE_INPUTS.rFix,
    },
  },
];

const marketById = (id) => MARKETS.find((m) => m.id === id) ?? MARKETS[0];

// Balance and liquidation level per settlement, for the chart. Engine series from docs/spec.md.
function buildChart(n) {
  const { side, N, rFix, rMark, T, h, C, fS, fMM, tFloor, rFloor, rFloat } = n;
  const paths = [
    { id: "flat", label: `Funding stays ${formatPercent(rFloat)}`, rate: rFloat },
    { id: "zero", label: "Funding 0%", rate: 0 },
    { id: "spike", label: "Funding 30%", rate: 0.3 },
  ];
  const balances = paths.map((p) =>
    callSafely(engine.cumulativeBalance, { side, N, rFix, rFloat: p.rate, C, TRem: T, fS, h }),
  );
  const level = callSafely(engine.liquidationLevel, {
    side,
    N,
    rFix,
    rMark,
    TRem: T,
    fMM,
    tFloor,
    rFloor,
    h,
  });
  if (!level || balances.some((b) => !b)) return { rows: [], series: [] };
  const rows = balances[0].map((_, k) => {
    const row = { label: Number(((k * h) / 24).toFixed(1)) };
    paths.forEach((p, i) => {
      row[p.id] = balances[i][k];
    });
    row.level = k < level.length ? level[k] : null;
    return row;
  });
  const series = [
    ...paths.map((p) => ({ id: p.id, label: p.label })),
    {
      id: "level",
      label: `Liquidation level (mark ${formatPercent(rMark)})`,
      color: "#b42318",
      dashed: true,
    },
  ];
  return { rows, series };
}

export default function App() {
  const [marketId, setMarketId] = useState(MARKETS[0].id);
  const [inputs, setInputs] = useState(() => ({ ...MARKETS[0].inputs }));
  const [version, setVersion] = useState(0);
  const [edited, setEdited] = useState(false);

  const setField = (name, value) => {
    // Only the market assumptions count as editing the market, not your own position or the
    // stress sliders.
    if (MARKET_FIELDS.includes(name)) setEdited(true);
    setInputs((prev) => {
      const next = { ...prev, [name]: value };
      // Keep "days left" inside the term when the term changes.
      if (name === "T" && Number(prev.TRem) > Number(value)) next.TRem = value;
      return next;
    });
  };

  const selectMarket = (id) => {
    setMarketId(id);
    setInputs({ ...marketById(id).inputs });
    setEdited(false);
    setVersion((v) => v + 1);
  };

  const inputErrors = engine.validateInputs(inputs);
  const n = toNumericInputs(inputs);
  // The headline answer is at entry: full term left and the mark at the fixed rate.
  const atEntry = { ...n, TRem: n.T, rMark: n.rFix };
  const entryResults = buildResults(atEntry);
  const stressResults = buildResults(n);
  const chart = buildChart(n);
  const market = marketById(marketId);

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
        <div className="intro">
          <h1>Fix your funding rate on Boros. See what you really keep.</h1>
          <p className="lede">
            Alex is long 10 ETH and short the perp, earning funding. Shorting YU on Boros swaps that
            changing income for a fixed rate. Set the position below and see the rate after fees,
            and how far the market has to move before the hedge is liquidated.
          </p>
        </div>

        <MarketStrip
          markets={MARKETS}
          marketId={marketId}
          onSelectMarket={selectMarket}
          inputs={n}
          edited={edited}
        />

        <div className="workspace" key={version}>
          <PositionPanel
            inputs={inputs}
            numericInputs={n}
            errors={inputErrors}
            initialMargin={entryResults.initialMargin}
            onField={setField}
            onReset={() => selectMarket(marketId)}
          />
          <div className="workspace-main">
            <AnswerCard
              inputs={atEntry}
              results={entryResults}
              maturityLabel={edited ? null : market.maturity}
            />
            <StressTest
              inputs={n}
              results={stressResults}
              entryLiquidation={entryResults.liquidationRate}
              onField={setField}
            />
            <CumulativePnlChart
              inputs={n}
              seriesData={chart.rows}
              scenarios={chart.series}
              title="Collateral over the term"
              subtitle="Your Boros balance after each settlement, against the level where you could be liquidated. The dashed line uses the stress-test mark rate."
            />
            <FundingOutcomes inputs={atEntry} />
          </div>
        </div>

        <div className="lower">
          <ScenarioComparison inputs={n} buildResults={buildResults} />

          <section className="panel limitations" aria-labelledby="limitations-heading">
            <div className="panel-head">
              <h2 id="limitations-heading">What the planner leaves out</h2>
            </div>
            <ol className="limit-list">
              {LIMITATIONS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </section>
        </div>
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
