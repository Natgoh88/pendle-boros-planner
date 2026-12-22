import { Suspense, lazy, useEffect, useRef, useState } from "react";
import MarketBar from "./components/MarketBar.jsx";
import Readout from "./components/Readout.jsx";
import RateChart from "./components/RateChart.jsx";
import RateLadder from "./components/RateLadder.jsx";
import Ticket from "./components/Ticket.jsx";
import StressTest from "./components/StressTest.jsx";
import FundingOutcomes from "./components/FundingOutcomes.jsx";
import Calculation from "./components/Calculation.jsx";
import ScenarioComparison from "./components/ScenarioComparison.jsx";
import Limitations from "./components/Limitations.jsx";
import HowItWorks from "./components/HowItWorks.jsx";
import Tabs from "./components/Tabs.jsx";
import SummaryBar from "./components/SummaryBar.jsx";
import * as engine from "./engine/boros.js";
import { formatPercent } from "./format.js";
import { MARKET_FIELDS } from "./fields.js";
import { MARKETS, marketById } from "./markets.js";
import {
  buildChart,
  buildLadder,
  buildResults,
  cushionAt,
  liquidationBoundary,
  toNumericInputs,
} from "./model.js";
import { TAB_IDS, readUrl, writeUrl } from "./url.js";

// The chart library is large, so it loads only when the "Over time" tab opens.
const CumulativePnlChart = lazy(() => import("./components/CumulativePnlChart.jsx"));

const REPO = "https://github.com/Natgoh88/pendle-boros-planner/blob/main";

export default function App() {
  const [initial] = useState(readUrl);
  const [marketId, setMarketId] = useState(initial?.marketId ?? MARKETS[0].id);
  const [inputs, setInputs] = useState(() => initial?.inputs ?? { ...MARKETS[0].inputs });
  const [version, setVersion] = useState(0);
  const [edited, setEdited] = useState(initial?.edited ?? false);
  const [tab, setTab] = useState(initial?.tab ?? TAB_IDS[0]);
  const [copied, setCopied] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [answerVisible, setAnswerVisible] = useState(true);
  const chartRef = useRef(null);

  // Wait for a pause before saving, because browsers limit how often a page can change its URL
  // and dragging the point changes the inputs many times a second.
  useEffect(() => {
    const timer = setTimeout(() => writeUrl(marketId, inputs, tab), 200);
    return () => clearTimeout(timer);
  }, [marketId, inputs, tab]);

  // On phones, show the pinned summary only while the answer and chart are off screen.
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const rect = chartRef.current?.getBoundingClientRect();
      if (rect) setAnswerVisible(rect.bottom > 120 && rect.top < window.innerHeight);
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

  const probe = (rMark, TRem) => setInputs((prev) => ({ ...prev, rMark, TRem }));

  const copyLink = async () => {
    writeUrl(marketId, inputs, tab);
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
  const boundary = canOpen ? liquidationBoundary(n) : [];
  const market = marketById(marketId);

  // Average funding a long needs to cover the fixed rate and the fees.
  const breakEven = Number.isFinite(entryResults.effectiveFixedRate)
    ? n.rFix + (n.rFix - entryResults.effectiveFixedRate)
    : null;

  const liq = entryResults.liquidationRate;
  const liqDistance = Number.isFinite(liq) ? Math.abs(liq - n.rFix) * 100 : null;
  // Below 0 means Boros can liquidate at the stressed rate.
  const stressCushion = canOpen ? cushionAt(n, n.rMark).cushion : null;
  const blocked = canOpen ? null : (
    <div className="panel empty" role="status">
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
      id: "funding",
      label: "If funding changes",
      content: hasErrors ? blocked : <FundingOutcomes inputs={atEntry} />,
    },
    {
      id: "time",
      label: "Over time",
      badge: chart.crossings.length > 0 ? `${chart.crossings.length} liquidated` : null,
      badgeTone: "is-risk",
      content: blocked ?? (
        <Suspense fallback={<div className="panel empty">Loading chart…</div>}>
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
      id: "calc",
      label: "How it's calculated",
      content: hasErrors ? (
        blocked
      ) : (
        <Calculation inputs={atEntry} results={entryResults} breakEven={breakEven} />
      ),
    },
    {
      id: "scenarios",
      label: "Spec scenarios",
      content: <ScenarioComparison inputs={n} buildResults={buildResults} />,
    },
    { id: "limits", label: "Limits", content: <Limitations /> },
  ];

  return (
    <>
      <header className="topbar">
        <a className="brand" href="./">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path className="brand-wave" d="M2 15c3.2 0 3.2-9 6.4-9s2.4 6 3.6 6" />
            <path className="brand-line" d="M12 12h10" />
            <circle cx="12" cy="12" r="2.6" />
          </svg>
          <h1>Boros Rate Planner</h1>
        </a>
        <nav aria-label="Project documents">
          <button type="button" onClick={() => setHowOpen(true)}>
            How it works
          </button>
          <a href={`${REPO}/docs/usage-guide.md`}>Guide</a>
          <a href={`${REPO}/docs/spec.md`}>Formulas</a>
          <a href={`${REPO}/research/note.md`}>Research note</a>
          <a href="https://github.com/Natgoh88/pendle-boros-planner">GitHub</a>
        </nav>
        <p className="sim" role="note">
          Simulated funds only
        </p>
      </header>

      <main className="terminal" key={version}>
        <div className="area-market">
          <MarketBar
            markets={MARKETS}
            marketId={marketId}
            onSelectMarket={selectMarket}
            inputs={n}
            edited={edited}
          />
          <div className="intro">
            <p>
              <strong>New to Boros?</strong> Alex holds 10 ETH, shorts the perp and earns funding
              that keeps changing. Boros can fix it.
            </p>
            <button type="button" onClick={() => setHowOpen(true)}>
              See how it works
            </button>
          </div>
        </div>

        <div className="area-chart" ref={chartRef}>
          <Readout
            inputs={atEntry}
            results={entryResults}
            breakEven={breakEven}
            hasErrors={hasErrors}
            canOpen={canOpen}
            maturityLabel={edited ? null : market.maturity}
          />
          <RateChart
            inputs={n}
            boundary={boundary}
            canOpen={canOpen}
            market={market}
            edited={edited}
            onProbe={probe}
          />
        </div>

        <div className="area-ladder">
          <RateLadder
            ladder={buildLadder(n, stressResults.liquidationRate)}
            inputs={n}
            liquidationRate={stressResults.liquidationRate}
            canOpen={canOpen}
            onPick={(rate) => setField("rMark", rate)}
          />
        </div>

        <div className="area-ticket">
          <Ticket
            inputs={inputs}
            numericInputs={n}
            errors={inputErrors}
            results={entryResults}
            breakEven={breakEven}
            canOpen={canOpen}
            copied={copied}
            onCopyLink={copyLink}
            onField={setField}
            onReset={() => selectMarket(marketId)}
          />
        </div>

        <div className="area-tabs">
          <Tabs tabs={tabs} active={tab} onChange={setTab} label="Explore the position" />
        </div>
      </main>

      <footer className="statusbar">
        <p>
          Simulated funds only, not financial advice. Market data from the 13 Dec 2026 snapshot. Not
          affiliated with Pendle or Boros.
        </p>
        <nav aria-label="More project documents">
          <a href={`${REPO}/docs/worked-example.md`}>Worked example</a>
          <a href={`${REPO}/docs/limitations.md`}>Limitations</a>
          <a href={`${REPO}/planner/public/data/snapshot-2026-12-13.json`}>13 Dec snapshot</a>
          <span>NUS FinTech Society, Team 2</span>
        </nav>
      </footer>

      <HowItWorks open={howOpen} onClose={() => setHowOpen(false)} />
      <SummaryBar
        visible={!answerVisible}
        rateLabel={n.side === "long" ? "Break-even" : "Lock in"}
        rate={formatPercent(n.side === "long" ? breakEven : entryResults.effectiveFixedRate)}
        liquidation={formatPercent(liq)}
        risky={liqDistance !== null && liqDistance < 2}
        onJump={() => chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
      />
    </>
  );
}
