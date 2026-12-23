import { Suspense, lazy, useEffect, useRef, useState } from "react";
import Banner from "./components/Banner.jsx";
import MarketStrip from "./components/MarketStrip.jsx";
import PositionPanel from "./components/PositionPanel.jsx";
import AnswerCard from "./components/AnswerCard.jsx";
import StressTest from "./components/StressTest.jsx";
import FundingOutcomes from "./components/FundingOutcomes.jsx";
import ScenarioComparison from "./components/ScenarioComparison.jsx";
import Tabs from "./components/Tabs.jsx";
import SummaryBar from "./components/SummaryBar.jsx";
import * as engine from "./engine/boros.js";
import { formatPercent } from "./format.js";
import { MARKET_FIELDS } from "./fields.js";
import market20261213Scenario from "./scenarios/market-2026-12-13.json";

// The chart library is large, so it loads only when the "Over time" tab opens.
const CumulativePnlChart = lazy(() => import("./components/CumulativePnlChart.jsx"));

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

// Cushion (balance minus liquidation level) per settlement, for each funding path.
// Both series come from engine functions in docs/spec.md: cumulativeBalance and liquidationLevel.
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
  if (!level || balances.some((b) => !b)) return { rows: [], series: [], crossings: [] };

  const day = (k) => Number(((k * h) / 24).toFixed(2));
  const rows = level.map((lvl, k) => {
    const row = { label: day(k) };
    paths.forEach((p, i) => {
      row[p.id] = balances[i][k] - lvl;
    });
    return row;
  });
  const crossings = paths
    .map((p) => {
      const k = rows.findIndex((row) => row[p.id] < 0);
      return k < 0
        ? null
        : { id: p.id, label: p.label, day: Math.ceil(rows[k].label), value: rows[k][p.id] };
    })
    .filter(Boolean);
  return { rows, series: paths.map((p) => ({ id: p.id, label: p.label })), crossings };
}

// ---------- Shareable links: the inputs live in the URL ----------

const URL_FIELDS = ["side", "N", "C", "rMark", "TRem", ...MARKET_FIELDS];
const TAB_IDS = ["stress", "time", "funding"];

function readUrl() {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const market = marketById(params.get("m"));
  const inputs = { ...market.inputs };
  let edited = false;
  for (const name of URL_FIELDS) {
    const raw = params.get(name);
    if (raw === null) continue;
    if (name === "side") {
      if (raw === "short" || raw === "long") inputs.side = raw;
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    inputs[name] = value;
    if (MARKET_FIELDS.includes(name) && value !== market.inputs[name]) edited = true;
  }
  // The stress sliders start at entry unless the link says otherwise.
  if (!params.has("TRem")) inputs.TRem = inputs.T;
  if (!params.has("rMark")) inputs.rMark = inputs.rFix;
  const tab = TAB_IDS.includes(params.get("tab")) ? params.get("tab") : TAB_IDS[0];
  return { marketId: market.id, inputs, edited, tab };
}

function writeUrl(marketId, inputs, tab) {
  if (typeof window === "undefined") return;
  // Days left and the mark rate are only worth saving when they differ from entry.
  const base = { ...marketById(marketId).inputs, TRem: inputs.T, rMark: inputs.rFix };
  const params = new URLSearchParams();
  if (marketId !== MARKETS[0].id) params.set("m", marketId);
  for (const name of URL_FIELDS) {
    const value = inputs[name];
    if (value === "" || value === undefined || value === null) continue;
    if (value !== base[name]) params.set(name, String(value));
  }
  if (tab !== TAB_IDS[0]) params.set("tab", tab);
  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
  window.history.replaceState(null, "", url);
}

export default function App() {
  const [initial] = useState(readUrl);
  const [marketId, setMarketId] = useState(initial?.marketId ?? MARKETS[0].id);
  const [inputs, setInputs] = useState(() => initial?.inputs ?? { ...MARKETS[0].inputs });
  const [version, setVersion] = useState(0);
  const [edited, setEdited] = useState(initial?.edited ?? false);
  const [tab, setTab] = useState(initial?.tab ?? TAB_IDS[0]);
  const [copied, setCopied] = useState(false);
  const [answerVisible, setAnswerVisible] = useState(true);
  const [answerBelow, setAnswerBelow] = useState(false);
  const answerRef = useRef(null);

  useEffect(() => {
    writeUrl(marketId, inputs, tab);
  }, [marketId, inputs, tab]);

  // Show the pinned summary on small screens only while the answer card is off screen.
  // A scroll check rather than IntersectionObserver, so it behaves the same in every browser.
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const el = answerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const visiblePx = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
      setAnswerVisible(visiblePx > Math.min(160, rect.height * 0.25));
      setAnswerBelow(rect.top > 0);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const setField = (name, value) => {
    // Only the market assumptions count as editing the market, not your own position or the
    // stress sliders.
    if (MARKET_FIELDS.includes(name)) setEdited(true);
    setInputs((prev) => {
      const next = { ...prev, [name]: value };
      // A new term or fixed rate is a new position, so the stress test goes back to entry.
      if (name === "T") next.TRem = value;
      if (name === "rFix") next.rMark = value;
      return next;
    });
  };

  const selectMarket = (id) => {
    setMarketId(id);
    setInputs({ ...marketById(id).inputs });
    setEdited(false);
    setVersion((v) => v + 1);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  // Check the inputs as they are at entry, so moving the stress sliders never flags the
  // collateral as too low to open.
  const inputErrors = engine.validateInputs({ ...inputs, TRem: inputs.T, rMark: inputs.rFix });
  const n = toNumericInputs(inputs);
  // The headline answer is at entry: full term left and the mark at the fixed rate.
  const atEntry = { ...n, TRem: n.T, rMark: n.rFix };
  // A blank or invalid field would be read as 0, so show no results until it's fixed. Collateral
  // is separate: with too little to open, the rate still stands but the risk figures don't.
  const hasErrors = Object.keys(inputErrors).some((name) => name !== "C");
  const canOpen = !hasErrors && !inputErrors.C;
  const withoutRisk = (r) => ({
    ...r,
    liquidationRate: null,
    liquidationPenalty: null,
    liquidationFee: null,
    liquidationStatus: null,
  });
  const visibleResults = (r) => (hasErrors ? {} : canOpen ? r : withoutRisk(r));
  const entryResults = visibleResults(buildResults(atEntry));
  const stressResults = visibleResults(buildResults(n));
  const chart = canOpen ? buildChart(n) : { rows: [], series: [], crossings: [] };
  const market = marketById(marketId);

  // Average funding a long needs to cover the fixed rate and the fees.
  const breakEven = Number.isFinite(entryResults.effectiveFixedRate)
    ? n.rFix + (n.rFix - entryResults.effectiveFixedRate)
    : null;

  const liq = entryResults.liquidationRate;
  const liqDistance = Number.isFinite(liq) ? Math.abs(liq - n.rFix) * 100 : null;
  // Balance minus maintenance margin at the stressed rate. Below 0 means liquidatable.
  const stressCushion =
    canOpen &&
    Number.isFinite(stressResults.unrealisedPnl) &&
    Number.isFinite(stressResults.maintenanceMargin)
      ? n.C + stressResults.unrealisedPnl - stressResults.maintenanceMargin
      : null;
  const blocked = canOpen ? null : (
    <div className="panel empty-chart" role="status">
      <p className="empty-title">
        {hasErrors ? "Fix the highlighted inputs first" : "This position can't be opened yet"}
      </p>
      <p>
        {hasErrors
          ? "The results come back once every input is valid."
          : "Post at least the minimum collateral to test it."}
      </p>
    </div>
  );

  const when = (d) => (d <= 0 ? "straight away" : `on day ${d}`);
  const crossed = chart.crossings;
  let chartSummary;
  if (crossed.length === 0) {
    chartSummary = (
      <>
        With the mark at {formatPercent(n.rMark)}, every funding path stays above the liquidation
        line all the way to maturity.
      </>
    );
  } else if (
    crossed.length === chart.series.length &&
    crossed.every((c) => c.day === crossed[0].day)
  ) {
    chartSummary = (
      <>
        With the mark at {formatPercent(n.rMark)},{" "}
        <strong className="is-risk">every funding path is liquidated {when(crossed[0].day)}</strong>
        . Post more collateral to push the line further away.
      </>
    );
  } else {
    chartSummary = (
      <>
        With the mark at {formatPercent(n.rMark)},{" "}
        {crossed.map((c, i) => (
          <span key={c.id}>
            {i > 0 && (i === crossed.length - 1 ? " and " : ", ")}
            the <em>{c.label.toLowerCase()}</em> path is{" "}
            <strong className="is-risk">liquidated {when(c.day)}</strong>
          </span>
        ))}
        . Post more collateral to push the line further away.
      </>
    );
  }

  const tabs = [
    {
      id: "stress",
      label: "Stress test",
      badge: stressCushion !== null && stressCushion < 0 ? "Liquidated" : null,
      badgeTone: "is-risk",
      content: blocked ?? (
        <StressTest
          inputs={n}
          results={stressResults}
          cushion={stressCushion}
          entryLiquidation={entryResults.liquidationRate}
          onField={setField}
        />
      ),
    },
    {
      id: "time",
      label: "Over time",
      badge: chart.crossings.length > 0 ? `${chart.crossings.length} liquidated` : null,
      badgeTone: "is-risk",
      content: blocked ?? (
        <Suspense fallback={<div className="panel chart-loading">Loading chart…</div>}>
          <CumulativePnlChart
            inputs={n}
            seriesData={chart.rows}
            scenarios={chart.series}
            crossings={chart.crossings}
            liquidationPnl={0}
            title="Cushion over the term"
            subtitle="How far your Boros balance stays above the liquidation level after each settlement, for three funding paths. The mark rate comes from the stress test."
            summary={chartSummary}
          />
        </Suspense>
      ),
    },
    {
      id: "funding",
      label: "If funding changes",
      content: hasErrors ? blocked : <FundingOutcomes inputs={atEntry} />,
    },
  ];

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
            <div ref={answerRef} id="answer">
              <AnswerCard
                inputs={atEntry}
                results={entryResults}
                breakEven={breakEven}
                hasErrors={hasErrors}
                canOpen={canOpen}
                maturityLabel={edited ? null : market.maturity}
                onCopyLink={copyLink}
                copied={copied}
              />
            </div>
            <Tabs tabs={tabs} active={tab} onChange={setTab} label="Explore the position" />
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

      <SummaryBar
        visible={!answerVisible}
        rateLabel={n.side === "long" ? "Break-even" : "Lock in"}
        rate={formatPercent(n.side === "long" ? breakEven : entryResults.effectiveFixedRate)}
        liquidation={Number.isFinite(liq) ? formatPercent(liq) : "--"}
        risky={liqDistance !== null && liqDistance < 2}
        below={answerBelow}
        onJump={() =>
          document.getElementById("answer")?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      />
    </>
  );
}
