import { useState } from "react";
import Banner from "./components/Banner.jsx";
import Placeholder from "./components/Placeholder.jsx";

export default function App() {
  // Input state matching docs/spec.md worked example defaults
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
  });

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setInputs((prev) => ({
      ...prev,
      [name]: type === "number" ? parseFloat(value) || 0 : value,
    }));
  };

  // Stubbed engine call check (ready for Kabir's engine functions)
  console.log("Current Boros Planner State:", inputs);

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
          <section className="card">
            <h2>Inputs</h2>

            <div className="input-group">
              <label htmlFor="side">Side</label>
              <select id="side" name="side" value={inputs.side} onChange={handleChange}>
                <option value="short">Short (Pay floating, receive fixed)</option>
                <option value="long">Long (Pay fixed, receive floating)</option>
              </select>
              <small className="tooltip">
                Long pays fixed and receives floating; short receives fixed and pays floating.
              </small>
            </div>

            <div className="input-group">
              <label htmlFor="N">Notional (N) [YU]</label>
              <input
                id="N"
                name="N"
                type="number"
                step="1"
                value={inputs.N}
                onChange={handleChange}
              />
              <small className="tooltip">
                Size of the position in Yield Units (1 YU = funding on 1 unit of collateral).
              </small>
            </div>

            <div className="input-group">
              <label htmlFor="rFix">Entry implied APR (fixed rate) [decimal]</label>
              <input
                id="rFix"
                name="rFix"
                type="number"
                step="0.005"
                value={inputs.rFix}
                onChange={handleChange}
              />
              <small className="tooltip">
                Fixed annualised rate locked in when opening the Boros position.
              </small>
            </div>

            <div className="input-group">
              <label htmlFor="C">Collateral posted (C) [ETH]</label>
              <input
                id="C"
                name="C"
                type="number"
                step="0.1"
                value={inputs.C}
                onChange={handleChange}
              />
              <small className="tooltip">
                Initial collateral deposited to back the position and absorb mark-to-market swings.
              </small>
            </div>

            <div className="input-group">
              <label htmlFor="T">Days to maturity at entry (T) [days]</label>
              <input
                id="T"
                name="T"
                type="number"
                step="1"
                value={inputs.T}
                onChange={handleChange}
              />
              <small className="tooltip">
                Total days remaining until the contract matures at entry.
              </small>
            </div>

            <details style={{ marginTop: "1rem" }}>
              <summary style={{ cursor: "pointer", fontWeight: "600" }}>
                Market & Fee Parameters
              </summary>

              <div className="input-group" style={{ marginTop: "0.75rem" }}>
                <label htmlFor="rMark">Mark rate now (rMark) [decimal]</label>
                <input
                  id="rMark"
                  name="rMark"
                  type="number"
                  step="0.005"
                  value={inputs.rMark}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Current TWAP implied APR used by Boros to calculate unrealised P&amp;L and margin.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="TRem">Days to maturity now (TRem) [days]</label>
                <input
                  id="TRem"
                  name="TRem"
                  type="number"
                  step="1"
                  value={inputs.TRem}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Remaining days to maturity at the time of evaluation or rate shock.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="h">Settlement interval (h) [hours]</label>
                <input
                  id="h"
                  name="h"
                  type="number"
                  step="1"
                  value={inputs.h}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  How often floating vs. fixed funding payments settle (e.g. 8 for Binance).
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="fIM">Initial margin factor (fIM) [multiplier]</label>
                <input
                  id="fIM"
                  name="fIM"
                  type="number"
                  step="0.1"
                  value={inputs.fIM}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Multiplier applied to notional, time, and rate floors to set initial margin.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="fMM">Maintenance margin factor (fMM) [multiplier]</label>
                <input
                  id="fMM"
                  name="fMM"
                  type="number"
                  step="0.01"
                  value={inputs.fMM}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Minimum margin multiplier required before liquidation is triggered.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="rFloor">Rate floor (rFloor) [decimal]</label>
                <input
                  id="rFloor"
                  name="rFloor"
                  type="number"
                  step="0.01"
                  value={inputs.rFloor}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Minimum rate floor used in Boros margin calculations when implied APR is low.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="tFloor">Time floor (tFloor) [days]</label>
                <input
                  id="tFloor"
                  name="tFloor"
                  type="number"
                  step="1"
                  value={inputs.tFloor}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Minimum days-to-maturity floor used in margin calculations near expiry.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="sigmaD">Daily volatility (sigmaD) [decimal/day]</label>
                <input
                  id="sigmaD"
                  name="sigmaD"
                  type="number"
                  step="0.001"
                  value={inputs.sigmaD}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  7-day average of daily implied APR range used to estimate typical daily P&amp;L
                  swing.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="fT">Taker fee rate (fT) [decimal/year]</label>
                <input
                  id="fT"
                  name="fT"
                  type="number"
                  step="0.0001"
                  value={inputs.fT}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Annualised trading fee scaled by time to maturity upon opening.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="fS">Settlement fee rate (fS) [decimal/year]</label>
                <input
                  id="fS"
                  name="fS"
                  type="number"
                  step="0.0005"
                  value={inputs.fS}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Ongoing fee rate charged across each settlement period.
                </small>
              </div>

              <div className="input-group">
                <label htmlFor="E">Entrance fee (E) [collateral units]</label>
                <input
                  id="E"
                  name="E"
                  type="number"
                  step="0.00001"
                  value={inputs.E}
                  onChange={handleChange}
                />
                <small className="tooltip">
                  Flat one-time protocol fee charged in collateral units at entry.
                </small>
              </div>
            </details>
          </section>

          <Placeholder title="Results" owner="Alger" due="13 Dec" />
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
