import Banner from "./components/Banner.jsx";
import Placeholder from "./components/Placeholder.jsx";
import ResultsPanel from "./components/ResultsPanel.jsx";

// Layout follows docs/wireframe.png once Alger commits it.
export default function App() {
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
          <Placeholder title="Inputs" owner="Alger" due="13 Dec" />
          <ResultsPanel engineResult={null} />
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
